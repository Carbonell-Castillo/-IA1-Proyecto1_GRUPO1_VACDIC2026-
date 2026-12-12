import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import MulticasoClient from "@/components/MulticasoClient";

export const dynamic = "force-dynamic";

export default async function MulticasoPage({
  searchParams,
}: {
  searchParams: Promise<{ ronda?: string }>;
}) {
  const { ronda } = await searchParams;

  return (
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
              Resuelve varios expedientes clínicos en una misma ronda y revisa
              las métricas consolidadas de precisión diagnóstica, puntaje y
              tiempos de resolución.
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

      <MulticasoClient initialRoundId={ronda ?? null} />
    </div>
  );
}
