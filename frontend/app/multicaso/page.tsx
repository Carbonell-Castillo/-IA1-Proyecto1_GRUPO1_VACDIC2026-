import Link from "next/link";
import { AppShell } from "@/components/AppShell";

export default function MulticasoPage() {
  return (
    <AppShell>
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h1 className="text-xl font-semibold text-slate-900">
          Modo Multicaso y Estadísticas
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Módulo reservado para rondas encadenadas de múltiples casos clínicos y
          estadísticas agregadas de resolución (hito M4 · #49).
        </p>
        <Link
          href="/"
          className="mt-4 inline-block rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
        >
          Volver al Selector de Casos
        </Link>
      </section>
    </AppShell>
  );
}
