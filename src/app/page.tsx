import { HomeClient } from "@/components/HomeClient";
import { getTodayIsoIST } from "@/lib/epaper-data";
import {
  EDITION_READER_COLUMNS,
  EditionRecord,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function HomePage() {
  const todayDate = getTodayIsoIST();
  let latestEdition: EditionRecord | null = null;
  let uploadedDates: string[] = [];

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();

      const [{ data: latestRow }, { data: recentRows }] = await Promise.all([
        supabase
          .from("editions")
          .select(EDITION_READER_COLUMNS)
          .order("publish_date", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("editions")
          .select("publish_date")
          .order("publish_date", { ascending: false })
          .limit(62),
      ]);

      latestEdition = (latestRow as EditionRecord | null) ?? null;
      uploadedDates = ((recentRows as Array<{ publish_date: string }> | null) ?? []).map(
        (r) => r.publish_date
      );
    } catch {
      latestEdition = null;
      uploadedDates = [];
    }
  }

  return (
    <HomeClient
      todayDate={todayDate}
      latestEdition={latestEdition}
      uploadedDates={uploadedDates}
    />
  );
}
