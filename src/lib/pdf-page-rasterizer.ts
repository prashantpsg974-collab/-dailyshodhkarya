import { configurePdfWorker, pdfjs } from "@/lib/pdf-worker";

type PDFDocumentLoadingTask = ReturnType<typeof pdfjs.getDocument>;
type PDFDocumentProxy = Awaited<PDFDocumentLoadingTask["promise"]>;
type PDFPageProxy = Awaited<ReturnType<PDFDocumentProxy["getPage"]>>;
type RenderTask = ReturnType<PDFPageProxy["render"]>;

const MAX_RASTER_WIDTH = 900;
const MAX_RASTER_HEIGHT = 1600;
const MAX_SAFE_PAGES = 200;

export interface RasterizedPageResult {
  imageUrl: string;
  isObjectUrl: boolean;
  width: number;
  height: number;
  numPages: number;
  resolvedPage: number;
}

export interface PdfRasterController {
  cancel: () => void;
  destroy: () => Promise<void>;
  rasterizePage: (
    fileUrl: string,
    pageNumber: number,
    signal: AbortSignal
  ) => Promise<RasterizedPageResult>;
}

function canvasToObjectUrl(canvas: HTMLCanvasElement): Promise<{
  imageUrl: string;
  isObjectUrl: boolean;
}> {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob === "function") {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve({
              imageUrl: URL.createObjectURL(blob),
              isObjectUrl: true,
            });
            return;
          }
          try {
            resolve({
              imageUrl: canvas.toDataURL("image/jpeg", 0.88),
              isObjectUrl: false,
            });
          } catch (err) {
            reject(err);
          }
        },
        "image/jpeg",
        0.88
      );
      return;
    }

    try {
      resolve({
        imageUrl: canvas.toDataURL("image/jpeg", 0.88),
        isObjectUrl: false,
      });
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Creates an isolated, memory-safe controller that renders one PDF page at a time
 * onto a temporary offscreen canvas (DPR clamped to 1, width <= 900px), converts it
 * to a lightweight image URL, and immediately releases canvas memory.
 */
export function createPdfRasterController(): PdfRasterController {
  let cachedUrl: string | null = null;
  let cachedDoc: PDFDocumentProxy | null = null;
  let cachedLoadingTask: PDFDocumentLoadingTask | null = null;
  let activeLoadingTask: PDFDocumentLoadingTask | null = null;
  let activeRenderTask: RenderTask | null = null;
  let pendingDestroy: Promise<void> | null = null;

  const trackDestroy = (task: PDFDocumentLoadingTask | null): Promise<void> => {
    if (!task || task.destroyed) {
      return Promise.resolve();
    }
    const p = task
      .destroy()
      .catch(() => undefined)
      .finally(() => {
        if (pendingDestroy === p) {
          pendingDestroy = null;
        }
      });
    pendingDestroy = p;
    return p;
  };

  const cancel = () => {
    try {
      activeRenderTask?.cancel();
    } catch {
      // Ignore cancel errors
    }
    activeRenderTask = null;

    if (activeLoadingTask) {
      const task = activeLoadingTask;
      activeLoadingTask = null;
      void trackDestroy(task);
    }
  };

  const destroy = async () => {
    cancel();
    const doc = cachedDoc;
    const task = cachedLoadingTask;
    cachedDoc = null;
    cachedLoadingTask = null;
    cachedUrl = null;
    if (doc) {
      try {
        await doc.cleanup(false);
      } catch {
        // Ignore cleanup errors
      }
    }
    await trackDestroy(task);
    if (pendingDestroy) {
      await pendingDestroy;
    }
  };

  const rasterizePage = async (
    fileUrl: string,
    pageNumber: number,
    signal: AbortSignal
  ): Promise<RasterizedPageResult> => {
    configurePdfWorker();

    if (signal.aborted) {
      throw new DOMException("Rasterization aborted", "AbortError");
    }

    // Cancel any previous in-flight render before starting a new one
    try {
      activeRenderTask?.cancel();
    } catch {
      // Ignore cancel errors
    }
    activeRenderTask = null;

    // Wait for any prior worker teardown to finish before starting a new load
    if (pendingDestroy) {
      await pendingDestroy;
      if (signal.aborted) {
        throw new DOMException("Rasterization aborted", "AbortError");
      }
    }

    // Load PDF document once per fileUrl (or reload if fileUrl changed)
    let doc = cachedUrl === fileUrl ? cachedDoc : null;
    if (!doc) {
      await destroy();
      if (signal.aborted) {
        throw new DOMException("Rasterization aborted", "AbortError");
      }

      const loadingTask = pdfjs.getDocument({
        url: fileUrl,
        cMapUrl: "/cmaps/",
        cMapPacked: true,
        standardFontDataUrl: "/standard_fonts/",
      });
      activeLoadingTask = loadingTask;

      const onAbort = () => {
        void trackDestroy(loadingTask);
      };
      signal.addEventListener("abort", onAbort, { once: true });

      try {
        doc = await loadingTask.promise;
      } finally {
        signal.removeEventListener("abort", onAbort);
        if (activeLoadingTask === loadingTask) {
          activeLoadingTask = null;
        }
      }

      if (signal.aborted) {
        try {
          await doc.cleanup(false);
        } catch {
          // Ignore cleanup errors
        }
        await trackDestroy(loadingTask);
        throw new DOMException("Rasterization aborted", "AbortError");
      }

      cachedUrl = fileUrl;
      cachedDoc = doc;
      cachedLoadingTask = loadingTask;
    }

    // Guard numPages against malformed PDF metadata
    const rawNumPages = Number(doc.numPages);
    const numPages =
      Number.isFinite(rawNumPages) && rawNumPages >= 1
        ? Math.min(Math.floor(rawNumPages), MAX_SAFE_PAGES)
        : 1;
    const resolvedPage = Math.max(1, Math.min(Math.floor(pageNumber), numPages));

    const page = await doc.getPage(resolvedPage);
    if (signal.aborted) {
      try {
        page.cleanup();
      } catch {
        // Ignore cleanup errors
      }
      throw new DOMException("Rasterization aborted", "AbortError");
    }

    const baseViewport = page.getViewport({ scale: 1 });
    const baseW = Math.max(1, baseViewport.width);
    const baseH = Math.max(1, baseViewport.height);

    // Clamp DPR to 1 and dimensions within 900x1600 to prevent tab OOM
    const widthScale = MAX_RASTER_WIDTH / baseW;
    const heightScale = MAX_RASTER_HEIGHT / baseH;
    const safeScale = Math.max(0.1, Math.min(widthScale, heightScale));
    const viewport = page.getViewport({ scale: safeScale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));

    const renderTask = page.render({
      canvas,
      viewport,
    });
    activeRenderTask = renderTask;

    const onRenderAbort = () => {
      try {
        renderTask.cancel();
      } catch {
        // Ignore cancel errors
      }
    };
    signal.addEventListener("abort", onRenderAbort, { once: true });

    try {
      await renderTask.promise;
      if (signal.aborted) {
        throw new DOMException("Rasterization aborted", "AbortError");
      }

      const { imageUrl, isObjectUrl } = await canvasToObjectUrl(canvas);
      if (signal.aborted) {
        if (isObjectUrl) URL.revokeObjectURL(imageUrl);
        throw new DOMException("Rasterization aborted", "AbortError");
      }

      return {
        imageUrl,
        isObjectUrl,
        width: canvas.width,
        height: canvas.height,
        numPages,
        resolvedPage,
      };
    } finally {
      signal.removeEventListener("abort", onRenderAbort);
      if (activeRenderTask === renderTask) {
        activeRenderTask = null;
      }
      try {
        page.cleanup();
      } catch {
        // Ignore cleanup errors
      }
      // Explicitly release canvas backing store memory immediately
      canvas.width = 0;
      canvas.height = 0;
    }
  };

  return { cancel, destroy, rasterizePage };
}
