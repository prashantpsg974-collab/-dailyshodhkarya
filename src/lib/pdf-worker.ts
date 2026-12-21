import { pdfjs } from "react-pdf";

let workerConfigured = false;

/**
 * Configure the PDF.js worker once on the client using the local worker
 * matching the installed pdfjs-dist version.
 */
export function configurePdfWorker(): void {
  if (typeof window === "undefined" || workerConfigured) {
    return;
  }

  if (pdfjs.GlobalWorkerOptions.workerSrc !== "/pdf.worker.min.mjs") {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }

  workerConfigured = true;
}
