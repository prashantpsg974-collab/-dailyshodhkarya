import { pdfjs } from "react-pdf";

export const PDF_WORKER_SRC = "/pdf.worker.min.mjs";

let workerConfigured = false;

/**
 * Configure the PDF.js worker once on the client using the single matching
 * legacy worker in public/pdf.worker.min.mjs (matching next.config.ts alias).
 */
export function configurePdfWorker(): void {
  if (typeof window === "undefined" || workerConfigured) {
    return;
  }

  if (pdfjs.GlobalWorkerOptions.workerSrc !== PDF_WORKER_SRC) {
    pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER_SRC;
  }

  workerConfigured = true;
}

if (typeof window !== "undefined") {
  configurePdfWorker();
}

export { pdfjs };
