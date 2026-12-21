import React from "react";
import Link from "next/link";
import { Newspaper, ExternalLink, Clock } from "lucide-react";
import type { EditionRecord, NewsBriefRecord } from "@/lib/supabase/config";
import { formatMarathiDate } from "@/lib/epaper-data";

interface DailyBriefsProps {
  briefs: NewsBriefRecord[];
  latestEdition?: EditionRecord | null;
}

function formatBriefDate(isoOrTimestamp: string | null): string {
  if (!isoOrTimestamp) return "";
  const datePart = isoOrTimestamp.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return "";
  return formatMarathiDate(datePart).short;
}

export function DailyBriefs({ briefs, latestEdition }: DailyBriefsProps) {
  const visibleBriefs = briefs.slice(0, 10);
  const editionSummary = latestEdition?.summary?.trim() || "";

  return (
    <section
      aria-labelledby="daily-briefs-heading"
      className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-700">
            <Newspaper className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="daily-briefs-heading"
              className="text-lg font-extrabold text-stone-900"
            >
              आजच्या ठळक बातम्या
            </h2>
            <p className="text-xs text-stone-500">
              {visibleBriefs.length > 0
                ? "ताज्या घडामोडी व संक्षिप्त बातम्या"
                : "ताज्या अंकातील मुख्य सारांश"}
            </p>
          </div>
        </div>

        {latestEdition && (
          <Link
            href={`/reader?date=${latestEdition.publish_date}`}
            className="text-xs font-bold text-red-700 hover:underline"
          >
            संपूर्ण ई-पेपर वाचा →
          </Link>
        )}
      </div>

      {visibleBriefs.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {visibleBriefs.map((item) => {
            const dateLabel = formatBriefDate(item.published_at || item.created_at || null);
            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-stone-200 bg-stone-50/60 p-4"
              >
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span className="rounded bg-red-100 px-2 py-0.5 text-red-800">
                      {item.source_name || "दैनिक शोध कार्य"}
                    </span>
                    {dateLabel && (
                      <span className="inline-flex items-center gap-1 text-stone-500">
                        <Clock className="h-3 w-3" />
                        <span>{dateLabel}</span>
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold leading-snug text-stone-900">
                    {item.title}
                  </h3>
                  {item.summary && (
                    <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                      {item.summary}
                    </p>
                  )}
                </div>

                {item.source_url && (
                  <div className="mt-3 pt-2 border-t border-stone-200/70">
                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-red-700 hover:underline"
                    >
                      <span>स्रोत वाचा</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : editionSummary ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
          <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-amber-900">
            <span>
              {latestEdition?.title || "मुख्य आवृत्ती"} •{" "}
              {latestEdition ? formatMarathiDate(latestEdition.publish_date).full : ""}
            </span>
          </div>
          <p className="whitespace-pre-line text-sm leading-relaxed text-stone-800">
            {editionSummary}
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-5 text-center text-xs text-stone-600">
          आजच्या अंकातील बातम्या पाहण्यासाठी वरून संपूर्ण ई-पेपर उघडा.
        </div>
      )}
    </section>
  );
}
