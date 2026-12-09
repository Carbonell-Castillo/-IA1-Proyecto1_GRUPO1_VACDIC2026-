"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, ArrowRight, RotateCcw } from "lucide-react";
import { CaseCard } from "@/components/CaseSelectorClient";
import { SessionStartModal } from "@/components/SessionStartModal";
import {
  fetchCasesFromClient,
  type BackendResult,
  type CaseListItem,
  type CasesResponse,
} from "@/lib/backend";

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

  async function retryCases() {
    setLoading(true);
    const result = await fetchCasesFromClient();
    setCasesState(result);
    setLoading(false);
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

  return (
    <section id="casos-activos" className="scroll-mt-24 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#104B5A]">
            Catálogo en vivo
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#0E2630] sm:text-3xl">
            Expedientes clínicos activos
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-[#556C77]">
            Inicia una sesión aislada directamente desde cualquier expediente o
            abre el selector completo para filtrar por dificultad y estado.
          </p>
        </div>

        <Link
          href="/casos"
          className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8EC] bg-white px-4 py-2.5 text-xs font-semibold text-[#0E2630] transition-colors hover:bg-[#F3F6F7]"
        >
          <span>Ver selector completo</span>
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
        </Link>
      </div>

      {!casesState.ok ? (
        <div className="rounded-2xl border border-[#BE123C]/30 bg-white p-6">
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
              className="inline-flex items-center gap-2 rounded-xl bg-[#BE123C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#9F1239] disabled:opacity-50"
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
        <div className="rounded-2xl border border-[#E2E8EC] bg-white p-8 text-center text-sm text-[#556C77]">
          No hay expedientes activos publicados en este momento.
        </div>
      ) : (
        <div
          className={
            items.length === 1
              ? "grid gap-5 lg:grid-cols-1"
              : "grid gap-5 md:grid-cols-2"
          }
        >
          {items.map((caseItem) => (
            <CaseCard
              key={caseItem.id}
              caseItem={caseItem}
              onConfigureStart={setModalCase}
              onResumeSession={handleResumeSession}
              onViewReport={handleViewReport}
            />
          ))}
        </div>
      )}

      <SessionStartModal
        caseItem={modalCase}
        onClose={() => setModalCase(null)}
      />
    </section>
  );
}
