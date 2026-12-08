import { PrologProbeClient } from "@/components/PrologProbeClient";
import { evaluatePrologCase, fetchBackendHealth } from "@/lib/backend";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [health, sinEvidencias, conEvidencias] = await Promise.all([
    fetchBackendHealth(),
    evaluatePrologCase({
      caso_id: "caso_demo",
      sesion_id: "sesion_1",
      candidata_id: "enf_demo_a",
      evidencias_reveladas: [],
    }),
    evaluatePrologCase({
      caso_id: "caso_demo",
      sesion_id: "sesion_2",
      candidata_id: "enf_demo_a",
      evidencias_reveladas: [
        { id: "ev_fiebre", valor: "positivo" },
        { id: "ev_dolor_retroocular", valor: "positivo" },
      ],
    }),
  ]);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header className="mb-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-block rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-900">
              M1 · Consulta Inicial Next.js → FastAPI → SWI-Prolog
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              Logic Detective: Diagnóstico y Farmacia
            </h1>
          </div>
          <span className="rounded-md bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
            Grupo 1 · IA1 USAC
          </span>
        </div>
        <p className="mt-3 text-sm text-slate-600">
          Sistema experto académico basado en inferencia simbólica en{" "}
          <strong>SWI-Prolog 9</strong>, orquestación en{" "}
          <strong>FastAPI + PySwip</strong> y persistencia en{" "}
          <strong>PostgreSQL</strong>.
        </p>
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <strong>Aviso académico:</strong> Esta aplicación tiene fines
          exclusivamente educativos; no sustituye el criterio de un profesional
          de la salud ni debe usarse con pacientes reales.
        </div>
      </header>

      <PrologProbeClient
        initialHealth={health}
        initialSinEvidencias={sinEvidencias}
        initialConEvidencias={conEvidencias}
      />
    </main>
  );
}
