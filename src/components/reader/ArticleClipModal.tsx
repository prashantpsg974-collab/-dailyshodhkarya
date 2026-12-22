"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { Check, Copy, Download, Scissors, Share2, X } from "lucide-react";
import {
  NEWSPAPER_INFO,
  formatShortEnglishDate,
  getCanonicalReaderUrl,
  toMarathiDigits,
} from "@/lib/epaper-data";

interface ArticleClipModalProps {
  isOpen: boolean;
  imageDataUrl: string | null;
  title?: string | null;
  dateStr: string;
  pageNumber: number;
  onClose: () => void;
  onCropAgain?: () => void;
}

export function ArticleClipModal({
  isOpen,
  imageDataUrl,
  title,
  dateStr,
  pageNumber,
  onClose,
  onCropAgain,
}: ArticleClipModalProps) {
  const [isSharing, setIsSharing] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!isOpen || !imageDataUrl) {
    return null;
  }

  const fileName = `dailyshodhkarya-${dateStr}-p${pageNumber}.png`;
  const readerPageUrl = getCanonicalReaderUrl(dateStr, pageNumber);

  const handleDownload = () => {
    const link = document.createElement("a");
    link.href = imageDataUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("बातमीचे कात्रण (PNG) डाउनलोड झाले!");
  };

  const handleCopyImage = async () => {
    if (isCopying) return;
    setIsCopying(true);
    try {
      if (
        typeof navigator === "undefined" ||
        !navigator.clipboard ||
        typeof navigator.clipboard.write !== "function" ||
        typeof ClipboardItem === "undefined"
      ) {
        toast.error(
          "या ब्राउझरवर थेट इमेज कॉपी सपोर्ट उपलब्ध नाही. कृपया डाउनलोड किंवा शेअर वापरा."
        );
        return;
      }

      const res = await fetch(imageDataUrl);
      const blob = await res.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ [blob.type || "image/png"]: blob }),
      ]);
      setCopied(true);
      toast.success("कात्रण इमेज क्लिपबोर्डवर कॉपी झाली!");
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("इमेज कॉपी करता आली नाही. कृपया Download Clip वापरा.");
    } finally {
      setIsCopying(false);
    }
  };

  const handleShare = async () => {
    if (isSharing) return;
    setIsSharing(true);

    const formattedDate = formatShortEnglishDate(dateStr);
    const shareHeadline = title?.trim()
      ? `${title.trim()} — Dainik Shodhkarya (${formattedDate} - Page ${pageNumber})`
      : `Dainik Shodhkarya - ${formattedDate} - Page ${pageNumber}`;
    const shareText = `${shareHeadline}\n${readerPageUrl}`;

    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        const res = await fetch(imageDataUrl);
        const blob = await res.blob();
        const file = new File([blob], fileName, { type: "image/png" });

        if (
          typeof navigator.canShare === "function" &&
          navigator.canShare({ files: [file] })
        ) {
          await navigator.share({
            files: [file],
            title: shareHeadline,
            text: shareText,
          });
          setIsSharing(false);
          return;
        }
      }
    } catch (err) {
      // If user canceled native share sheet, exit quietly
      if (err instanceof Error && err.name === "AbortError") {
        setIsSharing(false);
        return;
      }
    }

    // Fallback: open WhatsApp share link + remind desktop user to attach downloaded PNG
    const desktopMsg = `${shareText}\n\n(टीप: डेस्कटॉपवर असल्यास डाउनलोड केलेली कात्रण इमेज सोबत जोडा.)`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(desktopMsg)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
    toast.info(
      "WhatsApp उघडले आहे — डेस्कटॉपवर डाउनलोड केलेली PNG इमेज चॅटमध्ये जोडा."
    );
    setIsSharing(false);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="बातमीचे कात्रण"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <span className="inline-block rounded bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-700">
              {NEWSPAPER_INFO.name} • {dateStr} • पान {toMarathiDigits(pageNumber)}
            </span>
            <h3 className="mt-1 truncate text-sm font-extrabold text-stone-900 sm:text-base">
              {title?.trim() || "निवडलेले बातमीचे कात्रण (Article Clip)"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="बंद करा"
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Cropped Image Preview */}
        <div className="flex-1 overflow-auto bg-[#f4f1ea] p-3 sm:p-5">
          <img
            src={imageDataUrl}
            alt={title || "बातमीचे कात्रण"}
            className="mx-auto block max-w-full h-auto rounded-lg border border-stone-300 bg-white shadow-md"
          />
        </div>

        {/* Footer Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 bg-stone-50 px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-red-700 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Download Clip (PNG)</span>
            </button>

            <button
              type="button"
              onClick={handleCopyImage}
              disabled={isCopying}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-800 transition hover:bg-stone-100 disabled:opacity-60 cursor-pointer"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-600" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copied ? "कॉपी झाले!" : "Copy Image"}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              disabled={isSharing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
              <span>Share on WhatsApp</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {onCropAgain && (
              <button
                type="button"
                onClick={onCropAgain}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100 cursor-pointer"
              >
                <Scissors className="h-3.5 w-3.5 text-red-700" />
                <span>पुन्हा कात्रण घ्या</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
            >
              बंद करा
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
