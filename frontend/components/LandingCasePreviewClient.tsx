"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Loader2,
  RotateCcw,
  Shuffle,
  Sparkles,
} from "lucide-react";
import { CaseCard } from "@/components/CaseSelectorClient";
import { SessionStartModal } from "@/components/SessionStartModal";
import {
  fetchCasesFromClient,
  type BackendResult,
  type CaseListItem,
  type CasesResponse,
} from "@/lib/backend";
import { selectRandomItem } from "@/lib/random-case";

interface LandingCasePreviewClientProps {
  initialCases: BackendResult<CasesResponse>;
}

export function LandingCasePreviewClient({
  initialCases,
}: LandingCasePreviewClientProps) {
  const router = useRouter();
  const [casesState, setCasesState] = useState(initialCases);
  const [loading, setLoading] = useState(false);
  const [modalCase, setModalCase] = useState<CaseListItem | null>(null);
  const casesRequestPending = useRef(false);

  async function retryCases() {
    if (casesRequestPending.current) return;
    casesRequestPending.current = true;
    setLoading(true);
    try {
      const result = await fetchCasesFromClient();
      setCasesState(result);
    } finally {
      casesRequestPending.current = false;
      setLoading(false);
    }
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

  async function handleRandomCase() {
    if (casesRequestPending.current) return;
    casesRequestPending.current = true;
    setLoading(true);

    try {
      const result = await fetchCasesFromClient();
      setCasesState(result);
      if (!result.ok || !result.data) return;

      const selectedCase = selectRandomItem(result.data.items);
      if (!selectedCase) return;

      if (selectedCase.estado === "en_progreso") {
        handleResumeSession(selectedCase);
        return;
      }

      setModalCase(selectedCase);
    } finally {
      casesRequestPending.current = false;
      setLoading(false);
    }
  }

  const items = casesState.data?.items ?? [];

  return (
    <section
      id="casos-activos"
      className="relative w-full scroll-mt-24 overflow-hidden bg-gradient-to-b from-[#EAFBF9] via-[#EDFDFB] to-[#F7FEFD] py-16 sm:py-24"
    >
      <img
        src="/images/fondo_landing.jpeg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40 mix-blend-multiply"
      />

      <div className="relative z-10 mx-auto w-full max-w-[1520px] space-y-10 px-4 sm:px-8 lg:px-12 xl:px-16">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-4 py-1.5 text-xs font-semibold text-[#0B7C6B] shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-[#0BB59B]" strokeWidth={2} />
              <span>Catálogo en vivo</span>
            </span>
            <h2 className="mt-3 text-3xl font-bold tracking-[-0.02em] text-[#071A21] sm:text-4xl">
              Expedientes{" "}
              <span className="text-[#0BB59B]">clínicos activos</span>
            </h2>
            <p className="mt-2 max-w-[56ch] text-sm leading-relaxed text-[#48636E] sm:text-base">
              Inicia una sesión aislada directamente desde cualquier expediente
              o abre el selector completo para filtrar por dificultad y estado.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-full bg-white/95 p-1.5 shadow-[0_12px_32px_-12px_rgba(7,26,33,0.1)] backdrop-blur">
            <button
              type="button"
              data-testid="home-random-case-button"
              onClick={() => void handleRandomCase()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-full bg-[#071A21] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#104B5A] disabled:cursor-wait disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
              ) : (
                <Shuffle className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
              <span>{loading ? "Sorteando..." : "Caso al azar"}</span>
            </button>

            <Link
              href="/casos"
              className="inline-flex items-center gap-2 rounded-full bg-[#0BB59B] px-4 py-2 text-xs font-semibold text-white transition-all hover:bg-[#099B84]"
            >
              <span>Ver selector completo</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
            </Link>
          </div>
        </div>

        {!casesState.ok ? (
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#BE123C]">
                  <AlertCircle className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <div>
                  <h3 className="text-base font-semibold text-[#0E2630]">
                    No se pudo consultar la lista de expedientes
                  </h3>
                  <p className="mt-1 text-sm text-[#556C77]">
                    {casesState.error ??
                      "Error de comunicación con el servicio FastAPI."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() => void retryCases()}
                className="inline-flex items-center gap-2 rounded-full bg-[#BE123C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#9F1239] disabled:opacity-50"
              >
                <RotateCcw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                  strokeWidth={1.75}
                />
                <span>{loading ? "Reintentando..." : "Reintentar"}</span>
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center text-sm text-[#556C77] shadow-sm">
            No hay expedientes activos publicados en este momento.
          </div>
        ) : (
          <div
            className={
              items.length === 1
                ? "grid gap-6 lg:grid-cols-1"
                : items.length === 2
                  ? "grid gap-6 md:grid-cols-2"
                  : "grid gap-6 md:grid-cols-2 lg:grid-cols-3"
            }
          >
            {items.map((caseItem, index) => (
              <CaseCard
                key={caseItem.id}
                caseItem={caseItem}
                variant="landing"
                featured={items.length >= 3 && index === 1}
                onConfigureStart={setModalCase}
                onResumeSession={handleResumeSession}
                onViewReport={handleViewReport}
              />
            ))}
          </div>
        )}

        <div className="flex justify-center pt-2">
          <Link
            href="/casos"
            className="inline-flex items-center gap-2.5 rounded-full bg-[#0BB59B] px-8 py-3 text-xs font-semibold text-white shadow-lg shadow-[#0BB59B]/25 transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#099B84]"
          >
            <span>Explorar todos los expedientes</span>
            <ArrowRight className="h-4 w-4" strokeWidth={2} />
          </Link>
        </div>
      </div>

      <SessionStartModal
        caseItem={modalCase}
        onClose={() => setModalCase(null)}
      />
    </section>
  );
}
