import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { EditionRecord, isSupabaseConfigured } from "@/lib/supabase/config";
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

  const { data: editions } = await supabase
    .from("editions")
    .select("*")
    .order("publish_date", { ascending: false });

  return (
    <AdminDashboard
      userEmail={user.email ?? ""}
      initialEditions={(editions as EditionRecord[] | null) ?? []}
    />
  );
}
