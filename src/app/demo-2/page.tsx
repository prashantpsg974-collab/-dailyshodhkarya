"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Sparkles,
  Check,
  BookOpen,
} from "lucide-react";
import { AdSlot } from "@/components/AdSlot";
import {
  EDITION_DATES,
  EDITION_PAGES,
  PUBLICATION,
  triggerPageDownload,
} from "@/lib/edition";

export default function Demo2AnimatedPage() {
  const [selectedDate, setSelectedDate] = useState(EDITION_DATES[0].value);
  const [activeIndex, setActiveIndex] = useState(0);
  const [downloaded, setDownloaded] = useState(false);

  const activeEdition =
    EDITION_DATES.find((d) => d.value === selectedDate) ?? EDITION_DATES[0];
  const currentPage = EDITION_PAGES[activeIndex];

  const handleDownload = () => {
    triggerPageDownload(currentPage, selectedDate);
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 2000);
  };

  const handleSelectPage = (index: number) => {
    setActiveIndex(index);
  };

  return (
    <div className="relative min-h-screen overflow-x-clip bg-gradient-to-br from-slate-50 via-indigo-50/40 to-amber-50/40 text-slate-900 pb-28">
      {/* Subtle Ambient Background Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -top-32 left-1/4 h-96 w-96 rounded-full bg-indigo-200/35 blur-3xl" />
        <div className="absolute top-1/3 -right-24 h-80 w-80 rounded-full bg-amber-200/30 blur-3xl" />
      </div>

      {/* Animated Edition Header */}
      <motion.header
        initial={{ opacity: 0, y: -18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="mx-auto max-w-7xl px-4 pt-6 pb-4 sm:px-6 lg:px-8"
      >
        <div className="rounded-3xl border border-white/80 bg-white/70 p-5 shadow-lg shadow-slate-900/5 backdrop-blur-xl sm:p-7">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Animated Editorial Edition</span>
                <span className="h-1 w-1 rounded-full bg-indigo-400" />
                <span>{activeEdition.issueNumber}</span>
              </div>
              <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl">
                {PUBLICATION.name}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                {PUBLICATION.tagline} · {PUBLICATION.cityEdition}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <div className="rounded-2xl border border-slate-200/80 bg-white/80 px-3.5 py-2 backdrop-blur">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Pages
                </span>
                <span className="font-semibold text-slate-900">
                  4 Curated Broadsheets
                </span>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-white/80 px-3.5 py-2 backdrop-blur">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Weather
                </span>
                <span className="font-semibold text-slate-900">
                  {PUBLICATION.weather}
                </span>
              </div>
            </div>
          </div>
        </div>
      </motion.header>

      {/* Floating Sticky Date & Page Bar */}
      <div className="sticky top-3 z-30 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/90 bg-white/80 px-3.5 py-2.5 shadow-lg shadow-slate-900/5 backdrop-blur-xl sm:px-5"
        >
          <div className="flex items-center gap-2.5">
            <Calendar className="h-4 w-4 text-indigo-600" />
            <label htmlFor="demo2-date" className="sr-only">
              Select edition date
            </label>
            <select
              id="demo2-date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white/90 px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none"
            >
              {EDITION_DATES.map((ed) => (
                <option key={ed.value} value={ed.value}>
                  {ed.label}
                </option>
              ))}
            </select>
          </div>

          {/* Animated Page Tabs */}
          <div className="flex items-center gap-1 rounded-xl bg-slate-100/90 p-1">
            {EDITION_PAGES.map((page, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={page.id}
                  type="button"
                  onClick={() => handleSelectPage(idx)}
                  className={`relative rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors sm:px-3 ${
                    isSelected
                      ? "text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="demo2-sticky-page-pill"
                      transition={{ type: "spring", stiffness: 450, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-indigo-600 shadow-sm"
                    />
                  )}
                  <span className="relative z-10">P{page.pageNumber}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            {downloaded ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Download Page</span>
                <span className="sm:hidden">Save</span>
              </>
            )}
          </button>
        </motion.div>
      </div>

      {/* Main Bento Grid Reader */}
      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Primary Bento Reader Card with Smooth Page-Fade Transitions */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.15 }}
            className="lg:col-span-8"
          >
            <div className="overflow-hidden rounded-3xl border border-white/90 bg-white/75 p-4 shadow-xl shadow-slate-900/5 backdrop-blur-xl sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600">
                    Page {currentPage.pageNumber} of {EDITION_PAGES.length} ·{" "}
                    {currentPage.section}
                  </span>
                  <h2 className="mt-0.5 text-base font-bold text-slate-900 sm:text-lg">
                    {currentPage.title}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Previous page"
                    disabled={activeIndex === 0}
                    onClick={() => handleSelectPage(activeIndex - 1)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next page"
                    disabled={activeIndex === EDITION_PAGES.length - 1}
                    onClick={() => handleSelectPage(activeIndex + 1)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-[#FCFBF7] shadow-inner">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentPage.id}
                    initial={{ opacity: 0, scale: 0.985, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.985, y: -8 }}
                    transition={{ duration: 0.28, ease: "easeOut" }}
                  >
                    <img
                      src={currentPage.imageSrc}
                      alt={`${PUBLICATION.name} Page ${currentPage.pageNumber}`}
                      width={800}
                      height={1140}
                      className="block h-auto w-full select-none"
                    />
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </motion.section>

          {/* Right Bento Stack: Story Highlights + Page Picker + Sidebar Ad */}
          <aside className="flex flex-col gap-6 lg:col-span-4">
            {/* Animated Current Page Brief Bento Card */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.2 }}
              className="rounded-3xl border border-white/90 bg-white/75 p-5 shadow-lg shadow-slate-900/5 backdrop-blur-xl"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={`brief-${currentPage.id}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1 font-semibold text-indigo-600">
                      <BookOpen className="h-3.5 w-3.5" />
                      {currentPage.section}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {currentPage.readTime}
                    </span>
                  </div>
                  <h3 className="mt-2 font-serif text-xl font-bold leading-snug text-slate-950">
                    {currentPage.headline}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {currentPage.summary}
                  </p>
                  <ul className="mt-4 space-y-2 border-t border-slate-200/80 pt-3">
                    {currentPage.highlights.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-xs font-medium text-slate-700"
                      >
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              </AnimatePresence>
            </motion.div>

            {/* 2x2 Bento Page Thumbnails */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.25 }}
              className="rounded-3xl border border-white/90 bg-white/75 p-5 shadow-lg shadow-slate-900/5 backdrop-blur-xl"
            >
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
                Switch Broadsheet Page
              </p>
              <div className="grid grid-cols-2 gap-3">
                {EDITION_PAGES.map((page, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <motion.button
                      key={page.id}
                      type="button"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => handleSelectPage(idx)}
                      className={`group relative overflow-hidden rounded-2xl border p-2 text-left transition ${
                        isActive
                          ? "border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-500/20"
                          : "border-slate-200/90 bg-white/80 hover:border-slate-300"
                      }`}
                    >
                      <div className="aspect-[800/1140] overflow-hidden rounded-xl border border-slate-200 bg-[#FCFBF7]">
                        <img
                          src={page.imageSrc}
                          alt={`Thumbnail page ${page.pageNumber}`}
                          className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-[1.03]"
                        />
                      </div>
                      <div className="mt-2 px-0.5">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                          Page {page.pageNumber}
                        </span>
                        <span className="block truncate text-xs font-semibold text-slate-800">
                          {page.section}
                        </span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>

            {/* Bento Sidebar AdSlot */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.3 }}
              className="flex justify-center rounded-3xl border border-white/90 bg-white/65 p-4 shadow-lg shadow-slate-900/5 backdrop-blur-xl"
            >
              <AdSlot size="sidebar" theme="glass" />
            </motion.div>
          </aside>
        </div>

        {/* Animated Leaderboard AdSlot Between Sections */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.45 }}
          className="my-8 rounded-3xl border border-white/90 bg-white/60 p-4 shadow-sm backdrop-blur-md"
        >
          <AdSlot size="leaderboard" theme="glass" />
        </motion.section>

        {/* Bottom Bento Overview Strip */}
        <section aria-label="Full edition overview">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-[0.14em] text-slate-500">
              Edition Overview · Click to Jump
            </h3>
            <span className="text-xs text-slate-500">
              {activeEdition.shortLabel}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {EDITION_PAGES.map((page, idx) => (
              <motion.button
                key={`overview-${page.id}`}
                type="button"
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
                whileHover={{ y: -3 }}
                onClick={() => {
                  handleSelectPage(idx);
                  window.scrollTo({ top: 180, behavior: "smooth" });
                }}
                className={`flex flex-col justify-between rounded-2xl border p-4 text-left backdrop-blur-md transition ${
                  idx === activeIndex
                    ? "border-indigo-500 bg-indigo-50/80 shadow-md"
                    : "border-white/90 bg-white/75 shadow-sm hover:border-indigo-200"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                    <span>Page {page.pageNumber}</span>
                    <span>{page.readTime}</span>
                  </div>
                  <h4 className="mt-2 font-serif text-base font-bold text-slate-900">
                    {page.headline}
                  </h4>
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">
                    {page.summary}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700">
                  Open in reader <ChevronRight className="h-3.5 w-3.5" />
                </span>
              </motion.button>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
