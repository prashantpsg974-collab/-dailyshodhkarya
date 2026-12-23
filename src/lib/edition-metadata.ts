import { createClient as createSupabaseAnonClient } from "@supabase/supabase-js";
import type { Metadata } from "next";
import {
  CANONICAL_SITE_HOST,
  CANONICAL_SITE_URL,
  formatShortEnglishDate,
  getCanonicalOgImageUrl,
  getCanonicalReaderUrl,
  getTodayIsoIST,
} from "@/lib/epaper-data";
import { getPublicPagePreviewUrl } from "@/lib/og-image";
import {
  EDITION_READER_COLUMNS,
  EditionRecord,
  getSupabaseEnv,
  isSupabaseConfigured,
} from "@/lib/supabase/config";

interface BuildEditionMetadataOptions {
  date?: string;
  page?: number;
  edition?: string;
  useRootCanonical?: boolean;
}

async function checkPreviewImageExists(
  supabaseUrl: string,
  publishDate: string,
  pageNumber: number
): Promise<boolean> {
  const url = getPublicPagePreviewUrl(supabaseUrl, publishDate, pageNumber);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 500);
    const res = await fetch(url, {
      method: "HEAD",
      cache: "no-store",
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));
    return res.ok;
  } catch {
    return false;
  }
}

export async function buildEditionMetadata({
  date,
  page = 1,
  edition = "main",
  useRootCanonical = false,
}: BuildEditionMetadataOptions): Promise<Metadata> {
  const pageNumber = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
  const safeEdition = (edition || "main").trim() || "main";

  let resolvedDate =
    date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : getTodayIsoIST();
  let editionSummary: string | null = null;
  let hasUploadedJpegPreview = false;

  if (isSupabaseConfigured()) {
    try {
      const { url: supabaseUrl, anonKey } = getSupabaseEnv();
      const supabase = createSupabaseAnonClient(supabaseUrl, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data } =
        date && /^\d{4}-\d{2}-\d{2}$/.test(date)
          ? await supabase
              .from("editions")
              .select(EDITION_READER_COLUMNS)
              .eq("publish_date", date)
              .maybeSingle()
          : await supabase
              .from("editions")
              .select(EDITION_READER_COLUMNS)
              .order("publish_date", { ascending: false })
              .limit(1)
              .maybeSingle();

      const rec = data as EditionRecord | null;
      if (rec?.publish_date) {
        resolvedDate = rec.publish_date;
      }
      if (rec?.summary) {
        editionSummary = rec.summary;
      }

      if (supabaseUrl) {
        hasUploadedJpegPreview = await checkPreviewImageExists(
          supabaseUrl,
          resolvedDate,
          pageNumber
        );
      }
    } catch {
      // Ignore metadata DB fallback failure
    }
  }

  const formattedDate = formatShortEnglishDate(resolvedDate);
  const title = `Dainik Shodhkarya - ${formattedDate} - Page ${pageNumber}`;
  const description = editionSummary?.trim()
    ? `आजचा दैनिक शोध कार्य — ${editionSummary.trim()}`
    : "आजचा दैनिक शोध कार्य";
  const canonicalUrl = useRootCanonical
    ? CANONICAL_SITE_URL
    : getCanonicalReaderUrl(resolvedDate, pageNumber, safeEdition);
  const ogImageType = hasUploadedJpegPreview ? "image/jpeg" : "image/png";
  const ogImageUrl = getCanonicalOgImageUrl(
    resolvedDate,
    pageNumber,
    hasUploadedJpegPreview ? "jpg" : "png"
  );

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: useRootCanonical ? "website" : "article",
      siteName: CANONICAL_SITE_HOST,
      url: canonicalUrl,
      title,
      description,
      images: [
        {
          url: ogImageUrl,
          secureUrl: ogImageUrl,
          type: ogImageType,
          width: 800,
          height: 1050,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  };
}
