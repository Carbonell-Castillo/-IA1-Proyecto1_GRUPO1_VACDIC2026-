"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  ClipboardList,
  Clock,
  Cpu,
  FileText,
  Inbox,
  Loader2,
  Lock,
  Microscope,
  Play,
  RotateCcw,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Stethoscope,
  X,
} from "lucide-react";
import {
  fetchCasesFromClient,
  type BackendResult,
  type CaseDifficulty,
  type CaseListItem,
  type CaseStatus,
  type CasesResponse,
} from "@/lib/backend";

export interface CaseCardProps {
  caseItem: CaseListItem;
  singleLayout?: boolean;
  onConfigureStart: (caseItem: CaseListItem) => void;
  onResumeSession: (caseItem: CaseListItem) => void;
  onViewReport: (caseItem: CaseListItem) => void;
}

export interface CaseSelectorProps {
  initialCases: BackendResult<CasesResponse>;
  initialDifficulty?: CaseDifficulty | "";
  initialStatus?: CaseStatus | "";
  headerActions?: ReactNode;
  filterBarActions?: ReactNode;
  onSelectCase?: (
    caseItem: CaseListItem,
    difficulty: CaseDifficulty
  ) => void;
}

const STATUS_META: Record<
  CaseStatus,
  { label: string; dotClass: string; badgeClass: string }
> = {
  sin_iniciar: {
    label: "Sin iniciar",
    dotClass: "bg-slate-400",
    badgeClass: "border-[#E2E8EC] bg-[#F3F6F7] text-[#3B525E]",
  },
  en_progreso: {
    label: "En progreso",
    dotClass: "bg-[#104B5A]",
    badgeClass: "border-[#104B5A]/20 bg-[#EDF5F7] text-[#104B5A]",
  },
  resuelto: {
    label: "Resuelto",
    dotClass: "bg-emerald-600",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
};

const DIFFICULTY_FILTERS: Array<{ value: CaseDifficulty | ""; label: string }> =
  [
    { value: "", label: "Todas" },
    { value: "facil", label: "Fácil" },
    { value: "normal", label: "Normal" },
    { value: "dificil", label: "Difícil" },
  ];

const STATUS_FILTERS: Array<{ value: CaseStatus | ""; label: string }> = [
  { value: "", label: "Todos" },
  { value: "sin_iniciar", label: "Sin iniciar" },
  { value: "en_progreso", label: "En progreso" },
  { value: "resuelto", label: "Resuelto" },
];

const DIFFICULTY_OPTIONS: Array<{
  value: CaseDifficulty;
  label: string;
  hintsTag: string;
  summary: string;
}> = [
  {
    value: "facil",
    label: "Fácil",
    hintsTag: "5 pistas",
    summary: "Hasta 5 pistas progresivas disponibles",
  },
  {
    value: "normal",
    label: "Normal",
    hintsTag: "3 pistas",
    summary: "Hasta 3 pistas progresivas disponibles",
  },
  {
    value: "dificil",
    label: "Difícil",
    hintsTag: "1 pista",
    summary: "1 pista disponible · mayor exigencia diagnóstica",
  },
];

function mapSuggestedDifficulty(raw: string): CaseDifficulty {
  if (raw === "dificil") return "dificil";
  if (raw === "normal" || raw === "intermedio") return "normal";
  return "facil";
}

function formatDifficultyBadge(raw: string): {
  label: string;
  className: string;
} {
  if (raw === "dificil") {
    return {
      label: "Difícil",
      className: "border-[#BE123C]/25 bg-[#FFF1F2] text-[#BE123C]",
    };
  }
  if (raw === "intermedio" || raw === "normal") {
    return {
      label: "Normal / Intermedio",
      className: "border-[#E2E8EC] bg-[#F3F6F7] text-[#2A424D]",
    };
  }
  return {
    label: "Fácil / Básico",
    className: "border-[#E2E8EC] bg-[#F3F6F7] text-[#2A424D]",
  };
}

export function CaseCard({
  caseItem,
  singleLayout = false,
  onConfigureStart,
  onResumeSession,
  onViewReport,
}: CaseCardProps) {
  const meta = STATUS_META[caseItem.estado];
  const diffBadge = formatDifficultyBadge(caseItem.dificultad_sugerida);

  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border border-[#E2E8EC] bg-white p-6 ${
        singleLayout ? "lg:col-span-8" : ""
      }`}
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg border border-[#E2E8EC] bg-[#F3F6F7] px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums text-[#3B525E]">
                {caseItem.id}
              </span>
              <span
                className={`rounded-lg border px-2.5 py-0.5 text-xs font-medium ${diffBadge.className}`}
              >
                {diffBadge.label}
              </span>
            </div>
            <h2 className="text-lg font-semibold text-[#0E2630]">
              {caseItem.titulo}
            </h2>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${meta.badgeClass}`}
          >
            <span
              className={`h-2 w-2 rounded-full ${meta.dotClass}`}
              aria-hidden="true"
            />
            <span>{meta.label}</span>
          </span>
        </div>

        <div className="mt-4 rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#556C77]">
            Motivo de consulta inicial
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-[#0E2630]">
            {caseItem.motivo_consulta}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#EDF2F4] pt-4">
        <span className="text-xs text-[#556C77]">
          Sesión aislada · Evidencias reveladas bajo demanda
        </span>

        <div className="flex flex-wrap items-center gap-2.5">
          {caseItem.estado === "sin_iniciar" && (
            <button
              type="button"
              onClick={() => onConfigureStart(caseItem)}
              className="inline-flex items-center gap-2.5 rounded-xl bg-[#104B5A] py-2 pl-4 pr-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B3945]"
            >
              <span>Configurar e Iniciar</span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15">
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
              </span>
            </button>
          )}

          {caseItem.estado === "en_progreso" && (
            <button
              type="button"
              onClick={() => onResumeSession(caseItem)}
              className="inline-flex items-center gap-2.5 rounded-xl bg-[#104B5A] py-2 pl-4 pr-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B3945]"
            >
              <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Reanudar Sesión</span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15">
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
              </span>
            </button>
          )}

          {caseItem.estado === "resuelto" && (
            <>
              <button
                type="button"
                onClick={() => onViewReport(caseItem)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8EC] bg-white px-3.5 py-2 text-xs font-semibold text-[#0E2630] hover:bg-[#F3F6F7]"
              >
                <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Ver Informe</span>
              </button>
              <button
                type="button"
                onClick={() => onConfigureStart(caseItem)}
                className="inline-flex items-center gap-2.5 rounded-xl bg-[#104B5A] py-2 pl-4 pr-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B3945]"
              >
                <span>Nuevo</span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15">
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

export function CaseSelectorClient({
  initialCases,
  initialDifficulty = "",
  initialStatus = "",
  headerActions,
  filterBarActions,
  onSelectCase,
}: CaseSelectorProps) {
  const router = useRouter();
  const [casesState, setCasesState] = useState(initialCases);
  const [globalCatalogItems, setGlobalCatalogItems] = useState<CaseListItem[]>(
    initialCases.data?.items ?? []
  );
  const [dificultad, setDificultad] = useState<CaseDifficulty | "">(
    initialDifficulty
  );
  const [estado, setEstado] = useState<CaseStatus | "">(initialStatus);
  const [loadingCases, setLoadingCases] = useState(false);

  const [modalCase, setModalCase] = useState<CaseListItem | null>(null);
  const [selectedDifficulty, setSelectedDifficulty] =
    useState<CaseDifficulty>("normal");

  async function fetchFilteredCases(nextDiff: string, nextEstado: string) {
    setLoadingCases(true);

    const result = await fetchCasesFromClient({
      dificultad: nextDiff || undefined,
      estado: nextEstado || undefined,
    });

    setCasesState(result);
    if (result.ok && result.data && !nextDiff && !nextEstado) {
      setGlobalCatalogItems(result.data.items);
    }
    setLoadingCases(false);
  }

  function handleClearFilters() {
    setDificultad("");
    setEstado("");
    void fetchFilteredCases("", "");
  }

  function handleOpenStartModal(caseItem: CaseListItem) {
    setModalCase(caseItem);
    setSelectedDifficulty(mapSuggestedDifficulty(caseItem.dificultad_sugerida));
  }

  function handleConfirmStart() {
    if (!modalCase) return;
    const targetCase = modalCase;
    const targetDifficulty = selectedDifficulty;
    if (onSelectCase) {
      onSelectCase(targetCase, targetDifficulty);
    }
    setModalCase(null);
    router.push(
      `/consulta?caseId=${encodeURIComponent(
        targetCase.id
      )}&dificultad=${encodeURIComponent(targetDifficulty)}`
    );
  }

  function handleResumeSession(caseItem: CaseListItem) {
    if (caseItem.active_session_id) {
      router.push(
        `/consulta/${encodeURIComponent(caseItem.active_session_id)}`
      );
      return;
    }
    router.push(`/consulta?caseId=${encodeURIComponent(caseItem.id)}`);
  }

  function handleViewReport() {
    router.push("/historial");
  }

  const items = casesState.data?.items ?? [];
  const filteredTotal = casesState.data?.total ?? items.length;
  const globalTotal = globalCatalogItems.length;
  const hasGlobalCatalog = casesState.ok || globalTotal > 0;

  const activeSessionId =
    globalCatalogItems.find((item) => item.active_session_id)
      ?.active_session_id ?? null;
  const consultHref = activeSessionId
    ? `/consulta/${encodeURIComponent(activeSessionId)}`
    : "/consulta";

  const sinIniciarCount = globalCatalogItems.filter(
    (item) => item.estado === "sin_iniciar"
  ).length;
  const enProgresoCount = globalCatalogItems.filter(
    (item) => item.estado === "en_progreso"
  ).length;
  const resueltosCount = globalCatalogItems.filter(
    (item) => item.estado === "resuelto"
  ).length;
  const hasActiveFilters = Boolean(dificultad || estado);

  const counterText = loadingCases
    ? "Actualizando expedientes..."
    : hasActiveFilters
      ? `${filteredTotal} de ${globalTotal} ${
          globalTotal === 1 ? "expediente" : "expedientes"
        }`
      : `${filteredTotal} ${
          filteredTotal === 1
            ? "expediente disponible"
            : "expedientes disponibles"
        }`;

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl border border-[#193845] bg-[#0E2630] text-white">
        <img
          src="/images/hero-clinical-desk.jpg"
          alt="Escritorio clínico con estetoscopio, viales translúcidos y expediente médico cerrado"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0E2630]/95 via-[#0E2630]/85 to-[#0E2630]/55"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0E2630]/80 via-transparent to-transparent"
        />

        <div className="relative z-10 grid gap-8 p-6 sm:p-8 lg:grid-cols-12 lg:items-end lg:p-10">
          <div className="space-y-5 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-medium text-slate-100 backdrop-blur-sm">
                <Microscope
                  className="h-3.5 w-3.5 text-teal-300"
                  strokeWidth={1.75}
                />
                <span>Sistema Experto Clínico · SWI-Prolog</span>
              </span>
              {headerActions && (
                <div className="flex flex-wrap items-center gap-2">
                  {headerActions}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl font-semibold leading-[1.12] tracking-tight text-white sm:text-4xl">
                Razonamiento clínico verificable, paso a paso
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
                Logic Detective simula expedientes médicos donde revelas
                síntomas, signos, pruebas y declaraciones sin adelantos,
                evaluando cada hipótesis diagnóstica y terapéutica directamente
                en SWI-Prolog.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#catalogo-casos"
                className="inline-flex items-center gap-2.5 rounded-xl bg-white py-2.5 pl-4 pr-3 text-xs font-semibold text-[#0E2630] transition-colors hover:bg-[#E8EFF2]"
              >
                <span>Explorar expedientes</span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#104B5A] text-white">
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                </span>
              </a>

              <Link
                href={consultHref}
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                <Stethoscope className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Abrir sala de consulta</span>
              </Link>

              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-200 underline-offset-4 hover:text-white hover:underline"
              >
                <Shield className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Administración</span>
              </Link>
            </div>
          </div>

          <aside className="rounded-2xl border border-[#E2E8EC] bg-white/95 p-5 text-[#0E2630] shadow-xl backdrop-blur lg:col-span-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#EDF2F4] pb-3.5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#556C77]">
                  Resumen real del catálogo
                </p>
                <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#0E2630]">
                  {hasGlobalCatalog
                    ? `${globalTotal} expediente(s) activos`
                    : "API sin conexión"}
                </p>
              </div>

              <Link
                href={consultHref}
                aria-label="Ir a la sala de consulta"
                title="Abrir sala de consulta"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E2E8EC] bg-[#F3F6F7] text-[#0E2630] transition-colors hover:bg-[#0E2630] hover:text-white"
              >
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] px-2 py-3">
                <p className="font-mono text-xl font-semibold tabular-nums text-[#0E2630]">
                  {hasGlobalCatalog ? sinIniciarCount : "-"}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-[#556C77]">
                  Sin iniciar
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] px-2 py-3">
                <p className="font-mono text-xl font-semibold tabular-nums text-[#104B5A]">
                  {hasGlobalCatalog ? enProgresoCount : "-"}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-[#556C77]">
                  En progreso
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] px-2 py-3">
                <p className="font-mono text-xl font-semibold tabular-nums text-emerald-700">
                  {hasGlobalCatalog ? resueltosCount : "-"}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-[#556C77]">
                  Resueltos
                </p>
              </div>
            </div>

            <div className="mt-3.5 flex items-center gap-2 rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] px-3 py-2 text-xs text-[#3B525E]">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-[#104B5A]"
                strokeWidth={1.75}
              />
              <span>Cero exposición anticipada de evidencias ocultas.</span>
            </div>
          </aside>
        </div>
      </section>

      <section id="catalogo-casos" className="scroll-mt-24 space-y-5">
        <div
          aria-label="Filtros de expedientes"
          className="rounded-2xl border border-[#E2E8EC] bg-white p-4 shadow-sm sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-5">
              <div className="space-y-1.5">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#556C77]">
                  <SlidersHorizontal
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                  />
                  <span>Dificultad</span>
                </p>
                <div
                  role="group"
                  aria-label="Filtrar por dificultad"
                  className="flex flex-wrap gap-1.5"
                >
                  {DIFFICULTY_FILTERS.map((opt) => {
                    const active = dificultad === opt.value;
                    return (
                      <button
                        key={opt.value || "all-diff"}
                        type="button"
                        disabled={loadingCases}
                        aria-pressed={active}
                        onClick={() => {
                          setDificultad(opt.value);
                          void fetchFilteredCases(opt.value, estado);
                        }}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-wait disabled:opacity-60 ${
                          active
                            ? "border-[#0E2630] bg-[#0E2630] text-white"
                            : "border-[#E2E8EC] bg-[#F3F6F7] text-[#3B525E] hover:bg-[#E7EEF1] hover:text-[#0E2630]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="hidden h-10 w-px bg-[#E2E8EC] md:block" />

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#556C77]">
                  Estado de sesión
                </p>
                <div
                  role="group"
                  aria-label="Filtrar por estado"
                  className="flex flex-wrap gap-1.5"
                >
                  {STATUS_FILTERS.map((opt) => {
                    const active = estado === opt.value;
                    return (
                      <button
                        key={opt.value || "all-status"}
                        type="button"
                        disabled={loadingCases}
                        aria-pressed={active}
                        onClick={() => {
                          setEstado(opt.value);
                          void fetchFilteredCases(dificultad, opt.value);
                        }}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-wait disabled:opacity-60 ${
                          active
                            ? "border-[#0E2630] bg-[#0E2630] text-white"
                            : "border-[#E2E8EC] bg-[#F3F6F7] text-[#3B525E] hover:bg-[#E7EEF1] hover:text-[#0E2630]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div
              className="flex flex-wrap items-center gap-3 text-xs text-[#556C77]"
              data-slot="quick-actions"
            >
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                {loadingCases && (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin text-[#104B5A]"
                    strokeWidth={2}
                  />
                )}
                <span>{counterText}</span>
              </span>

              {hasActiveFilters && (
                <button
                  type="button"
                  disabled={loadingCases}
                  onClick={handleClearFilters}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8EC] bg-white px-3 py-1.5 text-xs font-medium text-[#0E2630] hover:bg-[#F3F6F7] disabled:cursor-wait disabled:opacity-60"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Limpiar filtros</span>
                </button>
              )}

              {filterBarActions}
            </div>
          </div>
        </div>

        {loadingCases ? (
          <div aria-live="polite" aria-busy="true" className="space-y-4">
            <div className="flex items-center gap-2 rounded-xl border border-[#E2E8EC] bg-white px-4 py-3 text-xs font-medium text-[#104B5A]">
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
              <span>Consultando expedientes disponibles en FastAPI...</span>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              {[0, 1].map((slot) => (
                <div
                  key={slot}
                  className="animate-pulse rounded-2xl border border-[#E2E8EC] bg-white p-6"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="h-5 w-32 rounded-lg bg-[#E7EEF1]" />
                    <div className="h-6 w-24 rounded-full bg-[#E7EEF1]" />
                  </div>
                  <div className="mt-4 h-6 w-3/4 rounded-lg bg-[#E7EEF1]" />
                  <div className="mt-4 h-20 rounded-xl bg-[#F3F6F7]" />
                  <div className="mt-5 flex justify-end">
                    <div className="h-9 w-40 rounded-xl bg-[#E7EEF1]" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : !casesState.ok ? (
          <div className="rounded-2xl border border-[#BE123C]/30 bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#BE123C]">
                  <AlertCircle className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-[#0E2630]">
                    No se pudo cargar el catálogo de expedientes
                  </h2>
                  <p className="mt-1 text-sm text-[#556C77]">
                    {casesState.error ??
                      "Error de comunicación con la API FastAPI."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void fetchFilteredCases(dificultad, estado)}
                disabled={loadingCases}
                className="inline-flex items-center gap-2 rounded-xl bg-[#BE123C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#9F1239] disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Reintentar</span>
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8EC] bg-white p-10 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3F6F7] text-[#556C77]">
              <Inbox className="h-6 w-6" strokeWidth={1.75} />
            </span>
            <h2 className="mt-4 text-base font-semibold text-[#0E2630]">
              Sin coincidencias en el catálogo
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-[#556C77]">
              No hay casos clínicos activos que coincidan con la combinación de
              filtros seleccionada.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] px-4 py-2 text-xs font-semibold text-[#0E2630] hover:bg-[#E7EEF1]"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Limpiar filtros</span>
              </button>
            )}
          </div>
        ) : (
          <div
            aria-label="Listado de casos disponibles"
            className={
              items.length === 1
                ? "grid gap-5 lg:grid-cols-12"
                : "grid gap-5 md:grid-cols-2"
            }
          >
            {items.map((caseItem) => (
              <CaseCard
                key={caseItem.id}
                caseItem={caseItem}
                singleLayout={items.length === 1}
                onConfigureStart={handleOpenStartModal}
                onResumeSession={handleResumeSession}
                onViewReport={handleViewReport}
              />
            ))}

            {items.length === 1 && (
              <aside className="flex flex-col justify-between rounded-2xl border border-[#E2E8EC] bg-white p-6 lg:col-span-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#556C77]">
                    Protocolo de investigación
                  </p>
                  <h3 className="mt-1.5 text-base font-semibold text-[#0E2630]">
                    Qué ocurre al iniciar la sesión
                  </h3>
                  <ul className="mt-4 space-y-3 text-xs leading-relaxed text-[#3B525E]">
                    <li className="flex items-start gap-2.5">
                      <Clock
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#104B5A]"
                        strokeWidth={1.75}
                      />
                      <span>
                        El temporizador inicia al abrir el expediente y se
                        congela al emitir el diagnóstico final.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Lock
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#104B5A]"
                        strokeWidth={1.75}
                      />
                      <span>
                        Las evidencias ocultas permanecen protegidas en el
                        servidor hasta que solicites revelarlas.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Cpu
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#104B5A]"
                        strokeWidth={1.75}
                      />
                      <span>
                        Todas las hipótesis y tratamientos se evalúan de forma
                        determinista en SWI-Prolog.
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="mt-5 rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-3.5 text-xs text-[#3B525E]">
                  Ajusta la dificultad y el límite de pistas antes de abrir la
                  sala de consulta.
                </div>
              </aside>
            )}
          </div>
        )}
      </section>

      <section
        aria-label="Cómo funciona el motor lógico"
        className="grid gap-5 lg:grid-cols-12"
      >
        <div className="flex flex-col justify-between rounded-2xl border border-[#E2E8EC] bg-white p-6 lg:col-span-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#104B5A]">
              Metodología clínica
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-[#0E2630]">
              Cómo funciona el motor lógico
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#556C77]">
              Cada consulta sigue una secuencia controlada entre la interfaz web,
              PostgreSQL y el motor declarativo en SWI-Prolog 9.
            </p>
          </div>

          <div className="mt-6 grid gap-3.5 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#104B5A]">
                <ClipboardList className="h-4 w-4" strokeWidth={1.75} />
                <span className="font-mono tabular-nums">01 · Expediente</span>
              </div>
              <p className="mt-2 text-xs font-semibold text-[#0E2630]">
                Expediente inicial
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#556C77]">
                Consulta el motivo de ingreso sin filtrar hallazgos ni
                diagnósticos previos.
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#104B5A]">
                <Microscope className="h-4 w-4" strokeWidth={1.75} />
                <span className="font-mono tabular-nums">02 · Revelado</span>
              </div>
              <p className="mt-2 text-xs font-semibold text-[#0E2630]">
                Revelado progresivo
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#556C77]">
                Solicita síntomas, signos, pruebas, antecedentes y
                declaraciones en orden clínico.
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#104B5A]">
                <Cpu className="h-4 w-4" strokeWidth={1.75} />
                <span className="font-mono tabular-nums">03 · Prolog</span>
              </div>
              <p className="mt-2 text-xs font-semibold text-[#0E2630]">
                Inferencia determinista
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#556C77]">
                SWI-Prolog calcula compatibilidades, descartes y tratamiento
                seguro con trazabilidad de reglas.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col overflow-hidden rounded-2xl border border-[#E2E8EC] bg-white lg:col-span-5">
          <div className="relative h-44 w-full overflow-hidden border-b border-[#E2E8EC] bg-[#F3F6F7]">
            <img
              src="/images/bento-lab-stilllife.jpg"
              alt="Cristalería de laboratorio limpia sobre superficie mineral clara"
              className="h-full w-full object-cover object-center"
            />
          </div>

          <div className="flex flex-1 flex-col justify-between p-5">
            <ul className="space-y-2.5 text-xs leading-relaxed text-[#3B525E]">
              <li className="flex items-start gap-2.5">
                <Lock
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#104B5A]"
                  strokeWidth={1.75}
                />
                <span>
                  <strong className="font-semibold text-[#0E2630]">
                    Aislamiento por sesión:
                  </strong>{" "}
                  ninguna consulta activa contamina los hechos de otro usuario.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#104B5A]"
                  strokeWidth={1.75}
                />
                <span>
                  <strong className="font-semibold text-[#0E2630]">
                    Cero exposición anticipada:
                  </strong>{" "}
                  las evidencias ocultas solo viajan tras su solicitud expresa.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Cpu
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#104B5A]"
                  strokeWidth={1.75}
                />
                <span>
                  <strong className="font-semibold text-[#0E2630]">
                    Trazabilidad de reglas:
                  </strong>{" "}
                  cada inferencia y dosis académica queda respaldada por Prolog.
                </span>
              </li>
            </ul>

            <div className="mt-4 flex items-center justify-between border-t border-[#EDF2F4] pt-3.5">
              <span className="text-[11px] text-[#556C77]">
                Gestión de catálogos
              </span>
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#104B5A] hover:text-[#0B3945]"
              >
                <span>Ir al Portal Administrativo</span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {modalCase && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-session-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E2630]/55 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E8EC] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#EDF2F4] pb-4">
              <div>
                <h2
                  id="modal-session-title"
                  className="text-base font-semibold text-[#0E2630]"
                >
                  Configurar e Iniciar Sesión
                </h2>
                <p className="mt-1 text-sm text-[#3B525E]">
                  {modalCase.titulo}{" "}
                  <span className="rounded-md bg-[#F3F6F7] px-2 py-0.5 font-mono text-xs tabular-nums text-[#556C77]">
                    {modalCase.id}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalCase(null)}
                aria-label="Cerrar modal"
                className="rounded-lg p-1.5 text-[#556C77] hover:bg-[#F3F6F7] hover:text-[#0E2630]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <fieldset className="mt-4 space-y-2.5">
              <legend className="text-xs font-semibold uppercase tracking-wider text-[#556C77]">
                Nivel de dificultad y pistas
              </legend>
              {DIFFICULTY_OPTIONS.map((opt) => {
                const selected = selectedDifficulty === opt.value;
                return (
                  <label
                    key={opt.value}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm transition-colors ${
                      selected
                        ? "border-[#104B5A] bg-[#EDF5F7]"
                        : "border-[#E2E8EC] bg-white hover:bg-[#F3F6F7]"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="difficulty"
                        value={opt.value}
                        checked={selected}
                        onChange={() => setSelectedDifficulty(opt.value)}
                        className="accent-[#104B5A]"
                      />
                      <span>
                        <span className="block font-semibold text-[#0E2630]">
                          {opt.label}{" "}
                          <span
                            className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              opt.value === "dificil"
                                ? "bg-[#FFF1F2] text-[#BE123C]"
                                : "bg-white text-[#3B525E]"
                            }`}
                          >
                            {opt.hintsTag}
                          </span>
                        </span>
                        <span className="mt-0.5 block text-xs text-[#556C77]">
                          {opt.summary}
                        </span>
                      </span>
                    </span>
                  </label>
                );
              })}
            </fieldset>

            <div className="mt-4 space-y-2 rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-3.5 text-xs text-[#3B525E]">
              <p className="flex items-center gap-2 font-medium text-[#0E2630]">
                <Clock
                  className="h-3.5 w-3.5 text-[#104B5A]"
                  strokeWidth={1.75}
                />
                <span>
                  El temporizador inicia al crear la sesión, sobrevive recargas
                  de página y se congela al cerrar el caso.
                </span>
              </p>
              <p className="flex items-center gap-2 text-[#556C77]">
                <Lock
                  className="h-3.5 w-3.5 text-[#104B5A]"
                  strokeWidth={1.75}
                />
                <span>
                  Cada sesión mantiene su propia bitácora e historial aislado.
                </span>
              </p>
            </div>

            <div className="mt-5 flex justify-end gap-2.5 border-t border-[#EDF2F4] pt-4">
              <button
                type="button"
                onClick={() => setModalCase(null)}
                className="rounded-xl border border-[#E2E8EC] bg-white px-4 py-2 text-xs font-semibold text-[#3B525E] hover:bg-[#F3F6F7]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmStart}
                className="inline-flex items-center gap-2 rounded-xl bg-[#104B5A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B3945]"
              >
                <span>Iniciar Sesión</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
