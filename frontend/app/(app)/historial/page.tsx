"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Clock,
  FileClock,
  FileText,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import {
  fetchSessionsListFromClient,
  type BackendResult,
  type SessionListResponse,
} from "@/lib/backend";
import { formatDateTimeGT, formatDurationMMSS } from "@/lib/formatters";

const DIFFICULTY_LABELS: Record<string, string> = {
  facil: "Fácil",
  normal: "Normal",
  dificil: "Difícil",
};

const OUTCOME_BADGE: Record<string, { label: string; badgeClass: string }> = {
  acierto: {
    label: "Acierto",
    badgeClass: "border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E]",
  },
  parcial: {
    label: "Parcial",
    badgeClass: "border-amber-300 bg-amber-50 text-amber-800",
  },
  desacierto: {
    label: "Desacierto",
    badgeClass: "border-[#BE123C]/30 bg-[#FFF1F2] text-[#BE123C]",
  },
  evidencia_insuficiente: {
    label: "Evidencia insuficiente",
    badgeClass: "border-[#DCE5E9] bg-[#F7FAFB] text-[#3B525E]",
  },
};

function closeDateRank(value: string | null): number {
  if (!value) return Number.NEGATIVE_INFINITY;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : Number.NEGATIVE_INFINITY;
}

export default function HistorialPage() {
  const [sessionsResult, setSessionsResult] =
    useState<BackendResult<SessionListResponse> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const requestControllerRef = useRef<AbortController | null>(null);

  const loadSessions = useCallback(async () => {
    requestControllerRef.current?.abort();
    const controller = new AbortController();
    requestControllerRef.current = controller;
    setSessionsResult(null);
    setIsLoading(true);
    try {
      const result = await fetchSessionsListFromClient(
        { status: "closed" },
        { signal: controller.signal }
      );
      if (!controller.signal.aborted) setSessionsResult(result);
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
      if (requestControllerRef.current === controller) {
        requestControllerRef.current = null;
      }
    }
  }, []);

  useEffect(() => {
    void loadSessions();
    return () => requestControllerRef.current?.abort();
  }, [loadSessions]);

  const sessions = (sessionsResult?.data?.items ?? [])
    .filter((item) => item.status === "closed")
    .sort((left, right) => {
      const leftClosedAt = closeDateRank(left.finished_at);
      const rightClosedAt = closeDateRank(right.finished_at);
      if (leftClosedAt !== rightClosedAt) {
        return rightClosedAt > leftClosedAt ? 1 : -1;
      }
      const startOrder = Date.parse(right.started_at) - Date.parse(left.started_at);
      if (Number.isFinite(startOrder) && startOrder !== 0) return startOrder;
      return right.id.localeCompare(left.id);
    });

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#E2E8EC] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#104B5A]">
              Expedientes clínicos
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#0E2630]">
              Historial de Casos y Resoluciones
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#556C77]">
              Consulta los casos cerrados, su fecha de cierre, dificultad,
              duración y puntaje, y vuelve a abrir el informe final persistido.
            </p>
          </div>
          <Link
            href="/casos"
            className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] px-4 py-2 text-xs font-semibold text-[#0E2630] hover:bg-[#E7EEF1]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Volver al Selector</span>
          </Link>
        </div>
      </section>

      {isLoading ? (
        <section
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-[#E2E8EC] bg-white p-8 text-sm text-[#556C77]"
        >
          Cargando historial de casos resueltos…
        </section>
      ) : !sessionsResult?.ok ? (
        <section
          role="alert"
          className="rounded-2xl border border-[#BE123C]/30 bg-white p-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#BE123C]">
                <AlertCircle className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[#0E2630]">
                  No se pudo recuperar el historial de sesiones
                </h2>
                <p className="mt-1 text-sm text-[#556C77]">
                  {sessionsResult?.error ??
                    "Error de comunicación con el servidor de sesiones."}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => void loadSessions()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#BE123C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#9F1239]"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Reintentar</span>
              </button>
              <Link
                href="/casos"
                className="inline-flex items-center gap-2 rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] px-4 py-2 text-xs font-semibold text-[#0E2630] hover:bg-[#E7EEF1]"
              >
                <span>Ir a Casos</span>
              </Link>
            </div>
          </div>
        </section>
      ) : sessions.length === 0 ? (
        <section className="rounded-2xl border border-[#E2E8EC] bg-white p-10 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EDF5F7] text-[#104B5A]">
            <FileClock className="h-6 w-6" strokeWidth={1.75} />
          </span>
          <h2 className="mt-4 text-base font-semibold text-[#0E2630]">
            Aún no hay casos resueltos
          </h2>
          <p className="mx-auto mt-1.5 max-w-lg text-sm leading-relaxed text-[#556C77]">
            Al cerrar una sesión, el caso aparecerá aquí con su duración y el
            enlace a su informe final. Las sesiones que siguen abiertas no se
            incluyen en este historial.
          </p>

          <div className="mx-auto mt-6 grid max-w-2xl gap-3 text-left sm:grid-cols-2">
            <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-4">
              <p className="flex items-center gap-2 text-xs font-semibold text-[#0E2630]">
                <FileText
                  className="h-4 w-4 text-[#104B5A]"
                  strokeWidth={1.75}
                />
                <span>Informe persistido</span>
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#556C77]">
                Conserva el diagnóstico propuesto, las reglas activadas en
                SWI-Prolog y la comparación clínica al cerrar.
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-4">
              <p className="flex items-center gap-2 text-xs font-semibold text-[#0E2630]">
                <ShieldCheck
                  className="h-4 w-4 text-[#104B5A]"
                  strokeWidth={1.75}
                />
                <span>Trazabilidad completa</span>
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#556C77]">
                Registra las acciones reveladas en orden cronológico y el tiempo
                exacto invertido en el caso.
              </p>
            </div>
          </div>

          <Link
            href="/casos"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#104B5A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0B3945]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Ir al Selector de Casos</span>
          </Link>
        </section>
      ) : (
        <section className="rounded-2xl border border-[#E2E8EC] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF2F4] pb-4">
            <h2 className="text-sm font-semibold text-[#0E2630]">
              Sesiones registradas
            </h2>
            <span className="font-mono text-xs tabular-nums text-[#556C77]">
              {sessions.length}{" "}
              {sessions.length === 1 ? "sesión" : "sesiones"}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {sessions.map((item) => {
              const isClosed = item.status === "closed";
              const difficultyLabel = item.difficulty
                ? DIFFICULTY_LABELS[item.difficulty] ?? item.difficulty
                : "—";
              const scoreLabel =
                typeof item.score === "number" && Number.isFinite(item.score)
                  ? new Intl.NumberFormat("es-GT", {
                      maximumFractionDigits: 2,
                    }).format(item.score)
                  : "—";
              const outcomeInfo = item.outcome
                ? OUTCOME_BADGE[item.outcome] ?? OUTCOME_BADGE.parcial
                : null;

              return (
                <article
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-[#DCE5E9] bg-white px-2 py-0.5 font-mono text-[11px] text-[#3B525E]">
                        {item.case_id}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          isClosed
                            ? "border-[#DCE5E9] bg-white text-[#0E2630]"
                            : "border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E]"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isClosed ? "bg-slate-400" : "bg-[#0F766E]"
                          }`}
                        />
                        <span>{isClosed ? "Cerrada" : "En curso"}</span>
                      </span>
                      <span className="rounded-md border border-[#DCE5E9] bg-white px-2 py-0.5 text-[11px] text-[#556C77]">
                        {difficultyLabel}
                      </span>
                      {isClosed && outcomeInfo && (
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${outcomeInfo.badgeClass}`}
                        >
                          {outcomeInfo.label}
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-semibold text-[#0E2630]">
                      {item.case_title?.trim() || item.case_id || "Caso sin nombre"}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#556C77]">
                      <span
                        data-testid="history-session-duration"
                        className="inline-flex items-center gap-1 font-mono tabular-nums"
                      >
                        <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                        Duración: {formatDurationMMSS(item.duration_seconds, "—")}
                        {item.duration_seconds != null && " · congelada"}
                      </span>
                      <span className="font-mono tabular-nums">
                        Puntaje: {scoreLabel}
                      </span>
                      <span className="font-mono tabular-nums">
                        {item.actions_count} acciones
                      </span>
                      <span className="font-mono text-[11px] tabular-nums">
                        Inicio: {formatDateTimeGT(item.started_at)} (GT)
                      </span>
                      <span className="font-mono text-[11px] tabular-nums">
                        Cierre: {formatDateTimeGT(item.finished_at)} (GT)
                      </span>
                    </div>

                    {isClosed && item.user_diagnosis_name && (
                      <p className="text-xs text-[#3B525E]">
                        Emitido:{" "}
                        <strong className="text-[#0E2630]">
                          {item.user_diagnosis_name}
                        </strong>
                        {item.engine_diagnosis_name && (
                          <>
                            {" "}
                            · SWI-Prolog:{" "}
                            <strong className="text-[#0E2630]">
                              {item.engine_diagnosis_name}
                            </strong>
                          </>
                        )}
                      </p>
                    )}

                    {isClosed && item.clinical_notes && (
                      <p className="line-clamp-1 text-[11px] italic text-[#556C77]">
                        Nota: &ldquo;{item.clinical_notes}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {item.has_report ? (
                      <Link
                        href={`/consulta/${encodeURIComponent(item.id)}/informe`}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#104B5A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0B3945]"
                      >
                        <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>Ver resolución</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                      </Link>
                    ) : (
                      <span className="rounded-xl border border-[#DCE5E9] bg-white px-4 py-2 text-xs font-medium text-[#556C77]">
                        Informe no disponible
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
