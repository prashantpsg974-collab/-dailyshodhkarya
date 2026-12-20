"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, Download, ExternalLink, Home, RotateCcw } from "lucide-react";

interface ReaderErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ReaderError({ error, reset }: ReaderErrorProps) {
  const fallbackPdfUrl = "/demo/sample-edition.pdf";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#efeae1] px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-stone-300 bg-white p-6 text-center shadow-lg sm:p-8">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <AlertTriangle className="h-7 w-7" />
        </div>

        <h1 className="font-serif text-xl font-extrabold text-stone-900 sm:text-2xl">
          ई-पेपर रीडर लोड करण्यात अडचण आली
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-stone-600 sm:text-sm">
          जुना ब्राउझर, कमी रॅम किंवा नेटवर्क व्यत्ययामुळे रीडर क्रॅश झाला असू शकतो. आपण खालील पर्याय वापरून थेट PDF वाचू किंवा डाउनलोड करू शकता.
        </p>

        {error?.message && (
          <p className="mt-3 rounded-lg bg-stone-100 px-3 py-2 font-mono text-[11px] text-stone-600 break-words">
            {error.message}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-red-800 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>पुन्हा प्रयत्न करा (Retry)</span>
          </button>

          <a
            href={fallbackPdfUrl}
            download="Dainik-Shodhkarya-Edition.pdf"
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-stone-800"
          >
            <Download className="h-4 w-4" />
            <span>PDF डाउनलोड करा</span>
          </a>

          <a
            href={fallbackPdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-stone-800 transition hover:bg-stone-50"
          >
            <ExternalLink className="h-4 w-4" />
            <span>मूळ PDF उघडा</span>
          </a>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2.5 text-xs font-bold text-stone-700 transition hover:bg-stone-100"
          >
            <Home className="h-4 w-4" />
            <span>मुखपृष्ठ</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
