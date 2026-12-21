"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, RotateCcw } from "lucide-react";

interface MapperErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function AdminMapEditionError({
  error,
  reset,
}: MapperErrorPageProps) {
  useEffect(() => {
    if (typeof console !== "undefined") {
      console.error("Admin Article Mapper error:", error);
    }
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f4ef] px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-red-200 bg-white p-6 text-center shadow-lg sm:p-8">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-700">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="font-serif text-xl font-extrabold text-stone-900">
          आर्टिकल मॅपर लोड करताना त्रुटी आली
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-stone-600 sm:text-sm">
          PDF किंवा बातम्यांचे हॉटस्पॉट्स उघडताना अनपेक्षित तांत्रिक अडचण आली. कृपया पुन्हा प्रयत्न करा किंवा अ‍ॅडमिन डॅशबोर्डवर परत जा.
        </p>

        {error?.message && (
          <p className="mt-3 rounded-lg bg-stone-100 px-3 py-2 font-mono text-[11px] text-stone-700 break-words">
            {error.message}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-red-800 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>पुन्हा प्रयत्न करा (Retry)</span>
          </button>

          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-extrabold text-stone-800 transition hover:bg-stone-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>अ‍ॅडमिनवर परत जा (Back to /admin)</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
