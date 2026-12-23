import type { Metadata } from "next";
import { HomeClient } from "@/components/HomeClient";
import { buildEditionMetadata } from "@/lib/edition-metadata";
import { getTodayIsoIST } from "@/lib/epaper-data";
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
  return buildEditionMetadata({ useRootCanonical: true });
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
