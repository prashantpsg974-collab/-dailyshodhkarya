"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Mail,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { NEWSPAPER_INFO } from "@/lib/epaper-data";

export default function AdminLoginPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configured) {
      toast.error("Supabase पर्यावरण व्हेरिएबल्स (env vars) अद्याप सेट केलेले नाहीत.");
      return;
    }

    if (!email.trim() || !password) {
      toast.error("कृपया ई-मेल आणि पासवर्ड भरा.");
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        toast.error(error.message || "लॉगिन अयशस्वी झाले. तपशील तपासा.");
        return;
      }

      toast.success("यशस्वीरित्या लॉगिन झाले!");
      router.push("/admin");
      router.refresh();
    } catch {
      toast.error("लॉगिन करताना अनपेक्षित त्रुटी आली.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f6f4ef] px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-600 transition hover:text-red-700"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>मुखपृष्ठावर परत जा</span>
          </Link>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-md sm:p-8">
          <div className="flex flex-col items-center text-center">
            <div className="rounded-xl border border-stone-200 bg-white p-2 shadow-2xs">
              <img
                src={NEWSPAPER_INFO.logoUrl}
                alt={NEWSPAPER_INFO.name}
                className="h-12 w-auto object-contain"
              />
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-[11px] font-extrabold text-red-700">
              <Lock className="h-3.5 w-3.5" />
              <span>संपादकीय प्रशासन कक्ष</span>
            </span>
            <h1 className="mt-2 font-serif text-2xl font-extrabold text-stone-900">
              अ‍ॅडमिन लॉगिन
            </h1>
            <p className="mt-1 text-xs text-stone-500">
              दैनिक अंक अपलोड आणि व्यवस्थापित करण्यासाठी साइन इन करा
            </p>
          </div>

          {!configured && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <p className="font-bold">Supabase कॉन्फिगरेशन आवश्यक आहे</p>
                  <p className="mt-1 leading-relaxed text-amber-800">
                    लॉगिन सुरू करण्यासाठी <code className="rounded bg-amber-100 px-1">NEXT_PUBLIC_SUPABASE_URL</code> आणि{" "}
                    <code className="rounded bg-amber-100 px-1">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> ही व्हेरिएबल्स{" "}
                    <code className="rounded bg-amber-100 px-1">.env.local</code> किंवा Vercel मध्ये जोडा.
                  </p>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="mb-1.5 block text-xs font-bold text-stone-700"
              >
                ई-मेल पत्ता (Email)
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="admin@dailyshodhkarya.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-stone-50/50 py-2.5 pl-10 pr-3 text-sm font-medium text-stone-900 outline-none transition focus:border-red-600 focus:bg-white focus:ring-2 focus:ring-red-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-xs font-bold text-stone-700"
              >
                पासवर्ड (Password)
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-stone-50/50 py-2.5 pl-10 pr-10 text-sm font-medium text-stone-900 outline-none transition focus:border-red-600 focus:bg-white focus:ring-2 focus:ring-red-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "पासवर्ड लपवा" : "पासवर्ड दाखवा"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || !configured}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-700 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>लॉगिन होत आहे...</span>
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" />
                  <span>लॉगिन करा</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
