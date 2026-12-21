import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  EDITIONS_PAGE_SIZE,
  EDITION_ADMIN_COLUMNS,
  EditionRecord,
  HOME_PREVIEW_AD_SLOT,
  NEWS_BRIEF_COLUMNS,
  NewsBriefRecord,
  SITE_AD_COLUMNS,
  SiteAdRecord,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!isSupabaseConfigured()) {
    redirect("/admin/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/admin/login");
  }

  // Fetch PAGE_SIZE + 1 editions, latest 20 news_briefs, and current home_preview ad
  const [{ data: rows }, { data: briefRows }, { data: homeAdRow }] =
    await Promise.all([
      supabase
        .from("editions")
        .select(EDITION_ADMIN_COLUMNS)
        .order("publish_date", { ascending: false })
        .limit(EDITIONS_PAGE_SIZE + 1),
      supabase
        .from("news_briefs")
        .select(NEWS_BRIEF_COLUMNS)
        .order("published_at", { ascending: false })
        .limit(20),
      supabase
        .from("site_ads")
        .select(SITE_AD_COLUMNS)
        .eq("slot", HOME_PREVIEW_AD_SLOT)
        .maybeSingle(),
    ]);

  const allRows = (rows as EditionRecord[] | null) ?? [];
  const hasMore = allRows.length > EDITIONS_PAGE_SIZE;
  const initialEditions = hasMore
    ? allRows.slice(0, EDITIONS_PAGE_SIZE)
    : allRows;

  return (
    <AdminDashboard
      userEmail={user.email ?? ""}
      initialEditions={initialEditions}
      initialHasMore={hasMore}
      initialBriefs={(briefRows as NewsBriefRecord[] | null) ?? []}
      initialHomeAd={(homeAdRow as SiteAdRecord | null) ?? null}
    />
  );
}
