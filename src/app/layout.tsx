import type { Metadata } from "next";
import Script from "next/script";
import { Noto_Sans_Devanagari, Noto_Serif_Devanagari } from "next/font/google";
import { Toaster } from "sonner";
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
  title: "दैनिक शोध कार्य | ई-पेपर जालना — सत्याचा शोध... समाजाचा बोध...",
  description:
    "दैनिक शोध कार्य (जालना) डिजिटल मराठी ई-पेपर. आजचा अंक, मागील अंक संग्रह आणि ताज्या बातम्या वाचा. संपादक: शेख इलियास अब्बास.",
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
      <head>
        <Script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5449042209649161"
          crossOrigin="anonymous"
          strategy="afterInteractive"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#f6f4ef] text-stone-900 font-sans">
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
