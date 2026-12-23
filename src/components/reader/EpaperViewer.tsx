"use client";

import "@/lib/polyfills";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Document, Page } from "react-pdf";
import { configurePdfWorker } from "@/lib/pdf-worker";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import {
  TransformComponent,
  TransformWrapper,
  useControls,
  type ReactZoomPanPinchRef,
} from "react-zoom-pan-pinch";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileUp,
  Flame,
  Home,
  Image as ImageIcon,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Scissors,
  Share2,
  Type,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  EDITIONS,
  HeadlineSnippet,
  NEWSPAPER_INFO,
  formatShortEnglishDate,
  getCanonicalReaderUrl,
  getEditionByDate,
  getEditionPreviewStoragePath,
  getTodayIsoIST,
  toMarathiDigits,
} from "@/lib/epaper-data";
import { createClient } from "@/lib/supabase/client";
import {
  EDITION_ARTICLE_COLUMNS,
  EDITION_READER_COLUMNS,
  EPAPERS_BUCKET,
  EditionArticleRecord,
  EditionRecord,
  getSupabaseEnv,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { cropPdfCanvasToPng } from "@/lib/canvas-crop";
import { AdSlot } from "@/components/AdSlot";
import { EditionCalendar } from "@/components/EditionCalendar";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleClipModal } from "@/components/reader/ArticleClipModal";
import { ReaderErrorBoundary } from "@/components/reader/ReaderErrorBoundary";
import { toast } from "sonner";

// Configure PDF.js worker once using the shared module helper
configurePdfWorker();

const SAMPLE_PDF_URL = "/demo/sample-edition.pdf";

interface ZoomToolbarControlsProps {
  scale: number;
  onResetState?: () => void;
}

function ZoomToolbarControls({ scale, onResetState }: ZoomToolbarControlsProps) {
  const { zoomIn, zoomOut, resetTransform } = useControls();
  const zoomPercent = Math.round(scale * 100);

  return (
    <div className="flex items-center rounded-xl border border-stone-200 bg-stone-50 p-0.5">
      <button
        type="button"
        onClick={() => zoomOut(0.35, 180)}
        disabled={scale <= 1.01}
        title="झूम कमी करा (Zoom Out)"
        aria-label="झूम कमी करा"
        className="rounded-lg p-1.5 text-stone-700 transition hover:bg-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
      >
        <ZoomOut className="h-4 w-4" />
      </button>
      <span className="min-w-[44px] text-center text-xs font-bold text-stone-800">
        {zoomPercent}%
      </span>
      <button
        type="button"
        onClick={() => zoomIn(0.35, 180)}
        disabled={scale >= 3.4}
        title="झूम वाढवा (Zoom In)"
        aria-label="झूम वाढवा"
        className="rounded-lg p-1.5 text-stone-700 transition hover:bg-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
      >
        <ZoomIn className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => {
          resetTransform(180);
          onResetState?.();
        }}
        title="झूम रीसेट करा (Reset Zoom)"
        aria-label="झूम रीसेट करा"
        className="rounded-lg border-l border-stone-200 px-2 py-1.5 text-xs font-bold text-stone-600 transition hover:bg-white hover:text-stone-900 cursor-pointer"
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

interface EpaperViewerProps {
  initialDate?: string;
  initialPage?: number;
  initialEdition?: string;
}

export default function EpaperViewer({
  initialDate: propDate,
  initialPage: propPage,
  initialEdition: propEdition,
}: EpaperViewerProps = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const todayIso = useMemo(() => getTodayIsoIST(), []);
  const dateParam = searchParams.get("date") ?? propDate ?? null;
  const hasExplicitDate = Boolean(dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam));
  const rawDate = hasExplicitDate ? dateParam! : todayIso;
  const activeEditionId = searchParams.get("edition") ?? propEdition ?? "main";
  const rawPageParam = Number(
    searchParams.get("page") ?? (propPage !== undefined ? String(propPage) : "1")
  );
  const initialPage =
    Number.isFinite(rawPageParam) && rawPageParam >= 1 ? rawPageParam : 1;

  const [numPages, setNumPages] = useState<number>(4);
  const [activePage, setActivePage] = useState<number>(initialPage);
  const [isDesktop, setIsDesktop] = useState<boolean>(true);

  const clampedPage = Math.max(1, Math.min(activePage, Math.max(1, numPages)));

  // Keep activePage synced on browser Back/Forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const queryPage = Number(params.get("page") ?? "");
      if (Number.isFinite(queryPage) && queryPage >= 1) {
        setActivePage(queryPage);
        return;
      }
      const viewMatch = /^\/view\/\d{4}-\d{2}-\d{2}\/(\d+)/.exec(
        window.location.pathname
      );
      if (viewMatch) {
        const pathPage = Number(viewMatch[1]);
        if (Number.isFinite(pathPage) && pathPage >= 1) {
          setActivePage(pathPage);
        }
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Track lg breakpoint so we never mount hidden duplicate <Document> thumbnail trees
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", update);
      return () => mq.removeEventListener("change", update);
    }
    // Fallback for Safari < 14 and older Chromium
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, []);

  const [pdfSource, setPdfSource] = useState<string>(SAMPLE_PDF_URL);
  const [remoteEdition, setRemoteEdition] = useState<EditionRecord | null>(null);
  const [customFileName, setCustomFileName] = useState<string | null>(null);
  const [pdfLoadError, setPdfLoadError] = useState<string | null>(null);

  const [zoomScale, setZoomScale] = useState<number>(1);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<"pages" | "mostRead">("pages");
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);
  const [calendarOpen, setCalendarOpen] = useState<boolean>(false);
  const [selectedStory, setSelectedStory] = useState<HeadlineSnippet | null>(null);
  const [enableTextLayer, setEnableTextLayer] = useState<boolean>(false);
  const [showThumbnails, setShowThumbnails] = useState<boolean>(true);
  const [failedStorageThumbs, setFailedStorageThumbs] = useState<Record<string, boolean>>({});

  const [articlesState, setArticlesState] = useState<{
    editionId: string;
    page: number;
    rows: EditionArticleRecord[];
  } | null>(null);
  const [cropMode, setCropMode] = useState<boolean>(false);
  const [cropDragRect, setCropDragRect] = useState<{
    xPct: number;
    yPct: number;
    wPct: number;
    hPct: number;
  } | null>(null);
  const [clipModalState, setClipModalState] = useState<{
    imageDataUrl: string;
    title: string | null;
    fromCropMode: boolean;
  } | null>(null);

  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const pageWrapperRef = useRef<HTMLDivElement | null>(null);
  const cropStartRef = useRef<{ xPct: number; yPct: number; clientX: number; clientY: number } | null>(null);
  const transformRef = useRef<ReactZoomPanPinchRef | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pageWidth, setPageWidth] = useState<number>(760);

  // Memoize PDF.js cMap and standardFontData options for Devanagari/Marathi fonts
  const documentOptions = useMemo(
    () => ({
      cMapUrl: "/cmaps/",
      cMapPacked: true,
      standardFontDataUrl: "/standard_fonts/",
    }),
    []
  );

  // Hydration-safe high-DPI render scale (2.5x–3.0x) so Marathi text stays razor-sharp at 1x and zoom
  const [windowDpr, setWindowDpr] = useState<number>(1);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const updateDpr = () => {
      setWindowDpr(window.devicePixelRatio || 1);
    };
    updateDpr();
    window.addEventListener("resize", updateDpr);
    return () => window.removeEventListener("resize", updateDpr);
  }, []);

  const renderDpr = useMemo(() => {
    const safeWidth = Math.max(280, pageWidth);
    // Guarantee ~2250px backing canvas width even on narrow 320px–420px mobile screens
    // so pinch-zoom Marathi text stays crisp while staying safely below iOS 16.7M pixel limit.
    const targetMinBackingPx = 2250;
    const targetMaxBackingPx = 2700;
    const minDprForWidth = targetMinBackingPx / safeWidth;
    const maxDprForWidth = targetMaxBackingPx / safeWidth;
    const desiredDpr = Math.max(windowDpr, 2.5, minDprForWidth);
    return Math.min(desiredDpr, maxDprForWidth);
  }, [windowDpr, pageWidth]);

  // Explicitly release previous page canvas GPU/bitmap memory on page change
  useEffect(() => {
    const prevCanvas = activeCanvasRef.current;
    return () => {
      if (prevCanvas) {
        prevCanvas.width = 0;
        prevCanvas.height = 0;
      }
    };
  }, [clampedPage, pdfSource]);

  const activeDate = remoteEdition?.publish_date && !hasExplicitDate
    ? remoteEdition.publish_date
    : rawDate;

  const edition = useMemo(
    () => getEditionByDate(activeDate, activeEditionId, todayIso),
    [activeDate, activeEditionId, todayIso]
  );

  // Fetch uploaded edition PDF from Supabase when configured
  useEffect(() => {
    if (customFileName) return;
    if (!isSupabaseConfigured()) return;

    let cancelled = false;
    const supabase = createClient();

    const query = hasExplicitDate
      ? supabase
          .from("editions")
          .select(EDITION_READER_COLUMNS)
          .eq("publish_date", rawDate)
          .maybeSingle()
      : supabase
          .from("editions")
          .select(EDITION_READER_COLUMNS)
          .order("publish_date", { ascending: false })
          .limit(1)
          .maybeSingle();

    query.then(({ data, error }) => {
      if (cancelled) return;
      if (!error && data && (data as EditionRecord).file_url) {
        const rec = data as EditionRecord;
        setRemoteEdition(rec);
        setPdfSource(rec.file_url);
        setPdfLoadError(null);
      } else {
        setRemoteEdition(null);
        setPdfSource(SAMPLE_PDF_URL);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [rawDate, hasExplicitDate, customFileName]);

  // Fetch mapped article hotspots for active edition & page (uncached)
  useEffect(() => {
    if (customFileName || !remoteEdition?.id || !isSupabaseConfigured()) {
      return;
    }

    const targetEditionId = remoteEdition.id;
    const targetPage = clampedPage;
    let cancelled = false;
    const supabase = createClient();

    supabase
      .from("edition_articles")
      .select(EDITION_ARTICLE_COLUMNS)
      .eq("edition_id", targetEditionId)
      .eq("page_number", targetPage)
      .order("created_at", { ascending: true })
      .then(({ data, error }) => {
        if (cancelled) return;
        setArticlesState({
          editionId: targetEditionId,
          page: targetPage,
          rows: !error && Array.isArray(data) ? (data as EditionArticleRecord[]) : [],
        });
      });

    return () => {
      cancelled = true;
    };
  }, [remoteEdition?.id, clampedPage, customFileName]);

  const pageArticles = useMemo(() => {
    if (
      customFileName ||
      !remoteEdition?.id ||
      !articlesState ||
      articlesState.editionId !== remoteEdition.id ||
      articlesState.page !== clampedPage
    ) {
      return [];
    }
    return articlesState.rows;
  }, [articlesState, clampedPage, customFileName, remoteEdition?.id]);

  // Clean up object URL if user uploaded a local PDF
  useEffect(() => {
    return () => {
      if (pdfSource.startsWith("blob:")) {
        URL.revokeObjectURL(pdfSource);
      }
    };
  }, [pdfSource]);

  // Measure reader canvas width cleanly with ResizeObserver
  useEffect(() => {
    const el = canvasContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const available = el.clientWidth;
      // Subtract slight padding so broadsheet sits cleanly inside canvas
      const computed = Math.max(280, Math.min(available - 24, 900));
      setPageWidth(computed);
    };

    updateWidth();
    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(updateWidth);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, [sidebarOpen]);

  const updateRoute = useCallback(
    (nextDate: string, nextEdition: string, nextPage: number) => {
      router.replace(
        `/reader?date=${nextDate}&edition=${nextEdition}&page=${nextPage}`,
        { scroll: false }
      );
    },
    [router]
  );

  const goToPage = useCallback(
    (targetPage: number) => {
      const clamped = Math.max(1, Math.min(targetPage, Math.max(1, numPages)));
      setActivePage(clamped);
      if (zoomScale > 1.01) {
        transformRef.current?.resetTransform(0);
        setZoomScale(1);
      }
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        if (url.pathname.startsWith("/view/")) {
          const nextPath = `/view/${activeDate}/${clamped}`;
          const nextSearch =
            activeEditionId && activeEditionId !== "main"
              ? `?edition=${encodeURIComponent(activeEditionId)}`
              : "";
          window.history.replaceState(
            window.history.state,
            "",
            `${nextPath}${nextSearch}`
          );
        } else {
          url.searchParams.set("date", activeDate);
          url.searchParams.set("edition", activeEditionId);
          url.searchParams.set("page", String(clamped));
          window.history.replaceState(window.history.state, "", url.toString());
        }
      }
      setMobileDrawerOpen(false);
    },
    [activeDate, activeEditionId, numPages, zoomScale]
  );

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (clipModalState) {
        if (e.key === "Escape") {
          setClipModalState(null);
          setCropMode(false);
          setCropDragRect(null);
        }
        return;
      }
      if (selectedStory) {
        if (e.key === "Escape") setSelectedStory(null);
        return;
      }
      if (cropMode && e.key === "Escape") {
        setCropMode(false);
        setCropDragRect(null);
        cropStartRef.current = null;
        return;
      }
      if (e.key === "ArrowRight") {
        goToPage(clampedPage + 1);
      } else if (e.key === "ArrowLeft") {
        goToPage(clampedPage - 1);
      } else if (e.key === "0") {
        transformRef.current?.resetTransform(180);
        setZoomScale(1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [clampedPage, clipModalState, cropMode, goToPage, selectedStory]);

  const handleLocalPdfSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (pdfSource.startsWith("blob:")) {
      URL.revokeObjectURL(pdfSource);
    }
    const objectUrl = URL.createObjectURL(file);
    setPdfLoadError(null);
    setCustomFileName(file.name);
    setPdfSource(objectUrl);
    setActivePage(1);
    transformRef.current?.resetTransform(0);
    setZoomScale(1);
    updateRoute(activeDate, activeEditionId, 1);
  };

  const handleResetToSamplePdf = () => {
    if (pdfSource.startsWith("blob:")) {
      URL.revokeObjectURL(pdfSource);
    }
    setPdfLoadError(null);
    setCustomFileName(null);
    setPdfSource(SAMPLE_PDF_URL);
    setActivePage(1);
    transformRef.current?.resetTransform(0);
    setZoomScale(1);
  };

  const handleCropRegion = useCallback(
    async (
      xPct: number,
      yPct: number,
      wPct: number,
      hPct: number,
      title: string | null,
      fromCropMode: boolean
    ) => {
      const canvas = activeCanvasRef.current;
      if (!canvas) {
        toast.error("पान अद्याप रेंडर होत आहे, कृपया एक क्षण थांबा.");
        return;
      }

      try {
        const rect = canvas.getBoundingClientRect();
        const dataUrl = await cropPdfCanvasToPng({
          canvas,
          xPct,
          yPct,
          wPct,
          hPct,
          displayWidth: rect.width,
          displayHeight: rect.height,
          dateStr: activeDate,
          pageNumber: clampedPage,
          logoUrl: NEWSPAPER_INFO.logoUrl,
          websiteUrl: "www.dailyshodhkarya.com",
        });

        if (!dataUrl) {
          toast.error("कात्रण तयार करताना त्रुटी आली.");
          return;
        }

        setClipModalState({
          imageDataUrl: dataUrl,
          title,
          fromCropMode,
        });
      } catch {
        toast.error("कात्रण तयार करताना त्रुटी आली.");
      }
    },
    [activeDate, clampedPage]
  );

  const getCropPointerPct = (clientX: number, clientY: number) => {
    const targetEl = activeCanvasRef.current ?? pageWrapperRef.current;
    if (!targetEl) return { xPct: 0, yPct: 0 };
    const rect = targetEl.getBoundingClientRect();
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

  const handleCropPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cropMode) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCropPointerPct(e.clientX, e.clientY);
    cropStartRef.current = {
      xPct: pt.xPct,
      yPct: pt.yPct,
      clientX: e.clientX,
      clientY: e.clientY,
    };
    setCropDragRect({ xPct: pt.xPct, yPct: pt.yPct, wPct: 0, hPct: 0 });
  };

  const handleCropPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cropMode || !cropStartRef.current) return;
    e.stopPropagation();
    const pt = getCropPointerPct(e.clientX, e.clientY);
    setCropDragRect({
      xPct: Math.min(cropStartRef.current.xPct, pt.xPct),
      yPct: Math.min(cropStartRef.current.yPct, pt.yPct),
      wPct: Math.abs(pt.xPct - cropStartRef.current.xPct),
      hPct: Math.abs(pt.yPct - cropStartRef.current.yPct),
    });
  };

  const handleCropPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cropStartRef.current) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const start = cropStartRef.current;
    const rect = cropDragRect;
    cropStartRef.current = null;
    setCropDragRect(null);

    const dxPx = Math.abs(e.clientX - start.clientX);
    const dyPx = Math.abs(e.clientY - start.clientY);

    // Ignore tiny accidental taps (< 24px width or height)
    if (!rect || dxPx < 24 || dyPx < 24) {
      return;
    }

    handleCropRegion(
      rect.xPct,
      rect.yPct,
      rect.wPct,
      rect.hPct,
      null,
      true
    );
  };

  const handleWhatsAppShare = () => {
    const canonicalUrl = getCanonicalReaderUrl(
      activeDate,
      clampedPage,
      activeEditionId
    );
    const formattedDate = formatShortEnglishDate(activeDate);
    const message = `Dainik Shodhkarya - ${formattedDate} - Page ${clampedPage}\n${canonicalUrl}`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const pageNumbers = useMemo(
    () => Array.from({ length: numPages }, (_, i) => i + 1),
    [numPages]
  );

  const formattedCounter = `${String(clampedPage).padStart(2, "0")} / ${String(
    numPages
  ).padStart(2, "0")}`;

  const isZoomed = zoomScale > 1.02;

  const thumbnailPanelProps = {
    showThumbnails,
    onToggleThumbnails: () => setShowThumbnails((prev) => !prev),
    pdfSource,
    documentOptions,
    pageNumbers,
    clampedPage,
    pagesMeta: edition.pages,
    remotePublishDate: remoteEdition?.publish_date ?? null,
    customFileName,
    failedStorageThumbs,
    onThumbError: (thumbKey: string) =>
      setFailedStorageThumbs((prev) =>
        prev[thumbKey] ? prev : { ...prev, [thumbKey]: true }
      ),
    onSelectPage: goToPage,
  };

  const renderMostReadList = () => (
    <div className="space-y-3">
      {remoteEdition?.summary && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs leading-relaxed text-stone-800">
          <span className="mb-1 block text-[11px] font-extrabold text-amber-900">
            आजच्या अंकाचा सारांश
          </span>
          {remoteEdition.summary}
        </div>
      )}
      <p className="text-[11px] font-semibold text-stone-500">
        आजच्या अंकातील ६ प्रमुख बातम्या — संपूर्ण बातमी वाचण्यासाठी क्लिक करा
      </p>
      {edition.mostRead.map((item, idx) => (
        <div
          key={item.id}
          className="rounded-xl border border-stone-200 bg-stone-50/60 p-3 transition hover:border-red-300 hover:bg-red-50/30"
        >
          <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
            <span className="text-red-700">
              {toMarathiDigits(idx + 1)}. {item.category}
            </span>
            <span className="text-stone-500">
              पान {toMarathiDigits(item.pageNumber)} • {item.views}
            </span>
          </div>
          <h3 className="text-xs font-extrabold leading-snug text-stone-900">
            {item.title}
          </h3>
          <p className="mt-1 text-[11px] leading-relaxed text-stone-600">
            {item.snippet}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedStory(item)}
              className="rounded-md bg-stone-900 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-red-700 cursor-pointer"
            >
              बातमी वाचा
            </button>
            <button
              type="button"
              onClick={() => goToPage(Math.min(item.pageNumber, numPages))}
              className="rounded-md border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-700 transition hover:border-red-400 hover:text-red-700 cursor-pointer"
            >
              पान {toMarathiDigits(item.pageNumber)} वर जा
            </button>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <TransformWrapper
      ref={transformRef}
      initialScale={1}
      minScale={1}
      maxScale={3.5}
      centerOnInit
      limitToBounds
      panning={{
        disabled: cropMode || !isZoomed,
        velocityDisabled: true,
        releaseAtBounds: true,
      }}
      pinch={{ disabled: cropMode, step: 5 }}
      doubleClick={{
        disabled: cropMode,
        mode: "toggle",
        step: 0.85,
        animationTime: 220,
      }}
      wheel={{ activationKeys: ["Control", "Meta"] }}
      onTransform={(_, state) => {
        setZoomScale(state.scale);
      }}
    >
      <div className="flex min-h-screen flex-col bg-[#efeae1]">
        {/* Hidden Local PDF File Input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf"
          onChange={handleLocalPdfSelect}
          className="hidden"
        />

        {/* 1. STICKY TOP TOOLBAR */}
        <header className="no-print sticky top-0 z-40 border-b border-stone-300 bg-white/95 backdrop-blur-md shadow-xs">
          <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
            {/* Left: Home Link + Active Edition Date Badge */}
            <div className="flex items-center gap-2 sm:gap-3">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-800 transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 sm:text-sm"
              >
                <Home className="h-4 w-4" />
                <span>मुखपृष्ठ</span>
              </Link>

              <div className="hidden items-center gap-2.5 border-l border-stone-200 pl-3 md:flex">
                <img
                  src={NEWSPAPER_INFO.logoUrl}
                  alt={NEWSPAPER_INFO.name}
                  className="h-8 w-auto object-contain"
                />
                <div className="flex flex-col">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-extrabold text-red-800">
                    <Calendar className="h-3 w-3" />
                    <span>{edition.displayDate}</span>
                  </span>
                  <span className="mt-0.5 px-1 text-[11px] font-medium text-stone-500">
                    {customFileName ?? remoteEdition?.title ?? edition.editionLabel}
                  </span>
                </div>
              </div>
            </div>

            {/* Center: Horizontally Scrollable Dynamic Page Pills + Counter */}
            <div className="order-3 flex w-full items-center justify-center gap-2 border-t border-stone-100 pt-2 sm:order-2 sm:w-auto sm:border-t-0 sm:pt-0">
              <div
                className="flex max-w-[calc(100vw-110px)] items-center gap-1 overflow-x-auto rounded-xl border border-stone-200 bg-stone-100 p-1 sm:max-w-[340px] md:max-w-[420px]"
                role="tablist"
                aria-label="पाने निवडा"
              >
                {pageNumbers.map((pageNum) => {
                  const isActive = pageNum === clampedPage;
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => goToPage(pageNum)}
                      className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition cursor-pointer sm:px-3 ${
                        isActive
                          ? "bg-red-700 text-white shadow-xs"
                          : "text-stone-700 hover:bg-white hover:text-stone-900"
                      }`}
                    >
                      P{pageNum}
                    </button>
                  );
                })}
              </div>

              <span
                className="shrink-0 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 font-mono text-xs font-bold text-stone-800"
                aria-label="सध्याचे पान"
              >
                {formattedCounter}
              </span>
            </div>

            {/* Right: Zoom Controls + WhatsApp Share + Download PDF + Sidebar Toggle */}
            <div className="order-2 flex items-center gap-1.5 sm:order-3">
              <ZoomToolbarControls
                scale={zoomScale}
                onResetState={() => setZoomScale(1)}
              />

              <button
                type="button"
                onClick={() => {
                  setCropMode((prev) => !prev);
                  setCropDragRect(null);
                }}
                title="बातमीचे कात्रण घ्या (Crop News)"
                aria-label="बातमीचे कात्रण घ्या"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition cursor-pointer ${
                  cropMode
                    ? "border-red-700 bg-red-700 text-white shadow-xs"
                    : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                }`}
              >
                <Scissors className="h-4 w-4" />
                <span className="hidden md:inline">
                  {cropMode ? "कात्रण चालू" : "कात्रण घ्या"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleWhatsAppShare}
                title="WhatsApp वर शेअर करा"
                aria-label="WhatsApp वर शेअर करा"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-600 hover:text-white cursor-pointer"
              >
                <Share2 className="h-4 w-4" />
                <span className="hidden xl:inline">शेअर</span>
              </button>

              <a
                href={pdfSource}
                download={customFileName ?? `Dainik-Shodhkarya-${edition.date}.pdf`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-red-700"
                title="PDF डाउनलोड करा"
              >
                <Download className="h-4 w-4" />
                <span className="hidden sm:inline">PDF डाउनलोड</span>
              </a>

              <button
                type="button"
                onClick={() => setSidebarOpen((prev) => !prev)}
                title={sidebarOpen ? "साइडबार लपवा" : "साइडबार दाखवा"}
                aria-label={sidebarOpen ? "साइडबार लपवा" : "साइडबार दाखवा"}
                className="hidden items-center justify-center rounded-xl border border-stone-200 bg-white p-2 text-stone-700 transition hover:bg-stone-100 lg:inline-flex cursor-pointer"
              >
                {sidebarOpen ? (
                  <PanelRightClose className="h-4 w-4" />
                ) : (
                  <PanelRightOpen className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Secondary Quick Date, Edition & Local PDF Test Strip */}
          <div className="border-t border-stone-100 bg-stone-50/90">
            <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-xs sm:px-5">
              <div className="flex items-center gap-2">
                <span className="font-bold text-stone-800 md:hidden">
                  {edition.displayDate}
                </span>
                <span className="hidden font-semibold text-stone-600 md:inline">
                  पिंच-टू-झूम, डबल-टॅप झूम व ← / → कीबोर्ड नेव्हिगेशन उपलब्ध
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEnableTextLayer((prev) => !prev)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                    enableTextLayer
                      ? "border-stone-900 bg-stone-900 text-white"
                      : "border-stone-300 bg-white text-stone-700 hover:border-red-400 hover:text-red-700"
                  }`}
                  title="मजकूर निवड (Text Layer) चालू/बंद करा"
                >
                  <Type className="h-3.5 w-3.5" />
                  <span>{enableTextLayer ? "टेक्स्ट लेयर: चालू" : "टेक्स्ट लेयर: बंद"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCalendarOpen((prev) => !prev)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                    calendarOpen
                      ? "border-red-600 bg-red-700 text-white"
                      : "border-stone-300 bg-white text-stone-700 hover:border-red-400 hover:text-red-700"
                  }`}
                >
                  <Calendar className="h-3.5 w-3.5" />
                  <span>अंक कॅलेंडर</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-700 transition hover:border-red-400 hover:text-red-700 cursor-pointer"
                >
                  <FileUp className="h-3.5 w-3.5 text-red-700" />
                  <span>स्थानिक PDF तपासा</span>
                </button>

                {customFileName && (
                  <button
                    type="button"
                    onClick={handleResetToSamplePdf}
                    className="rounded-md bg-amber-100 px-2 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-200 cursor-pointer"
                  >
                    मूळ अंकावर परत या
                  </button>
                )}

                <select
                  aria-label="आवृत्ती बदला"
                  value={activeEditionId}
                  onChange={(e) =>
                    updateRoute(activeDate, e.target.value, clampedPage)
                  }
                  className="rounded-md border border-stone-200 bg-white px-2 py-1 text-xs font-semibold text-stone-800 outline-none focus:border-red-600"
                >
                  {EDITIONS.map((ed) => (
                    <option key={ed.id} value={ed.id}>
                      {ed.label}
                    </option>
                  ))}
                </select>

                <input
                  aria-label="तारीख बदला"
                  type="date"
                  min="2026-01-01"
                  max={
                    remoteEdition?.publish_date &&
                    remoteEdition.publish_date > todayIso
                      ? remoteEdition.publish_date
                      : todayIso
                  }
                  value={activeDate}
                  onChange={(e) => {
                    if (e.target.value) {
                      updateRoute(e.target.value, activeEditionId, 1);
                    }
                  }}
                  className="rounded-md border border-stone-200 bg-white px-2 py-0.5 text-xs font-semibold text-stone-800 outline-none focus:border-red-600"
                />
              </div>
            </div>
          </div>
        </header>

        {/* MAIN BODY */}
        <main className="mx-auto w-full max-w-[1480px] flex-1 space-y-5 px-3 py-4 sm:px-5 sm:py-5">
          {/* COLLAPSIBLE ARCHIVE CALENDAR PANEL */}
          {calendarOpen && (
            <div className="no-print mx-auto max-w-2xl">
              <EditionCalendar
                selectedDate={activeDate}
                editionId={activeEditionId}
                compact
                onDateSelect={() => {
                  setActivePage(1);
                  setCalendarOpen(false);
                }}
              />
            </div>
          )}

          {/* AD SLOT 1: TOP LEADERBOARD */}
          <AdSlot variant="leaderboard" slotLabel="Advertisement • जाहिरात" />

          {/* READER + DESKTOP COLLAPSIBLE SIDEBAR */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            {/* MAIN READER CANVAS */}
            <section
              ref={canvasContainerRef}
              className={`relative rounded-2xl border border-stone-300 bg-[#e4ddd0] p-2.5 shadow-inner sm:p-4 ${
                sidebarOpen ? "lg:col-span-8" : "lg:col-span-12"
              }`}
            >
              {/* Top Canvas Page Navigation Strip */}
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => goToPage(clampedPage - 1)}
                  disabled={clampedPage <= 1}
                  className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-800 shadow-xs transition hover:border-red-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>मागील पान</span>
                </button>

                <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-extrabold text-stone-800 shadow-2xs">
                  पान {toMarathiDigits(clampedPage)} / {toMarathiDigits(numPages)}
                </span>

                <button
                  type="button"
                  onClick={() => goToPage(clampedPage + 1)}
                  disabled={clampedPage >= numPages}
                  className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-800 shadow-xs transition hover:border-red-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <span>पुढील पान</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {/* Crop Mode Hint Strip */}
              {cropMode && (
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900">
                  <span className="inline-flex items-center gap-1.5">
                    <Scissors className="h-4 w-4 text-red-700" />
                    <span>
                      बातमीचा भाग निवडण्यासाठी ड्रॅग करा (Drag over any news to crop)
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCropMode(false);
                      setCropDragRect(null);
                      cropStartRef.current = null;
                    }}
                    className="rounded-lg border border-amber-400 bg-white px-3 py-1 text-[11px] font-extrabold text-stone-800 hover:bg-stone-100 cursor-pointer"
                  >
                    रद्द करा (Cancel)
                  </button>
                </div>
              )}

              {/* Floating Left / Right Edge Arrows */}
              <button
                type="button"
                onClick={() => goToPage(clampedPage - 1)}
                disabled={clampedPage <= 1}
                aria-label="मागील पान"
                title="मागील पान"
                className="absolute left-3 top-1/2 z-30 -translate-y-1/2 rounded-full border border-stone-300 bg-white/95 p-2.5 text-stone-800 shadow-lg backdrop-blur-xs transition hover:bg-red-700 hover:text-white disabled:pointer-events-none disabled:opacity-30 sm:left-5 sm:p-3 cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => goToPage(clampedPage + 1)}
                disabled={clampedPage >= numPages}
                aria-label="पुढील पान"
                title="पुढील पान"
                className="absolute right-3 top-1/2 z-30 -translate-y-1/2 rounded-full border border-stone-300 bg-white/95 p-2.5 text-stone-800 shadow-lg backdrop-blur-xs transition hover:bg-red-700 hover:text-white disabled:pointer-events-none disabled:opacity-30 sm:right-5 sm:p-3 cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>

              {/* Zoom / Pan Canvas Wrapper */}
              <ReaderErrorBoundary pdfUrl={pdfSource}>
              <div
                className={`relative flex min-h-[460px] items-center justify-center overflow-hidden rounded-xl border border-stone-300 bg-[#d8d0c2] ${
                  isZoomed ? "cursor-grab active:cursor-grabbing" : "touch-pan-y"
                }`}
              >
                {pdfLoadError ? (
                  <div className="mx-auto max-w-md rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-md m-6">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                      <AlertTriangle className="h-6 w-6" />
                    </div>
                    <h2 className="text-base font-extrabold text-stone-900">
                      PDF फाइल लोड होऊ शकली नाही
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                      {pdfLoadError} — थेट PDF उघडा किंवा डाउनलोड करा.
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      <a
                        href={pdfSource}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800"
                      >
                        <ExternalLink className="h-4 w-4" />
                        <span>थेट PDF उघडा</span>
                      </a>
                      <a
                        href={pdfSource}
                        download={customFileName ?? `Dainik-Shodhkarya-${edition.date}.pdf`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50"
                      >
                        <Download className="h-4 w-4" />
                        <span>डाउनलोड</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                      >
                        <FileUp className="h-4 w-4" />
                        <span>स्थानिक PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleResetToSamplePdf}
                        className="rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                      >
                        पुन्हा प्रयत्न करा
                      </button>
                    </div>
                  </div>
                ) : (
                  <TransformComponent
                    wrapperStyle={{
                      width: "100%",
                      height: "100%",
                      touchAction: cropMode || isZoomed ? "none" : "pan-y",
                    }}
                    contentStyle={{
                      width: "100%",
                      display: "flex",
                      justifyContent: "center",
                    }}
                  >
                    <div className="py-2 sm:py-4">
                      <Document
                        file={pdfSource}
                        options={documentOptions}
                        onLoadSuccess={({ numPages: loadedPages }) => {
                          setPdfLoadError(null);
                          setNumPages(loadedPages);
                        }}
                        onLoadError={(err) => {
                          setPdfLoadError(
                            err?.message || "PDF लोड करताना त्रुटी आली."
                          );
                        }}
                        onSourceError={(err) => {
                          setPdfLoadError(
                            err?.message || "PDF स्रोत लोड होऊ शकला नाही."
                          );
                        }}
                        loading={
                          <div
                            style={{ width: pageWidth }}
                            className="aspect-[2/3] animate-pulse rounded-lg bg-[#fbf8f3] p-6 shadow-xl"
                          >
                            <div className="h-8 w-2/3 rounded bg-stone-200" />
                            <div className="mt-4 h-4 w-1/2 rounded bg-stone-200" />
                            <div className="mt-6 grid grid-cols-3 gap-4">
                              <div className="h-64 rounded bg-stone-200" />
                              <div className="h-64 rounded bg-stone-200" />
                              <div className="h-64 rounded bg-stone-200" />
                            </div>
                          </div>
                        }
                      >
                        <motion.div
                          key={`${pdfSource}-${activeDate}-${clampedPage}`}
                          initial={{ opacity: 0.45 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.16 }}
                          className="overflow-hidden rounded-lg bg-[#fbf8f3] shadow-2xl ring-1 ring-stone-300"
                        >
                          {/* Dynamic Date/Edition Masthead Strip */}
                          <div className="flex items-center justify-between border-b border-stone-300 bg-stone-100 px-3 py-1.5 text-[11px] font-bold text-stone-700">
                            <span>
                              {NEWSPAPER_INFO.name} •{" "}
                              {remoteEdition?.title ?? edition.editionLabel}
                            </span>
                            <span>
                              {remoteEdition?.publish_date ?? edition.displayDate} | पान{" "}
                              {toMarathiDigits(clampedPage)} /{" "}
                              {toMarathiDigits(numPages)}
                            </span>
                          </div>

                          <div ref={pageWrapperRef} className="relative inline-block">
                            <Page
                              key={`page-${clampedPage}`}
                              pageNumber={clampedPage}
                              width={pageWidth}
                              devicePixelRatio={renderDpr}
                              canvasRef={(canvas) => {
                                activeCanvasRef.current = canvas;
                              }}
                              renderTextLayer={enableTextLayer}
                              renderAnnotationLayer={enableTextLayer}
                              onRenderError={(err) => {
                                setPdfLoadError(
                                  err?.message || "पान रेंडर करताना त्रुटी आली."
                                );
                              }}
                              loading={
                                <div
                                  style={{ width: pageWidth }}
                                  className="flex aspect-[2/3] items-center justify-center bg-[#fbf8f3] text-xs font-bold text-stone-500"
                                >
                                  पान {toMarathiDigits(clampedPage)} लोड होत आहे...
                                </div>
                              }
                            />

                            {/* Mapped Interactive Article Hotspots */}
                            {!cropMode &&
                              pageArticles.map((art) => (
                                <button
                                  key={art.id}
                                  type="button"
                                  onClick={() =>
                                    handleCropRegion(
                                      Number(art.x_pct),
                                      Number(art.y_pct),
                                      Number(art.w_pct),
                                      Number(art.h_pct),
                                      art.title,
                                      false
                                    )
                                  }
                                  title={art.title || "बातमीचे कात्रण वाचा"}
                                  aria-label={art.title || "बातमीचे कात्रण वाचा"}
                                  style={{
                                    left: `${art.x_pct}%`,
                                    top: `${art.y_pct}%`,
                                    width: `${art.w_pct}%`,
                                    height: `${art.h_pct}%`,
                                  }}
                                  className="group absolute z-20 cursor-pointer border border-transparent transition hover:border-red-600/80 hover:bg-red-500/15 focus:outline-none focus:ring-2 focus:ring-red-600"
                                >
                                  {art.title && (
                                    <span className="pointer-events-none absolute left-1 top-1 hidden max-w-[220px] truncate rounded bg-stone-900/90 px-2 py-0.5 text-[10px] font-bold text-white shadow group-hover:block">
                                      {art.title}
                                    </span>
                                  )}
                                </button>
                              ))}

                            {/* Manual Drag-to-Crop Pointer Selection Layer */}
                            {cropMode && (
                              <div
                                onPointerDown={handleCropPointerDown}
                                onPointerMove={handleCropPointerMove}
                                onPointerUp={handleCropPointerUp}
                                onPointerCancel={handleCropPointerUp}
                                style={{ touchAction: "none" }}
                                className="absolute inset-0 z-30 cursor-crosshair bg-black/5"
                              />
                            )}

                            {/* Active Manual Crop Selection Rectangle */}
                            {cropDragRect &&
                              cropDragRect.wPct > 0 &&
                              cropDragRect.hPct > 0 && (
                                <div
                                  style={{
                                    left: `${cropDragRect.xPct}%`,
                                    top: `${cropDragRect.yPct}%`,
                                    width: `${cropDragRect.wPct}%`,
                                    height: `${cropDragRect.hPct}%`,
                                  }}
                                  className="pointer-events-none absolute z-40 border-2 border-dashed border-red-700 bg-red-500/20"
                                />
                              )}
                          </div>
                        </motion.div>
                      </Document>
                    </div>
                  </TransformComponent>
                )}
              </div>
              </ReaderErrorBoundary>

              {/* Bottom Status Row */}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] font-semibold text-stone-600">
                <span>
                  {isZoomed
                    ? "ड्रॅग करून पान हलवा • डबल-टॅप किंवा रीसेट बटणाने १x वर या"
                    : "झूम करण्यासाठी डबल-टॅप करा, पिंच करा किंवा + बटण दाबा"}
                </span>
                <span>
                  पान {toMarathiDigits(clampedPage)} / {toMarathiDigits(numPages)}
                </span>
              </div>
            </section>

            {/* DESKTOP COLLAPSIBLE RIGHT SIDEBAR */}
            {sidebarOpen && isDesktop && (
              <aside className="hidden space-y-5 lg:col-span-4 lg:block">
                <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
                  <div className="grid grid-cols-2 gap-1 border-b border-stone-200 bg-stone-50 p-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveTab("pages")}
                      className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition cursor-pointer ${
                        activeTab === "pages"
                          ? "bg-white text-red-700 shadow-xs ring-1 ring-stone-200"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      <BookOpen className="h-4 w-4" />
                      <span>पाने (Pages)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("mostRead")}
                      className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition cursor-pointer ${
                        activeTab === "mostRead"
                          ? "bg-white text-red-700 shadow-xs ring-1 ring-stone-200"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      <Flame className="h-4 w-4" />
                      <span>सर्वाधिक वाचलेल्या</span>
                    </button>
                  </div>

                  <div className="max-h-[600px] overflow-y-auto p-4">
                    {activeTab === "pages" ? (
                      <PagesThumbnailsPanel {...thumbnailPanelProps} />
                    ) : (
                      renderMostReadList()
                    )}
                  </div>
                </div>

                {/* AD SLOT 2: DESKTOP SIDEBAR SQUARE/RECTANGLE */}
                <AdSlot variant="sidebar" slotLabel="Advertisement • जाहिरात" />
              </aside>
            )}
          </div>

          {/* MOBILE BOTTOM TABBED PANEL + DRAWER TOGGLE */}
          {!isDesktop && (
          <section className="lg:hidden">
            <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
              <div className="grid grid-cols-2 gap-1 border-b border-stone-200 bg-stone-50 p-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab("pages")}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition cursor-pointer ${
                    activeTab === "pages"
                      ? "bg-white text-red-700 shadow-xs ring-1 ring-stone-200"
                      : "text-stone-600"
                  }`}
                >
                  <BookOpen className="h-4 w-4" />
                  <span>पाने (Pages)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("mostRead")}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition cursor-pointer ${
                    activeTab === "mostRead"
                      ? "bg-white text-red-700 shadow-xs ring-1 ring-stone-200"
                      : "text-stone-600"
                  }`}
                >
                  <Flame className="h-4 w-4" />
                  <span>सर्वाधिक वाचलेल्या</span>
                </button>
              </div>
              <div className="p-4">
                {activeTab === "pages"
                  ? !mobileDrawerOpen && (
                      <PagesThumbnailsPanel {...thumbnailPanelProps} />
                    )
                  : renderMostReadList()}
              </div>
            </div>

            {/* Mobile Floating Quick Drawer Trigger */}
            <div className="fixed bottom-4 right-4 z-30">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-4 py-2.5 text-xs font-extrabold text-white shadow-xl ring-2 ring-white/80 hover:bg-red-700 cursor-pointer"
              >
                <BookOpen className="h-4 w-4 text-red-400" />
                <span>पाने व बातम्या</span>
              </button>
            </div>
          </section>
          )}

          {/* AD SLOT 3: BOTTOM BANNER */}
          <AdSlot variant="banner" slotLabel="Advertisement • जाहिरात" />
        </main>

        {/* MOBILE BOTTOM DRAWER */}
        <AnimatePresence>
          {mobileDrawerOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-xs lg:hidden"
            >
              <motion.div
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "spring", damping: 28, stiffness: 300 }}
                onClick={(e) => e.stopPropagation()}
                className="max-h-[82vh] w-full overflow-hidden rounded-t-3xl bg-white shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
                  <span className="text-sm font-extrabold text-stone-900">
                    {activeTab === "pages"
                      ? "सर्व पाने निवडा"
                      : "सर्वाधिक वाचलेल्या बातम्या"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileDrawerOpen(false)}
                    aria-label="बंद करा"
                    className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1 border-b border-stone-100 bg-stone-50 p-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab("pages")}
                    className={`rounded-xl py-2 text-xs font-extrabold ${
                      activeTab === "pages"
                        ? "bg-white text-red-700 shadow-xs"
                        : "text-stone-600"
                    }`}
                  >
                    पाने (Pages)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("mostRead")}
                    className={`rounded-xl py-2 text-xs font-extrabold ${
                      activeTab === "mostRead"
                        ? "bg-white text-red-700 shadow-xs"
                        : "text-stone-600"
                    }`}
                  >
                    सर्वाधिक वाचलेल्या
                  </button>
                </div>
                <div className="max-h-[62vh] overflow-y-auto p-4">
                  {activeTab === "pages" ? (
                    <PagesThumbnailsPanel {...thumbnailPanelProps} />
                  ) : (
                    renderMostReadList()
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ARTICLE MODAL FOR MOST READ SNIPPETS */}
        <AnimatePresence>
          {selectedStory && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedStory(null)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
            >
              <motion.div
                initial={{ scale: 0.96, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.96, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
              >
                <div className="mb-3 flex items-start justify-between gap-3 border-b border-stone-200 pb-3">
                  <div>
                    <span className="inline-block rounded-md bg-red-100 px-2.5 py-0.5 text-xs font-extrabold text-red-800">
                      {selectedStory.category} • पान{" "}
                      {toMarathiDigits(selectedStory.pageNumber)}
                    </span>
                    <h2 className="mt-2 font-serif text-xl font-extrabold leading-snug text-stone-900">
                      {selectedStory.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedStory(null)}
                    aria-label="बंद करा"
                    className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <p className="text-sm leading-relaxed text-stone-700">
                  {selectedStory.fullText}
                </p>

                <div className="mt-5 flex items-center justify-between border-t border-stone-100 pt-4">
                  <span className="text-xs font-semibold text-stone-500">
                    {edition.displayDate} • {NEWSPAPER_INFO.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      goToPage(Math.min(selectedStory.pageNumber, numPages));
                      setSelectedStory(null);
                    }}
                    className="rounded-lg bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-800 cursor-pointer"
                  >
                    मूळ पान {toMarathiDigits(selectedStory.pageNumber)} पहा
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        {/* ARTICLE CLIP MODAL (HOTSPOTS & MANUAL CROP) */}
        <ArticleClipModal
          isOpen={Boolean(clipModalState)}
          imageDataUrl={clipModalState?.imageDataUrl ?? null}
          title={clipModalState?.title ?? null}
          dateStr={activeDate}
          pageNumber={clampedPage}
          onClose={() => {
            setClipModalState(null);
            setCropMode(false);
            setCropDragRect(null);
          }}
          onCropAgain={
            clipModalState?.fromCropMode
              ? () => {
                  setClipModalState(null);
                  setCropMode(true);
                  setCropDragRect(null);
                }
              : undefined
          }
        />

        <SiteFooter latestDate={activeDate} />
      </div>
    </TransformWrapper>
  );
}

interface PagesThumbnailsPanelProps {
  showThumbnails: boolean;
  onToggleThumbnails: () => void;
  pdfSource: string;
  documentOptions: {
    cMapUrl: string;
    cMapPacked: boolean;
    standardFontDataUrl: string;
  };
  pageNumbers: number[];
  clampedPage: number;
  pagesMeta: { title: string }[];
  remotePublishDate: string | null;
  customFileName: string | null;
  failedStorageThumbs: Record<string, boolean>;
  onThumbError: (thumbKey: string) => void;
  onSelectPage: (pageNum: number) => void;
}

function PagesThumbnailsPanel({
  showThumbnails,
  onToggleThumbnails,
  pdfSource,
  documentOptions,
  pageNumbers,
  clampedPage,
  pagesMeta,
  remotePublishDate,
  customFileName,
  failedStorageThumbs,
  onThumbError,
  onSelectPage,
}: PagesThumbnailsPanelProps) {
  const supabaseUrl = getSupabaseEnv()?.url ?? null;
  const canTryStorageThumb = (pageNum: number) =>
    Boolean(
      remotePublishDate &&
        supabaseUrl &&
        !customFileName &&
        !failedStorageThumbs[`${pdfSource}::${pageNum}`]
    );
  const needsPdfThumbFallback = pageNumbers.some((n) => !canTryStorageThumb(n));

  const thumbnailGrid = (
    <div className="grid grid-cols-2 gap-3">
      {pageNumbers.map((pageNum) => {
        const isActive = pageNum === clampedPage;
        const meta = pagesMeta[pageNum - 1];
        const thumbKey = `${pdfSource}::${pageNum}`;
        const storageUrl =
          canTryStorageThumb(pageNum) && remotePublishDate && supabaseUrl
            ? `${supabaseUrl}/storage/v1/object/public/${EPAPERS_BUCKET}/${getEditionPreviewStoragePath(
                remotePublishDate,
                pageNum
              )}`
            : null;

        return (
          <button
            key={pageNum}
            type="button"
            onClick={() => onSelectPage(pageNum)}
            className={`group overflow-hidden rounded-xl border text-left transition cursor-pointer ${
              isActive
                ? "border-red-600 bg-red-50/40 ring-2 ring-red-200"
                : "border-stone-200 bg-stone-50/60 hover:border-red-300"
            }`}
          >
            <div className="relative flex aspect-[2/3] w-full items-center justify-center overflow-hidden bg-[#fbf8f3]">
              {storageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={storageUrl}
                  alt={`दैनिक शोध कार्य • पान ${toMarathiDigits(pageNum)}`}
                  loading="lazy"
                  decoding="async"
                  onError={() => onThumbError(thumbKey)}
                  className="h-full w-full object-cover object-top transition duration-200 group-hover:scale-[1.02]"
                />
              ) : (
                <Page
                  pageNumber={pageNum}
                  width={130}
                  devicePixelRatio={1}
                  renderTextLayer={false}
                  renderAnnotationLayer={false}
                  className="flex h-full w-full items-start justify-center [&>canvas]:!h-auto [&>canvas]:!w-full"
                  loading={
                    <div className="h-full w-full animate-pulse bg-stone-100" />
                  }
                />
              )}
              <span
                className={`absolute left-1.5 top-1.5 rounded-md px-2 py-0.5 text-[11px] font-extrabold shadow-sm ${
                  isActive
                    ? "bg-red-700 text-white"
                    : "bg-stone-900/85 text-white"
                }`}
              >
                P{pageNum}
              </span>
            </div>
            <div className="flex items-center justify-between gap-1.5 p-2">
              <p className="truncate text-xs font-bold text-stone-900">
                {meta ? meta.title : `पान ${toMarathiDigits(pageNum)}`}
              </p>
              <span className="shrink-0 text-[10px] font-semibold text-stone-500">
                पान {toMarathiDigits(pageNum)}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2">
        <span className="text-[11px] font-semibold text-stone-600">
          {showThumbnails ? "पान थंबनेल प्रीव्ह्यू चालू" : "लो-मेमरी यादी (जलद व हलकी)"}
        </span>
        <button
          type="button"
          onClick={onToggleThumbnails}
          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-700 transition hover:border-red-400 hover:text-red-700 cursor-pointer"
        >
          <ImageIcon className="h-3.5 w-3.5" />
          <span>{showThumbnails ? "थंबनेल्स लपवा" : "थंबनेल्स लोड करा"}</span>
        </button>
      </div>

      {showThumbnails ? (
        needsPdfThumbFallback ? (
          <Document
            file={pdfSource}
            options={documentOptions}
            loading={
              <div className="grid grid-cols-2 gap-3">
                {pageNumbers.map((n) => (
                  <div
                    key={n}
                    className="aspect-[2/3] animate-pulse rounded-xl bg-stone-200"
                  />
                ))}
              </div>
            }
            error={
              <p className="py-6 text-center text-xs font-semibold text-stone-500">
                थंबनेल्स लोड करण्यात अडचण आली.
              </p>
            }
          >
            {thumbnailGrid}
          </Document>
        ) : (
          thumbnailGrid
        )
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {pageNumbers.map((pageNum) => {
            const isActive = pageNum === clampedPage;
            const meta = pagesMeta[pageNum - 1];
            return (
              <button
                key={pageNum}
                type="button"
                onClick={() => onSelectPage(pageNum)}
                className={`flex flex-col justify-between rounded-xl border p-3 text-left transition cursor-pointer ${
                  isActive
                    ? "border-red-600 bg-red-50/70 ring-2 ring-red-200"
                    : "border-stone-200 bg-stone-50/70 hover:border-red-300 hover:bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                      isActive
                        ? "bg-red-700 text-white"
                        : "bg-stone-900 text-white"
                    }`}
                  >
                    P{pageNum}
                  </span>
                  <span className="text-[11px] font-semibold text-stone-500">
                    पान {toMarathiDigits(pageNum)}
                  </span>
                </div>
                <p className="mt-2 text-xs font-bold leading-snug text-stone-900">
                  {meta ? meta.title : `दैनिक शोध कार्य • पान ${toMarathiDigits(pageNum)}`}
                </p>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
