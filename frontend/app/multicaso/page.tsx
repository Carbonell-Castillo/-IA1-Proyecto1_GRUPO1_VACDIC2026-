import Link from "next/link";
import { ArrowLeft, BarChart3, Layers, Timer } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { fetchBackendHealth, fetchCases } from "@/lib/backend";

export const dynamic = "force-dynamic";

export default async function MulticasoPage() {
  const [casesResult, healthResult] = await Promise.all([
    fetchCases(),
    fetchBackendHealth(),
  ]);

  const activeSessionId =
    casesResult.data?.items.find((item) => item.active_session_id)
      ?.active_session_id ?? null;

  return (
    <AppShell activeSessionId={activeSessionId} initialHealth={healthResult}>
      <div className="space-y-6">
        <section className="rounded-2xl border border-[#E2E8EC] bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#104B5A]">
                Rondas encadenadas
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#0E2630]">
                Modo Multicaso y Estadísticas
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#556C77]">
                Espacio dedicado a rondas secuenciales de múltiples expedientes
                clínicos con métricas consolidadas de precisión diagnóstica,
                puntaje y tiempos de resolución.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] px-4 py-2 text-xs font-semibold text-[#0E2630] hover:bg-[#E7EEF1]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Volver al Selector</span>
            </Link>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E2E8EC] bg-white p-10 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EDF5F7] text-[#104B5A]">
            <Layers className="h-6 w-6" strokeWidth={1.75} />
          </span>
          <h2 className="mt-4 text-base font-semibold text-[#0E2630]">
            Aún no hay rondas multicaso registradas
          </h2>
          <p className="mx-auto mt-1.5 max-w-lg text-sm leading-relaxed text-[#556C77]">
            Al completar rondas comparativas sobre varios expedientes clínicos,
            podrás revisar aquí tu desempeño acumulado y la tasa de acierto por
            caso.
          </p>

          <div className="mx-auto mt-6 grid max-w-2xl gap-3 text-left sm:grid-cols-2">
            <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-4">
              <p className="flex items-center gap-2 text-xs font-semibold text-[#0E2630]">
                <BarChart3 className="h-4 w-4 text-[#104B5A]" strokeWidth={1.75} />
                <span>Métricas comparativas</span>
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#556C77]">
                Consolida aciertos diagnósticos, uso de pistas y precisión en la
                selección farmacéutica segura.
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-4">
              <p className="flex items-center gap-2 text-xs font-semibold text-[#0E2630]">
                <Timer className="h-4 w-4 text-[#104B5A]" strokeWidth={1.75} />
                <span>Sesiones independientes</span>
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#556C77]">
                Cada caso dentro de la ronda conserva su propio contexto aislado
                en PostgreSQL y SWI-Prolog.
              </p>
            </div>
          </div>

          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#104B5A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0B3945]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Ir al Selector de Casos</span>
          </Link>
        </section>
      </div>
    </AppShell>
  );
}
