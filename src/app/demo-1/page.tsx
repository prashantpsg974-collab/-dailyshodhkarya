"use client";

import React, { useState } from "react";
import { Calendar, Download, Printer, Check, ArrowUp } from "lucide-react";
import { AdSlot } from "@/components/AdSlot";
import {
  EDITION_DATES,
  EDITION_PAGES,
  PUBLICATION,
  triggerPageDownload,
} from "@/lib/edition";

export default function Demo1ClassicPage() {
  const [selectedDate, setSelectedDate] = useState(EDITION_DATES[0].value);
  const [downloadedPage, setDownloadedPage] = useState<number | null>(null);

  const activeEdition =
    EDITION_DATES.find((d) => d.value === selectedDate) ?? EDITION_DATES[0];

  const handleDownload = (pageIndex = 0) => {
    const page = EDITION_PAGES[pageIndex];
    triggerPageDownload(page, selectedDate);
    setDownloadedPage(page.pageNumber);
    window.setTimeout(() => setDownloadedPage(null), 2200);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F5] text-stone-900 pb-44 md:pb-28">
      {/* Classic Broadsheet Header */}
      <header className="border-b border-stone-300 bg-white">
        <div className="mx-auto max-w-5xl px-4 pt-4 pb-5 sm:px-6">
          {/* Top Dateline Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-300 pb-2.5 text-[11px] font-medium uppercase tracking-[0.14em] text-stone-600">
            <span>
              {activeEdition.volume} · {activeEdition.issueNumber}
            </span>
            <span className="hidden sm:inline">{PUBLICATION.cityEdition}</span>
            <span>{PUBLICATION.weather}</span>
          </div>

          {/* Masthead */}
          <div className="py-5 text-center sm:py-6">
            <h1 className="font-display text-4xl font-bold tracking-tight text-stone-950 sm:text-6xl">
              {PUBLICATION.name}
            </h1>
            <p className="mt-1.5 text-[11px] font-medium uppercase tracking-[0.26em] text-stone-500">
              {PUBLICATION.tagline}
            </p>
          </div>

          {/* Double Broadsheet Rule + Controls Bar */}
          <div className="border-t-4 border-b border-stone-900 py-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {/* Today's Date & Quick Issue Info */}
              <div className="flex items-center gap-2 text-sm font-serif text-stone-800">
                <Calendar className="h-4 w-4 shrink-0 text-stone-600" />
                <span className="font-semibold">{activeEdition.label}</span>
              </div>

              {/* Date Picker Dropdown + Download Action */}
              <div className="flex flex-wrap items-center gap-2.5">
                <label htmlFor="demo1-date-picker" className="sr-only">
                  Select Edition Date
                </label>
                <select
                  id="demo1-date-picker"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="h-9 rounded-none border border-stone-400 bg-white px-3 text-xs font-medium text-stone-900 focus:border-stone-900 focus:outline-none"
                >
                  {EDITION_DATES.map((ed) => (
                    <option key={ed.value} value={ed.value}>
                      {ed.shortLabel} ({ed.issueNumber})
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => handleDownload(0)}
                  className="inline-flex h-9 items-center gap-1.5 border border-stone-900 bg-stone-900 px-3.5 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-stone-800 active:bg-stone-950"
                >
                  {downloadedPage === 1 ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Downloaded</span>
                    </>
                  ) : (
                    <>
                      <Download className="h-3.5 w-3.5" />
                      <span>Download Edition</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="hidden h-9 items-center gap-1.5 border border-stone-400 bg-white px-3 text-xs font-semibold uppercase tracking-wider text-stone-800 transition-colors hover:border-stone-900 hover:bg-stone-50 sm:inline-flex"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print</span>
                </button>
              </div>
            </div>
          </div>

          {/* Section Jump Links */}
          <nav
            aria-label="Edition pages"
            className="mt-3 flex items-center gap-2 overflow-x-auto pb-1 text-xs"
          >
            <span className="shrink-0 font-semibold uppercase tracking-wider text-stone-500">
              Jump to:
            </span>
            {EDITION_PAGES.map((page) => (
              <a
                key={page.id}
                href={`#${page.id}`}
                className="shrink-0 border border-stone-300 bg-stone-50 px-2.5 py-1 font-medium text-stone-800 transition-colors hover:border-stone-900 hover:bg-white"
              >
                Page {page.pageNumber} · {page.section}
              </a>
            ))}
          </nav>
        </div>
      </header>

      {/* Top Leaderboard AdSlot */}
      <section className="mx-auto max-w-5xl px-4 pt-6 pb-2 sm:px-6">
        <AdSlot size="leaderboard" theme="light" />
      </section>

      {/* Main Vertical Broadsheet Page Reader */}
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <div className="space-y-10">
          {EDITION_PAGES.map((page) => (
            <article
              key={page.id}
              id={page.id}
              className="scroll-mt-6 border border-stone-300 bg-white p-3 shadow-sm sm:p-5"
            >
              {/* Page Folio Header */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-2.5">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-red-800">
                    Page {page.pageNumber} of {EDITION_PAGES.length} ·{" "}
                    {page.section}
                  </span>
                  <h2 className="mt-0.5 font-serif text-lg font-bold text-stone-950 sm:text-xl">
                    {page.headline}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownload(page.pageNumber - 1)}
                  className="inline-flex items-center gap-1.5 border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-800 transition-colors hover:border-stone-900 hover:bg-white"
                >
                  {downloadedPage === page.pageNumber ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-700" />
                      <span>Saved</span>
                    </>
                  ) : (
                    <>
                      <Download className="h-3 w-3" />
                      <span>Save Page {page.pageNumber}</span>
                    </>
                  )}
                </button>
              </div>

              {/* Crisp Broadsheet Page Sheet */}
              <div className="overflow-hidden border border-stone-200 bg-[#FCFBF7]">
                <img
                  src={page.imageSrc}
                  alt={`${PUBLICATION.name} - Page ${page.pageNumber}: ${page.title}`}
                  width={800}
                  height={1140}
                  className="block h-auto w-full select-none"
                />
              </div>

              {/* Classic Caption Footer */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                <span>
                  {activeEdition.shortLabel} · {page.title}
                </span>
                <a
                  href="#top"
                  onClick={(e) => {
                    e.preventDefault();
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="inline-flex items-center gap-1 font-medium text-stone-700 hover:text-stone-950"
                >
                  <ArrowUp className="h-3 w-3" />
                  <span>Back to top</span>
                </a>
              </div>
            </article>
          ))}
        </div>
      </main>

      {/* Mobile Sticky Bottom AdSlot */}
      <AdSlot size="sticky-bottom" theme="light" />
    </div>
  );
}
