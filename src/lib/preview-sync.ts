import type { SupabaseClient } from "@supabase/supabase-js";
import { getEditionPreviewStoragePath } from "@/lib/epaper-data";
import { EPAPERS_BUCKET } from "@/lib/supabase/config";

export async function uploadPagePreviewFromUrl(
  supabase: SupabaseClient,
  publishDate: string,
  pageNumber: number,
  imageUrl: string
): Promise<void> {
  try {
    const res = await fetch(imageUrl);
    const blob = await res.blob();
    if (!blob || blob.size < 512) return;

    const previewPath = getEditionPreviewStoragePath(publishDate, pageNumber);
    await supabase.storage.from(EPAPERS_BUCKET).upload(previewPath, blob, {
      upsert: true,
      contentType: "image/jpeg",
      cacheControl: "3600",
    });
  } catch {
    // Best-effort preview generation should never block admin workflows
  }
}

export async function generateAndUploadPageOnePreview(
  supabase: SupabaseClient,
  pdfFile: File,
  publishDate: string
): Promise<void> {
  const localPdfUrl = URL.createObjectURL(pdfFile);
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  let rasterController:
    | ReturnType<typeof import("@/lib/pdf-page-rasterizer").createPdfRasterController>
    | null = null;

  try {
    const { createPdfRasterController } = await import(
      "@/lib/pdf-page-rasterizer"
    );
    rasterController = createPdfRasterController();
    const result = await rasterController.rasterizePage(
      localPdfUrl,
      1,
      controller.signal
    );

    try {
      await uploadPagePreviewFromUrl(supabase, publishDate, 1, result.imageUrl);
    } finally {
      if (result.isObjectUrl) {
        URL.revokeObjectURL(result.imageUrl);
      }
    }
  } catch {
    // Best-effort Page 1 preview should never fail PDF upload
  } finally {
    window.clearTimeout(timeout);
    controller.abort();
    URL.revokeObjectURL(localPdfUrl);
    if (rasterController) {
      await rasterController.destroy().catch(() => undefined);
    }
  }
}
