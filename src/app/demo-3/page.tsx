"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sun,
  Moon,
  PanelLeft,
  PanelLeftClose,
  Share2,
  Download,
  X,
  Check,
} from "lucide-react";
import { AdSlot } from "@/components/AdSlot";
import {
  EDITION_DATES,
  EDITION_PAGES,
  PUBLICATION,
  triggerPageDownload,
} from "@/lib/edition";

const MIN_ZOOM = 50;
const MAX_ZOOM = 225;
const ZOOM_STEP = 25;

export default function Demo3InteractivePage() {
  const [selectedDate, setSelectedDate] = useState(EDITION_DATES[0].value);
  const [pageIndex, setPageIndex] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [isDark, setIsDark] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);

  const currentPage = EDITION_PAGES[pageIndex];
  const activeEdition =
    EDITION_DATES.find((d) => d.value === selectedDate) ?? EDITION_DATES[0];

  const goPrev = useCallback(() => {
    setPageIndex((i) => Math.max(0, i - 1));
  }, []);

  const goNext = useCallback(() => {
    setPageIndex((i) => Math.min(EDITION_PAGES.length - 1, i + 1));
  }, []);

  const zoomIn = useCallback(() => {
    setZoom((z) => Math.min(MAX_ZOOM, z + ZOOM_STEP));
  }, []);

  const zoomOut = useCallback(() => {
    setZoom((z) => Math.max(MIN_ZOOM, z - ZOOM_STEP));
  }, []);

  const resetZoom = useCallback(() => {
    setZoom(100);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLInputElement
      ) {
        return;
      }
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === "ArrowRight") goNext();
      if (e.key === "+" || e.key === "=") zoomIn();
      if (e.key === "-") zoomOut();
      if (e.key === "0") resetZoom();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goPrev, goNext, zoomIn, zoomOut, resetZoom]);

  const handleWhatsAppShare = () => {
    const currentUrl =
      typeof window !== "undefined" ? window.location.href : "";
    const message = `${PUBLICATION.name} (${activeEdition.shortLabel}) — Page ${currentPage.pageNumber}: "${currentPage.headline}"\n${currentUrl}`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
    setCopiedNotice(true);
    window.setTimeout(() => setCopiedNotice(false), 2000);
  };

  const adTheme = isDark ? "dark" : "light";

  const sidebarThumbnails = (
    <div className="flex h-full flex-col justify-between gap-6 p-4">
      <div>
        <div className="mb-3 flex items-center justify-between">
          <span
            className={`text-[11px] font-bold uppercase tracking-[0.16em] ${
              isDark ? "text-zinc-400" : "text-slate-500"
            }`}
          >
            Edition Pages ({EDITION_PAGES.length})
          </span>
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-mono ${
              isDark
                ? "bg-zinc-800 text-zinc-300"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {activeEdition.issueNumber}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-2">
          {EDITION_PAGES.map((page, idx) => {
            const active = idx === pageIndex;
            return (
              <button
                key={page.id}
                type="button"
                onClick={() => {
                  setPageIndex(idx);
                  setMobileDrawerOpen(false);
                }}
                className={`group rounded-xl border p-1.5 text-left transition ${
                  active
                    ? isDark
                      ? "border-sky-400 bg-sky-500/15 ring-2 ring-sky-400/25"
                      : "border-sky-600 bg-sky-50 ring-2 ring-sky-500/20"
                    : isDark
                      ? "border-zinc-800 bg-zinc-900/70 hover:border-zinc-700"
                      : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="aspect-[800/1140] overflow-hidden rounded-lg border border-black/10 bg-[#FCFBF7]">
                  <img
                    src={page.imageSrc}
                    alt={`Page ${page.pageNumber} thumbnail`}
                    className="h-full w-full object-cover object-top"
                  />
                </div>
                <div className="mt-1.5 px-0.5">
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className={isDark ? "text-sky-400" : "text-sky-700"}>
                      P{page.pageNumber}
                    </span>
                    <span
                      className={`truncate pl-1 font-normal ${
                        isDark ? "text-zinc-400" : "text-slate-500"
                      }`}
                    >
                      {page.section}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sidebar AdSlot (300x250) */}
      <div
        className={`border-t pt-4 ${
          isDark ? "border-zinc-800" : "border-slate-200"
        }`}
      >
        <AdSlot size="sidebar" theme={adTheme} />
      </div>
    </div>
  );

  return (
    <div
      className={`flex min-h-dvh flex-col transition-colors duration-200 lg:h-dvh lg:overflow-hidden ${
        isDark
          ? "bg-zinc-950 text-zinc-100"
          : "bg-slate-100 text-slate-900"
      }`}
    >
      {/* Interactive Reader Top App Bar */}
      <header
        className={`sticky top-0 z-30 border-b px-3 py-2.5 backdrop-blur-md sm:px-4 ${
          isDark
            ? "border-zinc-800 bg-zinc-900/95"
            : "border-slate-200 bg-white/95"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left: Sidebar Toggle + Brand + Date */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Desktop sidebar toggle */}
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
              className={`hidden h-9 w-9 items-center justify-center rounded-lg border transition lg:inline-flex ${
                isDark
                  ? "border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" />
              ) : (
                <PanelLeft className="h-4 w-4" />
              )}
            </button>

            {/* Mobile drawer toggle */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open pages sidebar"
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition lg:hidden ${
                isDark
                  ? "border-zinc-700 bg-zinc-800 text-zinc-200"
                  : "border-slate-200 bg-slate-50 text-slate-700"
              }`}
            >
              <PanelLeft className="h-4 w-4" />
            </button>

            <div className="min-w-0">
              <h1 className="truncate font-display text-base font-bold leading-tight sm:text-lg">
                {PUBLICATION.name}
              </h1>
              <div className="flex items-center gap-1.5">
                <label htmlFor="demo3-date" className="sr-only">
                  Edition date
                </label>
                <select
                  id="demo3-date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className={`bg-transparent text-[11px] font-medium focus:outline-none ${
                    isDark ? "text-zinc-400" : "text-slate-500"
                  }`}
                >
                  {EDITION_DATES.map((ed) => (
                    <option
                      key={ed.value}
                      value={ed.value}
                      className={isDark ? "bg-zinc-900 text-zinc-100" : ""}
                    >
                      {ed.shortLabel} · {ed.issueNumber}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Center: Prev / Page Counter / Next + Zoom Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Page Navigation */}
            <div
              className={`flex items-center rounded-lg border p-0.5 ${
                isDark
                  ? "border-zinc-700 bg-zinc-800/80"
                  : "border-slate-200 bg-slate-50"
              }`}
            >
              <button
                type="button"
                onClick={goPrev}
                disabled={pageIndex === 0}
                aria-label="Previous page"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md transition hover:bg-black/5 disabled:opacity-35 dark:hover:bg-white/10"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 text-xs font-semibold tabular-nums">
                Page {currentPage.pageNumber}{" "}
                <span className={isDark ? "text-zinc-400" : "text-slate-400"}>
                  / {EDITION_PAGES.length}
                </span>
              </span>
              <button
                type="button"
                onClick={goNext}
                disabled={pageIndex === EDITION_PAGES.length - 1}
                aria-label="Next page"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md transition hover:bg-black/5 disabled:opacity-35 dark:hover:bg-white/10"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Zoom In / Out / Reset */}
            <div
              className={`flex items-center rounded-lg border p-0.5 ${
                isDark
                  ? "border-zinc-700 bg-zinc-800/80"
                  : "border-slate-200 bg-slate-50"
              }`}
            >
              <button
                type="button"
                onClick={zoomOut}
                disabled={zoom <= MIN_ZOOM}
                aria-label="Zoom out"
                title="Zoom Out (-)"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md transition hover:bg-black/5 disabled:opacity-35"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="min-w-[3.1rem] text-center font-mono text-xs font-semibold tabular-nums">
                {zoom}%
              </span>
              <button
                type="button"
                onClick={zoomIn}
                disabled={zoom >= MAX_ZOOM}
                aria-label="Zoom in"
                title="Zoom In (+)"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md transition hover:bg-black/5 disabled:opacity-35"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={resetZoom}
                disabled={zoom === 100}
                aria-label="Reset zoom"
                title="Reset Zoom (0)"
                className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium transition hover:bg-black/5 disabled:opacity-35"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Reset</span>
              </button>
            </div>
          </div>

          {/* Right: Theme Toggle + Download + WhatsApp Share */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label={
                isDark ? "Switch to light reading mode" : "Switch to dark reading mode"
              }
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${
                isDark
                  ? "border-zinc-700 bg-zinc-800 text-amber-300 hover:bg-zinc-700"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {isDark ? (
                <>
                  <Sun className="h-4 w-4" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => triggerPageDownload(currentPage, selectedDate)}
              aria-label="Download current page"
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${
                isDark
                  ? "border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Download className="h-4 w-4" />
              <span className="hidden md:inline">Save</span>
            </button>

            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#25D366] px-3 text-xs font-bold text-zinc-950 shadow-sm transition hover:bg-[#22c35e]"
            >
              {copiedNotice ? (
                <>
                  <Check className="h-4 w-4" />
                  <span className="hidden sm:inline">Shared</span>
                </>
              ) : (
                <>
                  <Share2 className="h-4 w-4" />
                  <span>WhatsApp</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Top Leaderboard AdSlot Strip */}
      <div
        className={`border-b px-3 py-2.5 ${
          isDark
            ? "border-zinc-800 bg-zinc-900/60"
            : "border-slate-200 bg-white/80"
        }`}
      >
        <AdSlot size="leaderboard" theme={adTheme} />
      </div>

      {/* Main Split Reader Shell */}
      <div className="relative flex flex-1 lg:min-h-0">
        {/* Collapsible Desktop Left Sidebar */}
        {sidebarOpen && (
          <aside
            aria-label="Page thumbnails and sidebar ad"
            className={`hidden w-[334px] shrink-0 overflow-y-auto border-r lg:block ${
              isDark
                ? "border-zinc-800 bg-zinc-900/90"
                : "border-slate-200 bg-white"
            }`}
          >
            {sidebarThumbnails}
          </aside>
        )}

        {/* Mobile Slide-Over Drawer */}
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <aside
              aria-label="Mobile page thumbnails"
              className={`relative z-10 flex h-full w-[332px] max-w-[90vw] flex-col overflow-y-auto shadow-2xl ${
                isDark
                  ? "bg-zinc-900 text-zinc-100"
                  : "bg-white text-slate-900"
              }`}
            >
              <div
                className={`flex items-center justify-between border-b px-4 py-3 ${
                  isDark ? "border-zinc-800" : "border-slate-200"
                }`}
              >
                <span className="text-xs font-bold uppercase tracking-wider">
                  Pages &amp; Sponsors
                </span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close sidebar"
                  className="rounded-lg p-1 hover:bg-black/5"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {sidebarThumbnails}
            </aside>
          </div>
        )}

        {/* Reader Canvas */}
        <main
          className={`relative flex-1 overflow-auto p-4 pb-44 sm:p-6 md:pb-24 ${
            isDark ? "bg-black/95" : "bg-slate-200/75"
          }`}
        >
          {/* Current Section Pill */}
          <div className="mx-auto mb-3 flex max-w-3xl items-center justify-between text-xs">
            <span
              className={`rounded-full border px-3 py-1 font-semibold ${
                isDark
                  ? "border-zinc-800 bg-zinc-900 text-zinc-300"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              {currentPage.section} — {currentPage.title}
            </span>
            <span className={isDark ? "text-zinc-400" : "text-slate-600"}>
              Use ← / → keys or +/- to zoom
            </span>
          </div>

          {/* Zoomable Newspaper Sheet */}
          <div className="w-full">
            <div
              style={{
                width: `calc(min(760px, 100%) * ${zoom / 100})`,
              }}
              className={`mx-auto overflow-hidden rounded-sm border shadow-2xl transition-[width] duration-150 ${
                isDark
                  ? "border-zinc-700 bg-[#FCFBF7] shadow-black/80"
                  : "border-slate-300 bg-[#FCFBF7] shadow-slate-900/15"
              }`}
            >
              <img
                src={currentPage.imageSrc}
                alt={`${PUBLICATION.name} Page ${currentPage.pageNumber}: ${currentPage.headline}`}
                width={800}
                height={1140}
                className="block h-auto w-full select-none"
              />
            </div>
          </div>
        </main>
      </div>

      {/* Mobile Sticky Bottom AdSlot */}
      <AdSlot size="sticky-bottom" theme={adTheme} />
    </div>
  );
}
