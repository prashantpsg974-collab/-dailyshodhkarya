"use client";

import React from "react";
import dynamic from "next/dynamic";
import type { EditionArticleRecord, EditionRecord } from "@/lib/supabase/config";

const ArticleMapperClient = dynamic(() => import("./ArticleMapperClient"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f4ef] text-sm font-bold text-stone-700">
      आर्टिकल मॅपर लोड होत आहे...
    </div>
  ),
});

interface ArticleMapperDynamicProps {
  edition: EditionRecord;
  initialArticles: EditionArticleRecord[];
}

export function ArticleMapperDynamic({
  edition,
  initialArticles,
}: ArticleMapperDynamicProps) {
  return (
    <ArticleMapperClient
      edition={edition}
      initialArticles={initialArticles}
    />
  );
}
