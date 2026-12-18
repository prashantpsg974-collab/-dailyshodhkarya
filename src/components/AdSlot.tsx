"use client";

import React from "react";
import { Info } from "lucide-react";

export type AdSlotSize = "leaderboard" | "sidebar" | "sticky-bottom";

interface AdSlotProps {
  size: AdSlotSize;
  theme?: "light" | "dark" | "glass";
  className?: string;
}

const AD_CONFIG: Record<
  AdSlotSize,
  {
    dimensionsLabel: string;
    slotTitle: string;
    sponsorLine: string;
    ctaLabel: string;
  }
> = {
  leaderboard: {
    dimensionsLabel: "728 × 90",
    slotTitle: "Google AdSense • Leaderboard",
    sponsorLine: "High-visibility header placement above the daily edition",
    ctaLabel: "Sponsored",
  },
  sidebar: {
    dimensionsLabel: "300 × 250",
    slotTitle: "Google AdSense • Medium Rectangle",
    sponsorLine: "Persistent desktop & drawer unit alongside active pages",
    ctaLabel: "Learn More",
  },
  "sticky-bottom": {
    dimensionsLabel: "320 × 50",
    slotTitle: "AdSense Mobile Anchor",
    sponsorLine: "Sticky mobile monetization banner",
    ctaLabel: "Open",
  },
};

export function AdSlot({
  size,
  theme = "light",
  className = "",
}: AdSlotProps) {
  const config = AD_CONFIG[size];

  const surfaceClasses =
    theme === "dark"
      ? "bg-zinc-900/95 border-zinc-700/80 text-zinc-200"
      : theme === "glass"
        ? "bg-white/75 backdrop-blur-md border-slate-200/90 text-slate-800 shadow-sm"
        : "bg-stone-100/90 border-stone-300 text-stone-800";

  const mutedClasses =
    theme === "dark"
      ? "text-zinc-400"
      : theme === "glass"
        ? "text-slate-500"
        : "text-stone-500";

  const badgeClasses =
    theme === "dark"
      ? "bg-zinc-800 text-zinc-300 border-zinc-700"
      : theme === "glass"
        ? "bg-slate-100 text-slate-700 border-slate-200"
        : "bg-white text-stone-700 border-stone-300";

  if (size === "sticky-bottom") {
    return (
      <aside
        aria-label="Mobile sticky advertisement"
        className={`md:hidden fixed bottom-0 inset-x-0 z-40 border-t px-2 pt-1 pb-1.5 shadow-lg ${
          theme === "dark"
            ? "bg-zinc-950/95 border-zinc-800 text-zinc-200"
            : "bg-white/95 border-stone-300 text-stone-800"
        } backdrop-blur-md ${className}`}
      >
        <div className="mx-auto flex flex-col items-center">
          <div className="flex w-[320px] max-w-full items-center justify-between px-0.5 pb-0.5">
            <span
              className={`text-[9px] font-semibold uppercase tracking-[0.14em] ${mutedClasses}`}
            >
              Advertisement
            </span>
            <span className={`text-[9px] font-mono ${mutedClasses}`}>
              {config.dimensionsLabel}
            </span>
          </div>
          <div
            className={`flex h-[50px] w-[320px] max-w-full items-center justify-between rounded border border-dashed px-3 ${surfaceClasses}`}
          >
            <div className="min-w-0 pr-2">
              <p className="truncate text-[11px] font-semibold leading-tight">
                {config.slotTitle}
              </p>
              <p className={`truncate text-[10px] ${mutedClasses}`}>
                {config.sponsorLine}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span
                className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${badgeClasses}`}
              >
                {config.ctaLabel}
              </span>
              <Info className={`h-3 w-3 ${mutedClasses}`} aria-hidden="true" />
            </div>
          </div>
        </div>
      </aside>
    );
  }

  if (size === "sidebar") {
    return (
      <aside
        aria-label="Sidebar advertisement"
        className={`flex flex-col items-center ${className}`}
      >
        <div className="mb-1 flex w-[300px] max-w-full items-center justify-between px-0.5">
          <span
            className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${mutedClasses}`}
          >
            Advertisement
          </span>
          <span className={`text-[10px] font-mono ${mutedClasses}`}>
            {config.dimensionsLabel}
          </span>
        </div>
        <div
          className={`relative flex h-[250px] w-[300px] max-w-full flex-col justify-between rounded-lg border border-dashed p-4 ${surfaceClasses}`}
        >
          <div className="flex items-start justify-between gap-2">
            <span
              className={`rounded border px-2 py-0.5 text-[10px] font-medium ${badgeClasses}`}
            >
              AdSense Display
            </span>
            <span
              className={`inline-flex items-center gap-1 text-[10px] ${mutedClasses}`}
              title="AdChoices Placeholder"
            >
              AdChoices
              <Info className="h-3 w-3 text-sky-600" aria-hidden="true" />
            </span>
          </div>

          <div className="my-auto text-center">
            <div
              className={`mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full border text-xs font-bold ${badgeClasses}`}
            >
              Ad
            </div>
            <p className="text-sm font-semibold">{config.slotTitle}</p>
            <p className={`mt-1 text-xs leading-relaxed ${mutedClasses}`}>
              {config.sponsorLine}
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-current/10 pt-2.5 text-[11px]">
            <span className={`font-mono ${mutedClasses}`}>
              IAB {config.dimensionsLabel}
            </span>
            <span
              className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                theme === "dark"
                  ? "bg-sky-500/20 text-sky-300"
                  : "bg-sky-600 text-white"
              }`}
            >
              {config.ctaLabel}
            </span>
          </div>
        </div>
      </aside>
    );
  }

  // Leaderboard: 728x90 on desktop (md+), responsive 320x90/100 on small mobile screens
  return (
    <aside
      aria-label="Leaderboard advertisement"
      className={`flex w-full flex-col items-center ${className}`}
    >
      <div className="mb-1 flex w-full max-w-[320px] items-center justify-between px-0.5 sm:max-w-[468px] md:w-[728px] md:max-w-full">
        <span
          className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${mutedClasses}`}
        >
          Advertisement
        </span>
        <span className={`text-[10px] font-mono ${mutedClasses}`}>
          <span className="md:hidden">320 × 90 Mobile</span>
          <span className="hidden md:inline">{config.dimensionsLabel}</span>
        </span>
      </div>
      <div
        className={`flex h-[90px] w-full max-w-[320px] items-center justify-between rounded-md border border-dashed px-3 sm:max-w-[468px] sm:px-5 md:h-[90px] md:w-[728px] md:max-w-full ${surfaceClasses}`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded border text-xs font-bold ${badgeClasses}`}
          >
            Ad
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-xs font-semibold sm:text-sm">
                {config.slotTitle}
              </p>
              <span
                className={`hidden rounded border px-1.5 py-0.5 font-mono text-[10px] sm:inline-block ${badgeClasses}`}
              >
                {config.dimensionsLabel}
              </span>
            </div>
            <p className={`truncate text-[11px] sm:text-xs ${mutedClasses}`}>
              {config.sponsorLine}
            </p>
          </div>
        </div>

        <div className="ml-3 flex shrink-0 items-center gap-2">
          <span
            className={`rounded border px-2.5 py-1 text-[11px] font-semibold ${badgeClasses}`}
          >
            {config.ctaLabel}
          </span>
          <Info
            className={`hidden h-3.5 w-3.5 sm:block ${mutedClasses}`}
            aria-hidden="true"
          />
        </div>
      </div>
    </aside>
  );
}
