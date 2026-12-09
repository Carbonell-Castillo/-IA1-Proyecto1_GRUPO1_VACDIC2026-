import Link from "next/link";
import {
  ArrowLeft,
  Clock,
  Lock,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { fetchBackendHealth, fetchCases } from "@/lib/backend";

export const dynamic = "force-dynamic";

interface ConsultaSessionPageProps {
  params: Promise<{ sessionId: string }>;
}

export default async function ConsultaSessionPage({
  params,
}: ConsultaSessionPageProps) {
  const { sessionId } = await params;

  const [casesResult, healthResult] = await Promise.all([
    fetchCases(),
    fetchBackendHealth(),
  ]);

  const items = casesResult.data?.items ?? [];
  const activeSessionId =
    items.find((item) => item.active_session_id)?.active_session_id ?? null;
  const matchingCase =
    items.find((item) => item.active_session_id === sessionId) ?? null;

  return (
    <AppShell activeSessionId={activeSessionId} initialHealth={healthResult}>
      <div className="space-y-6">
        <section className="rounded-2xl border border-[#E2E8EC] bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#104B5A]/20 bg-[#EDF5F7] px-3 py-1 text-xs font-semibold text-[#104B5A]">
                <Stethoscope className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Reanudación de Consulta Clínica</span>
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-[#0E2630]">
                {matchingCase
                  ? matchingCase.titulo
                  : "Sesión de consulta identificada"}
              </h1>
              <p className="text-sm text-[#556C77]">
                Identificador de sesión:{" "}
                <span className="rounded-lg border border-[#E2E8EC] bg-[#F3F6F7] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#0E2630]">
                  {sessionId}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/consulta"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] px-4 py-2 text-xs font-semibold text-[#0E2630] hover:bg-[#E7EEF1]"
              >
                <span>Sala de Preparación</span>
              </Link>
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-xl bg-[#104B5A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B3945]"
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Volver al Selector</span>
              </Link>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E2E8EC] bg-white p-6">
          {matchingCase && (
            <div className="mb-5 rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#556C77]">
                Motivo de consulta inicial ({matchingCase.id})
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#0E2630]">
                {matchingCase.motivo_consulta}
              </p>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-4">
              <p className="flex items-center gap-2 text-xs font-semibold text-[#0E2630]">
                <Lock className="h-4 w-4 text-[#104B5A]" strokeWidth={1.75} />
                <span>Aislamiento de sesión</span>
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#556C77]">
                No se serializan evidencias ocultas, candidatas ni diagnósticos
                fuera de los hallazgos solicitados.
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-4">
              <p className="flex items-center gap-2 text-xs font-semibold text-[#0E2630]">
                <Clock className="h-4 w-4 text-[#104B5A]" strokeWidth={1.75} />
                <span>Estado de reanudación</span>
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#556C77]">
                La ruta base de sesión está activa y lista para acoplar el
                revelado progresivo y la bitácora clínica.
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-4">
              <p className="flex items-center gap-2 text-xs font-semibold text-[#0E2630]">
                <ShieldCheck
                  className="h-4 w-4 text-[#104B5A]"
                  strokeWidth={1.75}
                />
                <span>Evaluación SWI-Prolog</span>
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#556C77]">
                Todas las inferencias de compatibilidad, descartes y tratamiento
                residen exclusivamente en el motor lógico.
              </p>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
