import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Always emit OpenGraph / Twitter metadata directly inside <head> for WhatsApp & social crawlers
  htmlLimitedBots: /.*/,
  images: {
    unoptimized: true,
  },
  transpilePackages: [
    "react-pdf",
    "pdfjs-dist",
    "react-zoom-pan-pinch",
    "framer-motion",
    "lucide-react",
    "sonner",
    "@supabase/ssr",
    "@supabase/supabase-js",
  ],
  turbopack: {
    resolveAlias: {
      // Use Mozilla's legacy build to match public/pdf.worker.min.mjs on Windows 7 / older browsers
      "pdfjs-dist": "pdfjs-dist/legacy/build/pdf.mjs",
    },
  },
  async headers() {
    // Ensure .mjs worker & static PDF font/cmap assets are served with valid MIME types
    // without adding restrictive COOP/COEP/CSP headers that could block workers or Supabase PDFs.
    return [
      {
        source: "/pdf.worker.v65438.min.mjs",
        headers: [
          {
            key: "Content-Type",
            value: "text/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/pdf.worker.min.mjs",
        headers: [
          {
            key: "Content-Type",
            value: "text/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "public, max-age=0, must-revalidate",
          },
        ],
      },
      {
        source: "/cmaps/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/standard_fonts/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
