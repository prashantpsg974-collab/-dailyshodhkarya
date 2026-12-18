import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  EDITIONS_PAGE_SIZE,
  EDITION_ADMIN_COLUMNS,
  EditionRecord,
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

  // Fetch PAGE_SIZE + 1 rows using covering index (publish_date DESC) to detect hasMore without COUNT(*)
  const { data: rows } = await supabase
    .from("editions")
    .select(EDITION_ADMIN_COLUMNS)
    .order("publish_date", { ascending: false })
    .limit(EDITIONS_PAGE_SIZE + 1);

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
    />
  );
}
