"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Newspaper, Sparkles, SlidersHorizontal } from "lucide-react";

const DEMO_ROUTES = [
  {
    href: "/demo-1",
    label: "Simple",
    subtitle: "Classic",
    icon: Newspaper,
  },
  {
    href: "/demo-2",
    label: "Animated",
    subtitle: "Modern",
    icon: Sparkles,
  },
  {
    href: "/demo-3",
    label: "Interactive",
    subtitle: "Web App",
    icon: SlidersHorizontal,
  },
] as const;

export function FloatingDemoSwitcher() {
  const pathname = usePathname();
  const hasMobileStickyAd =
    pathname?.startsWith("/demo-1") || pathname?.startsWith("/demo-3");

  return (
    <nav
      aria-label="Demo style switcher"
      className={`fixed left-1/2 z-50 -translate-x-1/2 transition-all ${
        hasMobileStickyAd ? "bottom-[78px] md:bottom-5" : "bottom-4 md:bottom-5"
      }`}
    >
      <div className="flex items-center gap-1 rounded-full border border-zinc-800/80 bg-zinc-950/90 p-1.5 shadow-2xl shadow-black/30 backdrop-blur-xl">
        <span className="hidden select-none items-center pl-3 pr-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400 sm:inline-flex">
          Pitch Demo
        </span>

        {DEMO_ROUTES.map((route) => {
          const isActive = pathname === route.href;
          const Icon = route.icon;

          return (
            <Link
              key={route.href}
              href={route.href}
              className={`relative flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:px-4 sm:py-2 ${
                isActive
                  ? "text-zinc-950"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="demo-switcher-active-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-white shadow-sm"
                />
              )}
              <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
              <span className="relative z-10 whitespace-nowrap font-semibold">
                {route.label}
              </span>
              <span
                className={`relative z-10 hidden text-[10px] lg:inline ${
                  isActive ? "text-zinc-600" : "text-zinc-400"
                }`}
              >
                · {route.subtitle}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
