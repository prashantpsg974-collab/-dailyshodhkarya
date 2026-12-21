"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  FileText,
  Layers,
  MapPin,
  Newspaper,
  Sparkles,
} from "lucide-react";
import {
  EDITIONS,
  formatMarathiDate,
  getEditionByDate,
  getTodayIsoIST,
  toMarathiDigits,
} from "@/lib/epaper-data";
import type {
  EditionRecord,
  NewsBriefRecord,
  SiteAdRecord,
} from "@/lib/supabase/config";
import { SiteHeader } from "@/components/SiteHeader";
import { AdSlot } from "@/components/AdSlot";
import { EditionCalendar } from "@/components/EditionCalendar";
import { DailyBriefs } from "@/components/DailyBriefs";
import { GamesWidget } from "@/components/GamesWidget";
import { AboutSection } from "@/components/AboutSection";
import { SiteFooter } from "@/components/SiteFooter";

interface HomeClientProps {
  todayDate?: string;
  latestEdition?: EditionRecord | null;
  uploadedDates?: string[];
  newsBriefs?: NewsBriefRecord[];
  homePreviewAd?: SiteAdRecord | null;
}

export function HomeClient({
  todayDate,
  latestEdition = null,
  uploadedDates = [],
  newsBriefs = [],
  homePreviewAd = null,
}: HomeClientProps) {
  const effectiveToday = todayDate || getTodayIsoIST();
  const effectiveLatestDate = latestEdition?.publish_date ?? effectiveToday;
  const maxSelectableDate =
    effectiveLatestDate > effectiveToday ? effectiveLatestDate : effectiveToday;

  const [selectedDate, setSelectedDate] = useState<string>(effectiveLatestDate);
  const [selectedEdition, setSelectedEdition] = useState<string>("main");
  const [gamesModalOpen, setGamesModalOpen] = useState(false);
  const [adImageError, setAdImageError] = useState(false);

  const showHomeAd = Boolean(
    homePreviewAd &&
      homePreviewAd.is_active &&
      homePreviewAd.image_url &&
      !adImageError
  );

  const activeEdition = useMemo(
    () => getEditionByDate(selectedDate, selectedEdition, maxSelectableDate),
    [selectedDate, selectedEdition, maxSelectableDate]
  );

  const latestFormatted = useMemo(
    () => formatMarathiDate(effectiveLatestDate),
    [effectiveLatestDate]
  );
  const readerUrl = `/reader?date=${activeEdition.date}&edition=${activeEdition.editionId}&page=1`;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader
        onOpenGames={() => setGamesModalOpen(true)}
        activeDate={effectiveLatestDate}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-6 sm:py-8">
        {/* HERO SECTION */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* Left Hero Card: "Read Today's Edition Instantly" */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-7 sm:p-8"
          >
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
                <Sparkles className="h-3.5 w-3.5" />
                <span>आजचा अंक • {latestFormatted.full}</span>
              </div>

              <h1 className="mt-4 font-serif text-3xl font-extrabold leading-tight text-stone-900 sm:text-4xl">
                आजचा अंक त्वरित वाचा
              </h1>
              <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-stone-600 sm:text-base">
                दैनिक शोध कार्यच्या डिजिटल ई-पेपर आवृत्तीत जालना शहर, जिल्हा, संपादकीय आणि राज्यभरातील ताज्या घडामोडी एका क्लिकवर वाचा.
              </p>

              {/* Edition & Date Selectors */}
              <div className="mt-6 grid grid-cols-1 gap-4 rounded-xl border border-stone-200 bg-stone-50/80 p-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edition-select"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-700"
                  >
                    <MapPin className="h-3.5 w-3.5 text-red-700" />
                    <span>आवृत्ती निवडा (Edition)</span>
                  </label>
                  <select
                    id="edition-select"
                    value={selectedEdition}
                    onChange={(e) => setSelectedEdition(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm font-semibold text-stone-900 outline-none focus:border-red-600 focus:ring-2 focus:ring-red-100"
                  >
                    {EDITIONS.map((ed) => (
                      <option key={ed.id} value={ed.id}>
                        {ed.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="date-select"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-700"
                  >
                    <Calendar className="h-3.5 w-3.5 text-red-700" />
                    <span>तारीख निवडा (Date)</span>
                  </label>
                  <input
                    id="date-select"
                    type="date"
                    min="2026-01-01"
                    max={maxSelectableDate}
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value || effectiveLatestDate)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-900 outline-none focus:border-red-600 focus:ring-2 focus:ring-red-100"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href={readerUrl}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-700 px-6 py-3.5 text-sm font-extrabold text-white shadow-md shadow-red-700/20 transition hover:bg-red-800 sm:flex-none"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>आत्ता वाचा (Read Now)</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#archive"
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-3.5 text-sm font-bold text-stone-800 transition hover:border-stone-400 hover:bg-stone-50 sm:flex-none"
                >
                  <Calendar className="h-4 w-4 text-red-700" />
                  <span>जुने अंक पहा</span>
                </a>
              </div>
            </div>

            {/* Edition Quick Meta Strip */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-4 text-xs text-stone-500">
              <span>
                निवडलेला अंक:{" "}
                <strong className="text-stone-800">{activeEdition.displayDate}</strong>
              </span>
              <span>
                {activeEdition.volume} • अंक क्र. {activeEdition.issueNumber} •{" "}
                <strong className="text-red-700">
                  {toMarathiDigits(activeEdition.pages.length)} पाने
                </strong>
              </span>
            </div>
          </motion.div>

          {/* Right Hero Card: Latest Edition Card */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08 }}
            className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-sm lg:col-span-5"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Newspaper className="h-4 w-4 text-red-700" />
                <h2 className="text-base font-extrabold text-stone-900">
                  ताजा अंक पूर्वावलोकन
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-stone-900 px-2.5 py-1 text-[11px] font-bold text-white">
                <Layers className="h-3 w-3 text-red-400" />
                <span>४ पाने (4 Pages)</span>
              </span>
            </div>

            {/* Page 1 Broadsheet Preview OR Active Home Ad Banner */}
            {showHomeAd && homePreviewAd ? (
              <div className="flex flex-col gap-2 rounded-xl border border-stone-200 bg-[#fbf8f3] p-3 shadow-inner">
                <div className="flex items-center justify-between px-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                  <span>जाहिरात • SPONSORED</span>
                  <span>{activeEdition.displayDate}</span>
                </div>
                {homePreviewAd.link_url && /^https?:\/\//i.test(homePreviewAd.link_url) ? (
                  <a
                    href={homePreviewAd.link_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block w-full rounded-lg transition hover:opacity-95"
                  >
                    <img
                      src={homePreviewAd.image_url}
                      alt={homePreviewAd.title || "Advertisement"}
                      onError={() => setAdImageError(true)}
                      className="block w-full h-auto max-h-[520px] object-contain rounded-lg"
                    />
                  </a>
                ) : (
                  <img
                    src={homePreviewAd.image_url}
                    alt={homePreviewAd.title || "Advertisement"}
                    onError={() => setAdImageError(true)}
                    className="block w-full h-auto max-h-[520px] object-contain rounded-lg"
                  />
                )}
              </div>
            ) : (
              <Link
                href={readerUrl}
                className="group relative block overflow-hidden rounded-xl border border-stone-200 bg-[#fbf8f3] shadow-inner"
              >
                <div className="aspect-[900/1080] max-h-[340px] w-full overflow-hidden">
                  <img
                    src={activeEdition.pages[0].imageUrl}
                    alt={`${activeEdition.displayDate} पान १`}
                    className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 py-3 text-white">
                  <div>
                    <span className="block text-[11px] font-semibold text-red-300">
                      {activeEdition.editionLabel}
                    </span>
                    <span className="text-xs font-bold">{activeEdition.displayDate}</span>
                  </div>
                  <span className="rounded-lg bg-white/95 px-2.5 py-1 text-[11px] font-extrabold text-stone-900">
                    पान १ पहा
                  </span>
                </div>
              </Link>
            )}

            <div className="mt-4">
              <Link
                href={readerUrl}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-3 text-sm font-bold text-white transition hover:bg-red-700"
              >
                <FileText className="h-4 w-4" />
                <span>संपूर्ण ई-पेपर वाचा (Open Full Reader)</span>
              </Link>
            </div>
          </motion.div>
        </section>

        {/* ADVERTISEMENT SLOT BELOW HERO */}
        <AdSlot variant="leaderboard" slotLabel="प्रायोजित जाहिरात" />

        {/* MAIN CONTENT GRID: CALENDAR ARCHIVE + HIGHLIGHTS + SIDEBAR */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 8 Columns: Automatic Archive Calendar + Daily Briefs */}
          <div className="space-y-6 lg:col-span-8">
            <EditionCalendar
              availableDates={uploadedDates}
              selectedDate={selectedDate}
              editionId={selectedEdition}
              onDateSelect={(d) => setSelectedDate(d)}
            />

            <DailyBriefs briefs={newsBriefs} latestEdition={latestEdition} />
          </div>

          {/* Right 4 Columns Sidebar: AdSlot + Games Widget */}
          <div className="space-y-6 lg:col-span-4">
            <AdSlot variant="sidebar" slotLabel="जाहिरात" />
            <GamesWidget
              modalOpen={gamesModalOpen}
              onOpenModal={() => setGamesModalOpen(true)}
              onCloseModal={() => setGamesModalOpen(false)}
            />
          </div>
        </section>

        {/* ABOUT US SECTION */}
        <AboutSection />
      </main>

      <SiteFooter latestDate={effectiveLatestDate} />
    </div>
  );
}
