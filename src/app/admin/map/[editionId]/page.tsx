import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  EDITION_ADMIN_COLUMNS,
  EDITION_ARTICLE_COLUMNS,
  EditionArticleRecord,
  EditionRecord,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { ArticleMapperDynamic } from "@/components/admin/ArticleMapperDynamic";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ editionId: string }>;
}

export default async function AdminMapEditionPage({ params }: PageProps) {
  if (!isSupabaseConfigured()) {
    redirect("/admin/login");
  }

  const { editionId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/admin/login");
  }

  const [{ data: editionRow }, { data: articleRows }] = await Promise.all([
    supabase
      .from("editions")
      .select(EDITION_ADMIN_COLUMNS)
      .eq("id", editionId)
      .maybeSingle(),
    supabase
      .from("edition_articles")
      .select(EDITION_ARTICLE_COLUMNS)
      .eq("edition_id", editionId)
      .order("page_number", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  if (!editionRow) {
    notFound();
  }

  return (
    <ArticleMapperDynamic
      edition={editionRow as EditionRecord}
      initialArticles={(articleRows as EditionArticleRecord[] | null) ?? []}
    />
  );
}
