import type { Metadata } from "next";
import {
  CANONICAL_SITE_URL,
  formatShortEnglishDate,
  getCanonicalReaderUrl,
  getEditionOgPreviewStoragePath,
  getEditionPreviewStoragePath,
  getTodayIsoIST,
} from "@/lib/epaper-data";
import {
  EDITION_READER_COLUMNS,
  EPAPERS_BUCKET,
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

  let editionRecord: EditionRecord | null = null;
  let resolvedOgPreviewUrl: string | null = null;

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
        editionRecord = rec;
        if (rec?.publish_date) {
          resolvedDate = rec.publish_date;
        }
        if (rec?.summary) {
          editionSummary = rec.summary;
        }
      }

      const ogStorageUrl = `${base}/storage/v1/object/public/${EPAPERS_BUCKET}/${getEditionOgPreviewStoragePath(
        resolvedDate,
        pageNumber
      )}`;
      const fullPreviewUrl = `${base}/storage/v1/object/public/${EPAPERS_BUCKET}/${getEditionPreviewStoragePath(
        resolvedDate,
        pageNumber
      )}`;

      const checkHead = async (targetUrl: string): Promise<boolean> => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2000);
        try {
          const headRes = await fetch(targetUrl, {
            method: "HEAD",
            next: { revalidate: 60 },
            signal: controller.signal,
          });
          return headRes.ok;
        } catch {
          return false;
        } finally {
          clearTimeout(timer);
        }
      };

      const [hasCroppedOg, hasFullPreview] = await Promise.all([
        checkHead(ogStorageUrl),
        checkHead(fullPreviewUrl),
      ]);

      if (hasCroppedOg) {
        resolvedOgPreviewUrl = ogStorageUrl;
      } else if (hasFullPreview) {
        resolvedOgPreviewUrl = fullPreviewUrl;
      }
    } catch {
      // Ignore metadata DB fallback failure
    }
  }

  const formattedDate = formatShortEnglishDate(resolvedDate);
  const title = `${formattedDate} - Page ${pageNumber} | दैनिक शोध कार्य`;
  const pageDescription = `Read today's Dainik Shodhkarya ePaper from ${formattedDate} (Page ${pageNumber}) online.`;
  const ogDescription = editionSummary?.trim()
    ? `Read today's Dainik Shodhkarya ePaper from ${formattedDate} for Page ${pageNumber} — ${editionSummary.trim()}`
    : `Read today's Dainik Shodhkarya ePaper from ${formattedDate} for Page ${pageNumber}`;
  const canonicalUrl = useRootCanonical
    ? CANONICAL_SITE_URL
    : getCanonicalReaderUrl(resolvedDate, pageNumber, safeEdition);

  const dbThumb = editionRecord?.thumbnail_url?.trim() || "";
  const isValidDbThumb =
    /^https:\/\//i.test(dbThumb) && !/\.(pdf|webp)(\?|$)/i.test(dbThumb);

  const ogImageUrl =
    resolvedOgPreviewUrl ||
    (isValidDbThumb ? dbThumb : `${CANONICAL_SITE_URL}/og-default.jpg`);
  const ogImageType = /\.png(\?|$)/i.test(ogImageUrl)
    ? "image/png"
    : "image/jpeg";

  return {
    title,
    description: pageDescription,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: useRootCanonical ? "website" : "article",
      locale: "mr_IN",
      siteName: "दैनिक शोध कार्य | Dainik Shodhkarya",
      url: canonicalUrl,
      title,
      description: ogDescription,
      images: [
        {
          url: ogImageUrl,
          secureUrl: ogImageUrl,
          type: ogImageType,
          width: 1200,
          height: 630,
          alt: "Dainik Shodhkarya ePaper",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: ogDescription,
      images: [ogImageUrl],
    },
  };
}
