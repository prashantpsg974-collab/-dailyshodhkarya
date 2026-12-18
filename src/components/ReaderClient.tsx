"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Flame,
  Home,
  Loader2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  EDITIONS,
  HeadlineSnippet,
  NEWSPAPER_INFO,
  TODAY_DATE,
  getEditionByDate,
  isDateAvailable,
  toMarathiDigits,
} from "@/lib/epaper-data";
import { downloadEditionAsPdf } from "@/lib/pdf-export";
import { AdSlot } from "@/components/AdSlot";

const MIN_ZOOM = 60;
const MAX_ZOOM = 200;
const ZOOM_STEP = 20;

export function ReaderClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const rawDate = searchParams.get("date") ?? TODAY_DATE;
  const activeDate = isDateAvailable(rawDate) ? rawDate : TODAY_DATE;
  const activeEditionId = searchParams.get("edition") ?? "main";
  const rawPage = Number(searchParams.get("page") ?? "1");
  const currentPage =
    Number.isFinite(rawPage) && rawPage >= 1 && rawPage <= 4 ? rawPage : 1;

  const [zoom, setZoom] = useState<number>(100);
  const [sidebarTab, setSidebarTab] = useState<"pages" | "mostRead">("pages");
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [toast, setToast] = useState<string>("");
  const [selectedStory, setSelectedStory] = useState<HeadlineSnippet | null>(null);
  const [direction, setDirection] = useState<number>(1);

  const edition = useMemo(
    () => getEditionByDate(activeDate, activeEditionId),
    [activeDate, activeEditionId]
  );

  const activePageData =
    edition.pages.find((p) => p.pageNumber === currentPage) ?? edition.pages[0];

  const updateRoute = useCallback(
    (nextDate: string, nextEdition: string, nextPage: number) => {
      router.replace(
        `/reader?date=${nextDate}&edition=${nextEdition}&page=${nextPage}`,
        { scroll: false }
      );
    },
    [router]
  );

  const goToPage = useCallback(
    (targetPage: number) => {
      if (targetPage < 1 || targetPage > edition.pages.length) return;
      setDirection(targetPage >= currentPage ? 1 : -1);
      updateRoute(activeDate, activeEditionId, targetPage);
    },
    [activeDate, activeEditionId, currentPage, edition.pages.length, updateRoute]
  );

  const handleZoomIn = () => setZoom((z) => Math.min(MAX_ZOOM, z + ZOOM_STEP));
  const handleZoomOut = () => setZoom((z) => Math.max(MIN_ZOOM, z - ZOOM_STEP));
  const handleZoomReset = () => setZoom(100);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (selectedStory) {
        if (e.key === "Escape") setSelectedStory(null);
        return;
      }
      if (e.key === "ArrowRight") {
        goToPage(currentPage + 1);
      } else if (e.key === "ArrowLeft") {
        goToPage(currentPage - 1);
      } else if (e.key === "+" || e.key === "=") {
        handleZoomIn();
      } else if (e.key === "-") {
        handleZoomOut();
      } else if (e.key === "0") {
        handleZoomReset();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentPage, goToPage, selectedStory]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const handleDownloadPdf = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      await downloadEditionAsPdf(
        edition.pages,
        `Dainik-Shodhkarya-${edition.date}.pdf`
      );
      showToast("संपूर्ण ४ पानांची PDF डाउनलोड झाली आहे!");
    } catch {
      window.print();
    } finally {
      setIsDownloading(false);
    }
  };

  const formattedCounter = `${String(currentPage).padStart(2, "0")} / ${String(
    edition.pages.length
  ).padStart(2, "0")}`;

  return (
    <div className="flex min-h-screen flex-col bg-[#efeae1]">
      {/* TOP STICKY TOOLBAR */}
      <header className="no-print sticky top-0 z-40 border-b border-stone-300 bg-white/95 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          {/* Left: Home link & Brand */}
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-800 transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 sm:text-sm"
            >
              <Home className="h-4 w-4" />
              <span>मुखपृष्ठ</span>
            </Link>

            <div className="hidden items-center gap-2 border-l border-stone-200 pl-3 md:flex">
              <img
                src={NEWSPAPER_INFO.logoUrl}
                alt={NEWSPAPER_INFO.name}
                className="h-8 w-auto object-contain"
              />
              <div>
                <p className="text-xs font-extrabold text-stone-900">
                  {edition.displayDate}
                </p>
                <p className="text-[11px] text-stone-500">{edition.editionLabel}</p>
              </div>
            </div>
          </div>

          {/* Center: Page Pill Buttons & Counter */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div
              className="flex items-center rounded-xl border border-stone-200 bg-stone-100 p-1"
              role="tablist"
              aria-label="पाने निवडा"
            >
              {edition.pages.map((p) => {
                const isActive = p.pageNumber === currentPage;
                return (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() => goToPage(p.pageNumber)}
                    title={p.title}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition cursor-pointer sm:px-3.5 ${
                      isActive
                        ? "bg-red-700 text-white shadow-xs"
                        : "text-stone-700 hover:bg-white hover:text-stone-900"
                    }`}
                  >
                    {p.code}
                  </button>
                );
              })}
            </div>

            <span
              className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 font-mono text-xs font-bold text-stone-800"
              aria-label="सध्याचे पान"
            >
              {formattedCounter}
            </span>
          </div>

          {/* Right: Zoom Controls + Download PDF */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="flex items-center rounded-xl border border-stone-200 bg-stone-50 p-0.5">
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoom <= MIN_ZOOM}
                title="झूम कमी करा"
                aria-label="झूम कमी करा"
                className="rounded-lg p-1.5 text-stone-700 hover:bg-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="min-w-[42px] text-center text-xs font-bold text-stone-800">
                {zoom}%
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoom >= MAX_ZOOM}
                title="झूम वाढवा"
                aria-label="झूम वाढवा"
                className="rounded-lg p-1.5 text-stone-700 hover:bg-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleZoomReset}
                title="झूम रीसेट करा"
                aria-label="झूम रीसेट करा"
                className="rounded-lg border-l border-stone-200 px-2 py-1.5 text-xs font-bold text-stone-600 hover:bg-white hover:text-stone-900 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isDownloading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-red-700 disabled:opacity-60 cursor-pointer sm:px-4"
            >
              {isDownloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">PDF डाउनलोड</span>
              <span className="sm:hidden">PDF</span>
            </button>
          </div>
        </div>

        {/* Secondary Date & Edition Quick Switcher Bar */}
        <div className="border-t border-stone-100 bg-stone-50/90">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-xs sm:px-5">
            <div className="flex items-center gap-2 font-semibold text-stone-700">
              <FileText className="h-3.5 w-3.5 text-red-700" />
              <span>{activePageData.title}</span>
              <span className="hidden text-stone-400 sm:inline">•</span>
              <span className="hidden text-stone-500 sm:inline">
                {activePageData.subtitle}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="आवृत्ती बदला"
                value={activeEditionId}
                onChange={(e) =>
                  updateRoute(activeDate, e.target.value, currentPage)
                }
                className="rounded-md border border-stone-200 bg-white px-2 py-1 text-xs font-semibold text-stone-800 outline-none focus:border-red-600"
              >
                {EDITIONS.map((ed) => (
                  <option key={ed.id} value={ed.id}>
                    {ed.label}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1 rounded-md border border-stone-200 bg-white px-2 py-0.5">
                <Calendar className="h-3.5 w-3.5 text-red-700" />
                <input
                  aria-label="तारीख बदला"
                  type="date"
                  min="2026-01-01"
                  max={TODAY_DATE}
                  value={activeDate}
                  onChange={(e) => {
                    if (e.target.value) {
                      updateRoute(e.target.value, activeEditionId, 1);
                    }
                  }}
                  className="text-xs font-semibold text-stone-800 outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="no-print fixed right-4 top-28 z-50 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-bold text-white shadow-lg"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* MAIN CONTENT */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-3 py-4 sm:px-5 sm:py-6">
        {/* TOP LEADERBOARD AD */}
        <div className="no-print">
          <AdSlot variant="leaderboard" slotLabel="जाहिरात" />
        </div>

        {/* READER + SIDEBAR GRID */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* MAIN READER CANVAS (8 Columns on Desktop) */}
          <section className="relative rounded-2xl border border-stone-300 bg-[#e6dfd3] p-3 shadow-inner lg:col-span-8 sm:p-5">
            {/* Canvas Top Action Strip (Mobile & Desktop Prev/Next) */}
            <div className="no-print mb-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage <= 1}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-800 shadow-xs transition hover:border-red-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>मागील पान</span>
              </button>

              <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-stone-700 shadow-2xs">
                पान {toMarathiDigits(currentPage)} / {toMarathiDigits(edition.pages.length)}
              </span>

              <button
                type="button"
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage >= edition.pages.length}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-800 shadow-xs transition hover:border-red-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <span>पुढील पान</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Zoomable Broadsheet Viewport */}
            <div className="relative">
              <button
                type="button"
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage <= 1}
                aria-label="मागील पान"
                title="मागील पान"
                className="no-print absolute left-3 top-1/2 z-20 hidden -translate-y-1/2 items-center justify-center rounded-full border border-stone-300 bg-white/90 p-2.5 text-stone-800 shadow-md backdrop-blur-xs transition hover:bg-red-700 hover:text-white disabled:pointer-events-none disabled:opacity-30 md:flex cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage >= edition.pages.length}
                aria-label="पुढील पान"
                title="पुढील पान"
                className="no-print absolute right-3 top-1/2 z-20 hidden -translate-y-1/2 items-center justify-center rounded-full border border-stone-300 bg-white/90 p-2.5 text-stone-800 shadow-md backdrop-blur-xs transition hover:bg-red-700 hover:text-white disabled:pointer-events-none disabled:opacity-30 md:flex cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>

              <div className="relative overflow-auto rounded-xl border border-stone-300 bg-[#dcd4c6] p-2 sm:p-4 max-h-[82vh]">
              <div className="flex min-h-[420px] items-start justify-center">
                <AnimatePresence mode="wait" custom={direction}>
                  <motion.div
                    key={`${activeDate}-${currentPage}`}
                    custom={direction}
                    initial={{ opacity: 0, x: direction > 0 ? 24 : -24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: direction > 0 ? -24 : 24 }}
                    transition={{ duration: 0.22 }}
                    style={{
                      width: `${zoom}%`,
                      minWidth: zoom > 100 ? `${zoom}%` : undefined,
                    }}
                    className="mx-auto max-w-[900px] origin-top overflow-hidden rounded-lg bg-[#fbf8f3] shadow-xl ring-1 ring-stone-300 transition-[width] duration-200"
                  >
                    {/* Date & Edition Ribbon above SVG when viewing past/sub-editions */}
                    <div className="flex items-center justify-between border-b border-stone-300 bg-stone-100 px-3 py-1.5 text-[11px] font-bold text-stone-700">
                      <span>
                        {NEWSPAPER_INFO.name} • {edition.editionLabel}
                      </span>
                      <span>
                        {edition.displayDate} | पान {toMarathiDigits(currentPage)}
                      </span>
                    </div>

                    <img
                      src={activePageData.imageUrl}
                      alt={`${edition.displayDate} ${activePageData.title}`}
                      className="block h-auto w-full select-none"
                      draggable={false}
                    />
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
            </div>

            {/* Bottom Page Stepper */}
            <div className="no-print mt-3 flex items-center justify-between text-xs text-stone-600">
              <span>कीबोर्ड शॉर्टकट: ← → (पाने बदला), + / - (झूम)</span>
              <span>{edition.issueNumber} वा अंक</span>
            </div>
          </section>

          {/* SIDEBAR / BOTTOM PANEL (4 Columns on Desktop) */}
          <aside className="no-print space-y-5 lg:col-span-4">
            {/* Tabbed Panel: Pages & Most Read */}
            <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
              <div className="grid grid-cols-2 border-b border-stone-200 bg-stone-50 p-1.5 gap-1">
                <button
                  type="button"
                  onClick={() => setSidebarTab("pages")}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition cursor-pointer ${
                    sidebarTab === "pages"
                      ? "bg-white text-red-700 shadow-xs ring-1 ring-stone-200"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <BookOpen className="h-4 w-4" />
                  <span>पाने (Pages)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarTab("mostRead")}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition cursor-pointer ${
                    sidebarTab === "mostRead"
                      ? "bg-white text-red-700 shadow-xs ring-1 ring-stone-200"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <Flame className="h-4 w-4" />
                  <span>सर्वाधिक वाचलेल्या</span>
                </button>
              </div>

              <div className="p-4">
                {sidebarTab === "pages" ? (
                  <div className="grid grid-cols-2 gap-3">
                    {edition.pages.map((page) => {
                      const isActive = page.pageNumber === currentPage;
                      return (
                        <button
                          key={page.code}
                          type="button"
                          onClick={() => goToPage(page.pageNumber)}
                          className={`group overflow-hidden rounded-xl border text-left transition cursor-pointer ${
                            isActive
                              ? "border-red-600 ring-2 ring-red-200 bg-red-50/40"
                              : "border-stone-200 bg-stone-50/50 hover:border-red-300"
                          }`}
                        >
                          <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#fbf8f3]">
                            <img
                              src={page.imageUrl}
                              alt={page.title}
                              className="h-full w-full object-cover object-top transition duration-200 group-hover:scale-105"
                            />
                            <span
                              className={`absolute left-2 top-2 rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                                isActive
                                  ? "bg-red-700 text-white"
                                  : "bg-stone-900/85 text-white"
                              }`}
                            >
                              {page.code}
                            </span>
                          </div>
                          <div className="p-2">
                            <p className="truncate text-xs font-bold text-stone-900">
                              {page.title}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-[11px] font-semibold text-stone-500">
                      या अंकातील ६ प्रमुख बातम्या — संपूर्ण बातमी वाचण्यासाठी क्लिक करा
                    </p>
                    {edition.mostRead.map((item, idx) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-stone-200 bg-stone-50/60 p-3 transition hover:border-red-300 hover:bg-red-50/30"
                      >
                        <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
                          <span className="text-red-700">
                            {toMarathiDigits(idx + 1)}. {item.category}
                          </span>
                          <span className="text-stone-500">
                            पान {toMarathiDigits(item.pageNumber)} • {item.views}
                          </span>
                        </div>
                        <h3 className="text-xs font-extrabold leading-snug text-stone-900">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-[11px] leading-relaxed text-stone-600">
                          {item.snippet}
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedStory(item)}
                            className="rounded-md bg-stone-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700 cursor-pointer"
                          >
                            बातमी वाचा
                          </button>
                          <button
                            type="button"
                            onClick={() => goToPage(item.pageNumber)}
                            className="rounded-md border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-700 hover:border-red-400 hover:text-red-700 cursor-pointer"
                          >
                            पान {toMarathiDigits(item.pageNumber)} वर जा
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* SIDEBAR AD SLOT */}
            <AdSlot variant="sidebar" slotLabel="जाहिरात" />
          </aside>
        </div>
      </main>

      {/* ARTICLE TEXT MODAL (for comfortable reading of Most Read stories) */}
      <AnimatePresence>
        {selectedStory && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedStory(null)}
            className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
            >
              <div className="mb-3 flex items-start justify-between gap-3 border-b border-stone-200 pb-3">
                <div>
                  <span className="inline-block rounded-md bg-red-100 px-2.5 py-0.5 text-xs font-extrabold text-red-800">
                    {selectedStory.category} • पान {toMarathiDigits(selectedStory.pageNumber)}
                  </span>
                  <h2 className="mt-2 font-serif text-xl font-extrabold leading-snug text-stone-900">
                    {selectedStory.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStory(null)}
                  aria-label="बंद करा"
                  className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <p className="text-sm leading-relaxed text-stone-700">
                {selectedStory.fullText}
              </p>

              <div className="mt-5 flex items-center justify-between border-t border-stone-100 pt-4">
                <span className="text-xs font-semibold text-stone-500">
                  {edition.displayDate} • {NEWSPAPER_INFO.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    goToPage(selectedStory.pageNumber);
                    setSelectedStory(null);
                  }}
                  className="rounded-lg bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-800 cursor-pointer"
                >
                  मूळ पान {toMarathiDigits(selectedStory.pageNumber)} पहा
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
