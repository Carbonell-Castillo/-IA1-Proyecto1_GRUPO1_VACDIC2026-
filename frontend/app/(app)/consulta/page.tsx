import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ClipboardList,
  Cpu,
  History,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { RetryPageButton } from "@/components/RetryPageButton";
import { StartCaseSessionButton } from "@/components/StartCaseSessionButton";
import { fetchCases, type CaseDifficulty } from "@/lib/backend";

export const dynamic = "force-dynamic";

interface ConsultaPrepPageProps {
  searchParams: Promise<{
    caseId?: string | string[];
    dificultad?: string | string[];
  }>;
}

const DIFFICULTY_INFO: Record<
  CaseDifficulty,
  { label: string; hints: string; badgeClass: string }
> = {
  facil: {
    label: "Fácil",
    hints: "Hasta 5 pistas progresivas",
    badgeClass: "border-[#E2E8EC] bg-[#F3F6F7] text-[#2A424D]",
  },
  normal: {
    label: "Normal",
    hints: "Hasta 3 pistas progresivas",
    badgeClass: "border-[#E2E8EC] bg-[#F3F6F7] text-[#2A424D]",
  },
  dificil: {
    label: "Difícil",
    hints: "1 pista disponible",
    badgeClass: "border-[#BE123C]/25 bg-[#FFF1F2] text-[#BE123C]",
  },
};

function parseDifficulty(
  rawDiff: string | undefined,
  fallbackCaseDiff?: string
): CaseDifficulty {
  if (rawDiff === "facil" || rawDiff === "normal" || rawDiff === "dificil") {
    return rawDiff;
  }
  if (fallbackCaseDiff === "dificil") return "dificil";
  if (fallbackCaseDiff === "normal" || fallbackCaseDiff === "intermedio") {
    return "normal";
  }
  return "facil";
}

export default async function ConsultaPrepPage({
  searchParams,
}: ConsultaPrepPageProps) {
  const resolvedParams = await searchParams;
  const rawCaseId = Array.isArray(resolvedParams.caseId)
    ? resolvedParams.caseId[0]
    : resolvedParams.caseId;
  const rawDiff = Array.isArray(resolvedParams.dificultad)
    ? resolvedParams.dificultad[0]
    : resolvedParams.dificultad;

  const casesResult = await fetchCases();
  const items = casesResult.data?.items ?? [];

  const selectedCase = rawCaseId
    ? items.find((item) => item.id === rawCaseId) ?? null
    : null;
  const effectiveDifficulty = parseDifficulty(
    rawDiff,
    selectedCase?.dificultad_sugerida
  );
  const diffMeta = DIFFICULTY_INFO[effectiveDifficulty];

  const activeCount = items.filter((item) => item.estado === "en_progreso").length;
  const readyCount = items.filter((item) => item.estado === "sin_iniciar").length;
  const solvedCount = items.filter((item) => item.estado === "resuelto").length;

  return (
    <section className="relative min-h-[calc(100vh-72px)] w-full overflow-hidden bg-white py-12 sm:py-16">
      {/* Fondo único de burbujas abarcando toda la vista de Consultas */}
      <img
        src="/images/fondo_burbujas.jpeg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-85"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-3/4 bg-gradient-to-r from-white/95 via-white/80 to-transparent"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] space-y-10 px-4 sm:px-6 lg:px-10">
        {/* Cabecera y resumen clínico */}
        <header className="grid items-end gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#E8FAF7] px-4 py-1.5 text-xs font-semibold text-[#0B6B5F]">
              <Stethoscope
                className="h-4 w-4 text-[#0BB59B]"
                strokeWidth={1.85}
              />
              <span>Sala de Consulta Clínica</span>
            </span>
            <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-[#071A21] sm:text-4xl lg:text-[42px]">
              {selectedCase
                ? selectedCase.titulo
                : "Iniciar o retomar consulta clínica"}
            </h1>
            <p className="max-w-[58ch] text-sm leading-relaxed text-[#48636E] sm:text-base">
              {selectedCase
                ? "Confirma los parámetros del expediente para abrir una sesión aislada con revelado progresivo en SWI-Prolog."
                : "Elige un expediente activo para abrir una sesión nueva o retomar una consulta en progreso."}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-start gap-3 lg:col-span-5 lg:justify-end">
            {casesResult.ok && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white/95 px-5 py-3 shadow-[0_12px_32px_-12px_rgba(7,26,33,0.12)] backdrop-blur-sm">
                <div className="text-center">
                  <p className="font-display text-lg font-bold tabular-nums text-[#071A21]">
                    {readyCount}
                  </p>
                  <p className="text-[11px] text-[#48636E]">Sin iniciar</p>
                </div>
                <span className="h-7 w-px bg-[#E3EFF0]" aria-hidden="true" />
                <div className="text-center">
                  <p className="font-display text-lg font-bold tabular-nums text-[#0BB59B]">
                    {activeCount}
                  </p>
                  <p className="text-[11px] text-[#48636E]">En curso</p>
                </div>
                <span className="h-7 w-px bg-[#E3EFF0]" aria-hidden="true" />
                <div className="text-center">
                  <p className="font-display text-lg font-bold tabular-nums text-[#071A21]">
                    {solvedCount}
                  </p>
                  <p className="text-[11px] text-[#48636E]">Resueltos</p>
                </div>
              </div>
            )}

            <Link
              href="/casos"
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-xs font-semibold text-[#071A21] shadow-[0_10px_28px_-10px_rgba(7,26,33,0.14)] transition-colors hover:bg-[#EFFAF8]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.85} />
              <span>Volver al Selector de Casos</span>
            </Link>
          </div>
        </header>

        {!casesResult.ok ? (
          <section className="rounded-3xl bg-white/95 p-8 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <AlertCircle
                  className="mt-0.5 h-6 w-6 shrink-0 text-[#BE123C]"
                  strokeWidth={1.75}
                />
                <div>
                  <h2 className="font-display text-base font-bold text-[#071A21]">
                    No se pudo consultar el catálogo de expedientes
                  </h2>
                  <p className="mt-1 text-sm text-[#48636E]">
                    {casesResult.error ??
                      "Servicio backend temporalmente no disponible."}
                  </p>
                </div>
              </div>
              <RetryPageButton />
            </div>
          </section>
        ) : selectedCase ? (
          <div className="grid gap-8 lg:grid-cols-12">
            <section className="space-y-6 rounded-3xl bg-white/95 p-8 shadow-[0_16px_42px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm lg:col-span-8">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-lg bg-[#EFF5F6] px-3 py-1 font-mono text-xs font-medium tabular-nums text-[#38535E]">
                  {selectedCase.id}
                </span>
                <span
                  className={`rounded-lg px-3 py-1 text-xs font-semibold ${diffMeta.badgeClass.replace(/border-[^\s]+/g, "")}`}
                >
                  Dificultad: {diffMeta.label} · {diffMeta.hints}
                </span>
              </div>

              <div className="rounded-2xl bg-[#F2FAF9] p-6">
                <p className="text-xs font-semibold text-[#0B6B5F]">
                  Motivo de consulta inicial
                </p>
                <p className="mt-2 text-base leading-relaxed text-[#071A21]">
                  {selectedCase.motivo_consulta}
                </p>
              </div>

              <div className="rounded-2xl bg-[#EDF8F6] p-5 text-xs leading-relaxed text-[#071A21]">
                <p className="flex items-center gap-2 text-sm font-semibold text-[#0B6B5F]">
                  <ShieldCheck
                    className="h-4 w-4 shrink-0 text-[#0BB59B]"
                    strokeWidth={1.85}
                  />
                  <span>Sesión aislada lista para iniciar</span>
                </p>
                <p className="mt-1.5 text-sm text-[#38535E]">
                  Al crear la sesión se iniciará el temporizador persistente y
                  podrás solicitar síntomas, signos, pruebas, antecedentes y
                  declaraciones paso a paso.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <StartCaseSessionButton
                  caseId={selectedCase.id}
                  difficulty={effectiveDifficulty}
                />

                {selectedCase.active_session_id && (
                  <Link
                    href={`/consulta/${encodeURIComponent(
                      selectedCase.active_session_id
                    )}`}
                    className="inline-flex items-center gap-2 rounded-full bg-[#071A21] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#104B5A]"
                  >
                    <span>Reanudar sesión abierta</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.85} />
                  </Link>
                )}
              </div>
            </section>

            <aside className="rounded-3xl bg-[#EFFBF9]/95 p-8 shadow-[0_16px_42px_-16px_rgba(7,26,33,0.08)] backdrop-blur-sm lg:col-span-4">
              <p className="text-xs font-semibold text-[#0B6B5F]">
                Protocolo del recorrido
              </p>
              <h2 className="mt-1.5 font-display text-lg font-bold text-[#071A21]">
                Fases de la investigación
              </h2>

              <ol className="mt-6 space-y-5 text-xs leading-relaxed text-[#38535E]">
                <li className="flex items-start gap-3.5">
                  <ClipboardList
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#0BB59B]"
                    strokeWidth={1.85}
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#071A21]">
                      1. Revelado progresivo
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#48636E]">
                      Descubre síntomas, signos, pruebas, antecedentes y
                      declaraciones solo cuando decidas solicitarlos.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3.5">
                  <Cpu
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#0BB59B]"
                    strokeWidth={1.85}
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#071A21]">
                      2. Evaluación en SWI-Prolog
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#48636E]">
                      Contrasta compatibilidad de candidatas, descartes y reglas
                      activadas en tiempo real.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3.5">
                  <History
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#0BB59B]"
                    strokeWidth={1.85}
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#071A21]">
                      3. Bitácora clínica
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#48636E]">
                      Cada hallazgo y acción queda trazado en orden cronológico
                      sin duplicados por reintento.
                    </p>
                  </div>
                </li>
              </ol>
            </aside>
          </div>
        ) : (
          <div className="space-y-8">
            <section className="space-y-6 rounded-3xl bg-white/95 p-8 shadow-[0_16px_42px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm">
              {rawCaseId && (
                <div className="rounded-2xl bg-amber-50 px-5 py-3.5 text-xs text-amber-900">
                  No se encontró un expediente activo con identificador{" "}
                  <span className="font-mono font-semibold">{rawCaseId}</span>.
                  Elige uno de los casos disponibles a continuación.
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#071A21]">
                    Expedientes listos para consulta
                  </h2>
                  <p className="mt-1 text-sm text-[#48636E]">
                    Inicia una sesión directa o retoma una investigación en curso.
                  </p>
                </div>
                <span className="rounded-full bg-[#EFF7F6] px-4 py-1.5 text-xs font-semibold tabular-nums text-[#0B6B5F]">
                  {items.length} disponible(s)
                </span>
              </div>

              {items.length === 0 ? (
                <div className="rounded-2xl bg-[#F4FAF9] p-8 text-center text-sm text-[#48636E]">
                  No hay expedientes activos registrados en este momento.
                </div>
              ) : (
                <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {items.map((item) => (
                    <article
                      key={item.id}
                      className="flex flex-col justify-between rounded-3xl bg-[#F5FBFA] p-6 shadow-[0_10px_28px_-16px_rgba(7,26,33,0.1)] transition-all duration-300 hover:-translate-y-1 hover:bg-white hover:shadow-[0_18px_40px_-14px_rgba(11,181,155,0.18)]"
                    >
                      <div>
                        <span className="rounded-lg bg-white px-2.5 py-1 font-mono text-xs text-[#38535E]">
                          {item.id}
                        </span>
                        <h3 className="mt-3 font-display text-lg font-bold text-[#071A21]">
                          {item.titulo}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#48636E]">
                          {item.motivo_consulta}
                        </p>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center gap-2.5 pt-2">
                        <StartCaseSessionButton
                          caseId={item.id}
                          difficulty={parseDifficulty(
                            undefined,
                            item.dificultad_sugerida
                          )}
                          label="Iniciar consulta"
                        />

                        {item.active_session_id && (
                          <Link
                            href={`/consulta/${encodeURIComponent(
                              item.active_session_id
                            )}`}
                            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-xs font-semibold text-[#071A21] shadow-sm transition-colors hover:bg-[#E7F5F3]"
                          >
                            <span>Reanudar sesión</span>
                            <ArrowRight
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                            />
                          </Link>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* Elementos adicionales de protocolo y accesos rápidos */}
            <div className="grid gap-6 md:grid-cols-3">
              <article className="rounded-3xl bg-white/90 p-6 shadow-[0_12px_32px_-16px_rgba(7,26,33,0.08)] backdrop-blur-sm">
                <ClipboardList
                  className="h-6 w-6 text-[#0BB59B]"
                  strokeWidth={1.85}
                />
                <h3 className="mt-3 font-display text-base font-bold text-[#071A21]">
                  1. Investigación progresiva
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#48636E]">
                  Cada hallazgo permanece protegido en el servidor hasta que lo
                  solicitas en tu consulta, evitando filtraciones previas.
                </p>
              </article>

              <article className="rounded-3xl bg-white/90 p-6 shadow-[0_12px_32px_-16px_rgba(7,26,33,0.08)] backdrop-blur-sm">
                <Cpu className="h-6 w-6 text-[#0BB59B]" strokeWidth={1.85} />
                <h3 className="mt-3 font-display text-base font-bold text-[#071A21]">
                  2. Inferencia en SWI-Prolog
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#48636E]">
                  Evalúa compatibilidad, descartes, contradicciones y seguridad
                  farmacológica con reglas lógicas trazables.
                </p>
              </article>

              <article className="flex flex-col justify-between rounded-3xl bg-[#06181C] p-6 text-white shadow-[0_14px_36px_-14px_rgba(7,26,33,0.2)]">
                <div>
                  <History
                    className="h-6 w-6 text-[#14D3B4]"
                    strokeWidth={1.85}
                  />
                  <h3 className="mt-3 font-display text-base font-bold text-white">
                    ¿Buscas rondas o reportes previos?
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    Revisa tus informes PDF cerrados o encadena múltiples casos
                    en modo evaluación.
                  </p>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href="/historial"
                    className="rounded-full bg-white/15 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/25"
                  >
                    Ver historial
                  </Link>
                  <Link
                    href="/multicaso"
                    className="rounded-full bg-[#0BB59B] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#099B84]"
                  >
                    Modo multicaso
                  </Link>
                </div>
              </article>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
