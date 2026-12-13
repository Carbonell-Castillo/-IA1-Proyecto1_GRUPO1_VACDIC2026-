"use client";

import { useState } from "react";
import { AlertCircle, FileDown, Loader2 } from "lucide-react";

interface DownloadReportPdfButtonProps {
  sessionId: string;
  caseId: string;
}

function parseFilenameFromHeader(
  headerValue: string | null,
  fallback: string
): string {
  if (!headerValue) return fallback;
  const match = headerValue.match(/filename\*?=(?:UTF-8''|"?)([^";]+)/i);
  if (!match || !match[1]) return fallback;
  const cleaned = match[1].replace(/["']/g, "").trim();
  return cleaned || fallback;
}

export function DownloadReportPdfButton({
  sessionId,
  caseId,
}: DownloadReportPdfButtonProps) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDownload() {
    if (downloading) return;
    setDownloading(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/sessions/${encodeURIComponent(sessionId)}/report/pdf`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const contentType = (
        response.headers.get("content-type") ?? ""
      ).toLowerCase();

      if (!response.ok || !contentType.includes("application/pdf")) {
        let message = "No se pudo descargar el informe en PDF.";
        try {
          const payload = (await response.json()) as {
            detail?: unknown;
            error?: unknown;
          };
          if (typeof payload.detail === "string" && payload.detail.trim()) {
            message = payload.detail.trim();
          } else if (typeof payload.error === "string" && payload.error.trim()) {
            message = payload.error.trim();
          }
        } catch {
          // Mantener mensaje por defecto si no llegó JSON.
        }
        setError(message);
        return;
      }

      const blob = await response.blob();
      if (blob.size <= 0) {
        setError("El archivo PDF generado está vacío.");
        return;
      }

      const safeCase = caseId.replace(/[^a-zA-Z0-9_-]+/g, "_") || "caso";
      const fallbackName = `informe-${safeCase}-${sessionId.slice(0, 8)}.pdf`;
      const filename = parseFilenameFromHeader(
        response.headers.get("content-disposition"),
        fallbackName
      );

      const objectUrl = URL.createObjectURL(blob);
      try {
        const anchor = document.createElement("a");
        anchor.href = objectUrl;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      } finally {
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      }
    } catch {
      setError("Error de red al intentar generar el documento PDF.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-start gap-1.5 sm:items-end">
      <button
        type="button"
        data-testid="download-report-pdf-button"
        onClick={handleDownload}
        disabled={downloading}
        className="inline-flex items-center gap-2 rounded-full bg-[#0BB59B] px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-[#0BB59B]/20 transition-colors hover:bg-[#099B84] disabled:cursor-not-allowed disabled:opacity-65"
      >
        {downloading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
        ) : (
          <FileDown className="h-3.5 w-3.5" strokeWidth={1.75} />
        )}
        <span>{downloading ? "Generando PDF..." : "Descargar PDF"}</span>
      </button>

      {error && (
        <p
          role="alert"
          data-testid="download-report-pdf-error"
          className="inline-flex max-w-xs items-start gap-1.5 rounded-lg border border-rose-300 bg-[#FFF1F2] px-2.5 py-1.5 text-left text-[11px] font-medium text-[#BE123C]"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
