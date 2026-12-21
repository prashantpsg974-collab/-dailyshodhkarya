"use client";

import React from "react";
import dynamic from "next/dynamic";
import type { EditionArticleRecord, EditionRecord } from "@/lib/supabase/config";

function MapperLoadingSkeleton() {
  return (
    <div className="min-h-screen bg-[#f6f4ef]">
      <div className="border-b border-stone-200 bg-white px-4 py-3">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="h-8 w-44 animate-pulse rounded-xl bg-stone-200" />
          <div className="h-8 w-40 animate-pulse rounded-xl bg-stone-200" />
        </div>
      </div>
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-stone-300 bg-[#e4ddd0] p-5 lg:col-span-8">
          <div className="mx-auto flex aspect-[2/3] max-w-[720px] items-center justify-center rounded-xl bg-[#fbf8f3] text-sm font-bold text-stone-600 shadow-sm">
            आर्टिकल मॅपर लोड होत आहे...
          </div>
        </div>
        <div className="h-80 animate-pulse rounded-2xl border border-stone-200 bg-white lg:col-span-4" />
      </div>
    </div>
  );
}

const ArticleMapperClient = dynamic(() => import("./ArticleMapperClient"), {
  ssr: false,
  loading: () => <MapperLoadingSkeleton />,
});

interface ArticleMapperDynamicProps {
  edition: EditionRecord;
  initialArticles: EditionArticleRecord[];
  initialError?: string | null;
}

export function ArticleMapperDynamic({
  edition,
  initialArticles,
  initialError,
}: ArticleMapperDynamicProps) {
  return (
    <ArticleMapperClient
      edition={edition}
      initialArticles={initialArticles}
      initialError={initialError}
    />
  );
}
