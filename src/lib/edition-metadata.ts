import type { Metadata } from "next";
import {
  CANONICAL_SITE_HOST,
  CANONICAL_SITE_URL,
  formatShortEnglishDate,
  getCanonicalOgImageUrl,
  getCanonicalReaderUrl,
  getTodayIsoIST,
} from "@/lib/epaper-data";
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

  if (isSupabaseConfigured()) {
    try {
      const { url: supabaseUrl, anonKey } = getSupabaseEnv();
      const base = supabaseUrl.replace(/\/+$/, "");
      const query =
        date && /^\d{4}-\d{2}-\d{2}$/.test(date)
          ? `select=${encodeURIComponent(EDITION_READER_COLUMNS)}&publish_date=eq.${encodeURIComponent(date)}&limit=1`
          : `select=${encodeURIComponent(EDITION_READER_COLUMNS)}&order=publish_date.desc&limit=1`;

      const res = await fetch(`${base}/rest/v1/editions?${query}`, {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
        next: { revalidate: 60 },
      });

      if (res.ok) {
        const rows = (await res.json()) as EditionRecord[];
        const rec = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
        if (rec?.publish_date) {
          resolvedDate = rec.publish_date;
        }
        if (rec?.summary) {
          editionSummary = rec.summary;
        }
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
  const ogImageUrl = getCanonicalOgImageUrl(resolvedDate, pageNumber, "png");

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
          type: "image/png",
          width: 800,
          height: 600,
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
