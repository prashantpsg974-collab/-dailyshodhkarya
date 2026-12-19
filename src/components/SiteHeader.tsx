"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Menu, X, BookOpen, Calendar, Gamepad2, Home, Info } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import {
  NEWSPAPER_INFO,
  formatMarathiDate,
  getTodayIsoIST,
} from "@/lib/epaper-data";

interface SiteHeaderProps {
  onOpenGames?: () => void;
  activeDate?: string;
}

export function SiteHeader({ onOpenGames, activeDate }: SiteHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const displayIso = activeDate || getTodayIsoIST();
  const todayFormatted = formatMarathiDate(displayIso);

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 bg-white/95 backdrop-blur-md shadow-xs">
      {/* Top Breaking / Info Strip */}
      <div className="bg-stone-900 text-stone-100">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-1.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-red-500 animate-pulse" />
            <span className="font-medium text-stone-200">{todayFormatted.full}</span>
            <span className="hidden text-stone-500 sm:inline">|</span>
            <span className="hidden text-stone-300 sm:inline">
              संपादक: {NEWSPAPER_INFO.editor}
            </span>
          </div>
          <div className="flex items-center gap-3 text-stone-300">
            <a href={`tel:${NEWSPAPER_INFO.phones[0]}`} className="hover:text-white transition">
              मो. {NEWSPAPER_INFO.phonesDisplay[0]}
            </a>
            <span className="hidden sm:inline text-stone-600">|</span>
            <a
              href={`mailto:${NEWSPAPER_INFO.email}`}
              className="hidden sm:inline hover:text-white transition"
            >
              {NEWSPAPER_INFO.email}
            </a>
          </div>
        </div>
      </div>

      {/* Main Nav Bar */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="overflow-hidden rounded-lg border border-stone-200 bg-white p-1 shadow-xs transition group-hover:border-red-300">
            <img
              src={NEWSPAPER_INFO.logoUrl}
              alt={NEWSPAPER_INFO.name}
              className="h-11 w-auto object-contain sm:h-12"
            />
          </div>
          <div className="hidden sm:block">
            <span className="block text-xs font-bold tracking-wide text-red-700">
              ई-पेपर आवृत्ती • जालना
            </span>
            <span className="block text-[11px] text-stone-500">
              {NEWSPAPER_INFO.tagline}
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1" aria-label="मुख्य नेव्हिगेशन">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold text-stone-800 transition hover:bg-red-50 hover:text-red-700"
          >
            <Home className="h-4 w-4" />
            <span>मुखपृष्ठ</span>
          </Link>
          <a
            href="#archive"
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold text-stone-700 transition hover:bg-red-50 hover:text-red-700"
          >
            <Calendar className="h-4 w-4" />
            <span>जुने अंक</span>
          </a>
          {onOpenGames ? (
            <button
              type="button"
              onClick={onOpenGames}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold text-stone-700 transition hover:bg-red-50 hover:text-red-700 cursor-pointer"
            >
              <Gamepad2 className="h-4 w-4" />
              <span>खेळ व कोडी</span>
            </button>
          ) : (
            <a
              href="#games"
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold text-stone-700 transition hover:bg-red-50 hover:text-red-700"
            >
              <Gamepad2 className="h-4 w-4" />
              <span>खेळ व कोडी</span>
            </a>
          )}
          <a
            href="#about"
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold text-stone-700 transition hover:bg-red-50 hover:text-red-700"
          >
            <Info className="h-4 w-4" />
            <span>आमच्याविषयी</span>
          </a>
        </nav>

        {/* Action & Mobile Toggle */}
        <div className="flex items-center gap-2">
          <Link
            href={`/reader?date=${displayIso}&edition=main&page=1`}
            className="inline-flex items-center gap-2 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-red-800 sm:px-4 sm:text-sm"
          >
            <BookOpen className="h-4 w-4" />
            <span>आजचा अंक वाचा</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="मेनू उघडा"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 text-stone-700 hover:bg-stone-100 md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-stone-200 bg-white md:hidden"
          >
            <div className="flex flex-col gap-1 px-4 py-3">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-stone-800 hover:bg-red-50"
              >
                <Home className="h-4 w-4 text-red-700" />
                <span>मुखपृष्ठ (Home)</span>
              </Link>
              <a
                href="#archive"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-stone-800 hover:bg-red-50"
              >
                <Calendar className="h-4 w-4 text-red-700" />
                <span>जुने अंक (Archive)</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (onOpenGames) {
                    onOpenGames();
                  } else {
                    const el = document.getElementById("games");
                    el?.scrollIntoView({ behavior: "smooth" });
                  }
                }}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-stone-800 hover:bg-red-50"
              >
                <Gamepad2 className="h-4 w-4 text-red-700" />
                <span>खेळ व कोडी (Games)</span>
              </button>
              <a
                href="#about"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-stone-800 hover:bg-red-50"
              >
                <Info className="h-4 w-4 text-red-700" />
                <span>आमच्याविषयी</span>
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
