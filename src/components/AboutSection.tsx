import React from "react";
import { Building2, Mail, MapPin, Phone, UserCheck } from "lucide-react";
import { NEWSPAPER_INFO } from "@/lib/epaper-data";

export function AboutSection() {
  return (
    <section
      id="about"
      className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="mb-6 flex flex-col gap-3 border-b border-stone-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-block rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
            आमच्याविषयी • संपर्क व कार्यालये
          </span>
          <h2 className="mt-2 text-2xl font-extrabold text-stone-900">
            {NEWSPAPER_INFO.name} — संपादकीय व संपर्क माहिती
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            {NEWSPAPER_INFO.tagline} | जालना व मराठवाड्यातील विश्वासार्ह मराठी दैनिक
          </p>
        </div>

        <div className="shrink-0 overflow-hidden rounded-xl border border-stone-200 bg-white p-2 shadow-xs">
          <img
            src={NEWSPAPER_INFO.logoUrl}
            alt={NEWSPAPER_INFO.name}
            className="h-12 w-auto object-contain"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {/* Editor */}
        <div className="rounded-xl border border-stone-200 bg-stone-50/60 p-4">
          <div className="mb-2.5 flex items-center gap-2 text-red-700">
            <UserCheck className="h-5 w-5" />
            <h3 className="text-sm font-extrabold text-stone-900">संपादक</h3>
          </div>
          <p className="text-base font-bold text-stone-900">
            {NEWSPAPER_INFO.editor}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            मुख्य संपादक व प्रकाशक, {NEWSPAPER_INFO.name}
          </p>
        </div>

        {/* Divisional Office */}
        <div className="rounded-xl border border-stone-200 bg-stone-50/60 p-4">
          <div className="mb-2.5 flex items-center gap-2 text-red-700">
            <MapPin className="h-5 w-5" />
            <h3 className="text-sm font-extrabold text-stone-900">
              विभागीय संपर्क कार्यालय
            </h3>
          </div>
          <p className="text-sm leading-relaxed font-medium text-stone-700">
            बस स्टॅण्ड रोड, राऊत नगर जालना 431203 महाराष्ट्र
          </p>
        </div>

        {/* Registered Office */}
        <div className="rounded-xl border border-stone-200 bg-stone-50/60 p-4">
          <div className="mb-2.5 flex items-center gap-2 text-red-700">
            <Building2 className="h-5 w-5" />
            <h3 className="text-sm font-extrabold text-stone-900">
              नोंदणी कार्यालय
            </h3>
          </div>
          <p className="text-sm leading-relaxed font-medium text-stone-700">
            नवीन मोढा रोड कन्हैय्या नगर जालना 431203 महाराष्ट्र
          </p>
        </div>

        {/* Contact Info */}
        <div className="rounded-xl border border-stone-200 bg-stone-50/60 p-4">
          <div className="mb-2.5 flex items-center gap-2 text-red-700">
            <Phone className="h-5 w-5" />
            <h3 className="text-sm font-extrabold text-stone-900">
              संपर्क व ई-मेल
            </h3>
          </div>
          <div className="space-y-1.5 text-sm font-semibold text-stone-800">
            <a
              href="tel:9422725251"
              className="flex items-center gap-2 hover:text-red-700 transition"
            >
              <span>Mo. 9422725251</span>
            </a>
            <a
              href="tel:8421420020"
              className="flex items-center gap-2 hover:text-red-700 transition"
            >
              <span>Mo. 8421420020</span>
            </a>
            <a
              href={`mailto:${NEWSPAPER_INFO.email}`}
              className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-red-700 hover:underline break-all"
            >
              <Mail className="h-3.5 w-3.5 shrink-0" />
              <span>{NEWSPAPER_INFO.email}</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
