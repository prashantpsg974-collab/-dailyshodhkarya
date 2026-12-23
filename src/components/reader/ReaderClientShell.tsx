"use client";

import React, { Suspense } from "react";
import dynamic from "next/dynamic";
import { ReaderErrorBoundary } from "@/components/reader/ReaderErrorBoundary";

function ReaderLoadingSkeleton() {
  return (
    <div className="flex min-h-screen flex-col bg-[#efeae1]">
      {/* Sticky Toolbar Skeleton */}
      <div className="border-b border-stone-300 bg-white px-4 py-3">
        <div className="mx-auto flex max-w-[1480px] items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-24 animate-pulse rounded-xl bg-stone-200" />
            <div className="hidden h-9 w-40 animate-pulse rounded-xl bg-stone-200 md:block" />
          </div>
          <div className="h-9 w-56 animate-pulse rounded-xl bg-stone-200" />
          <div className="flex items-center gap-2">
            <div className="h-9 w-32 animate-pulse rounded-xl bg-stone-200" />
            <div className="h-9 w-28 animate-pulse rounded-xl bg-stone-200" />
          </div>
        </div>
      </div>

      {/* Main Reader Skeleton */}
      <div className="mx-auto w-full max-w-[1480px] flex-1 space-y-5 px-4 py-5">
        <div className="h-24 w-full animate-pulse rounded-xl bg-white/80" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-stone-300 bg-[#e4ddd0] p-4 lg:col-span-8">
            <div className="mx-auto aspect-[2/3] max-w-[760px] animate-pulse rounded-lg bg-[#fbf8f3] p-6 shadow-md">
              <div className="h-8 w-2/3 rounded bg-stone-200" />
              <div className="mt-4 h-4 w-1/2 rounded bg-stone-200" />
              <div className="mt-6 grid grid-cols-3 gap-4">
                <div className="h-72 rounded bg-stone-200" />
                <div className="h-72 rounded bg-stone-200" />
                <div className="h-72 rounded bg-stone-200" />
              </div>
            </div>
          </div>
          <div className="hidden space-y-5 lg:col-span-4 lg:block">
            <div className="h-[420px] animate-pulse rounded-2xl bg-white" />
            <div className="h-[260px] animate-pulse rounded-2xl bg-white" />
          </div>
        </div>
      </div>
    </div>
  );
}

const EpaperViewer = dynamic(
  () => import("@/components/reader/EpaperViewer"),
  {
    ssr: false,
    loading: () => <ReaderLoadingSkeleton />,
  }
);

interface ReaderClientShellProps {
  initialDate?: string;
  initialPage?: number;
  initialEdition?: string;
}

export function ReaderClientShell({
  initialDate,
  initialPage,
  initialEdition,
}: ReaderClientShellProps) {
  return (
    <ReaderErrorBoundary>
      <Suspense fallback={<ReaderLoadingSkeleton />}>
        <EpaperViewer
          initialDate={initialDate}
          initialPage={initialPage}
          initialEdition={initialEdition}
        />
      </Suspense>
    </ReaderErrorBoundary>
  );
}
