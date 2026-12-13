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
    <section className="relative min-h-[calc(100vh-72px)] w-full overflow-hidden bg-[#F5FBFA] py-12 sm:py-16">
      <img
        src="/images/fondo_grafos.jpeg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-75"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-white/90 via-white/60 to-transparent"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] space-y-8 px-4 sm:px-6 lg:px-10">
        {/* Cabecera del historial */}
        <header className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#E8FAF7] px-4 py-1.5 text-xs font-semibold text-[#0B6B5F]">
              <FileClock
                className="h-4 w-4 text-[#0BB59B]"
                strokeWidth={1.85}
              />
              <span>Expedientes clínicos cerrados</span>
            </span>
            <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-[#071A21] sm:text-4xl">
              Historial de Casos y Resoluciones
            </h1>
            <p className="max-w-[58ch] text-sm leading-relaxed text-[#48636E] sm:text-base">
              Consulta los casos cerrados, su fecha de cierre, dificultad,
              duración y puntaje, y vuelve a abrir el informe final persistido.
            </p>
          </div>
          <Link
            href="/casos"
            className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#071A21] shadow-[0_10px_28px_-10px_rgba(7,26,33,0.14)] transition-colors hover:bg-[#EFFAF8]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.85} />
            <span>Volver al Selector</span>
          </Link>
        </header>

        {isLoading ? (
          <section
            role="status"
            aria-live="polite"
            className="rounded-3xl bg-white/95 p-10 text-sm text-[#48636E] shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)]"
          >
            Cargando historial de casos resueltos…
          </section>
        ) : !sessionsResult?.ok ? (
          <section
            role="alert"
            className="rounded-3xl bg-white/95 p-8 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)]"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <AlertCircle
                  className="mt-0.5 h-6 w-6 shrink-0 text-[#BE123C]"
                  strokeWidth={1.75}
                />
                <div>
                  <h2 className="font-display text-base font-bold text-[#071A21]">
                    No se pudo recuperar el historial de sesiones
                  </h2>
                  <p className="mt-1 text-sm text-[#48636E]">
                    {sessionsResult?.error ??
                      "Error de comunicación con el servidor de sesiones."}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void loadSessions()}
                  className="inline-flex items-center gap-2 rounded-full bg-[#BE123C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#9F1239]"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Reintentar</span>
                </button>
                <Link
                  href="/casos"
                  className="inline-flex items-center gap-2 rounded-full bg-[#F1F7F8] px-4 py-2 text-xs font-semibold text-[#071A21] hover:bg-[#E1EFEF]"
                >
                  <span>Ir a Casos</span>
                </Link>
              </div>
            </div>
          </section>
        ) : sessions.length === 0 ? (
          <section className="rounded-3xl bg-white/95 p-10 text-center shadow-[0_16px_42px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm sm:p-12">
            <FileClock
              className="mx-auto h-10 w-10 text-[#0BB59B]"
              strokeWidth={1.65}
            />
            <h2 className="mt-4 font-display text-xl font-bold text-[#071A21]">
              Aún no hay casos resueltos
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#48636E]">
              Al cerrar una sesión, el caso aparecerá aquí con su duración y el
              enlace a su informe final. Las sesiones que siguen abiertas no se
              incluyen en este historial.
            </p>

            <div className="mx-auto mt-8 grid max-w-2xl gap-4 text-left sm:grid-cols-2">
              <div className="rounded-2xl bg-[#F2FAF9] p-5">
                <p className="flex items-center gap-2 text-sm font-semibold text-[#071A21]">
                  <FileText
                    className="h-4 w-4 text-[#0BB59B]"
                    strokeWidth={1.75}
                  />
                  <span>Informe persistido</span>
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#48636E]">
                  Conserva el diagnóstico propuesto, las reglas activadas en
                  SWI-Prolog y la comparación clínica al cerrar.
                </p>
              </div>
              <div className="rounded-2xl bg-[#F2FAF9] p-5">
                <p className="flex items-center gap-2 text-sm font-semibold text-[#071A21]">
                  <ShieldCheck
                    className="h-4 w-4 text-[#0BB59B]"
                    strokeWidth={1.75}
                  />
                  <span>Trazabilidad completa</span>
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#48636E]">
                  Registra las acciones reveladas en orden cronológico y el
                  tiempo exacto invertido en el caso.
                </p>
              </div>
            </div>

            <Link
              href="/casos"
              className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#0BB59B] px-6 py-3 text-xs font-semibold text-white shadow-md shadow-[#0BB59B]/20 transition-colors hover:bg-[#099B84]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Ir al Selector de Casos</span>
            </Link>
          </section>
        ) : (
          <section className="rounded-3xl bg-white/95 p-6 shadow-[0_16px_42px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-5">
              <h2 className="font-display text-lg font-bold text-[#071A21]">
                Sesiones registradas
              </h2>
              <span className="rounded-full bg-[#EFF7F6] px-4 py-1 text-xs font-semibold tabular-nums text-[#0B6B5F]">
                {sessions.length}{" "}
                {sessions.length === 1 ? "sesión" : "sesiones"}
              </span>
            </div>

            <div className="space-y-3.5">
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
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#F4FAF9] p-5 transition-colors hover:bg-[#EAF6F4]"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-white px-2.5 py-0.5 font-mono text-[11px] text-[#38535E]">
                          {item.case_id}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-semibold ${
                            isClosed
                              ? "bg-white text-[#071A21]"
                              : "bg-[#E6F9F6] text-[#0B6B5F]"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isClosed ? "bg-slate-400" : "bg-[#0BB59B]"
                            }`}
                          />
                          <span>{isClosed ? "Cerrada" : "En curso"}</span>
                        </span>
                        <span className="rounded-lg bg-white px-2.5 py-0.5 text-[11px] text-[#48636E]">
                          {difficultyLabel}
                        </span>
                        {isClosed && outcomeInfo && (
                          <span
                            className={`rounded-full px-3 py-0.5 text-[11px] font-semibold ${outcomeInfo.badgeClass.replace(/border-[^\s]+/g, "")}`}
                          >
                            {outcomeInfo.label}
                          </span>
                        )}
                      </div>

                      <h3 className="font-display text-base font-bold text-[#071A21]">
                        {item.case_title?.trim() ||
                          item.case_id ||
                          "Caso sin nombre"}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#48636E]">
                        <span
                          data-testid="history-session-duration"
                          className="inline-flex items-center gap-1 font-medium tabular-nums text-[#071A21]"
                        >
                          <Clock
                            className="h-3.5 w-3.5 text-[#0BB59B]"
                            strokeWidth={1.75}
                          />
                          Duración:{" "}
                          {formatDurationMMSS(item.duration_seconds, "—")}
                          {item.duration_seconds != null && " · congelada"}
                        </span>
                        <span className="tabular-nums">
                          Puntaje: {scoreLabel}
                        </span>
                        <span className="tabular-nums">
                          {item.actions_count} acciones
                        </span>
                        <span className="text-[11px] tabular-nums">
                          Inicio: {formatDateTimeGT(item.started_at)} (GT)
                        </span>
                        <span className="text-[11px] tabular-nums">
                          Cierre: {formatDateTimeGT(item.finished_at)} (GT)
                        </span>
                      </div>

                      {isClosed && item.user_diagnosis_name && (
                        <p className="text-xs text-[#38535E]">
                          Emitido:{" "}
                          <strong className="text-[#071A21]">
                            {item.user_diagnosis_name}
                          </strong>
                          {item.engine_diagnosis_name && (
                            <>
                              {" "}
                              · SWI-Prolog:{" "}
                              <strong className="text-[#071A21]">
                                {item.engine_diagnosis_name}
                              </strong>
                            </>
                          )}
                        </p>
                      )}

                      {isClosed && item.clinical_notes && (
                        <p className="line-clamp-1 text-[11px] italic text-[#48636E]">
                          Nota: &ldquo;{item.clinical_notes}&rdquo;
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {item.has_report ? (
                        <Link
                          href={`/consulta/${encodeURIComponent(item.id)}/informe`}
                          className="inline-flex items-center gap-2 rounded-full bg-[#071A21] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0BB59B]"
                        >
                          <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>Ver resolución</span>
                          <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                        </Link>
                      ) : (
                        <span className="rounded-full bg-white px-4 py-2 text-xs font-medium text-[#48636E]">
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
    </section>
  );
}
