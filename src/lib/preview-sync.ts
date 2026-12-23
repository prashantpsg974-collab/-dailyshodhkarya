import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getEditionOgPreviewStoragePath,
  getEditionPreviewStoragePath,
} from "@/lib/epaper-data";
import { EPAPERS_BUCKET } from "@/lib/supabase/config";

async function createTopFoldOgBlob(imageUrl: string): Promise<Blob | null> {
  if (typeof document === "undefined") return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const targetWidth = 1200;
        const targetHeight = 630;
        const canvas = document.createElement("canvas");
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        const natW = Math.max(1, img.naturalWidth || targetWidth);
        const natH = Math.max(1, img.naturalHeight || targetHeight);
        const drawHeight = Math.round((targetWidth * natH) / natW);
        ctx.drawImage(img, 0, 0, targetWidth, drawHeight);

        if (typeof canvas.toBlob === "function") {
          canvas.toBlob(
            (blob) => resolve(blob),
            "image/jpeg",
            0.86
          );
        } else {
          resolve(null);
        }
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = imageUrl;
  });
}

export async function uploadPagePreviewFromUrl(
  supabase: SupabaseClient,
  publishDate: string,
  pageNumber: number,
  imageUrl: string
): Promise<boolean> {
  try {
    const res = await fetch(imageUrl);
    const blob = await res.blob();
    if (!blob || blob.size < 512) return false;

    const previewPath = getEditionPreviewStoragePath(publishDate, pageNumber);
    const ogPreviewPath = getEditionOgPreviewStoragePath(publishDate, pageNumber);

    const [{ error }, ogBlob] = await Promise.all([
      supabase.storage.from(EPAPERS_BUCKET).upload(previewPath, blob, {
        upsert: true,
        contentType: "image/jpeg",
        cacheControl: "3600",
      }),
      createTopFoldOgBlob(imageUrl),
    ]);

    if (ogBlob && ogBlob.size >= 512) {
      await supabase.storage.from(EPAPERS_BUCKET).upload(ogPreviewPath, ogBlob, {
        upsert: true,
        contentType: "image/jpeg",
        cacheControl: "3600",
      });
    }

    return !error;
  } catch {
    return false;
  }
}

export async function generateAllEditionPreviews(
  supabase: SupabaseClient,
  pdfSource: File | string,
  publishDate: string,
  maxPages = 12
): Promise<number> {
  const isFile = typeof pdfSource !== "string";
  const sourceUrl = isFile ? URL.createObjectURL(pdfSource) : pdfSource;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 35000);
  let rasterController:
    | ReturnType<typeof import("@/lib/pdf-page-rasterizer").createPdfRasterController>
    | null = null;
  let uploadedCount = 0;

  try {
    const { createPdfRasterController } = await import(
      "@/lib/pdf-page-rasterizer"
    );
    rasterController = createPdfRasterController();

    const first = await rasterController.rasterizePage(
      sourceUrl,
      1,
      controller.signal
    );
    try {
      const ok = await uploadPagePreviewFromUrl(
        supabase,
        publishDate,
        1,
        first.imageUrl
      );
      if (ok) uploadedCount += 1;
    } finally {
      if (first.isObjectUrl) URL.revokeObjectURL(first.imageUrl);
    }

    const totalPages = Math.min(Math.max(1, first.numPages), maxPages);
    for (let page = 2; page <= totalPages; page += 1) {
      if (controller.signal.aborted) break;
      const res = await rasterController.rasterizePage(
        sourceUrl,
        page,
        controller.signal
      );
      try {
        const ok = await uploadPagePreviewFromUrl(
          supabase,
          publishDate,
          page,
          res.imageUrl
        );
        if (ok) uploadedCount += 1;
      } finally {
        if (res.isObjectUrl) URL.revokeObjectURL(res.imageUrl);
      }
    }
  } catch {
    // Best-effort preview generation should never block admin workflows
  } finally {
    window.clearTimeout(timeout);
    controller.abort();
    if (isFile) URL.revokeObjectURL(sourceUrl);
    if (rasterController) {
      await rasterController.destroy().catch(() => undefined);
    }
  }

  return uploadedCount;
}

export async function generateAndUploadPageOnePreview(
  supabase: SupabaseClient,
  pdfFile: File,
  publishDate: string
): Promise<void> {
  await generateAllEditionPreviews(supabase, pdfFile, publishDate, 12);
}
