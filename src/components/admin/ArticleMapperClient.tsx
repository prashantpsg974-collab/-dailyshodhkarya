"use client";

import "@/lib/polyfills";
import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Document, Page, pdfjs } from "react-pdf";
import { toast } from "sonner";
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Layers,
  Loader2,
  MousePointerSquareDashed,
  Save,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  EDITION_ARTICLE_COLUMNS,
  EditionArticleRecord,
  EditionRecord,
} from "@/lib/supabase/config";
import { formatMarathiDate, toMarathiDigits } from "@/lib/epaper-data";

pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

interface DraftArticleBox {
  localId: string;
  page_number: number;
  title: string;
  x_pct: number;
  y_pct: number;
  w_pct: number;
  h_pct: number;
}

interface ArticleMapperClientProps {
  edition: EditionRecord;
  initialArticles: EditionArticleRecord[];
}

function roundPct(val: number): number {
  return Math.round(val * 100) / 100;
}

export default function ArticleMapperClient({
  edition,
  initialArticles,
}: ArticleMapperClientProps) {
  const [numPages, setNumPages] = useState<number>(4);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [boxes, setBoxes] = useState<DraftArticleBox[]>(() =>
    initialArticles.map((a) => ({
      localId: a.id,
      page_number: a.page_number,
      title: a.title ?? "",
      x_pct: Number(a.x_pct),
      y_pct: Number(a.y_pct),
      w_pct: Number(a.w_pct),
      h_pct: Number(a.h_pct),
    }))
  );
  const [selectedLocalId, setSelectedLocalId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const pageBoxRef = useRef<HTMLDivElement | null>(null);
  const [pageWidth, setPageWidth] = useState<number>(720);

  // Drag drawing state in percentages
  const dragStartRef = useRef<{ xPct: number; yPct: number } | null>(null);
  const [draftRect, setDraftRect] = useState<{
    x_pct: number;
    y_pct: number;
    w_pct: number;
    h_pct: number;
  } | null>(null);

  const documentOptions = useMemo(
    () => ({
      cMapUrl: "/cmaps/",
      cMapPacked: true,
      standardFontDataUrl: "/standard_fonts/",
    }),
    []
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateWidth = () => {
      const next = Math.max(280, Math.min(el.clientWidth - 24, 820));
      setPageWidth(next);
    };
    updateWidth();
    if (typeof ResizeObserver === "function") {
      const ro = new ResizeObserver(updateWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, []);

  const currentPageBoxes = useMemo(
    () => boxes.filter((b) => b.page_number === pageNumber),
    [boxes, pageNumber]
  );

  const getPointerPct = (clientX: number, clientY: number) => {
    const el = pageBoxRef.current;
    if (!el) return { xPct: 0, yPct: 0 };
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { xPct: 0, yPct: 0 };
    const xPct = Math.max(
      0,
      Math.min(100, ((clientX - rect.left) / rect.width) * 100)
    );
    const yPct = Math.max(
      0,
      Math.min(100, ((clientY - rect.top) / rect.height) * 100)
    );
    return { xPct, yPct };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getPointerPct(e.clientX, e.clientY);
    dragStartRef.current = pt;
    setDraftRect({ x_pct: pt.xPct, y_pct: pt.yPct, w_pct: 0, h_pct: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const pt = getPointerPct(e.clientX, e.clientY);
    const x_pct = Math.min(dragStartRef.current.xPct, pt.xPct);
    const y_pct = Math.min(dragStartRef.current.yPct, pt.yPct);
    const w_pct = Math.abs(pt.xPct - dragStartRef.current.xPct);
    const h_pct = Math.abs(pt.yPct - dragStartRef.current.yPct);
    setDraftRect({ x_pct, y_pct, w_pct, h_pct });
  };

  const finishDraw = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const finalRect = draftRect;
    dragStartRef.current = null;
    setDraftRect(null);

    // Ignore tiny accidental clicks (< 2% width or height)
    if (!finalRect || finalRect.w_pct < 2 || finalRect.h_pct < 2) {
      return;
    }

    const newBox: DraftArticleBox = {
      localId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      page_number: pageNumber,
      title: "",
      x_pct: roundPct(finalRect.x_pct),
      y_pct: roundPct(finalRect.y_pct),
      w_pct: roundPct(finalRect.w_pct),
      h_pct: roundPct(finalRect.h_pct),
    };

    setBoxes((prev) => [...prev, newBox]);
    setSelectedLocalId(newBox.localId);
  };

  const handleUpdateTitle = (localId: string, newTitle: string) => {
    setBoxes((prev) =>
      prev.map((b) => (b.localId === localId ? { ...b, title: newTitle } : b))
    );
  };

  const handleDeleteBox = (localId: string) => {
    setBoxes((prev) => prev.filter((b) => b.localId !== localId));
    if (selectedLocalId === localId) {
      setSelectedLocalId(null);
    }
  };

  const handleSaveBoxes = async () => {
    setIsSaving(true);
    try {
      const supabase = createClient();

      // Replace boxes for (edition_id, page_number) cleanly
      const { error: delErr } = await supabase
        .from("edition_articles")
        .delete()
        .eq("edition_id", edition.id)
        .eq("page_number", pageNumber);

      if (delErr) {
        throw new Error(delErr.message);
      }

      let savedRows: EditionArticleRecord[] = [];
      if (currentPageBoxes.length > 0) {
        const insertPayload = currentPageBoxes.map((b) => ({
          edition_id: edition.id,
          page_number: pageNumber,
          title: b.title.trim() || null,
          x_pct: b.x_pct,
          y_pct: b.y_pct,
          w_pct: b.w_pct,
          h_pct: b.h_pct,
        }));

        const { data, error: insErr } = await supabase
          .from("edition_articles")
          .insert(insertPayload)
          .select(EDITION_ARTICLE_COLUMNS);

        if (insErr) {
          throw new Error(insErr.message);
        }
        savedRows = (data as EditionArticleRecord[] | null) ?? [];
      }

      // Sync saved IDs for current page while keeping other pages untouched
      setBoxes((prev) => [
        ...prev.filter((b) => b.page_number !== pageNumber),
        ...savedRows.map((row) => ({
          localId: row.id,
          page_number: row.page_number,
          title: row.title ?? "",
          x_pct: Number(row.x_pct),
          y_pct: Number(row.y_pct),
          w_pct: Number(row.w_pct),
          h_pct: Number(row.h_pct),
        })),
      ]);

      toast.success(
        `पान ${toMarathiDigits(pageNumber)} वरील ${toMarathiDigits(
          savedRows.length
        )} बातम्यांचे हॉटस्पॉट्स सेव्ह झाले!`
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "बॉक्स सेव्ह करताना त्रुटी आली (Save failed)."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const formattedDate = formatMarathiDate(edition.publish_date).full;

  return (
    <div className="min-h-screen bg-[#f6f4ef]">
      {/* Sticky Top Mapper Toolbar */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-800 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>अ‍ॅडमिनवर परत जा</span>
            </Link>
            <div>
              <h1 className="text-sm font-extrabold text-stone-900 sm:text-base">
                बातम्या मार्क करा (Article Mapper)
              </h1>
              <p className="text-[11px] font-medium text-stone-500">
                {edition.title} • {formattedDate} ({edition.publish_date})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 p-1">
              <button
                type="button"
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                disabled={pageNumber <= 1}
                className="rounded-lg p-1.5 text-stone-700 hover:bg-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                aria-label="मागील पान"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 font-mono text-xs font-extrabold text-stone-900">
                P{pageNumber} / P{numPages}
              </span>
              <button
                type="button"
                onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
                disabled={pageNumber >= numPages}
                className="rounded-lg p-1.5 text-stone-700 hover:bg-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                aria-label="पुढील पान"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <Link
              href={`/reader?date=${edition.publish_date}&page=${pageNumber}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
            >
              <BookOpen className="h-4 w-4" />
              <span>Preview</span>
            </Link>

            <button
              type="button"
              onClick={handleSaveBoxes}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-red-800 disabled:opacity-60 cursor-pointer"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>Save Boxes</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Interactive Drawing PDF Canvas */}
        <section
          ref={containerRef}
          className="rounded-2xl border border-stone-300 bg-[#e4ddd0] p-3 shadow-inner lg:col-span-8 sm:p-5"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900">
            <span className="inline-flex items-center gap-1.5">
              <MousePointerSquareDashed className="h-4 w-4 text-red-700" />
              <span>
                बातमीवर क्लिक करून ड्रॅग करा आणि चौकोन (Hotspot Box) काढा, नंतर{" "}
                <strong>Save Boxes</strong> दाबा.
              </span>
            </span>
            <span className="font-bold">
              पान {toMarathiDigits(pageNumber)} • {toMarathiDigits(currentPageBoxes.length)}{" "}
              बॉक्स
            </span>
          </div>

          <div className="flex justify-center overflow-auto rounded-xl border border-stone-300 bg-[#d8d0c2] p-2 sm:p-4">
            <Document
              file={edition.file_url}
              options={documentOptions}
              onLoadSuccess={({ numPages: loaded }) => setNumPages(loaded)}
              loading={
                <div
                  style={{ width: pageWidth }}
                  className="flex aspect-[2/3] animate-pulse items-center justify-center rounded-lg bg-[#fbf8f3] text-xs font-bold text-stone-500"
                >
                  PDF लोड होत आहे...
                </div>
              }
            >
              <div
                ref={pageBoxRef}
                className="relative inline-block select-none bg-white shadow-2xl ring-1 ring-stone-300"
              >
                <Page
                  pageNumber={pageNumber}
                  width={pageWidth}
                  renderTextLayer={false}
                  renderAnnotationLayer={false}
                  loading={
                    <div
                      style={{ width: pageWidth }}
                      className="flex aspect-[2/3] items-center justify-center bg-[#fbf8f3] text-xs font-bold text-stone-500"
                    >
                      पान {toMarathiDigits(pageNumber)} लोड होत आहे...
                    </div>
                  }
                />

                {/* Saved & Draft Hotspot Boxes */}
                {currentPageBoxes.map((box, idx) => {
                  const isSelected = box.localId === selectedLocalId;
                  return (
                    <div
                      key={box.localId}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedLocalId(box.localId);
                      }}
                      style={{
                        left: `${box.x_pct}%`,
                        top: `${box.y_pct}%`,
                        width: `${box.w_pct}%`,
                        height: `${box.h_pct}%`,
                      }}
                      className={`absolute z-10 cursor-pointer border-2 transition ${
                        isSelected
                          ? "border-red-700 bg-red-500/25 ring-2 ring-red-200"
                          : "border-emerald-600 bg-emerald-500/15 hover:bg-emerald-500/25"
                      }`}
                    >
                      <span
                        className={`inline-block rounded-br px-1.5 py-0.5 text-[10px] font-extrabold text-white ${
                          isSelected ? "bg-red-700" : "bg-emerald-700"
                        }`}
                      >
                        #{idx + 1}
                      </span>
                    </div>
                  );
                })}

                {/* Transparent Drawing Overlay */}
                <div
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishDraw}
                  onPointerCancel={finishDraw}
                  style={{ touchAction: "none" }}
                  className="absolute inset-0 z-20 cursor-crosshair"
                />

                {/* Active Drag Rectangle */}
                {draftRect && draftRect.w_pct > 0 && draftRect.h_pct > 0 && (
                  <div
                    style={{
                      left: `${draftRect.x_pct}%`,
                      top: `${draftRect.y_pct}%`,
                      width: `${draftRect.w_pct}%`,
                      height: `${draftRect.h_pct}%`,
                    }}
                    className="pointer-events-none absolute z-30 border-2 border-dashed border-red-700 bg-red-500/20"
                  />
                )}
              </div>
            </Document>
          </div>
        </section>

        {/* Right: Mapped Boxes List & Titles */}
        <aside className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm lg:col-span-4">
          <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-red-700" />
              <h2 className="text-base font-extrabold text-stone-900">
                पान {toMarathiDigits(pageNumber)} — मार्क केलेल्या बातम्या
              </h2>
            </div>
            <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-bold text-stone-700">
              {currentPageBoxes.length}
            </span>
          </div>

          {currentPageBoxes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-xs text-stone-500">
              या पानावर अद्याप कोणताही बॉक्स काढलेला नाही. डावीकडील पानावर क्लिक करून ड्रॅग करा.
            </div>
          ) : (
            <div className="max-h-[65vh] space-y-3 overflow-y-auto pr-1">
              {currentPageBoxes.map((box, idx) => {
                const isSelected = box.localId === selectedLocalId;
                return (
                  <div
                    key={box.localId}
                    onClick={() => setSelectedLocalId(box.localId)}
                    className={`rounded-xl border p-3 transition ${
                      isSelected
                        ? "border-red-500 bg-red-50/40 ring-1 ring-red-200"
                        : "border-stone-200 bg-stone-50/60"
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-extrabold text-stone-800">
                        बातमी #{idx + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-stone-500">
                          {Math.round(box.w_pct)}% × {Math.round(box.h_pct)}%
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteBox(box.localId);
                          }}
                          aria-label="बॉक्स हटवा"
                          className="rounded-md p-1 text-red-600 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      placeholder="बातमीचे शीर्षक (ऐच्छिक)..."
                      value={box.title}
                      onChange={(e) =>
                        handleUpdateTitle(box.localId, e.target.value)
                      }
                      className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-900 outline-none focus:border-red-600"
                    />
                  </div>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={handleSaveBoxes}
            disabled={isSaving}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-red-700 px-4 py-3 text-xs font-extrabold text-white transition hover:bg-red-800 disabled:opacity-60 cursor-pointer"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>Save Boxes (पान {toMarathiDigits(pageNumber)} जतन करा)</span>
          </button>
        </aside>
      </main>
    </div>
  );
}
