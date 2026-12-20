"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Download,
  ExternalLink,
  FileText,
  Home,
  RotateCcw,
} from "lucide-react";

interface ReaderErrorBoundaryProps {
  children: React.ReactNode;
  pdfUrl?: string;
  onEnableSimpleMode?: () => void;
}

interface ReaderErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ReaderErrorBoundary extends React.Component<
  ReaderErrorBoundaryProps,
  ReaderErrorBoundaryState
> {
  constructor(props: ReaderErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: "",
    };
  }

  static getDerivedStateFromError(error: Error): ReaderErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "Unexpected reader error",
    };
  }

  componentDidCatch(error: Error) {
    if (typeof console !== "undefined") {
      console.error("EpaperViewer ErrorBoundary caught:", error);
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: "" });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const pdfUrl = this.props.pdfUrl || "/demo/sample-edition.pdf";

    return (
      <div className="flex min-h-[70vh] items-center justify-center p-4">
        <div className="w-full max-w-lg rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-lg sm:p-8">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="font-serif text-xl font-extrabold text-stone-900">
            PDF रीडर सुरू करताना अडचण आली
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-stone-600 sm:text-sm">
            कमी मेमरी किंवा जुन्या ब्राउझरमुळे प्रगत PDF व्ह्यूअर लोड होऊ शकला नाही. आपण साधा मोड (Simple Mode) वापरू शकता किंवा PDF थेट डाउनलोड करू शकता.
          </p>
          {this.state.errorMessage && (
            <p className="mt-3 rounded-lg bg-stone-100 px-3 py-2 font-mono text-[11px] text-stone-600 break-words">
              {this.state.errorMessage}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={this.handleRetry}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-red-800 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>पुन्हा प्रयत्न करा (Retry)</span>
            </button>

            {this.props.onEnableSimpleMode && (
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: "" });
                  this.props.onEnableSimpleMode?.();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-800 cursor-pointer"
              >
                <FileText className="h-4 w-4" />
                <span>साधा मोड (Simple Mode)</span>
              </button>
            )}

            <a
              href={pdfUrl}
              download="Dainik-Shodhkarya.pdf"
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-extrabold text-white hover:bg-stone-800"
            >
              <Download className="h-4 w-4" />
              <span>Download PDF</span>
            </a>

            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Open Raw PDF</span>
            </a>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100"
            >
              <Home className="h-4 w-4" />
              <span>Home</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }
}
