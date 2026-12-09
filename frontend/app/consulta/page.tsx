import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ClipboardList,
  Cpu,
  History,
  Microscope,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { RetryPageButton } from "@/components/RetryPageButton";
import {
  fetchBackendHealth,
  fetchCases,
  type CaseDifficulty,
} from "@/lib/backend";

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

  const [casesResult, healthResult] = await Promise.all([
    fetchCases(),
    fetchBackendHealth(),
  ]);

  const items = casesResult.data?.items ?? [];
  const activeSessionId =
    items.find((item) => item.active_session_id)?.active_session_id ?? null;

  const selectedCase = rawCaseId
    ? items.find((item) => item.id === rawCaseId) ?? null
    : null;
  const effectiveDifficulty = parseDifficulty(
    rawDiff,
    selectedCase?.dificultad_sugerida
  );
  const diffMeta = DIFFICULTY_INFO[effectiveDifficulty];

  return (
    <AppShell activeSessionId={activeSessionId} initialHealth={healthResult}>
      <div className="space-y-6">
        <section className="rounded-2xl border border-[#E2E8EC] bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#104B5A]/20 bg-[#EDF5F7] px-3 py-1 text-xs font-semibold text-[#104B5A]">
                <Stethoscope className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Sala de Preparación de Consulta</span>
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-[#0E2630]">
                {selectedCase
                  ? selectedCase.titulo
                  : "Preparar sesión de investigación clínica"}
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[#556C77]">
                {selectedCase
                  ? "Revisa el motivo inicial del expediente y el protocolo antes de iniciar la exploración paso a paso."
                  : "Selecciona un expediente clínico disponible para preparar la sesión de investigación y evaluación en SWI-Prolog."}
              </p>
            </div>

            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] px-4 py-2.5 text-xs font-semibold text-[#0E2630] hover:bg-[#E7EEF1]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Volver al Selector de Casos</span>
            </Link>
          </div>
        </section>

        {!casesResult.ok ? (
          <section className="rounded-2xl border border-[#BE123C]/30 bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#BE123C]">
                  <AlertCircle className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-[#0E2630]">
                    No se pudo consultar el catálogo de expedientes
                  </h2>
                  <p className="mt-1 text-sm text-[#556C77]">
                    {casesResult.error ??
                      "Servicio backend temporalmente no disponible."}
                  </p>
                </div>
              </div>
              <RetryPageButton />
            </div>
          </section>
        ) : selectedCase ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="space-y-5 rounded-2xl border border-[#E2E8EC] bg-white p-6 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF2F4] pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg border border-[#E2E8EC] bg-[#F3F6F7] px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-[#3B525E]">
                    {selectedCase.id}
                  </span>
                  <span
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${diffMeta.badgeClass}`}
                  >
                    Dificultad: {diffMeta.label} · {diffMeta.hints}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#556C77]">
                  Motivo de consulta inicial
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[#0E2630]">
                  {selectedCase.motivo_consulta}
                </p>
              </div>

              <div className="rounded-xl border border-[#104B5A]/20 bg-[#EDF5F7] p-4 text-xs leading-relaxed text-[#0E2630]">
                <p className="flex items-center gap-2 font-semibold text-[#104B5A]">
                  <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span>Estado de la sala de consulta</span>
                </p>
                <p className="mt-1 text-[#2A424D]">
                  El expediente quedó preparado sin exposición anticipada de
                  evidencias. El módulo de consulta interactiva se habilitará al
                  iniciar sesiones activas.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#104B5A] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B3945]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Volver al Selector de Casos</span>
                </Link>

                {selectedCase.active_session_id && (
                  <Link
                    href={`/consulta/${encodeURIComponent(
                      selectedCase.active_session_id
                    )}`}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8EC] bg-white px-4 py-2.5 text-xs font-semibold text-[#0E2630] hover:bg-[#F3F6F7]"
                  >
                    <span>Ir a sesión en curso</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </Link>
                )}
              </div>
            </section>

            <aside className="rounded-2xl border border-[#E2E8EC] bg-white p-6 lg:col-span-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#556C77]">
                Protocolo del recorrido
              </p>
              <h2 className="mt-1 text-base font-semibold text-[#0E2630]">
                Fases de la investigación
              </h2>

              <ol className="mt-4 space-y-4 text-xs leading-relaxed text-[#3B525E]">
                <li className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EDF5F7] text-[#104B5A]">
                    <ClipboardList className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <div>
                    <p className="font-semibold text-[#0E2630]">
                      01 · Revelado progresivo
                    </p>
                    <p className="mt-0.5 text-[#556C77]">
                      Descubre síntomas, signos, pruebas, antecedentes y
                      declaraciones solo cuando decidas solicitarlos.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EDF5F7] text-[#104B5A]">
                    <Cpu className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <div>
                    <p className="font-semibold text-[#0E2630]">
                      02 · Evaluación en SWI-Prolog
                    </p>
                    <p className="mt-0.5 text-[#556C77]">
                      Contrasta compatibilidad de candidatas, contradicciones y
                      señales de alarma en tiempo real.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EDF5F7] text-[#104B5A]">
                    <History className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <div>
                    <p className="font-semibold text-[#0E2630]">
                      03 · Bitácora clínica
                    </p>
                    <p className="mt-0.5 text-[#556C77]">
                      Cada hallazgo y decisión queda trazado en orden
                      cronológico para el informe final.
                    </p>
                  </div>
                </li>
              </ol>
            </aside>
          </div>
        ) : (
          <section className="space-y-5 rounded-2xl border border-[#E2E8EC] bg-white p-6">
            {rawCaseId && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                No se encontró un expediente activo con identificador{" "}
                <span className="font-mono font-semibold">{rawCaseId}</span>.
                Elige uno de los casos disponibles a continuación o regresa al
                selector principal.
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#0E2630]">
                  Acceso rápido a expedientes activos
                </h2>
                <p className="mt-1 text-xs text-[#556C77]">
                  Selecciona un caso para preparar su sala de consulta o vuelve
                  al selector completo en inicio.
                </p>
              </div>
              <span className="font-mono text-xs tabular-nums text-[#556C77]">
                {items.length} disponible(s)
              </span>
            </div>

            {items.length === 0 ? (
              <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-6 text-center text-sm text-[#556C77]">
                No hay expedientes activos registrados en este momento.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {items.map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-5"
                  >
                    <div>
                      <span className="rounded-md border border-[#E2E8EC] bg-white px-2 py-0.5 font-mono text-xs text-[#3B525E]">
                        {item.id}
                      </span>
                      <h3 className="mt-2.5 text-base font-semibold text-[#0E2630]">
                        {item.titulo}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#556C77]">
                        {item.motivo_consulta}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 pt-2">
                      <Link
                        href={`/consulta?caseId=${encodeURIComponent(
                          item.id
                        )}&dificultad=${parseDifficulty(
                          undefined,
                          item.dificultad_sugerida
                        )}`}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#104B5A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B3945]"
                      >
                        <Microscope className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>Preparar este caso</span>
                      </Link>

                      {item.active_session_id && (
                        <Link
                          href={`/consulta/${encodeURIComponent(
                            item.active_session_id
                          )}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8EC] bg-white px-3.5 py-2 text-xs font-semibold text-[#0E2630] hover:bg-[#E7EEF1]"
                        >
                          <span>Reanudar sesión</span>
                          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </Link>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}
