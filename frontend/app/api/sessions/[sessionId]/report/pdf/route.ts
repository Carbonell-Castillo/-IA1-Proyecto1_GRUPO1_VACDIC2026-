import { NextRequest, NextResponse } from "next/server";
import { getApiUrl } from "@/lib/backend";

export const dynamic = "force-dynamic";

function extractErrorDetail(rawText: string, status: number): string {
  if (rawText) {
    try {
      const parsed = JSON.parse(rawText) as {
        detail?: unknown;
        error?: unknown;
      };
      if (typeof parsed.detail === "string" && parsed.detail.trim()) {
        return parsed.detail.trim();
      }
      if (typeof parsed.error === "string" && parsed.error.trim()) {
        return parsed.error.trim();
      }
    } catch {
      // Respuesta no JSON del backend; usar mensaje de respaldo.
    }
  }
  if (status === 404) {
    return "No se encontró el informe solicitado para exportar en PDF.";
  }
  if (status === 409) {
    return "La sesión aún está abierta; finaliza el caso antes de descargar el PDF.";
  }
  return `No fue posible generar el PDF del informe (HTTP ${status}).`;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  const { sessionId } = await context.params;
  try {
    const response = await fetch(
      `${getApiUrl()}/sessions/${encodeURIComponent(sessionId)}/report/pdf`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      }
    );

    const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
    if (!response.ok || !contentType.includes("application/pdf")) {
      const rawText = await response.text().catch(() => "");
      const outStatus = response.status >= 500 || response.ok ? 502 : response.status;
      return NextResponse.json(
        { detail: extractErrorDetail(rawText, response.status) },
        { status: outStatus }
      );
    }

    const pdfBytes = await response.arrayBuffer();
    if (pdfBytes.byteLength === 0) {
      return NextResponse.json(
        { detail: "El servidor devolvió un documento PDF vacío." },
        { status: 502 }
      );
    }

    const shortId = sessionId.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 8) || "sesion";
    const disposition =
      response.headers.get("content-disposition") ||
      `attachment; filename="informe-${shortId}.pdf"`;

    return new NextResponse(pdfBytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": disposition,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      { detail: "Servicio backend no disponible al generar el informe PDF." },
      { status: 503 }
    );
  }
}
