"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import {
  MARATHI_MONTHS,
  MARATHI_WEEKDAYS_SHORT,
  formatIsoDate,
  getTodayIsoIST,
  isDateAvailable,
  parseIsoDate,
  toMarathiDigits,
} from "@/lib/epaper-data";

interface CalendarArchiveProps {
  selectedDate: string;
  selectedEdition: string;
  todayDate?: string;
  uploadedDates?: string[];
  onSelectDate?: (date: string) => void;
}

export function CalendarArchive({
  selectedDate,
  selectedEdition,
  todayDate,
  uploadedDates = [],
  onSelectDate,
}: CalendarArchiveProps) {
  const router = useRouter();
  const effectiveToday = todayDate || getTodayIsoIST();
  const maxDateObj = parseIsoDate(
    uploadedDates[0] && uploadedDates[0] > effectiveToday
      ? uploadedDates[0]
      : effectiveToday
  );
  const maxYear = maxDateObj.getFullYear();
  const maxMonth = maxDateObj.getMonth();

  const initialDate = parseIsoDate(selectedDate || effectiveToday);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth()); // 0-indexed

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay(); // 0 = Sun
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const maxIso =
      uploadedDates[0] && uploadedDates[0] > effectiveToday
        ? uploadedDates[0]
        : effectiveToday;

    const cells: Array<{ day: number | null; iso: string | null; available: boolean }> = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push({ day: null, iso: null, available: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = formatIsoDate(new Date(viewYear, viewMonth, d));
      cells.push({
        day: d,
        iso,
        available: isDateAvailable(iso, maxIso, uploadedDates),
      });
    }
    return cells;
  }, [viewYear, viewMonth, effectiveToday, uploadedDates]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      if (viewYear > 2026) {
        setViewYear((y) => y - 1);
        setViewMonth(11);
      }
      return;
    }
    setViewMonth((m) => m - 1);
  };

  const handleNextMonth = () => {
    if (viewYear > maxYear || (viewYear === maxYear && viewMonth >= maxMonth)) {
      return;
    }
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleDateClick = (iso: string) => {
    if (onSelectDate) {
      onSelectDate(iso);
    }
    router.push(`/reader?date=${iso}&edition=${selectedEdition}&page=1`);
  };

  const canGoPrev = !(viewYear === 2026 && viewMonth === 0);
  const canGoNext = viewYear < maxYear || (viewYear === maxYear && viewMonth < maxMonth);

  return (
    <section
      id="archive"
      className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-700">
            <CalendarIcon className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-stone-900">
              मासिक अंक संग्रह (कॅलेंडर)
            </h2>
            <p className="text-xs text-stone-500">
              कोणत्याही मागील तारखेवर क्लिक करून त्या दिवसाचा ई-पेपर वाचा
            </p>
          </div>
        </div>

        {/* Month Selector */}
        <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-2 py-1">
          <button
            type="button"
            onClick={handlePrevMonth}
            disabled={!canGoPrev}
            aria-label="मागील महिना"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-700 transition hover:bg-white hover:shadow-xs disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[130px] text-center text-sm font-bold text-stone-800">
            {MARATHI_MONTHS[viewMonth]} {toMarathiDigits(viewYear)}
          </span>
          <button
            type="button"
            onClick={handleNextMonth}
            disabled={!canGoNext}
            aria-label="पुढील महिना"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-700 transition hover:bg-white hover:shadow-xs disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Weekday Headings */}
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {MARATHI_WEEKDAYS_SHORT.map((day, idx) => (
          <div
            key={day}
            className={`py-2 text-xs font-bold ${
              idx === 0 ? "text-red-600" : "text-stone-500"
            }`}
          >
            {day}
          </div>
        ))}

        {/* Day Cells */}
        {calendarDays.map((cell, idx) => {
          if (!cell.day || !cell.iso) {
            return <div key={`empty-${idx}`} className="h-11 rounded-lg" />;
          }

          const isToday = cell.iso === effectiveToday;
          const isSelected = cell.iso === selectedDate;

          return (
            <button
              key={cell.iso}
              type="button"
              disabled={!cell.available}
              onClick={() => cell.available && handleDateClick(cell.iso!)}
              title={
                cell.available
                  ? `${toMarathiDigits(cell.day)} ${MARATHI_MONTHS[viewMonth]} चा अंक वाचा`
                  : "या तारखेचा अंक अद्याप उपलब्ध नाही"
              }
              className={`group relative flex h-11 flex-col items-center justify-center rounded-xl text-sm font-bold transition ${
                !cell.available
                  ? "cursor-not-allowed bg-stone-50 text-stone-300"
                  : isSelected
                    ? "bg-red-700 text-white shadow-sm ring-2 ring-red-200 cursor-pointer"
                    : isToday
                      ? "border border-red-300 bg-red-50 text-red-800 hover:bg-red-700 hover:text-white cursor-pointer"
                      : "border border-stone-100 bg-stone-50/70 text-stone-800 hover:border-red-300 hover:bg-red-50 hover:text-red-700 cursor-pointer"
              }`}
            >
              <span>{toMarathiDigits(cell.day)}</span>
              {cell.available && (
                <span
                  className={`mt-0.5 h-1 w-1 rounded-full ${
                    isSelected
                      ? "bg-white"
                      : isToday
                        ? "bg-red-600 group-hover:bg-white"
                        : "bg-emerald-500"
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 text-xs text-stone-500">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>उपलब्ध अंक</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-red-700" />
            <span>आजचा अंक</span>
          </span>
        </div>
        <span className="inline-flex items-center gap-1 font-medium text-red-700">
          <span>तारखेवर क्लिक करताच रीडर उघडेल</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </span>
      </div>
    </section>
  );
}
