"use client";

import React, { useEffect, useState } from "react";
import { Users } from "lucide-react";

const SESSION_KEY = "visited_dailyshodhkarya";

export function VisitorCounter() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadVisitorCount = async () => {
      let alreadyVisited = false;
      try {
        alreadyVisited = window.sessionStorage.getItem(SESSION_KEY) === "1";
      } catch {
        alreadyVisited = false;
      }

      try {
        const res = await fetch("/api/visitors", {
          method: alreadyVisited ? "GET" : "POST",
          cache: "no-store",
        });
        if (!res.ok) return;

        const payload = (await res.json()) as { count?: number | null };
        if (!alreadyVisited) {
          try {
            window.sessionStorage.setItem(SESSION_KEY, "1");
          } catch {
            // Ignore storage restriction in strict privacy modes
          }
        }

        if (
          !cancelled &&
          typeof payload.count === "number" &&
          Number.isFinite(payload.count) &&
          payload.count > 0
        ) {
          setCount(payload.count);
        }
      } catch {
        // Silently ignore network errors so footer never breaks
      }
    };

    void loadVisitorCount();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mt-4 flex min-h-[30px] items-center justify-center">
      {count !== null ? (
        <div className="inline-flex items-center gap-2 rounded-full border border-stone-800 bg-stone-950/70 px-3.5 py-1 text-xs font-semibold text-stone-300 shadow-xs">
          <Users className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
          <span>
            एकूण वाचक (Total Visitors):{" "}
            <strong className="font-mono font-bold text-white">
              {count.toLocaleString("en-IN")}
            </strong>
          </span>
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="h-[26px] w-48 animate-pulse rounded-full bg-stone-800/70"
        />
      )}
    </div>
  );
}
