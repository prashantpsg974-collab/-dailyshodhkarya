"use client";

import "@/lib/polyfills";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ImagePlus,
  Layers,
  Loader2,
  MousePointerSquareDashed,
  Plus,
  RefreshCw,
  Save,
  SquareX,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  EDITION_ARTICLE_COLUMNS,
  EditionArticleRecord,
  EditionRecord,
} from "@/lib/supabase/config";
import { createPdfRasterController } from "@/lib/pdf-page-rasterizer";
import { uploadPagePreviewFromUrl } from "@/lib/preview-sync";
import { formatMarathiDate, toMarathiDigits } from "@/lib/epaper-data";

const MAX_SAFE_PAGES = 200;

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
  initialError?: string | null;
}

function roundPct(val: number): number {
  return Math.round(val * 100) / 100;
}

function clampPct(val: number, min = 0, max = 100): number {
  if (!Number.isFinite(val)) return min;
  return roundPct(Math.max(min, Math.min(max, val)));
}

function mapRecordsToDrafts(rows: EditionArticleRecord[]): DraftArticleBox[] {
  return rows.map((a) => ({
    localId: a.id,
    page_number: a.page_number,
    title: a.title ?? "",
    x_pct: Number(a.x_pct),
    y_pct: Number(a.y_pct),
    w_pct: Number(a.w_pct),
    h_pct: Number(a.h_pct),
  }));
}

export default function ArticleMapperClient({
  edition,
  initialArticles,
  initialError = null,
}: ArticleMapperClientProps) {
  const [numPages, setNumPages] = useState<number>(4);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [boxes, setBoxes] = useState<DraftArticleBox[]>(() =>
    mapRecordsToDrafts(initialArticles)
  );
  const [selectedLocalId, setSelectedLocalId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isReloadingArticles, setIsReloadingArticles] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(initialError);

  // Offscreen single-shot PDF page rasterization state keyed per page request (no sync setState in effect)
  const [rasterState, setRasterState] = useState<{
    key: string;
    status: "ready" | "error" | "canceled";
    previewUrl: string | null;
    pdfError: string | null;
  } | null>(null);
  const [slowKey, setSlowKey] = useState<string | null>(null);
  const [rasterAttemptKey, setRasterAttemptKey] = useState<number>(0);

  const activeRasterKey = `${edition.file_url}::${pageNumber}::${rasterAttemptKey}`;
  const previewStatus =
    rasterState && rasterState.key === activeRasterKey
      ? rasterState.status
      : "loading";
  const previewUrl =
    rasterState && rasterState.key === activeRasterKey
      ? rasterState.previewUrl
      : null;
  const pdfError =
    rasterState && rasterState.key === activeRasterKey
      ? rasterState.pdfError
      : null;
  const isSlowLoading =
    previewStatus === "loading" && slowKey === activeRasterKey;

  // Manual percentage fallback inputs
  const [manualX, setManualX] = useState<string>("5");
  const [manualY, setManualY] = useState<string>("10");
  const [manualW, setManualW] = useState<string>("40");
  const [manualH, setManualH] = useState<string>("30");
  const [manualTitle, setManualTitle] = useState<string>("");

  // Optional temporary screenshot / reference page image fallback
  const [showReferencePanel, setShowReferencePanel] = useState<boolean>(false);
  const [referenceImageUrl, setReferenceImageUrl] = useState<string | null>(
    null
  );
  const [referenceFileName, setReferenceFileName] = useState<string | null>(
    null
  );

  const controllerRef = useRef<ReturnType<typeof createPdfRasterController> | null>(
    null
  );
  const activeAbortRef = useRef<AbortController | null>(null);
  const previewObjectUrlRef = useRef<string | null>(null);
  const referenceObjectUrlRef = useRef<string | null>(null);
  const referenceFileInputRef = useRef<HTMLInputElement | null>(null);
  const pageBoxRef = useRef<HTMLDivElement | null>(null);
  const syncedPreviewPagesRef = useRef<Set<number>>(new Set());

  // Drag drawing state in percentages
  const dragStartRef = useRef<{ xPct: number; yPct: number } | null>(null);
  const [draftRect, setDraftRect] = useState<{
    x_pct: number;
    y_pct: number;
    w_pct: number;
    h_pct: number;
  } | null>(null);

  const revokePreviewObjectUrl = useCallback(() => {
    if (previewObjectUrlRef.current) {
      URL.revokeObjectURL(previewObjectUrlRef.current);
      previewObjectUrlRef.current = null;
    }
  }, []);

  const revokeReferenceObjectUrl = useCallback(() => {
    if (referenceObjectUrlRef.current) {
      URL.revokeObjectURL(referenceObjectUrlRef.current);
      referenceObjectUrlRef.current = null;
    }
  }, []);

  // Destroy PDF controller and preview blob URLs on unmount
  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
      activeAbortRef.current = null;
      revokePreviewObjectUrl();
      revokeReferenceObjectUrl();
      if (controllerRef.current) {
        void controllerRef.current.destroy();
        controllerRef.current = null;
      }
    };
  }, [revokePreviewObjectUrl, revokeReferenceObjectUrl]);

  // Render exactly ONE offscreen page image when (edition.file_url, pageNumber, rasterAttemptKey) changes
  useEffect(() => {
    if (!controllerRef.current) {
      controllerRef.current = createPdfRasterController();
    }

    const abortController = new AbortController();
    activeAbortRef.current = abortController;
    let unmounted = false;

    const slowTimer = window.setTimeout(() => {
      if (!unmounted && !abortController.signal.aborted) {
        setSlowKey(activeRasterKey);
      }
    }, 5000);

    controllerRef.current
      .rasterizePage(edition.file_url, pageNumber, abortController.signal)
      .then((result) => {
        if (unmounted || abortController.signal.aborted) {
          if (result.isObjectUrl) URL.revokeObjectURL(result.imageUrl);
          return;
        }

        revokePreviewObjectUrl();
        if (result.isObjectUrl) {
          previewObjectUrlRef.current = result.imageUrl;
        }

        setNumPages((prev) =>
          prev !== result.numPages ? result.numPages : prev
        );
        if (result.resolvedPage !== pageNumber) {
          setPageNumber(result.resolvedPage);
        }

        setRasterState({
          key: activeRasterKey,
          status: "ready",
          previewUrl: result.imageUrl,
          pdfError: null,
        });

        if (!syncedPreviewPagesRef.current.has(result.resolvedPage)) {
          syncedPreviewPagesRef.current.add(result.resolvedPage);
          void uploadPagePreviewFromUrl(
            createClient(),
            edition.publish_date,
            result.resolvedPage,
            result.imageUrl
          );
        }
      })
      .catch((err) => {
        if (unmounted || abortController.signal.aborted) {
          return;
        }
        const isAbort =
          err instanceof DOMException && err.name === "AbortError";
        if (isAbort) return;

        const msg =
          err instanceof Error
            ? err.message
            : "PDF पान रेंडर करताना त्रुटी आली.";
        setRasterState({
          key: activeRasterKey,
          status: "error",
          previewUrl: null,
          pdfError: msg,
        });
      })
      .finally(() => {
        window.clearTimeout(slowTimer);
      });

    return () => {
      unmounted = true;
      window.clearTimeout(slowTimer);
      abortController.abort();
      if (activeAbortRef.current === abortController) {
        activeAbortRef.current = null;
      }
      controllerRef.current?.cancel();
    };
  }, [
    edition.file_url,
    edition.publish_date,
    pageNumber,
    activeRasterKey,
    revokePreviewObjectUrl,
  ]);

  const handleCancelRaster = () => {
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    if (controllerRef.current) {
      void controllerRef.current.destroy();
      controllerRef.current = null;
    }
    setSlowKey(null);
    setRasterState({
      key: activeRasterKey,
      status: "canceled",
      previewUrl: null,
      pdfError: null,
    });
    toast.info(
      "PDF प्रिव्ह्यू थांबवला आहे. आपण उजवीकडील 'मॅन्युअल बॉक्स' फॉर्ममधून हॉटस्पॉट्स जोडू शकता."
    );
  };

  const handleRetryRaster = () => {
    setSlowKey(null);
    setRasterAttemptKey((k) => k + 1);
  };

  const handleSelectReferenceImage = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("कृपया PNG, JPG किंवा WebP इमेज निवडा.");
      e.target.value = "";
      return;
    }
    revokeReferenceObjectUrl();
    const objUrl = URL.createObjectURL(file);
    referenceObjectUrlRef.current = objUrl;
    setReferenceImageUrl(objUrl);
    setReferenceFileName(file.name);
    setShowReferencePanel(true);
    e.target.value = "";
  };

  const handleClearReferenceImage = () => {
    revokeReferenceObjectUrl();
    setReferenceImageUrl(null);
    setReferenceFileName(null);
  };

  const effectiveImageUrl =
    referenceImageUrl || (previewStatus === "ready" ? previewUrl : null);

  const currentPageBoxes = useMemo(
    () => boxes.filter((b) => b.page_number === pageNumber),
    [boxes, pageNumber]
  );

  const reloadArticles = useCallback(async () => {
    setIsReloadingArticles(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("edition_articles")
        .select(EDITION_ARTICLE_COLUMNS)
        .eq("edition_id", edition.id)
        .order("page_number", { ascending: true })
        .order("created_at", { ascending: true });

      if (error) {
        throw new Error(error.message);
      }

      setBoxes(mapRecordsToDrafts((data as EditionArticleRecord[] | null) ?? []));
      setErrorBanner(null);
      toast.success("बातम्यांचे हॉटस्पॉट्स पुन्हा लोड झाले.");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "edition_articles लोड करताना त्रुटी आली.";
      setErrorBanner(msg);
      toast.error(msg);
    } finally {
      setIsReloadingArticles(false);
    }
  }, [edition.id]);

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
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture failures on older browsers
    }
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
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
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

  const handleAddManualBox = (e: React.FormEvent) => {
    e.preventDefault();
    const x = clampPct(Number(manualX), 0, 99);
    const y = clampPct(Number(manualY), 0, 99);
    const w = clampPct(Number(manualW), 1, Math.max(1, 100 - x));
    const h = clampPct(Number(manualH), 1, Math.max(1, 100 - y));

    if (w <= 0 || h <= 0) {
      toast.error("कृपया वैध रुंदी (w_pct) आणि उंची (h_pct) भरा.");
      return;
    }

    const newBox: DraftArticleBox = {
      localId: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      page_number: pageNumber,
      title: manualTitle.trim(),
      x_pct: x,
      y_pct: y,
      w_pct: w,
      h_pct: h,
    };

    setBoxes((prev) => [...prev, newBox]);
    setSelectedLocalId(newBox.localId);
    setManualTitle("");
    toast.success("मॅन्युअल बॉक्स जोडला!");
  };

  const handleUpdateBoxField = (
    localId: string,
    field: "title" | "x_pct" | "y_pct" | "w_pct" | "h_pct",
    rawValue: string
  ) => {
    setBoxes((prev) =>
      prev.map((b) => {
        if (b.localId !== localId) return b;
        if (field === "title") {
          return { ...b, title: rawValue };
        }
        const parsed = Number(rawValue);
        const min = field === "w_pct" || field === "h_pct" ? 1 : 0;
        const max = field === "x_pct" || field === "y_pct" ? 99 : 100;
        return { ...b, [field]: clampPct(parsed, min, max) };
      })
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
    setErrorBanner(null);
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
          x_pct: clampPct(b.x_pct, 0, 99),
          y_pct: clampPct(b.y_pct, 0, 99),
          w_pct: clampPct(b.w_pct, 1, 100),
          h_pct: clampPct(b.h_pct, 1, 100),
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
        ...mapRecordsToDrafts(savedRows),
      ]);

      toast.success(
        `पान ${toMarathiDigits(pageNumber)} वरील ${toMarathiDigits(
          savedRows.length
        )} बातम्यांचे हॉटस्पॉट्स सेव्ह झाले!`
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "बॉक्स सेव्ह करताना त्रुटी आली (Save failed).";
      setErrorBanner(msg);
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const formattedDate = formatMarathiDate(edition.publish_date).full;
  const safeMaxPages = Math.max(1, Math.min(numPages, MAX_SAFE_PAGES));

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
                P{pageNumber} / P{safeMaxPages}
              </span>
              <button
                type="button"
                onClick={() =>
                  setPageNumber((p) => Math.min(safeMaxPages, p + 1))
                }
                disabled={pageNumber >= safeMaxPages}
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

      {/* Error Banner for edition_articles queries / mutations */}
      {errorBanner && (
        <div className="mx-auto mt-4 max-w-7xl px-4">
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900 shadow-xs"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-700" />
              <span>
                <strong>डेटाबेस त्रुटी:</strong> {errorBanner}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={reloadArticles}
                disabled={isReloadingArticles}
                className="inline-flex items-center gap-1 rounded-lg bg-red-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-red-800 disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    isReloadingArticles ? "animate-spin" : ""
                  }`}
                />
                <span>पुन्हा लोड करा</span>
              </button>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                aria-label="बंद करा"
                className="rounded-lg p-1 text-red-700 hover:bg-red-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Safe Image-Backed Drawing Canvas */}
        <section className="min-w-0 rounded-2xl border border-stone-300 bg-[#e4ddd0] p-3 shadow-inner lg:col-span-8 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900">
            <span className="inline-flex items-center gap-1.5">
              <MousePointerSquareDashed className="h-4 w-4 text-red-700" />
              <span>
                बातमीवर क्लिक करून ड्रॅग करा (किंवा उजवीकडून मॅन्युअल % टाका) आणि नंतर{" "}
                <strong>Save Boxes</strong> दाबा.
              </span>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowReferencePanel((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                  showReferencePanel || referenceImageUrl
                    ? "border-stone-900 bg-stone-900 text-white"
                    : "border-amber-300 bg-white text-stone-800 hover:bg-stone-100"
                }`}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Reference Page Image / Upload Temp Screenshot</span>
              </button>
              <span className="font-bold">
                पान {toMarathiDigits(pageNumber)} •{" "}
                {toMarathiDigits(currentPageBoxes.length)} बॉक्स
              </span>
            </div>
          </div>

          {(showReferencePanel || referenceImageUrl) && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-xs shadow-2xs">
              <div className="text-stone-700">
                <p className="font-extrabold text-stone-900">
                  संदर्भ पान इमेज / तात्पुरता स्क्रीनशॉट (Fallback Only)
                </p>
                <p className="text-[11px] text-stone-500">
                  {referenceFileName
                    ? `निवडलेली इमेज: ${referenceFileName} (ही फक्त मॅपिंगसाठी स्थानिकरीत्या वापरली जाते)`
                    : "PDF रेंडर न झाल्यास, या पानाचा स्क्रीनशॉट अपलोड करून त्यावर अचूक बॉक्स ड्रॅग करा."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={referenceFileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleSelectReferenceImage}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => referenceFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-red-700 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>
                    {referenceImageUrl
                      ? "दुसरा स्क्रीनशॉट निवडा"
                      : "स्क्रीनशॉट निवडा"}
                  </span>
                </button>
                {referenceImageUrl && (
                  <button
                    type="button"
                    onClick={handleClearReferenceImage}
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-[11px] font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>काढून टाका</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-col items-center justify-center rounded-xl border border-stone-300 bg-[#d8d0c2] p-2 sm:p-4">
            {!referenceImageUrl && previewStatus === "loading" && (
              <div className="w-full max-w-[900px]">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-300 bg-white px-4 py-3 text-xs shadow-xs">
                  <div className="flex items-center gap-2 font-bold text-stone-800">
                    <Loader2 className="h-4 w-4 animate-spin text-red-700" />
                    <span>
                      पान {toMarathiDigits(pageNumber)} ची सुरक्षित इमेज तयार होत आहे...
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancelRaster}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-[11px] font-extrabold text-red-800 hover:bg-red-100 cursor-pointer"
                  >
                    <SquareX className="h-3.5 w-3.5" />
                    <span>थांबवा (Cancel / Stop)</span>
                  </button>
                </div>

                {isSlowLoading && (
                  <div className="mb-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
                    PDF फाइल मोठी असल्यामुळे ५ सेकंदांपेक्षा जास्त वेळ लागत आहे. आपण{" "}
                    <strong>थांबवा (Cancel / Stop)</strong> दाबून उजवीकडील मॅन्युअल टक्केवारी बॉक्स वापरू शकता.
                  </div>
                )}

                <div className="mx-auto flex aspect-[2/3] w-full max-w-[720px] animate-pulse items-center justify-center rounded-lg bg-[#fbf8f3] text-xs font-bold text-stone-500 shadow-sm">
                  पान {toMarathiDigits(pageNumber)} लोड होत आहे...
                </div>
              </div>
            )}

            {!referenceImageUrl &&
              (previewStatus === "error" || previewStatus === "canceled") && (
              <div className="w-full max-w-[900px] space-y-4">
                <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <div className="text-xs text-stone-700">
                        <p className="font-extrabold text-stone-900">
                          {previewStatus === "canceled"
                            ? "PDF प्रिव्ह्यू थांबवला आहे"
                            : "PDF पान इमेज तयार होऊ शकली नाही"}
                        </p>
                        {pdfError && (
                          <p className="mt-0.5 text-[11px] text-stone-500 break-words">
                            {pdfError}
                          </p>
                        )}
                        <p className="mt-1 text-[11px] text-stone-600">
                          तरीही आपण खालील रिकाम्या पान ग्रिडवर ड्रॅग करून किंवा उजवीकडील{" "}
                          <strong>Manual Percentage Box</strong> मधून हॉटस्पॉट्स सेव्ह करू शकता.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleRetryRaster}
                        className="inline-flex items-center gap-1 rounded-lg bg-red-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-red-800 cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>पुन्हा प्रयत्न करा</span>
                      </button>
                      <a
                        href={edition.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-[11px] font-bold text-stone-800 hover:bg-stone-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>PDF उघडा</span>
                      </a>
                    </div>
                  </div>
                </div>

                {/* Fallback Blank Grid Canvas so dragging & manual preview still work */}
                <div
                  ref={pageBoxRef}
                  className="relative mx-auto aspect-[2/3] w-full max-w-[720px] select-none bg-white shadow-xl ring-1 ring-stone-300"
                >
                  <div className="pointer-events-none flex h-full w-full items-center justify-center bg-[linear-gradient(to_right,#f1ede4_1px,transparent_1px),linear-gradient(to_bottom,#f1ede4_1px,transparent_1px)] bg-[size:10%_10%] p-6 text-center text-xs font-bold text-stone-400">
                    पान {toMarathiDigits(pageNumber)} — मॅन्युअल / ग्रिड लेआउट ({currentPageBoxes.length} बॉक्स)
                  </div>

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

                  <div
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={finishDraw}
                    onPointerCancel={finishDraw}
                    style={{ touchAction: "none" }}
                    className="absolute inset-0 z-20 cursor-crosshair"
                  />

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
              </div>
            )}

            {effectiveImageUrl && (
              <div
                ref={pageBoxRef}
                className="relative w-full max-w-[900px] select-none bg-white shadow-2xl ring-1 ring-stone-300"
              >
                {/* Plain static image — zero ResizeObserver or PDF worker loops */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={effectiveImageUrl}
                  alt={`${edition.title} पान ${pageNumber}`}
                  draggable={false}
                  className="block h-auto w-full select-none"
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
            )}
          </div>
        </section>

        {/* Right: Mapped Boxes List + Manual Percentage Fallback */}
        <aside className="space-y-5 lg:col-span-4">
          {/* Mapped Boxes Card */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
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
              <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-5 text-center text-xs text-stone-500">
                या पानावर अद्याप कोणताही बॉक्स काढलेला नाही. डावीकडील पानावर ड्रॅग करा किंवा खालील मॅन्युअल % फॉर्म वापरा.
              </div>
            ) : (
              <div className="max-h-[45vh] space-y-3 overflow-y-auto pr-1">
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
                            {Math.round(box.x_pct)},{Math.round(box.y_pct)} •{" "}
                            {Math.round(box.w_pct)}×{Math.round(box.h_pct)}%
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
                          handleUpdateBoxField(box.localId, "title", e.target.value)
                        }
                        className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-900 outline-none focus:border-red-600"
                      />

                      {isSelected && (
                        <div className="mt-2 grid grid-cols-4 gap-1.5">
                          <label className="text-[10px] font-bold text-stone-500">
                            X%
                            <input
                              type="number"
                              step="0.5"
                              min={0}
                              max={99}
                              value={box.x_pct}
                              onChange={(e) =>
                                handleUpdateBoxField(
                                  box.localId,
                                  "x_pct",
                                  e.target.value
                                )
                              }
                              className="mt-0.5 w-full rounded border border-stone-300 bg-white px-1.5 py-1 font-mono text-[11px] text-stone-900"
                            />
                          </label>
                          <label className="text-[10px] font-bold text-stone-500">
                            Y%
                            <input
                              type="number"
                              step="0.5"
                              min={0}
                              max={99}
                              value={box.y_pct}
                              onChange={(e) =>
                                handleUpdateBoxField(
                                  box.localId,
                                  "y_pct",
                                  e.target.value
                                )
                              }
                              className="mt-0.5 w-full rounded border border-stone-300 bg-white px-1.5 py-1 font-mono text-[11px] text-stone-900"
                            />
                          </label>
                          <label className="text-[10px] font-bold text-stone-500">
                            W%
                            <input
                              type="number"
                              step="0.5"
                              min={1}
                              max={100}
                              value={box.w_pct}
                              onChange={(e) =>
                                handleUpdateBoxField(
                                  box.localId,
                                  "w_pct",
                                  e.target.value
                                )
                              }
                              className="mt-0.5 w-full rounded border border-stone-300 bg-white px-1.5 py-1 font-mono text-[11px] text-stone-900"
                            />
                          </label>
                          <label className="text-[10px] font-bold text-stone-500">
                            H%
                            <input
                              type="number"
                              step="0.5"
                              min={1}
                              max={100}
                              value={box.h_pct}
                              onChange={(e) =>
                                handleUpdateBoxField(
                                  box.localId,
                                  "h_pct",
                                  e.target.value
                                )
                              }
                              className="mt-0.5 w-full rounded border border-stone-300 bg-white px-1.5 py-1 font-mono text-[11px] text-stone-900"
                            />
                          </label>
                        </div>
                      )}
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
          </div>

          {/* Manual Percentage Box Fallback Card */}
          <form
            onSubmit={handleAddManualBox}
            className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
          >
            <h3 className="text-sm font-extrabold text-stone-900">
              मॅन्युअल टक्केवारी बॉक्स (Manual Percentage Box)
            </h3>
            <p className="mt-0.5 text-[11px] text-stone-500">
              PDF लोड न झाल्यास किंवा अचूक मापासाठी थेट टक्केवारी (0–100%) टाकून बॉक्स जोडा.
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <label className="text-[11px] font-bold text-stone-700">
                x_pct (डावीकडून %)
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={99}
                  required
                  value={manualX}
                  onChange={(e) => setManualX(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 font-mono text-xs text-stone-900 outline-none focus:border-red-600"
                />
              </label>
              <label className="text-[11px] font-bold text-stone-700">
                y_pct (वरून %)
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={99}
                  required
                  value={manualY}
                  onChange={(e) => setManualY(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 font-mono text-xs text-stone-900 outline-none focus:border-red-600"
                />
              </label>
              <label className="text-[11px] font-bold text-stone-700">
                w_pct (रुंदी %)
                <input
                  type="number"
                  step="0.5"
                  min={1}
                  max={100}
                  required
                  value={manualW}
                  onChange={(e) => setManualW(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 font-mono text-xs text-stone-900 outline-none focus:border-red-600"
                />
              </label>
              <label className="text-[11px] font-bold text-stone-700">
                h_pct (उंची %)
                <input
                  type="number"
                  step="0.5"
                  min={1}
                  max={100}
                  required
                  value={manualH}
                  onChange={(e) => setManualH(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 font-mono text-xs text-stone-900 outline-none focus:border-red-600"
                />
              </label>
            </div>

            <label className="mt-2.5 block text-[11px] font-bold text-stone-700">
              बातमीचे शीर्षक (title — ऐच्छिक)
              <input
                type="text"
                placeholder="उदा. जालना शहर मुख्य बातमी"
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs text-stone-900 outline-none focus:border-red-600"
              />
            </label>

            <button
              type="submit"
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-stone-900 px-3 py-2.5 text-xs font-extrabold text-white transition hover:bg-red-700 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>मॅन्युअल बॉक्स जोडा (Add Box)</span>
            </button>
          </form>
        </aside>
      </main>
    </div>
  );
}
