"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowRight,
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
  SlidersHorizontal,
  Shuffle,
} from "lucide-react";
import { SessionStartModal } from "@/components/SessionStartModal";
import {
  fetchCasesFromClient,
  type BackendResult,
  type CaseDifficulty,
  type CaseListItem,
  type CaseStatus,
  type CasesResponse,
} from "@/lib/backend";
import { selectRandomItem } from "@/lib/random-case";

export interface CaseCardProps {
  caseItem: CaseListItem;
  singleLayout?: boolean;
  variant?: "default" | "landing";
  featured?: boolean;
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
  variant = "default",
  featured = false,
  onConfigureStart,
  onResumeSession,
  onViewReport,
}: CaseCardProps) {
  const meta = STATUS_META[caseItem.estado];
  const diffBadge = formatDifficultyBadge(caseItem.dificultad_sugerida);
  const isLanding = variant === "landing";

  return (
    <article
      className={`group flex flex-col justify-between rounded-3xl p-7 transition-all duration-300 ${
        isLanding && featured
          ? "bg-gradient-to-b from-[#D5FAF3] via-[#F2FCFA] to-white shadow-[0_16px_40px_-14px_rgba(11,181,155,0.2)] hover:-translate-y-1"
          : "bg-white/95 shadow-[0_14px_36px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm hover:-translate-y-1 hover:shadow-[0_22px_46px_-16px_rgba(11,181,155,0.18)]"
      } ${singleLayout ? "lg:col-span-8" : ""}`}
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-[#EFF5F6] px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums text-[#38535E]">
                {caseItem.id}
              </span>
              <span
                className={`rounded-lg px-2.5 py-0.5 text-xs font-medium ${diffBadge.className.replace(/border-[^\s]+/g, "")}`}
              >
                {diffBadge.label}
              </span>
            </div>
            <h2 className="font-display text-lg font-bold text-[#071A21]">
              {caseItem.titulo}
            </h2>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${meta.badgeClass.replace(/border-[^\s]+/g, "")}`}
          >
            <span
              className={`h-2 w-2 rounded-full ${meta.dotClass}`}
              aria-hidden="true"
            />
            <span>{meta.label}</span>
          </span>
        </div>

        <div className="mt-4 rounded-2xl bg-[#F3F9F9] p-4">
          <p className="text-xs font-semibold text-[#48636E]">
            Motivo de consulta inicial
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-[#071A21]">
            {caseItem.motivo_consulta}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-3">
        <span className="text-xs text-[#48636E]">
          Sesión aislada con evidencias bajo demanda
        </span>

        <div className="flex flex-wrap items-center gap-2.5">
          {caseItem.estado === "sin_iniciar" && (
            <button
              type="button"
              onClick={() => onConfigureStart(caseItem)}
              className="inline-flex items-center gap-2.5 rounded-full bg-[#071A21] py-2 pl-4 pr-2.5 text-xs font-semibold text-white transition-colors group-hover:bg-[#0BB59B]"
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
              className="inline-flex items-center gap-2.5 rounded-full bg-[#071A21] py-2 pl-4 pr-2.5 text-xs font-semibold text-white transition-colors group-hover:bg-[#0BB59B]"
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
                className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF7F6] px-3.5 py-2 text-xs font-semibold text-[#071A21] transition-colors hover:bg-[#DFF3F0]"
              >
                <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Ver Informe</span>
              </button>
              <button
                type="button"
                onClick={() => onConfigureStart(caseItem)}
                className="inline-flex items-center gap-2.5 rounded-full bg-[#071A21] py-2 pl-4 pr-2.5 text-xs font-semibold text-white transition-colors group-hover:bg-[#0BB59B]"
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
  const latestCasesRequest = useRef(0);
  const casesRequestPending = useRef(false);

  async function fetchFilteredCases(nextDiff: string, nextEstado: string) {
    const requestId = ++latestCasesRequest.current;
    casesRequestPending.current = true;
    setLoadingCases(true);
    try {
      const result = await fetchCasesFromClient({
        dificultad: nextDiff || undefined,
        estado: nextEstado || undefined,
      });
      if (requestId !== latestCasesRequest.current) {
        return;
      }

      setCasesState(result);
      if (result.ok && result.data && !nextDiff && !nextEstado) {
        setGlobalCatalogItems(result.data.items);
      }
    } finally {
      if (requestId === latestCasesRequest.current) {
        casesRequestPending.current = false;
        setLoadingCases(false);
      }
    }
  }

  function handleClearFilters() {
    setDificultad("");
    setEstado("");
    void fetchFilteredCases("", "");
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

  function handleRandomCase() {
    if (casesRequestPending.current || loadingCases || !casesState.ok) {
      return;
    }

    const selectedCase = selectRandomItem(casesState.data?.items ?? []);
    if (!selectedCase) {
      return;
    }

    if (selectedCase.estado === "en_progreso") {
      handleResumeSession(selectedCase);
      return;
    }

    setModalCase(selectedCase);
  }

  function handleViewReport(caseItem: CaseListItem) {
    if (caseItem.last_closed_session_id) {
      router.push(
        `/consulta/${encodeURIComponent(caseItem.last_closed_session_id)}/informe`
      );
      return;
    }
    router.push("/historial");
  }

  const items = casesState.data?.items ?? [];
  const filteredTotal = casesState.data?.total ?? items.length;
  const globalTotal = globalCatalogItems.length;
  const hasGlobalCatalog = casesState.ok || globalTotal > 0;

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
      ? `${filteredTotal} de ${globalTotal} ${globalTotal === 1 ? "expediente" : "expedientes"
      }`
      : `${filteredTotal} ${filteredTotal === 1
        ? "expediente disponible"
        : "expedientes disponibles"
      }`;

  return (
    <div className="w-full overflow-x-clip">
      {/* SECCIÓN 1: HERO EDITORIAL CON COLLAGE MÉDICO */}
      <section className="relative flex w-full items-center overflow-hidden bg-white py-16 sm:py-24 lg:min-h-[610px]">
        <img
          src="/images/fondo_burbujas.jpeg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-65"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-3/4 bg-gradient-to-r from-white via-white/95 to-transparent"
        />

        <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Columna izquierda: copy editorial + puntos clave + acción */}
            <div className="space-y-6 lg:col-span-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 rounded-full bg-[#E8FAF7] px-4 py-1.5 text-xs font-semibold text-[#0B6B5F]">
                  <Microscope
                    className="h-4 w-4 text-[#0BB59B]"
                    strokeWidth={1.85}
                  />
                  <span>Selector de Casos Clínicos</span>
                </span>

                {headerActions && (
                  <div className="flex flex-wrap items-center gap-2">
                    {headerActions}
                  </div>
                )}
              </div>

              <div className="animate-fade-up space-y-4">
                <h1 className="font-display text-4xl font-bold leading-[1.06] tracking-[-0.025em] text-[#071A21] sm:text-5xl xl:text-[54px]">
                  Investiga expedientes clínicos{" "}
                  <span className="text-[#0BB59B]">paso a paso</span>
                </h1>
                <p className="max-w-[56ch] text-sm leading-relaxed text-[#48636E] sm:text-base">
                  Selecciona un caso clínico simulado, descubre hallazgos de
                  forma progresiva y valida cada hipótesis diagnóstica y
                  terapéutica en el motor lógico SWI-Prolog.
                </p>
              </div>

              <div className="space-y-3 text-sm font-semibold text-[#071A21]">
                <p className="flex items-center gap-3">
                  <span className="text-[#0BB59B]">1.</span>
                  <span>
                    Catálogo aislado con cero evidencias ocultas expuestas
                  </span>
                </p>
                <p className="flex items-center gap-3">
                  <span className="text-[#0BB59B]">2.</span>
                  <span>
                    Inferencia declarativa y cálculo de dosis en SWI-Prolog 9
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href="#catalogo-expedientes"
                  className="inline-flex items-center gap-2 rounded-full bg-[#0BB59B] px-7 py-3.5 text-xs font-semibold text-white shadow-md shadow-[#0BB59B]/20 transition-colors hover:bg-[#099B84] sm:text-sm"
                >
                  <span>Explorar expedientes</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </a>

                <span className="inline-flex items-center gap-2 rounded-full bg-[#F2FAF9] px-4 py-3 text-xs font-medium text-[#0B6B5F]">
                  <Shield
                    className="h-3.5 w-3.5 text-[#0BB59B]"
                    strokeWidth={1.85}
                  />
                  <span>
                    {hasGlobalCatalog
                      ? `${globalTotal} expediente(s) activo(s)`
                      : "Sin conexión"}
                  </span>
                </span>
              </div>
            </div>

            {/* Columna derecha: collage fotográfico más amplio + tarjeta grande a la derecha */}
            <div className="relative lg:col-span-7">
              <div className="relative mx-auto grid max-w-2xl grid-cols-12 items-center gap-5">
                <div className="col-span-5 space-y-5">
                  <div className="overflow-hidden rounded-3xl bg-white shadow-[0_22px_52px_-14px_rgba(7,26,33,0.18)]">
                    <img
                      src="/images/hero-clinical-desk.jpg"
                      alt="Estetoscopio y expediente clínico sobre escritorio"
                      className="h-48 w-full object-cover sm:h-56 lg:h-60"
                    />
                  </div>
                  <div className="overflow-hidden rounded-3xl bg-white shadow-[0_22px_52px_-14px_rgba(7,26,33,0.18)]">
                    <img
                      src="/images/bento-lab-stilllife.jpg"
                      alt="Instrumentos clínicos de laboratorio para evaluación"
                      className="h-44 w-full object-cover sm:h-52 lg:h-56"
                    />
                  </div>
                </div>

                <div className="col-span-7 pt-6">
                  <div className="overflow-hidden rounded-3xl bg-white shadow-[0_26px_60px_-14px_rgba(7,26,33,0.22)]">
                    <img
                      src="/images/hero-editorial-clinical.jpg"
                      alt="Instrumental médico y expediente en consulta clínica"
                      className="h-80 w-full object-cover sm:h-[430px] lg:h-[470px]"
                    />
                  </div>
                </div>

                {/* Tarjeta flotante grande alineada a la derecha */}
                <aside className="z-20 col-span-12 rounded-3xl bg-white/95 p-5 shadow-[0_24px_56px_-14px_rgba(7,26,33,0.2)] backdrop-blur-md sm:absolute sm:bottom-4 sm:right-4 sm:min-w-[340px]">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-bold text-[#071A21]">
                      Resumen del catálogo
                    </p>
                    <span className="rounded-full bg-[#E8FAF7] px-3 py-0.5 text-xs font-semibold tabular-nums text-[#0B6B5F]">
                      {hasGlobalCatalog ? `${globalTotal} activos` : "Offline"}
                    </span>
                  </div>
                  <div className="mt-3.5 grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-2xl bg-[#F3FAF9] px-3 py-3">
                      <p className="font-display text-2xl font-bold tabular-nums text-[#071A21]">
                        {hasGlobalCatalog ? sinIniciarCount : "-"}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-[#48636E]">
                        Sin iniciar
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#E8FAF7] px-3 py-3">
                      <p className="font-display text-2xl font-bold tabular-nums text-[#0BB59B]">
                        {hasGlobalCatalog ? enProgresoCount : "-"}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-[#0B6B5F]">
                        En curso
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#F3FAF9] px-3 py-3">
                      <p className="font-display text-2xl font-bold tabular-nums text-[#071A21]">
                        {hasGlobalCatalog ? resueltosCount : "-"}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-[#48636E]">
                        Resueltos
                      </p>
                    </div>
                  </div>
                </aside>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECCIÓN 2: BANDA OSCURA — FLUJO DE INVESTIGACIÓN */}
      <section className="w-full bg-[#06181C] py-10 text-white">
        <div className="mx-auto grid max-w-[1440px] gap-6 px-4 sm:px-6 md:grid-cols-3 lg:px-10">
          <div className="flex items-start gap-3.5">
            <ClipboardList
              className="mt-0.5 h-6 w-6 shrink-0 text-[#14D3B4]"
              strokeWidth={1.75}
            />
            <div>
              <h2 className="text-sm font-semibold text-white">
                1. Elige el expediente
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Revisa únicamente el motivo inicial y ajusta el nivel de pistas
                antes de abrir el temporizador.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <Microscope
              className="mt-0.5 h-6 w-6 shrink-0 text-[#14D3B4]"
              strokeWidth={1.75}
            />
            <div>
              <h2 className="text-sm font-semibold text-white">
                2. Revela hallazgos a demanda
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Solicita síntomas, signos físicos, pruebas, antecedentes y
                declaraciones contrastables sin adelantos.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <Cpu
              className="mt-0.5 h-6 w-6 shrink-0 text-[#14D3B4]"
              strokeWidth={1.75}
            />
            <div>
              <h2 className="text-sm font-semibold text-white">
                3. Evalúa en SWI-Prolog
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Contrasta compatibilidad, descartes, signos de alarma y conducta
                farmacológica verificable.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECCIÓN 3: FILTROS Y CATÁLOGO SCROLLABLE SOBRE fondo_grafos.jpeg */}
      <section
        id="catalogo-expedientes"
        className="relative w-full scroll-mt-24 overflow-hidden bg-[#F5FBFA] py-12 sm:py-16"
      >
        <img
          src="/images/fondo_grafos.jpeg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-65"
        />

        <div className="relative z-10 mx-auto max-w-[1440px] space-y-8 px-4 sm:px-6 lg:px-10">
          <section
            aria-label="Filtros de expedientes"
            className="rounded-3xl bg-white/95 p-5 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-6">
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#48636E]">
                    <SlidersHorizontal
                      className="h-3.5 w-3.5 text-[#0BB59B]"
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
                          aria-pressed={active}
                          onClick={() => {
                            setDificultad(opt.value);
                            void fetchFilteredCases(opt.value, estado);
                          }}
                          className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 ${
                            active
                              ? "bg-[#0BB59B] text-white shadow-sm"
                              : "bg-[#EFF7F6] text-[#38535E] hover:bg-[#DFF3F0] hover:text-[#071A21]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="hidden h-10 w-px bg-[#E3EFF0] md:block" />

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#48636E]">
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
                          aria-pressed={active}
                          onClick={() => {
                            setEstado(opt.value);
                            void fetchFilteredCases(dificultad, opt.value);
                          }}
                          className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 ${
                            active
                              ? "bg-[#0BB59B] text-white shadow-sm"
                              : "bg-[#EFF7F6] text-[#38535E] hover:bg-[#DFF3F0] hover:text-[#071A21]"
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
                className="flex flex-wrap items-center gap-3 text-xs text-[#48636E]"
                data-slot="quick-actions"
              >
                <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums text-[#0B6B5F]">
                  {loadingCases && (
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin text-[#0BB59B]"
                      strokeWidth={2}
                    />
                  )}
                  <span>{counterText}</span>
                </span>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#F1F7F8] px-3.5 py-2 text-xs font-semibold text-[#071A21] transition-colors hover:bg-[#E1EFEF] disabled:cursor-wait disabled:opacity-60"
                  >
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Limpiar filtros</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="random-case-button"
                  onClick={handleRandomCase}
                  disabled={
                    loadingCases || !casesState.ok || items.length === 0
                  }
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#071A21] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0BB59B] disabled:cursor-wait disabled:opacity-60"
                >
                  {loadingCases ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
                  ) : (
                    <Shuffle className="h-3.5 w-3.5" strokeWidth={1.75} />
                  )}
                  <span>Caso al azar</span>
                </button>

                {filterBarActions}
              </div>
            </div>
          </section>

          {loadingCases ? (
            <section aria-live="polite" aria-busy="true" className="space-y-4">
              <div className="flex items-center gap-2 rounded-2xl bg-white/95 px-5 py-3.5 text-xs font-semibold text-[#0B6B5F] shadow-sm">
                <Loader2 className="h-4 w-4 animate-spin text-[#0BB59B]" strokeWidth={2} />
                <span>Consultando expedientes disponibles en FastAPI...</span>
              </div>
              <div className="grid gap-6 md:grid-cols-2">
                {[0, 1].map((slot) => (
                  <div
                    key={slot}
                    className="animate-pulse rounded-3xl bg-white/90 p-7 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="h-5 w-32 rounded-lg bg-[#E7F2F1]" />
                      <div className="h-6 w-24 rounded-full bg-[#E7F2F1]" />
                    </div>
                    <div className="mt-4 h-6 w-3/4 rounded-lg bg-[#E7F2F1]" />
                    <div className="mt-4 h-20 rounded-2xl bg-[#F3F9F9]" />
                    <div className="mt-5 flex justify-end">
                      <div className="h-9 w-40 rounded-full bg-[#E7F2F1]" />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : !casesState.ok ? (
            <section className="rounded-3xl bg-white/95 p-7 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)]">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <AlertCircle
                    className="mt-0.5 h-6 w-6 shrink-0 text-[#BE123C]"
                    strokeWidth={1.75}
                  />
                  <div>
                    <h2 className="font-display text-base font-bold text-[#071A21]">
                      No se pudo cargar el catálogo de expedientes
                    </h2>
                    <p className="mt-1 text-sm text-[#48636E]">
                      {casesState.error ??
                        "Error de comunicación con la API FastAPI."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void fetchFilteredCases(dificultad, estado)}
                  disabled={loadingCases}
                  className="inline-flex items-center gap-2 rounded-full bg-[#BE123C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#9F1239] disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Reintentar</span>
                </button>
              </div>
            </section>
          ) : items.length === 0 ? (
            <section className="rounded-3xl bg-white/95 p-12 text-center shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)]">
              <Inbox
                className="mx-auto h-8 w-8 text-[#0BB59B]"
                strokeWidth={1.6}
              />
              <h2 className="mt-4 font-display text-lg font-bold text-[#071A21]">
                No hay casos disponibles para esos filtros
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-[#48636E]">
                Cambia o limpia los filtros para ver otros casos clínicos.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#EFF7F6] px-5 py-2.5 text-xs font-semibold text-[#071A21] transition-colors hover:bg-[#DFF3F0]"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Limpiar filtros</span>
                </button>
              )}
            </section>
          ) : (
            <section
              aria-label="Listado de casos disponibles"
              className={
                items.length === 1
                  ? "grid gap-6 lg:grid-cols-12"
                  : "grid gap-6 md:grid-cols-2 lg:grid-cols-3"
              }
            >
              {items.map((caseItem) => (
                <CaseCard
                  key={caseItem.id}
                  caseItem={caseItem}
                  singleLayout={items.length === 1}
                  onConfigureStart={setModalCase}
                  onResumeSession={handleResumeSession}
                  onViewReport={handleViewReport}
                />
              ))}

              {items.length === 1 && (
                <aside className="flex flex-col justify-between rounded-3xl bg-white/95 p-7 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm lg:col-span-4">
                  <div>
                    <p className="text-xs font-semibold text-[#0B6B5F]">
                      Protocolo de investigación
                    </p>
                    <h3 className="mt-1.5 font-display text-lg font-bold text-[#071A21]">
                      Qué ocurre al iniciar la sesión
                    </h3>
                    <ul className="mt-5 space-y-3.5 text-xs leading-relaxed text-[#38535E]">
                      <li className="flex items-start gap-2.5">
                        <Clock
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#0BB59B]"
                          strokeWidth={1.75}
                        />
                        <span>
                          El temporizador inicia al abrir el expediente y se
                          congela al emitir el diagnóstico final.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Lock
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#0BB59B]"
                          strokeWidth={1.75}
                        />
                        <span>
                          Las evidencias ocultas permanecen protegidas en el
                          servidor hasta que solicites revelarlas.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Cpu
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#0BB59B]"
                          strokeWidth={1.75}
                        />
                        <span>
                          Todas las hipótesis y tratamientos se evalúan de forma
                          determinista en SWI-Prolog.
                        </span>
                      </li>
                    </ul>
                  </div>

                  <div className="mt-5 rounded-2xl bg-[#F3FAF9] p-4 text-xs text-[#38535E]">
                    Ajusta la dificultad y el límite de pistas antes de abrir la
                    sala de consulta.
                  </div>
                </aside>
              )}
            </section>
          )}
        </div>
      </section>

      <SessionStartModal
        caseItem={modalCase}
        onClose={() => setModalCase(null)}
        onSelectCase={onSelectCase}
      />
    </div>
  );
}
