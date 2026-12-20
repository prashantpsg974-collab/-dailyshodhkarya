import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
};

export default nextConfig;
