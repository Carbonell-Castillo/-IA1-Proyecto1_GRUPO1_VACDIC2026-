import Link from "next/link";
import { ArrowLeft, Layers } from "lucide-react";
import MulticasoClient from "@/components/MulticasoClient";

export const dynamic = "force-dynamic";

export default async function MulticasoPage({
  searchParams,
}: {
  searchParams: Promise<{ ronda?: string }>;
}) {
  const { ronda } = await searchParams;

  return (
    <div className="w-full">
      {/* Cabecera enfocada sobre fondo_burbujas.jpeg */}
      <section className="relative w-full overflow-hidden bg-white py-12 sm:py-16">
        <img
          src="/images/fondo_burbujas.jpeg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-85"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-white via-white/90 to-transparent"
        />

        <div className="relative z-10 mx-auto flex max-w-[1440px] flex-wrap items-end justify-between gap-6 px-4 sm:px-6 lg:px-10">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#E8FAF7] px-4 py-1.5 text-xs font-semibold text-[#0B6B5F]">
              <Layers className="h-4 w-4 text-[#0BB59B]" strokeWidth={1.85} />
              <span>Rondas encadenadas</span>
            </span>
            <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-[#071A21] sm:text-4xl">
              Modo Multicaso y Estadísticas
            </h1>
            <p className="max-w-[58ch] text-sm leading-relaxed text-[#48636E] sm:text-base">
              Resuelve varios expedientes clínicos en una misma ronda y revisa
              las métricas consolidadas de precisión diagnóstica, puntaje y
              tiempos de resolución.
            </p>
          </div>
          <Link
            href="/casos"
            className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#071A21] shadow-[0_10px_28px_-10px_rgba(7,26,33,0.16)] transition-colors hover:bg-[#EFFAF8]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.85} />
            <span>Volver al Selector</span>
          </Link>
        </div>
      </section>

      {/* Dashboard scrollable sobre fondo_grafos.jpeg */}
      <section className="relative w-full overflow-hidden bg-[#F5FBFA] py-12 sm:py-16">
        <img
          src="/images/fondo_grafos.jpeg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
        />

        <div className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <MulticasoClient initialRoundId={ronda ?? null} />
        </div>
      </section>
    </div>
  );
}
