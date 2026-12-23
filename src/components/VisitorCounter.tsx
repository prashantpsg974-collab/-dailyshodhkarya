"use client";

import React, { useEffect, useState } from "react";
import { Users } from "lucide-react";
import { getTodayIsoIST } from "@/lib/epaper-data";

interface VisitorCounts {
  today: number;
  total: number;
}

export function VisitorCounter() {
  const [counts, setCounts] = useState<VisitorCounts | null>(null);

  useEffect(() => {
    let cancelled = false;
    const sessionKey = `visited_dailyshodhkarya_${getTodayIsoIST()}`;

    const loadVisitorCounts = async () => {
      let alreadyVisitedToday = false;
      try {
        alreadyVisitedToday = window.sessionStorage.getItem(sessionKey) === "1";
      } catch {
        alreadyVisitedToday = false;
      }

      try {
        const res = await fetch("/api/visitors", {
          method: alreadyVisitedToday ? "GET" : "POST",
          cache: "no-store",
        });
        if (!res.ok) return;

        const payload = (await res.json()) as {
          total?: number | null;
          today?: number | null;
        };

        if (!alreadyVisitedToday) {
          try {
            window.sessionStorage.setItem(sessionKey, "1");
          } catch {
            // Ignore storage restriction in strict privacy modes
          }
        }

        if (
          !cancelled &&
          typeof payload.total === "number" &&
          Number.isFinite(payload.total) &&
          typeof payload.today === "number" &&
          Number.isFinite(payload.today)
        ) {
          setCounts({
            today: payload.today,
            total: payload.total,
          });
        }
      } catch {
        // Silently ignore network errors so footer never breaks
      }
    };

    void loadVisitorCounts();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mt-4 flex min-h-[30px] items-center justify-center">
      {counts !== null ? (
        <div className="inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-full border border-stone-800 bg-stone-950/70 px-4 py-1 text-xs font-semibold text-stone-300 shadow-xs">
          <Users className="h-3.5 w-3.5 shrink-0 text-red-400" aria-hidden="true" />
          <span>
            आजचे वाचक:{" "}
            <strong className="font-mono font-bold text-white">
              {counts.today.toLocaleString("en-IN")}
            </strong>
          </span>
          <span className="text-stone-600" aria-hidden="true">
            |
          </span>
          <span>
            एकूण वाचक:{" "}
            <strong className="font-mono font-bold text-white">
              {counts.total.toLocaleString("en-IN")}
            </strong>
          </span>
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="h-[26px] w-64 animate-pulse rounded-full bg-stone-800/70"
        />
      )}
    </div>
  );
}
