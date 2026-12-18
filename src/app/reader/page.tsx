import React, { Suspense } from "react";
import { ReaderClient } from "@/components/ReaderClient";

export default function ReaderPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#efeae1] text-sm font-bold text-stone-700">
          ई-पेपर रीडर लोड होत आहे...
        </div>
      }
    >
      <ReaderClient />
    </Suspense>
  );
}
