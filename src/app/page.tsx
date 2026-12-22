import type { Metadata } from "next";
import { HomeClient } from "@/components/HomeClient";
import {
  CANONICAL_SITE_HOST,
  CANONICAL_SITE_URL,
  formatShortEnglishDate,
  getTodayIsoIST,
} from "@/lib/epaper-data";
import {
  EDITION_READER_COLUMNS,
  EditionRecord,
  HOME_PREVIEW_AD_SLOT,
  NEWS_BRIEF_COLUMNS,
  NewsBriefRecord,
  SITE_AD_COLUMNS,
  SiteAdRecord,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  let latestDate = getTodayIsoIST();
  let latestSummary: string | null = null;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("editions")
        .select("publish_date, summary")
        .order("publish_date", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data?.publish_date) {
        latestDate = data.publish_date as string;
      }
      if (data?.summary) {
        latestSummary = data.summary as string;
      }
    } catch {
      // Fallback cleanly to today's date
    }
  }

  const formattedDate = formatShortEnglishDate(latestDate);
  const title = `Dainik Shodhkarya - ${formattedDate} - Page 1`;
  const description = latestSummary?.trim()
    ? `आजचा दैनिक शोध कार्य — ${latestSummary.trim()}`
    : "आजचा दैनिक शोध कार्य";
  const ogImageUrl = `${CANONICAL_SITE_URL}/api/og?date=${encodeURIComponent(
    latestDate
  )}&page=1`;

  return {
    title: "दैनिक शोध कार्य | ई-पेपर जालना — सत्याचा शोध... समाजाचा बोध...",
    description,
    alternates: {
      canonical: CANONICAL_SITE_URL,
    },
    openGraph: {
      type: "website",
      siteName: CANONICAL_SITE_HOST,
      url: CANONICAL_SITE_URL,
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

export default async function HomePage() {
  const todayDate = getTodayIsoIST();
  let latestEdition: EditionRecord | null = null;
  let uploadedDates: string[] = [];
  let newsBriefs: NewsBriefRecord[] = [];
  let homePreviewAd: SiteAdRecord | null = null;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();

      const [
        { data: latestRow },
        { data: allDateRows },
        { data: briefRows },
        { data: adRow },
      ] = await Promise.all([
        supabase
          .from("editions")
          .select(EDITION_READER_COLUMNS)
          .order("publish_date", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("editions")
          .select("publish_date")
          .order("publish_date", { ascending: false }),
        supabase
          .from("news_briefs")
          .select(NEWS_BRIEF_COLUMNS)
          .order("published_at", { ascending: false })
          .limit(10),
        supabase
          .from("site_ads")
          .select(SITE_AD_COLUMNS)
          .eq("slot", HOME_PREVIEW_AD_SLOT)
          .eq("is_active", true)
          .maybeSingle(),
      ]);

      latestEdition = (latestRow as EditionRecord | null) ?? null;
      uploadedDates = (
        (allDateRows as Array<{ publish_date: string }> | null) ?? []
      ).map((r) => r.publish_date);
      newsBriefs = (briefRows as NewsBriefRecord[] | null) ?? [];
      homePreviewAd = (adRow as SiteAdRecord | null) ?? null;
    } catch {
      latestEdition = null;
      uploadedDates = [];
      newsBriefs = [];
      homePreviewAd = null;
    }
  }

  return (
    <HomeClient
      todayDate={todayDate}
      latestEdition={latestEdition}
      uploadedDates={uploadedDates}
      newsBriefs={newsBriefs}
      homePreviewAd={homePreviewAd}
    />
  );
}
