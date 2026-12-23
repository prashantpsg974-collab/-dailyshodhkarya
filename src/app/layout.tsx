import type { Metadata } from "next";
import Script from "next/script";
import { Noto_Sans_Devanagari, Noto_Serif_Devanagari } from "next/font/google";
import { Toaster } from "sonner";
import { CANONICAL_SITE_URL } from "@/lib/epaper-data";
import "./globals.css";

const notoSans = Noto_Sans_Devanagari({
  variable: "--font-devanagari-sans",
  subsets: ["devanagari", "latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const notoSerif = Noto_Serif_Devanagari({
  variable: "--font-devanagari-serif",
  subsets: ["devanagari", "latin"],
  weight: ["600", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.dailyshodhkarya.com"),
  title: "दैनिक शोध कार्य | ई-पेपर जालना — सत्याचा शोध... समाजाचा बोध...",
  description:
    "आजचा दैनिक शोध कार्य — जालना डिजिटल मराठी ई-पेपर. आजचा अंक, मागील अंक संग्रह आणि ताज्या बातम्या वाचा.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    siteName: `दैनिक शोध कार्य | Dainik Shodhkarya`,
    url: CANONICAL_SITE_URL,
    title: "दैनिक शोध कार्य | Dainik Shodhkarya - Digital E-Paper",
    description: "आजचा दैनिक शोध कार्य — सत्याचा शोध... समाजाचा बोध...",
    images: [
      {
        url: "/og-default.jpg",
        type: "image/jpeg",
        width: 1200,
        height: 630,
        alt: "Dainik Shodhkarya ePaper",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "दैनिक शोध कार्य | Dainik Shodhkarya - Digital E-Paper",
    description: "आजचा दैनिक शोध कार्य — सत्याचा शोध... समाजाचा बोध...",
    images: ["/og-default.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="mr"
      className={`${notoSans.variable} ${notoSerif.variable} h-full scroll-smooth antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#f6f4ef] text-stone-900 font-sans">
        {children}
        <Toaster position="top-center" richColors />
        <Script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5449042209649161"
          crossOrigin="anonymous"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
