import type { SupabaseClient } from "@supabase/supabase-js";
import { getEditionPreviewStoragePath } from "@/lib/epaper-data";
import { EPAPERS_BUCKET } from "@/lib/supabase/config";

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
    const { error } = await supabase.storage
      .from(EPAPERS_BUCKET)
      .upload(previewPath, blob, {
        upsert: true,
        contentType: "image/jpeg",
        cacheControl: "3600",
      });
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
