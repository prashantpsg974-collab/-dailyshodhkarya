"use client";

import React from "react";
import { Megaphone } from "lucide-react";

interface AdSlotProps {
  variant?: "leaderboard" | "sidebar" | "banner";
  className?: string;
  slotLabel?: string;
}

export function AdSlot({
  variant = "leaderboard",
  className = "",
  slotLabel = "Advertisement • जाहिरात",
}: AdSlotProps) {
  if (variant === "sidebar") {
    return (
      <aside
        aria-label="Advertisement"
        className={`rounded-xl border border-stone-200 bg-white p-4 shadow-sm ${className}`}
      >
        <div className="mb-2 flex items-center justify-between text-[11px] font-semibold tracking-wide text-stone-400">
          <span>{slotLabel}</span>
          <span>३०० × २५०</span>
        </div>
        <div className="flex min-h-[230px] flex-col items-center justify-center rounded-lg border border-dashed border-stone-300 bg-gradient-to-br from-amber-50/70 via-white to-red-50/60 p-5 text-center">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-red-100 text-red-700">
            <Megaphone className="h-5 w-5" />
          </div>
          <p className="text-sm font-bold text-stone-800">
            जालना व मराठवाड्यात आपला व्यवसाय वाढवा!
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
            दैनिक शोध कार्य ई-पेपरवर आकर्षक जाहिरातीसाठी संपर्क साधा.
          </p>
          <a
            href="tel:9422725251"
            className="mt-4 inline-flex items-center rounded-full bg-red-700 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-red-800"
          >
            संपर्क: ९४२२७२५२५१
          </a>
        </div>
      </aside>
    );
  }

  const sizeHint =
    variant === "leaderboard" ? "७२८ × ९० लीडरबोर्ड" : "९७० × ९० तळ बॅनर";

  return (
    <aside
      aria-label="Advertisement"
      className={`w-full rounded-xl border border-stone-200 bg-white p-3 shadow-sm ${className}`}
    >
      <div className="mb-1.5 flex items-center justify-between px-1 text-[10px] font-semibold tracking-wider text-stone-400">
        <span>{slotLabel}</span>
        <span>{sizeHint}</span>
      </div>
      <div className="flex min-h-[82px] flex-col items-center justify-between gap-3 rounded-lg border border-dashed border-stone-300 bg-gradient-to-r from-stone-50 via-red-50/40 to-amber-50/50 px-4 py-3 sm:flex-row">
        <div className="flex items-center gap-3 text-center sm:text-left">
          <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-700 text-white sm:flex">
            <Megaphone className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-stone-900">
              दैनिक शोध कार्य — डिजिटल व मुद्रित जाहिरात विभाग
            </p>
            <p className="text-xs text-stone-600">
              तुमच्या व्यवसायाची, शैक्षणिक संस्थेची व कार्यक्रमांची जाहिरात आजच नोंदवा.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <a
            href="tel:9422725251"
            className="rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-red-700"
          >
            ९४२२७२५२५१ वर कॉल करा
          </a>
        </div>
      </div>
    </aside>
  );
}
