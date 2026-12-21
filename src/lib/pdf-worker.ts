import { pdfjs } from "react-pdf";

// Cache-busted static worker path matching installed pdfjs-dist@6.5.438 (legacy build)
export const PDF_WORKER_SRC = "/pdf.worker.v65438.min.mjs";

let workerConfigured = false;

/**
 * Configure the PDF.js worker once on the client using the single matching
 * legacy worker copied into public/ during setup/prebuild.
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
