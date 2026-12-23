"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  FileUp,
  Home,
  Image as ImageIcon,
  Loader2,
  LogOut,
  Megaphone,
  MousePointerSquareDashed,
  Newspaper,
  PlusCircle,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  ADS_BUCKET,
  EDITIONS_PAGE_SIZE,
  EDITION_ADMIN_COLUMNS,
  EPAPERS_BUCKET,
  EditionRecord,
  HOME_PREVIEW_AD_SLOT,
  NEWS_BRIEF_COLUMNS,
  NewsBriefRecord,
  SITE_AD_COLUMNS,
  SiteAdRecord,
  extractStoragePathFromUrl,
  getSupabaseEnv,
} from "@/lib/supabase/config";
import {
  NEWSPAPER_INFO,
  formatMarathiDate,
  getEditionOgPreviewStoragePath,
  getEditionPreviewStoragePath,
  toMarathiDigits,
} from "@/lib/epaper-data";
import {
  generateAllEditionPreviews,
} from "@/lib/preview-sync";

interface AdminDashboardProps {
  userEmail: string;
  initialEditions: EditionRecord[];
  initialHasMore?: boolean;
  initialBriefs?: NewsBriefRecord[];
  initialHomeAd?: SiteAdRecord | null;
}

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildCleanEditionSlug(title: string): string {
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!ascii || ascii === "main-edition") return "main";
  return ascii.slice(0, 32);
}

function formatFileSizeMb(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(2)} MB`;
}

export function AdminDashboard({
  userEmail,
  initialEditions,
  initialHasMore = false,
  initialBriefs = [],
  initialHomeAd = null,
}: AdminDashboardProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const adFileInputRef = useRef<HTMLInputElement | null>(null);

  const [homeAd, setHomeAd] = useState<SiteAdRecord | null>(initialHomeAd);
  const [adTitle, setAdTitle] = useState<string>(initialHomeAd?.title ?? "");
  const [adLinkUrl, setAdLinkUrl] = useState<string>(
    initialHomeAd?.link_url ?? ""
  );
  const [selectedAdFile, setSelectedAdFile] = useState<File | null>(null);
  const [adLocalPreviewUrl, setAdLocalPreviewUrl] = useState<string | null>(null);
  const [isSavingAd, setIsSavingAd] = useState<boolean>(false);
  const [isResettingAd, setIsResettingAd] = useState<boolean>(false);

  useEffect(() => {
    return () => {
      if (adLocalPreviewUrl) {
        URL.revokeObjectURL(adLocalPreviewUrl);
      }
    };
  }, [adLocalPreviewUrl]);

  const [editions, setEditions] = useState<EditionRecord[]>(initialEditions);
  const [hasMore, setHasMore] = useState<boolean>(initialHasMore);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);

  const [briefs, setBriefs] = useState<NewsBriefRecord[]>(initialBriefs);
  const [briefTitle, setBriefTitle] = useState<string>("");
  const [briefSummary, setBriefSummary] = useState<string>("");
  const [briefSourceName, setBriefSourceName] = useState<string>("दैनिक शोध कार्य");
  const [briefSourceUrl, setBriefSourceUrl] = useState<string>("");
  const [isSavingBrief, setIsSavingBrief] = useState<boolean>(false);
  const [deletingBriefId, setDeletingBriefId] = useState<string | null>(null);
  const [publishDate, setPublishDate] = useState<string>(getLocalTodayIso);
  const [title, setTitle] = useState<string>("Main Edition");
  const [summary, setSummary] = useState<string>("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [uploadStep, setUploadStep] = useState<
    "idle" | "uploading" | "saving" | "done"
  >("idle");
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);

  const [deleteTarget, setDeleteTarget] = useState<EditionRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [syncingPreviewEditionId, setSyncingPreviewEditionId] = useState<
    string | null
  >(null);
  const autoSyncedLatestRef = useRef<string | null>(null);

  // Automatically generate missing WhatsApp & thumbnail previews for recent editions when opening /admin
  useEffect(() => {
    const recent = editions.slice(0, 2);
    if (recent.length === 0) return;
    const batchKey = recent.map((ed) => ed.id).join(",");
    if (autoSyncedLatestRef.current === batchKey) return;
    const { url: supabaseUrl } = getSupabaseEnv();
    if (!supabaseUrl) return;
    autoSyncedLatestRef.current = batchKey;

    const base = supabaseUrl.replace(/\/+$/, "");
    let cancelled = false;

    const syncMissing = async () => {
      const supabase = createClient();
      for (const ed of recent) {
        if (cancelled) break;
        const p1Url = `${base}/storage/v1/object/public/${EPAPERS_BUCKET}/${getEditionPreviewStoragePath(ed.publish_date, 1)}`;
        const ogUrl = `${base}/storage/v1/object/public/${EPAPERS_BUCKET}/${getEditionOgPreviewStoragePath(ed.publish_date, 1)}`;
        try {
          const [p1Res, ogRes] = await Promise.all([
            fetch(p1Url, { method: "HEAD", cache: "no-store" }),
            fetch(ogUrl, { method: "HEAD", cache: "no-store" }),
          ]);
          if (cancelled) break;
          if (p1Res.ok && ogRes.ok) continue;

          const count = await generateAllEditionPreviews(
            supabase,
            ed.file_url,
            ed.publish_date,
            12
          );
          if (!cancelled && count > 0) {
            const ogPublicUrl = supabase.storage
              .from(EPAPERS_BUCKET)
              .getPublicUrl(getEditionOgPreviewStoragePath(ed.publish_date, 1))
              .data.publicUrl;
            await supabase
              .from("editions")
              .update({ thumbnail_url: ogPublicUrl })
              .eq("id", ed.id);
            setEditions((prev) =>
              prev.map((item) =>
                item.id === ed.id ? { ...item, thumbnail_url: ogPublicUrl } : item
              )
            );
            toast.success(
              `${ed.publish_date} साठी ${toMarathiDigits(count)} पानांचे WhatsApp व थंबनेल प्रिव्ह्यू तयार झाले!`
            );
          }
        } catch {
          // Best-effort sync
        }
      }
    };

    void syncMissing();

    return () => {
      cancelled = true;
    };
  }, [editions]);

  const handleSyncEditionPreviews = async (ed: EditionRecord) => {
    if (syncingPreviewEditionId) return;
    setSyncingPreviewEditionId(ed.id);
    try {
      const supabase = createClient();
      const count = await generateAllEditionPreviews(
        supabase,
        ed.file_url,
        ed.publish_date,
        12
      );
      if (count > 0) {
        const ogPublicUrl = supabase.storage
          .from(EPAPERS_BUCKET)
          .getPublicUrl(getEditionOgPreviewStoragePath(ed.publish_date, 1))
          .data.publicUrl;
        await supabase
          .from("editions")
          .update({ thumbnail_url: ogPublicUrl })
          .eq("id", ed.id);
        setEditions((prev) =>
          prev.map((item) =>
            item.id === ed.id ? { ...item, thumbnail_url: ogPublicUrl } : item
          )
        );
        toast.success(
          `${ed.publish_date} साठी ${toMarathiDigits(count)} पानांचे WhatsApp प्रिव्ह्यू अपलोड झाले!`
        );
      } else {
        toast.error("प्रिव्ह्यू इमेज तयार होऊ शकली नाही.");
      }
    } finally {
      setSyncingPreviewEditionId(null);
    }
  };

  const isSubmitting = uploadStep === "uploading" || uploadStep === "saving";

  const progressPercent = useMemo(() => {
    if (uploadStep === "uploading") return 50;
    if (uploadStep === "saving") return 88;
    if (uploadStep === "done") return 100;
    return 0;
  }, [uploadStep]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      toast.success("यशस्वीरित्या लॉगआउट झाले.");
      router.push("/admin/login");
      router.refresh();
    } catch {
      toast.error("लॉगआउट करताना त्रुटी आली.");
      setIsLoggingOut(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      toast.error("कृपया फक्त PDF फाइल (.pdf) निवडा.");
      e.target.value = "";
      return;
    }
    setSelectedFile(file);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publishDate) {
      toast.error("कृपया अंकाची तारीख निवडा.");
      return;
    }
    if (!title.trim()) {
      toast.error("कृपया आवृत्तीचे नाव (Title) लिहा.");
      return;
    }
    if (!selectedFile) {
      toast.error("कृपया अपलोड करण्यासाठी PDF फाइल निवडा.");
      return;
    }

    const supabase = createClient();
    const cleanSlug = buildCleanEditionSlug(title);
    const storagePath = `editions/${publishDate}-${cleanSlug}.pdf`;

    try {
      setUploadStep("uploading");

      // 1. Upload PDF to Supabase Storage bucket 'epapers' (upsert: true)
      const { error: uploadError } = await supabase.storage
        .from(EPAPERS_BUCKET)
        .upload(storagePath, selectedFile, {
          upsert: true,
          contentType: "application/pdf",
          cacheControl: "3600",
        });

      if (uploadError) {
        throw new Error(`Storage upload failed: ${uploadError.message}`);
      }

      // 2. Get public URL
      const { data: publicData } = supabase.storage
        .from(EPAPERS_BUCKET)
        .getPublicUrl(storagePath);

      const fileUrl = publicData.publicUrl;
      // Best-effort Page 1..N preview JPEG generation for WhatsApp link preview cards & reader thumbnails
      const previewCount = await generateAllEditionPreviews(
        supabase,
        selectedFile,
        publishDate,
        12
      );
      const thumbnailUrl =
        previewCount > 0
          ? supabase.storage
              .from(EPAPERS_BUCKET)
              .getPublicUrl(getEditionOgPreviewStoragePath(publishDate, 1)).data
              .publicUrl
          : null;

      setUploadStep("saving");

      // 3. Atomic UPSERT into public.editions on publish_date (eliminates select-then-write race condition)
      const payload = {
        title: title.trim(),
        publish_date: publishDate,
        file_url: fileUrl,
        ...(thumbnailUrl ? { thumbnail_url: thumbnailUrl } : {}),
        summary: summary.trim() || null,
      };

      const { data, error: upsertError } = await supabase
        .from("editions")
        .upsert(payload, { onConflict: "publish_date" })
        .select(EDITION_ADMIN_COLUMNS)
        .single();

      if (upsertError) {
        throw new Error(`Database upsert failed: ${upsertError.message}`);
      }

      const savedRecord = data as EditionRecord;

      setUploadStep("done");

      if (savedRecord) {
        setEditions((prev) => {
          const filtered = prev.filter(
            (item) =>
              item.id !== savedRecord!.id &&
              item.publish_date !== savedRecord!.publish_date
          );
          return [savedRecord!, ...filtered].sort((a, b) =>
            b.publish_date.localeCompare(a.publish_date)
          );
        });
      }

      const targetReaderUrl = `/reader?date=${publishDate}`;
      toast.success("आजचा अंक यशस्वीरित्या प्रकाशित झाला!", {
        description: `${publishDate} • ${title.trim()}`,
        duration: 6000,
        action: {
          label: "ई-पेपर पहा",
          onClick: () => router.push(targetReaderUrl),
        },
      });

      setSelectedFile(null);
      setSummary("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setTimeout(() => setUploadStep("idle"), 1500);
    } catch (err) {
      setUploadStep("idle");
      const msg =
        err instanceof Error ? err.message : "अंक अपलोड करताना त्रुटी आली.";
      toast.error(msg);
    }
  };

  const handleLoadMore = async () => {
    const lastEdition = editions[editions.length - 1];
    if (!lastEdition || isLoadingMore) return;

    setIsLoadingMore(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("editions")
        .select(EDITION_ADMIN_COLUMNS)
        .lt("publish_date", lastEdition.publish_date)
        .order("publish_date", { ascending: false })
        .limit(EDITIONS_PAGE_SIZE + 1);

      if (error) throw new Error(error.message);

      const rows = (data as EditionRecord[] | null) ?? [];
      const more = rows.length > EDITIONS_PAGE_SIZE;
      const pageSlice = more ? rows.slice(0, EDITIONS_PAGE_SIZE) : rows;
      setHasMore(more);
      setEditions((prev) => [...prev, ...pageSlice]);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "पुढील अंक लोड करताना त्रुटी आली."
      );
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const supabase = createClient();

    try {
      const storagePath = extractStoragePathFromUrl(deleteTarget.file_url);
      if (storagePath) {
        const { error: storageErr } = await supabase.storage
          .from(EPAPERS_BUCKET)
          .remove([storagePath]);
        if (storageErr) {
          throw new Error(`Storage delete failed: ${storageErr.message}`);
        }
      }

      // Best-effort cleanup of generated Page 1 preview images
      void supabase.storage
        .from(EPAPERS_BUCKET)
        .remove([
          getEditionPreviewStoragePath(deleteTarget.publish_date, 1),
          getEditionOgPreviewStoragePath(deleteTarget.publish_date, 1),
        ]);

      const { error: dbErr } = await supabase
        .from("editions")
        .delete()
        .eq("id", deleteTarget.id);

      if (dbErr) {
        throw new Error(`Database delete failed: ${dbErr.message}`);
      }

      setEditions((prev) =>
        prev.filter((item) => item.id !== deleteTarget.id)
      );
      toast.success(`${deleteTarget.publish_date} चा अंक हटवला आहे.`);
      setDeleteTarget(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "अंक हटवताना त्रुटी आली.";
      toast.error(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleAddBrief = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!briefTitle.trim()) {
      toast.error("कृपया बातमीचा मथळा लिहा.");
      return;
    }

    setIsSavingBrief(true);
    try {
      const supabase = createClient();
      const payload = {
        title: briefTitle.trim(),
        summary: briefSummary.trim() || null,
        source_name: briefSourceName.trim() || "दैनिक शोध कार्य",
        source_url: briefSourceUrl.trim() || null,
        published_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from("news_briefs")
        .insert(payload)
        .select(NEWS_BRIEF_COLUMNS)
        .single();

      if (error) throw new Error(error.message);

      if (data) {
        setBriefs((prev) => [data as NewsBriefRecord, ...prev]);
      }
      setBriefTitle("");
      setBriefSummary("");
      setBriefSourceUrl("");
      toast.success("ठळक बातमी जोडली आहे!");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "बातमी जोडताना त्रुटी आली."
      );
    } finally {
      setIsSavingBrief(false);
    }
  };

  const handleDeleteBrief = async (id: string) => {
    setDeletingBriefId(id);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("news_briefs")
        .delete()
        .eq("id", id);

      if (error) throw new Error(error.message);

      setBriefs((prev) => prev.filter((item) => item.id !== id));
      toast.success("बातमी हटवली आहे.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "बातमी हटवताना त्रुटी आली."
      );
    } finally {
      setDeletingBriefId(null);
    }
  };

  const handleAdFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (adLocalPreviewUrl) {
      URL.revokeObjectURL(adLocalPreviewUrl);
      setAdLocalPreviewUrl(null);
    }
    if (!file) {
      setSelectedAdFile(null);
      return;
    }
    const allowed = ["image/png", "image/jpeg", "image/webp"];
    if (!allowed.includes(file.type)) {
      toast.error("कृपया फक्त PNG, JPEG किंवा WebP इमेज निवडा.");
      e.target.value = "";
      return;
    }
    setSelectedAdFile(file);
    setAdLocalPreviewUrl(URL.createObjectURL(file));
  };

  const handleSaveHomeAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAdFile && !homeAd?.image_url) {
      toast.error("कृपया अपलोड करण्यासाठी जाहिरातीची इमेज निवडा.");
      return;
    }

    setIsSavingAd(true);
    try {
      const supabase = createClient();
      let finalImageUrl = homeAd?.image_url ?? "";

      if (selectedAdFile) {
        const ext =
          selectedAdFile.name.split(".").pop()?.toLowerCase() || "png";
        const safeExt = ["png", "jpg", "jpeg", "webp"].includes(ext)
          ? ext
          : "png";
        const adPath = `home-preview/${Date.now()}.${safeExt}`;

        const { error: uploadErr } = await supabase.storage
          .from(ADS_BUCKET)
          .upload(adPath, selectedAdFile, {
            upsert: true,
            contentType: selectedAdFile.type,
            cacheControl: "3600",
          });

        if (uploadErr) {
          console.error("Supabase Storage ad upload error:", uploadErr);
          throw new Error(`Ad image upload failed: ${uploadErr.message}`);
        }

        const publicUrl = supabase.storage
          .from(ADS_BUCKET)
          .getPublicUrl(adPath).data.publicUrl;

        if (!publicUrl) {
          console.error("getPublicUrl returned empty URL for path:", adPath);
          throw new Error("Could not generate public URL for uploaded ad image.");
        }

        finalImageUrl = publicUrl;
      }

      const payload = {
        slot: HOME_PREVIEW_AD_SLOT,
        title: adTitle.trim() || null,
        image_url: finalImageUrl,
        link_url: adLinkUrl.trim() || null,
        is_active: true,
        updated_at: new Date().toISOString(),
      };

      const { data, error: upsertErr } = await supabase
        .from("site_ads")
        .upsert(payload, { onConflict: "slot" })
        .select(SITE_AD_COLUMNS)
        .single();

      if (upsertErr) {
        console.error("Supabase site_ads upsert error:", upsertErr);
        throw new Error(`Database save failed: ${upsertErr.message}`);
      }

      setHomeAd(data as SiteAdRecord);
      setSelectedAdFile(null);
      if (adLocalPreviewUrl) {
        URL.revokeObjectURL(adLocalPreviewUrl);
        setAdLocalPreviewUrl(null);
      }
      if (adFileInputRef.current) {
        adFileInputRef.current.value = "";
      }
      toast.success("होम पेज जाहिरात यशस्वीरित्या सेव्ह झाली (Ad Saved)!");
    } catch (err) {
      console.error("handleSaveHomeAd failed:", err);
      toast.error(
        err instanceof Error
          ? err.message
          : "जाहिरात सेव्ह करताना त्रुटी आली (Failed to save ad)."
      );
    } finally {
      setIsSavingAd(false);
    }
  };

  const handleResetHomeAd = async () => {
    setIsResettingAd(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("site_ads")
        .update({
          is_active: false,
          updated_at: new Date().toISOString(),
        })
        .eq("slot", HOME_PREVIEW_AD_SLOT);

      if (error) {
        throw new Error(error.message);
      }

      setHomeAd((prev) => (prev ? { ...prev, is_active: false } : null));
      setSelectedAdFile(null);
      if (adLocalPreviewUrl) {
        URL.revokeObjectURL(adLocalPreviewUrl);
        setAdLocalPreviewUrl(null);
      }
      if (adFileInputRef.current) {
        adFileInputRef.current.value = "";
      }
      toast.success(
        "जाहिरात काढली आहे — आता मुखपृष्ठावर डीफॉल्ट अंक पूर्वावलोकन दिसेल."
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "जाहिरात काढताना त्रुटी आली (Failed to reset ad)."
      );
    } finally {
      setIsResettingAd(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f4ef]">
      {/* ADMIN HEADER */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="overflow-hidden rounded-lg border border-stone-200 bg-white p-1"
            >
              <img
                src={NEWSPAPER_INFO.logoUrl}
                alt={NEWSPAPER_INFO.name}
                className="h-9 w-auto object-contain"
              />
            </Link>
            <div>
              <h1 className="text-sm font-extrabold text-stone-900 sm:text-base">
                संपादकीय अ‍ॅडमिन डॅशबोर्ड
              </h1>
              <p className="text-[11px] font-medium text-stone-500">
                लॉगिन: <span className="text-stone-800">{userEmail}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-700 transition hover:bg-stone-100"
            >
              <Home className="h-4 w-4" />
              <span className="hidden sm:inline">मुखपृष्ठ</span>
            </Link>
            <Link
              href="/reader"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-700 transition hover:bg-stone-100"
            >
              <BookOpen className="h-4 w-4" />
              <span className="hidden sm:inline">ई-पेपर रीडर</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-red-700 disabled:opacity-60 cursor-pointer"
            >
              {isLoggingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
              <span>लॉगआउट (Logout)</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:py-8">
        {/* DAILY UPLOAD FORM */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-700">
                <UploadCloud className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-stone-900">
                  दैनिक अंक अपलोड करा (Daily Upload)
                </h2>
                <p className="text-xs text-stone-500">
                  मोबाईल किंवा संगणकावरून आजचा ई-पेपर PDF थेट प्रकाशित करा
                </p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">
              Bucket: {EPAPERS_BUCKET}
            </span>
          </div>

          <form onSubmit={handleUploadSubmit} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="publish-date"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-700"
                >
                  <Calendar className="h-3.5 w-3.5 text-red-700" />
                  <span>अंकाची तारीख (Edition Date)</span>
                </label>
                <input
                  id="publish-date"
                  type="date"
                  required
                  value={publishDate}
                  onChange={(e) => setPublishDate(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-stone-50/50 px-3.5 py-2.5 text-sm font-semibold text-stone-900 outline-none focus:border-red-600 focus:bg-white focus:ring-2 focus:ring-red-100"
                />
              </div>

              <div>
                <label
                  htmlFor="edition-title"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-700"
                >
                  <FileText className="h-3.5 w-3.5 text-red-700" />
                  <span>आवृत्ती शीर्षक (Edition Title)</span>
                </label>
                <input
                  id="edition-title"
                  type="text"
                  required
                  placeholder="उदा. Main Edition / जालना मुख्य आवृत्ती"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-stone-50/50 px-3.5 py-2.5 text-sm font-semibold text-stone-900 outline-none focus:border-red-600 focus:bg-white focus:ring-2 focus:ring-red-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="edition-summary"
                className="mb-1.5 block text-xs font-bold text-stone-700"
              >
                प्रमुख मथळे / सारांश (Short Headlines / Summary — ऐच्छिक)
              </label>
              <textarea
                id="edition-summary"
                rows={3}
                placeholder="आजच्या अंकातील प्रमुख बातम्या थोडक्यात लिहा (SEO व वाचकांसाठी उपयुक्त)..."
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-red-600 focus:bg-white focus:ring-2 focus:ring-red-100"
              />
            </div>

            {/* PDF File Picker */}
            <div>
              <label className="mb-1.5 block text-xs font-bold text-stone-700">
                ई-पेपर PDF फाइल (.pdf)
              </label>
              <div
                onClick={() => fileInputRef.current?.click()}
                className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-stone-300 bg-stone-50/70 px-4 py-7 text-center transition hover:border-red-400 hover:bg-red-50/30"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {selectedFile ? (
                  <div className="flex flex-col items-center gap-2">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                      <CheckCircle2 className="h-6 w-6" />
                    </div>
                    <p className="text-sm font-extrabold text-stone-900 break-all">
                      {selectedFile.name}
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-stone-900 px-3 py-0.5 text-xs font-bold text-white">
                        {formatFileSizeMb(selectedFile.size)}
                      </span>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setSelectedFile(null);
                          if (fileInputRef.current)
                            fileInputRef.current.value = "";
                        }}
                        className="rounded-full border border-stone-300 bg-white px-2.5 py-0.5 text-xs font-bold text-stone-600 hover:bg-stone-100"
                      >
                        बदला
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-red-100 text-red-700">
                      <FileUp className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-bold text-stone-800">
                      PDF फाइल निवडण्यासाठी येथे टॅप करा
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      फक्त .pdf फॉरमॅट • समान तारखेची फाइल असल्यास आपोआप अपडेट होईल
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* Progress Bar */}
            {uploadStep !== "idle" && (
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5">
                <div className="mb-2 flex items-center justify-between text-xs font-bold text-stone-700">
                  <span>
                    {uploadStep === "uploading" &&
                      "१/२: Supabase Storage मध्ये PDF अपलोड होत आहे..."}
                    {uploadStep === "saving" &&
                      "२/२: डेटाबेसमध्ये अंकाची नोंद जतन होत आहे..."}
                    {uploadStep === "done" && "पूर्ण झाले! अंक प्रकाशित झाला."}
                  </span>
                  <span>{progressPercent}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200">
                  <div
                    className="h-full rounded-full bg-red-700 transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-stone-500">
                फाइल पाथ:{" "}
                <code className="rounded bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-700">
                  editions/{publishDate || "YYYY-MM-DD"}-
                  {buildCleanEditionSlug(title)}.pdf
                </code>
              </p>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-red-700 px-6 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>अपलोड होत आहे...</span>
                  </>
                ) : (
                  <>
                    <UploadCloud className="h-4 w-4" />
                    <span>अंक प्रकाशित करा</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </section>

        {/* MANAGE HOME AD BANNER ("ताजा अंक पूर्वावलोकन" AD SLOT) */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-700">
                <Megaphone className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-stone-900">
                  जाहिरात अपलोड करा (Manage Home Ad Banner)
                </h2>
                <p className="text-xs text-stone-500">
                  मुखपृष्ठावरील &ldquo;ताजा अंक पूर्वावलोकन&rdquo; बॉक्समध्ये वैयक्तिक जाहिरात दाखवा
                </p>
              </div>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-bold ${homeAd?.is_active
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-stone-100 text-stone-600"
                }`}
            >
              {homeAd?.is_active
                ? "सक्रिय (Active: home_preview)"
                : "निष्क्रिय (डीफॉल्ट पूर्वावलोकन)"}
            </span>
          </div>

          <form onSubmit={handleSaveHomeAd} className="space-y-5">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-12 md:items-start">
              {/* Live Thumbnail Preview */}
              <div className="md:col-span-5">
                <p className="mb-1.5 text-xs font-bold text-stone-700">
                  सध्याचे पूर्वावलोकन (Live Ad Preview)
                </p>
                <div className="flex min-h-[180px] flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-stone-50 p-3 text-center">
                  {adLocalPreviewUrl || (homeAd?.is_active && homeAd?.image_url) ? (
                    <img
                      src={adLocalPreviewUrl || homeAd?.image_url || ""}
                      alt={adTitle || "Home Ad Preview"}
                      className="block w-full h-auto max-h-[240px] rounded-lg object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 py-6 text-stone-400">
                      <ImageIcon className="h-8 w-8" />
                      <p className="text-xs font-semibold text-stone-500">
                        कोणतीही सक्रिय जाहिरात नाही (डीफॉल्ट पान १ दिसेल)
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Controls */}
              <div className="space-y-4 md:col-span-7">
                <div>
                  <label
                    htmlFor="home-ad-file"
                    className="mb-1.5 block text-xs font-bold text-stone-700"
                  >
                    जाहिरात इमेज निवडा (PNG, JPEG, WebP)
                  </label>
                  <input
                    id="home-ad-file"
                    ref={adFileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleAdFileChange}
                    className="w-full cursor-pointer rounded-xl border border-stone-300 bg-stone-50/60 px-3 py-2 text-xs font-semibold text-stone-700 file:mr-3 file:rounded-lg file:border-0 file:bg-stone-900 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white hover:file:bg-red-700"
                  />
                </div>

                <div>
                  <label
                    htmlFor="home-ad-title"
                    className="mb-1.5 block text-xs font-bold text-stone-700"
                  >
                    जाहिरात शीर्षक / Alt Text (ऐच्छिक)
                  </label>
                  <input
                    id="home-ad-title"
                    type="text"
                    placeholder="उदा. जालना फर्निचर सेल - खास ऑफर"
                    value={adTitle}
                    onChange={(e) => setAdTitle(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-stone-50/50 px-3.5 py-2.5 text-sm font-medium text-stone-900 outline-none focus:border-red-600 focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="home-ad-link"
                    className="mb-1.5 block text-xs font-bold text-stone-700"
                  >
                    क्लिक केल्यावर उघडणारी लिंक / WhatsApp URL (ऐच्छिक)
                  </label>
                  <input
                    id="home-ad-link"
                    type="url"
                    placeholder="https://wa.me/919422725251 किंवा https://..."
                    value={adLinkUrl}
                    onChange={(e) => setAdLinkUrl(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-red-600 focus:bg-white"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={isSavingAd}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-700 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-red-800 disabled:opacity-60 cursor-pointer"
                  >
                    {isSavingAd ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>सेव्ह होत आहे...</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="h-4 w-4" />
                        <span>Upload &amp; Save Ad</span>
                      </>
                    )}
                  </button>

                  {homeAd?.is_active && (
                    <button
                      type="button"
                      disabled={isResettingAd}
                      onClick={handleResetHomeAd}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700 transition hover:bg-red-700 hover:text-white disabled:opacity-60 cursor-pointer"
                    >
                      {isResettingAd ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                      <span>Remove / Reset Ad</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </form>
        </section>

        {/* OPTIONAL QUICK DAILY BRIEFS SECTION */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Newspaper className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-stone-900">
                  आजच्या ठळक बातम्या (Daily Briefs — ऐच्छिक)
                </h2>
                <p className="text-xs text-stone-500">
                  मुखपृष्ठावर दिसणाऱ्या संक्षिप्त मराठी बातम्या येथे जोडा किंवा हटवा
                </p>
              </div>
            </div>
            <span className="rounded-full bg-stone-100 px-3 py-1 text-[11px] font-bold text-stone-700">
              एकूण {toMarathiDigits(briefs.length)} बातम्या
            </span>
          </div>

          <form onSubmit={handleAddBrief} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="brief-title"
                  className="mb-1.5 block text-xs font-bold text-stone-700"
                >
                  बातमीचा मथळा (Headline)
                </label>
                <input
                  id="brief-title"
                  type="text"
                  required
                  placeholder="उदा. जालना शहरातील पाणीपुरवठा योजनेला वेग"
                  value={briefTitle}
                  onChange={(e) => setBriefTitle(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-stone-50/50 px-3.5 py-2.5 text-sm font-semibold text-stone-900 outline-none focus:border-red-600 focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="brief-source"
                  className="mb-1.5 block text-xs font-bold text-stone-700"
                >
                  स्रोत / विभाग (Source Name)
                </label>
                <input
                  id="brief-source"
                  type="text"
                  placeholder="दैनिक शोध कार्य"
                  value={briefSourceName}
                  onChange={(e) => setBriefSourceName(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-stone-50/50 px-3.5 py-2.5 text-sm font-semibold text-stone-900 outline-none focus:border-red-600 focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="brief-summary"
                  className="mb-1.5 block text-xs font-bold text-stone-700"
                >
                  थोडक्यात माहिती (Summary — ऐच्छिक)
                </label>
                <textarea
                  id="brief-summary"
                  rows={2}
                  placeholder="१-२ ओळींत बातमीचा तपशील..."
                  value={briefSummary}
                  onChange={(e) => setBriefSummary(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-stone-50/50 px-3.5 py-2 text-sm text-stone-900 outline-none focus:border-red-600 focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="brief-url"
                  className="mb-1.5 block text-xs font-bold text-stone-700"
                >
                  बाह्य लिंक (Source URL — ऐच्छिक)
                </label>
                <input
                  id="brief-url"
                  type="url"
                  placeholder="https://..."
                  value={briefSourceUrl}
                  onChange={(e) => setBriefSourceUrl(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-red-600 focus:bg-white"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSavingBrief}
                className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {isSavingBrief ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>जतन होत आहे...</span>
                  </>
                ) : (
                  <>
                    <PlusCircle className="h-4 w-4" />
                    <span>बातमी जोडा</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {briefs.length > 0 && (
            <div className="mt-6 space-y-2.5 border-t border-stone-100 pt-5">
              {briefs.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50/60 p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                      <span className="rounded bg-red-100 px-2 py-0.5 text-red-800">
                        {item.source_name || "दैनिक शोध कार्य"}
                      </span>
                      {item.published_at && (
                        <span className="text-stone-500">
                          {item.published_at.slice(0, 10)}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-bold text-stone-900">
                      {item.title}
                    </p>
                    {item.summary && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-stone-600">
                        {item.summary}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={deletingBriefId === item.id}
                    onClick={() => handleDeleteBrief(item.id)}
                    className="inline-flex shrink-0 items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 transition hover:bg-red-700 hover:text-white disabled:opacity-50 cursor-pointer"
                  >
                    {deletingBriefId === item.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    <span>Delete</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* MANAGE PAST EDITIONS */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-stone-900">
                प्रकाशित अंकांची यादी (Manage Past Editions)
              </h2>
              <p className="text-xs text-stone-500">
                एकूण {toMarathiDigits(editions.length)} अंक उपलब्ध (नवीनतम प्रथम)
              </p>
            </div>
          </div>

          {editions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 p-8 text-center">
              <p className="text-sm font-bold text-stone-700">
                अद्याप कोणताही अंक अपलोड केलेला नाही.
              </p>
              <p className="mt-1 text-xs text-stone-500">
                वरील फॉर्ममधून पहिला ई-पेपर PDF अपलोड करा.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 text-xs font-extrabold uppercase text-stone-500">
                      <th className="py-3 pr-4">तारीख (Date)</th>
                      <th className="py-3 px-4">शीर्षक व सारांश (Title)</th>
                      <th className="py-3 px-4">PDF फाइल</th>
                      <th className="py-3 pl-4 text-right">कृती (Actions)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {editions.map((ed) => {
                      const marathiDate = formatMarathiDate(ed.publish_date);
                      return (
                        <tr key={ed.id} className="hover:bg-stone-50/70">
                          <td className="whitespace-nowrap py-3.5 pr-4 align-top">
                            <span className="block font-mono text-xs font-bold text-stone-900">
                              {ed.publish_date}
                            </span>
                            <span className="text-[11px] text-stone-500">
                              {marathiDate.full}
                            </span>
                          </td>
                          <td className="max-w-md py-3.5 px-4 align-top">
                            <p className="font-bold text-stone-900">
                              {ed.title}
                            </p>
                            {ed.summary && (
                              <p className="mt-0.5 line-clamp-2 text-xs text-stone-600">
                                {ed.summary}
                              </p>
                            )}
                          </td>
                          <td className="whitespace-nowrap py-3.5 px-4 align-top">
                            <a
                              href={ed.file_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-bold text-stone-700 transition hover:border-red-300 hover:text-red-700"
                            >
                              <span>PDF लिंक</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </td>
                          <td className="whitespace-nowrap py-3.5 pl-4 text-right align-top">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleSyncEditionPreviews(ed)}
                                disabled={syncingPreviewEditionId === ed.id}
                                title="WhatsApp शेअर प्रिव्ह्यू इमेजेस तयार करा"
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-600 hover:text-white disabled:opacity-60 cursor-pointer"
                              >
                                {syncingPreviewEditionId === ed.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <ImageIcon className="h-3.5 w-3.5" />
                                )}
                                <span>Preview</span>
                              </button>
                              <Link
                                href={`/admin/map/${ed.id}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100"
                              >
                                <MousePointerSquareDashed className="h-3.5 w-3.5" />
                                <span>Map Articles</span>
                              </Link>
                              <Link
                                href={`/reader?date=${ed.publish_date}`}
                                className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-red-700"
                              >
                                <BookOpen className="h-3.5 w-3.5" />
                                <span>View</span>
                              </Link>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(ed)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 transition hover:bg-red-700 hover:text-white cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Cards */}
              <div className="space-y-3 md:hidden">
                {editions.map((ed) => {
                  const marathiDate = formatMarathiDate(ed.publish_date);
                  return (
                    <div
                      key={ed.id}
                      className="rounded-xl border border-stone-200 bg-stone-50/60 p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="inline-block rounded-md bg-red-50 px-2 py-0.5 font-mono text-[11px] font-bold text-red-800">
                            {ed.publish_date}
                          </span>
                          <p className="mt-1 text-xs text-stone-500">
                            {marathiDate.full}
                          </p>
                        </div>
                        <a
                          href={ed.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-700"
                        >
                          <span>PDF</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>

                      <h3 className="mt-2 text-sm font-extrabold text-stone-900">
                        {ed.title}
                      </h3>
                      {ed.summary && (
                        <p className="mt-1 line-clamp-2 text-xs text-stone-600">
                          {ed.summary}
                        </p>
                      )}

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleSyncEditionPreviews(ed)}
                          disabled={syncingPreviewEditionId === ed.id}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 py-2 text-[11px] font-bold text-emerald-800 disabled:opacity-60 cursor-pointer"
                        >
                          {syncingPreviewEditionId === ed.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <ImageIcon className="h-3.5 w-3.5" />
                          )}
                          <span>Preview</span>
                        </button>
                        <Link
                          href={`/admin/map/${ed.id}`}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-amber-300 bg-amber-50 py-2 text-[11px] font-bold text-amber-900"
                        >
                          <MousePointerSquareDashed className="h-3.5 w-3.5" />
                          <span>Map</span>
                        </Link>
                        <Link
                          href={`/reader?date=${ed.publish_date}`}
                          className="inline-flex items-center justify-center gap-1 rounded-lg bg-stone-900 py-2 text-xs font-bold text-white"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          <span>View</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ed)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50 py-2 text-xs font-bold text-red-700 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* Cursor/Keyset Pagination Load More */}
              {hasMore && (
                <div className="mt-5 flex justify-center border-t border-stone-100 pt-4">
                  <button
                    type="button"
                    onClick={handleLoadMore}
                    disabled={isLoadingMore}
                    className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-stone-50 px-5 py-2.5 text-xs font-bold text-stone-800 transition hover:border-red-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-60 cursor-pointer"
                  >
                    {isLoadingMore ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>लोड होत आहे...</span>
                      </>
                    ) : (
                      <span>अधिक जुने अंक पहा (Load More)</span>
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {/* DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div
          onClick={() => !isDeleting && setDeleteTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-stone-900">
                  अंक कायमचा हटवायचा का?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-stone-600">
                  <strong className="text-stone-900">
                    {deleteTarget.publish_date} ({deleteTarget.title})
                  </strong>{" "}
                  हा अंक Supabase Storage (`epapers`) आणि डेटाबेस मधून कायमचा हटवला जाईल.
                </p>
              </div>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                aria-label="बंद करा"
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50 cursor-pointer"
              >
                रद्द करा
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-60 cursor-pointer"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>हटवत आहे...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>हो, Delete करा</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
