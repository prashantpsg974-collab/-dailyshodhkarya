import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AlertTriangle, ArrowLeft } from "lucide-react";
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

  let editionRow: EditionRecord | null = null;
  let articleRows: EditionArticleRecord[] = [];
  let editionFetchError: string | null = null;
  let articlesFetchError: string | null = null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      redirect("/admin/login");
    }

    const { data: edData, error: edError } = await supabase
      .from("editions")
      .select(EDITION_ADMIN_COLUMNS)
      .eq("id", editionId)
      .maybeSingle();

    if (edError) {
      editionFetchError = edError.message;
    } else {
      editionRow = (edData as EditionRecord | null) ?? null;
    }

    if (editionRow) {
      try {
        const { data: artData, error: artError } = await supabase
          .from("edition_articles")
          .select(EDITION_ARTICLE_COLUMNS)
          .eq("edition_id", editionId)
          .order("page_number", { ascending: true })
          .order("created_at", { ascending: true });

        if (artError) {
          articlesFetchError = artError.message;
        } else if (Array.isArray(artData)) {
          articleRows = artData as EditionArticleRecord[];
        }
      } catch (err) {
        articlesFetchError =
          err instanceof Error
            ? err.message
            : "बातम्यांचे हॉटस्पॉट्स लोड करताना त्रुटी आली.";
      }
    }
  } catch (err) {
    // Re-throw Next.js redirect/notFound control-flow errors
    if (
      err &&
      typeof err === "object" &&
      "digest" in err &&
      typeof (err as { digest?: string }).digest === "string" &&
      ((err as { digest: string }).digest.startsWith("NEXT_REDIRECT") ||
        (err as { digest: string }).digest.startsWith("NEXT_HTTP_ERROR_FALLBACK"))
    ) {
      throw err;
    }
    editionFetchError =
      err instanceof Error ? err.message : "अंक डेटा लोड करताना त्रुटी आली.";
  }

  if (editionFetchError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f4ef] px-4 py-10">
        <div className="w-full max-w-lg rounded-2xl border border-red-200 bg-white p-6 text-center shadow-md sm:p-8">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-700">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-xl font-extrabold text-stone-900">
            अंक लोड करता आला नाही
          </h1>
          <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
            {editionFetchError}
          </p>
          <div className="mt-5">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-red-700"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>अ‍ॅडमिनवर परत जा (Back to /admin)</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!editionRow) {
    notFound();
  }

  return (
    <ArticleMapperDynamic
      edition={editionRow}
      initialArticles={articleRows}
      initialError={articlesFetchError}
    />
  );
}
