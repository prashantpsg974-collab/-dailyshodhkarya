import type { Metadata } from "next";
import { ReaderClientShell } from "@/components/reader/ReaderClientShell";
import {
  CANONICAL_SITE_HOST,
  CANONICAL_SITE_URL,
  formatShortEnglishDate,
  getCanonicalReaderUrl,
  getTodayIsoIST,
} from "@/lib/epaper-data";
import {
  EDITION_READER_COLUMNS,
  EditionRecord,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface ReaderPageProps {
  searchParams: Promise<{
    date?: string;
    edition?: string;
    page?: string;
  }>;
}

export async function generateMetadata({
  searchParams,
}: ReaderPageProps): Promise<Metadata> {
  const params = await searchParams;
  const rawDate = params.date;
  const rawEdition = params.edition || "main";
  const rawPage = Number(params.page ?? "1");
  const pageNumber =
    Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  let resolvedDate =
    rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : getTodayIsoIST();
  let editionSummary: string | null = null;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data } =
        rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
          ? await supabase
              .from("editions")
              .select(EDITION_READER_COLUMNS)
              .eq("publish_date", rawDate)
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
    } catch {
      // Ignore metadata DB fallback failure
    }
  }

  const formattedDate = formatShortEnglishDate(resolvedDate);
  const title = `Dainik Shodhkarya - ${formattedDate} - Page ${pageNumber}`;
  const description = editionSummary?.trim()
    ? `आजचा दैनिक शोध कार्य — ${editionSummary.trim()}`
    : "आजचा दैनिक शोध कार्य";
  const canonicalUrl = getCanonicalReaderUrl(resolvedDate, pageNumber, rawEdition);
  const ogImageUrl = `${CANONICAL_SITE_URL}/api/og?date=${encodeURIComponent(
    resolvedDate
  )}&page=${pageNumber}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "article",
      siteName: CANONICAL_SITE_HOST,
      url: canonicalUrl,
      title,
      description,
      images: [
        {
          url: ogImageUrl,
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

export default function ReaderPage() {
  return <ReaderClientShell />;
}
