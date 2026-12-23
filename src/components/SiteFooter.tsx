import React from "react";
import Link from "next/link";
import { Mail, Phone } from "lucide-react";
import { NEWSPAPER_INFO, getTodayIsoIST } from "@/lib/epaper-data";
import { VisitorCounter } from "@/components/VisitorCounter";

interface SiteFooterProps {
  latestDate?: string;
}

export function SiteFooter({ latestDate }: SiteFooterProps) {
  const readerDate = latestDate || getTodayIsoIST();
  return (
    <footer className="mt-12 border-t border-stone-200 bg-stone-900 text-stone-300">
      <div className="mx-auto max-w-7xl px-4 py-10">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          <div>
            <div className="inline-block rounded-lg bg-white p-2">
              <img
                src={NEWSPAPER_INFO.logoUrl}
                alt={NEWSPAPER_INFO.name}
                className="h-10 w-auto object-contain"
              />
            </div>
            <p className="mt-3 text-sm font-semibold text-white">
              {NEWSPAPER_INFO.name} — {NEWSPAPER_INFO.tagline}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-stone-400">
              संपादक: {NEWSPAPER_INFO.editor}. जालना शहर व जिल्हा तसेच मराठवाड्यातील ताज्या घडामोडींचे विश्वसनीय मराठी डिजिटल ई-पेपर पोर्टल.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-bold text-white">महत्त्वाचे दुवे</h4>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/" className="hover:text-white transition">
                  मुखपृष्ठ (Home)
                </Link>
              </li>
              <li>
                <Link
                  href={`/reader?date=${readerDate}&edition=main&page=1`}
                  className="hover:text-white transition"
                >
                  आजचा ई-पेपर वाचा
                </Link>
              </li>
              <li>
                <Link href="/#archive" className="hover:text-white transition">
                  मासिक अंक संग्रह (Archive)
                </Link>
              </li>
              <li>
                <Link href="/#about" className="hover:text-white transition">
                  आमच्याविषयी व संपर्क
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-white transition">
                  संपादक लॉगिन (Admin)
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold text-white">कार्यालय व संपर्क</h4>
            <div className="mt-3 space-y-2 text-xs leading-relaxed text-stone-400">
              <p>
                <strong className="text-stone-200">विभागीय संपर्क कार्यालय:</strong>{" "}
                बस स्टॅण्ड रोड, राऊत नगर जालना 431203 महाराष्ट्र
              </p>
              <p>
                <strong className="text-stone-200">नोंदणी कार्यालय:</strong>{" "}
                नवीन मोढा रोड कन्हैय्या नगर जालना 431203 महाराष्ट्र
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-stone-200">
                <a href="tel:9422725251" className="inline-flex items-center gap-1 hover:text-red-400">
                  <Phone className="h-3.5 w-3.5" />
                  <span>9422725251</span>
                </a>
                <a href="tel:8421420020" className="inline-flex items-center gap-1 hover:text-red-400">
                  <Phone className="h-3.5 w-3.5" />
                  <span>8421420020</span>
                </a>
              </div>
              <a
                href={`mailto:${NEWSPAPER_INFO.email}`}
                className="inline-flex items-center gap-1.5 text-red-400 hover:underline"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>{NEWSPAPER_INFO.email}</span>
              </a>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-stone-800 pt-6 text-xs text-stone-500 sm:flex-row">
          <p>© २०२६ {NEWSPAPER_INFO.name}. सर्व हक्क राखीव.</p>
          <p>
            Developed by{" "}
            <span className="font-semibold text-stone-300">
              Prashant Gaikwad
            </span>{" "}
            • Mob:{" "}
            <a
              href="tel:9022139921"
              className="font-semibold text-stone-300 hover:text-white transition"
            >
              9022139921
            </a>
          </p>
          <p>जालना ई-पेपर पोर्टल</p>
        </div>

        <VisitorCounter />
      </div>
    </footer>
  );
}
