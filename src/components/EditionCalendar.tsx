"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import {
  MARATHI_MONTHS,
  MARATHI_WEEKDAYS_SHORT,
  formatIsoDate,
  getTodayIsoIST,
  parseIsoDate,
  toMarathiDigits,
} from "@/lib/epaper-data";

interface EditionCalendarProps {
  /** Dates present in public.editions (YYYY-MM-DD). If omitted, fetched dynamically from /api/editions/dates */
  availableDates?: string[];
  /** Currently active/selected date (highlighted on /reader and /) */
  selectedDate?: string;
  /** Optional edition query parameter to preserve when navigating */
  editionId?: string;
  /** Optional callback after selecting a date (e.g. close drawer) */
  onDateSelect?: (date: string) => void;
  /** Compact layout for sidebars/drawers */
  compact?: boolean;
}

export function EditionCalendar({
  availableDates,
  selectedDate,
  editionId = "main",
  onDateSelect,
  compact = false,
}: EditionCalendarProps) {
  const router = useRouter();
  const [fetchedDates, setFetchedDates] = useState<string[] | null>(null);
  const [monthOverride, setMonthOverride] = useState<{
    anchor: string;
    year: number;
    month: number;
  } | null>(null);

  // Uncached client fetch when mounted without pre-fetched dates (e.g. inside /reader drawer)
  useEffect(() => {
    if (availableDates) return;
    let cancelled = false;

    fetch("/api/editions/dates", { cache: "no-store" })
      .then((res) => res.json())
      .then((json: { dates?: string[] }) => {
        if (cancelled) return;
        setFetchedDates(Array.isArray(json.dates) ? json.dates : []);
      })
      .catch(() => {
        if (!cancelled) setFetchedDates([]);
      });

    return () => {
      cancelled = true;
    };
  }, [availableDates]);

  const isLoading = !availableDates && fetchedDates === null;
  const effectiveDates = useMemo(
    () => availableDates ?? fetchedDates ?? [],
    [availableDates, fetchedDates]
  );
  const availableSet = useMemo(() => new Set(effectiveDates), [effectiveDates]);

  const anchorIso = selectedDate || effectiveDates[0] || getTodayIsoIST();
  const anchorDateObj = useMemo(() => parseIsoDate(anchorIso), [anchorIso]);

  const viewYear =
    monthOverride && monthOverride.anchor === anchorIso
      ? monthOverride.year
      : anchorDateObj.getFullYear();
  const viewMonth =
    monthOverride && monthOverride.anchor === anchorIso
      ? monthOverride.month
      : anchorDateObj.getMonth();

  const todayIso = useMemo(() => getTodayIsoIST(), []);
  const maxDateObj = useMemo(() => {
    const latest = effectiveDates[0];
    const maxIso = latest && latest > todayIso ? latest : todayIso;
    return parseIsoDate(maxIso);
  }, [effectiveDates, todayIso]);

  const maxYear = maxDateObj.getFullYear();
  const maxMonth = maxDateObj.getMonth();

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{
      day: number | null;
      iso: string | null;
      hasEdition: boolean;
    }> = [];

    for (let i = 0; i < startWeekday; i++) {
      cells.push({ day: null, iso: null, hasEdition: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = formatIsoDate(new Date(viewYear, viewMonth, d));
      cells.push({
        day: d,
        iso,
        hasEdition: availableSet.has(iso),
      });
    }
    return cells;
  }, [viewYear, viewMonth, availableSet]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      if (viewYear > 2024) {
        setMonthOverride({ anchor: anchorIso, year: viewYear - 1, month: 11 });
      }
      return;
    }
    setMonthOverride({
      anchor: anchorIso,
      year: viewYear,
      month: viewMonth - 1,
    });
  };

  const handleNextMonth = () => {
    if (viewYear > maxYear || (viewYear === maxYear && viewMonth >= maxMonth)) {
      return;
    }
    if (viewMonth === 11) {
      setMonthOverride({ anchor: anchorIso, year: viewYear + 1, month: 0 });
    } else {
      setMonthOverride({
        anchor: anchorIso,
        year: viewYear,
        month: viewMonth + 1,
      });
    }
  };

  const handleDateClick = (iso: string) => {
    onDateSelect?.(iso);
    const query =
      editionId && editionId !== "main"
        ? `/reader?date=${iso}&edition=${editionId}&page=1`
        : `/reader?date=${iso}`;
    router.push(query);
  };

  const canGoPrev = !(viewYear === 2024 && viewMonth === 0);
  const canGoNext =
    viewYear < maxYear || (viewYear === maxYear && viewMonth < maxMonth);

  return (
    <section
      id="archive"
      className={`rounded-2xl border border-stone-200 bg-white shadow-sm ${
        compact ? "p-4" : "p-5 sm:p-6"
      }`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-700">
            <CalendarIcon className="h-5 w-5" />
          </div>
          <div>
            <h2
              className={`font-extrabold text-stone-900 ${
                compact ? "text-sm" : "text-lg"
              }`}
            >
              मासिक अंक संग्रह (Archive Calendar)
            </h2>
            <p className="text-[11px] text-stone-500">
              हिरवा बिंदू असलेल्या तारखेवर क्लिक करून त्या दिवसाचा अंक वाचा
            </p>
          </div>
        </div>

        {/* Month Navigation */}
        <div className="flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2 py-1">
          <button
            type="button"
            onClick={handlePrevMonth}
            disabled={!canGoPrev}
            aria-label="मागील महिना (Previous Month)"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-700 transition hover:bg-white disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[118px] text-center text-xs font-bold text-stone-800 sm:text-sm">
            {MARATHI_MONTHS[viewMonth]} {toMarathiDigits(viewYear)}
          </span>
          <button
            type="button"
            onClick={handleNextMonth}
            disabled={!canGoNext}
            aria-label="पुढील महिना (Next Month)"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-700 transition hover:bg-white disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Weekday Header */}
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {MARATHI_WEEKDAYS_SHORT.map((day, idx) => (
          <div
            key={day}
            className={`py-1.5 text-[11px] font-bold ${
              idx === 0 ? "text-red-600" : "text-stone-500"
            }`}
          >
            {day}
          </div>
        ))}

        {isLoading
          ? Array.from({ length: 35 }, (_, idx) => (
              <div
                key={`skel-${idx}`}
                className="h-10 rounded-lg bg-stone-100"
              />
            ))
          : calendarCells.map((cell, idx) => {
              if (!cell.day || !cell.iso) {
                return <div key={`empty-${idx}`} className="h-10 rounded-lg" />;
              }

              const isSelected = cell.iso === selectedDate;
              const isAvailable = cell.hasEdition;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={!isAvailable}
                  onClick={() => isAvailable && handleDateClick(cell.iso!)}
                  title={
                    isAvailable
                      ? `${cell.iso} चा अंक वाचा`
                      : `${cell.iso} — अंक उपलब्ध नाही`
                  }
                  className={`relative flex h-10 flex-col items-center justify-center rounded-xl text-xs font-bold transition sm:h-11 sm:text-sm ${
                    !isAvailable
                      ? "cursor-not-allowed bg-stone-50 text-stone-300"
                      : isSelected
                        ? "bg-red-700 text-white shadow-sm ring-2 ring-red-200 cursor-pointer"
                        : "border border-emerald-200 bg-emerald-50/70 text-stone-900 hover:border-red-400 hover:bg-red-50 hover:text-red-800 cursor-pointer"
                  }`}
                >
                  <span>{toMarathiDigits(cell.day)}</span>
                  {isAvailable && (
                    <span
                      className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                        isSelected ? "bg-white" : "bg-emerald-600"
                      }`}
                    />
                  )}
                </button>
              );
            })}
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 text-[11px] text-stone-500">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            <span>उपलब्ध अंक ({toMarathiDigits(effectiveDates.length)})</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-red-700" />
            <span>निवडलेला अंक</span>
          </span>
        </div>
        {effectiveDates.length === 0 && !isLoading && (
          <span className="font-medium text-stone-400">
            अद्याप कोणताही PDF अंक अपलोड केलेला नाही
          </span>
        )}
      </div>
    </section>
  );
}
