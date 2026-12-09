import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  ClipboardList,
  Cpu,
  History,
  Lock,
  Microscope,
  Shield,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { LandingCasePreviewClient } from "@/components/LandingCasePreviewClient";
import { fetchBackendHealth, fetchCases } from "@/lib/backend";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const [casesResult, healthResult] = await Promise.all([
    fetchCases(),
    fetchBackendHealth(),
  ]);

  const totalCases = casesResult.data?.total ?? 0;
  const motorHealthy = Boolean(
    healthResult.ok &&
      healthResult.data?.status === "ok" &&
      healthResult.data?.prolog === "ok_logic_detective"
  );

  return (
    <div className="space-y-14 pb-10">
      <section className="pt-2">
        <div className="bg-clinical-grid-light overflow-hidden rounded-3xl border border-[#D7E2E6]">
          <div className="grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:gap-10 lg:p-12">
            <div className="space-y-6 lg:col-span-6">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#CBD9DF] bg-white px-3.5 py-1.5 text-xs font-medium text-[#104B5A]">
                  <Microscope className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Sistema Experto Clínico · SWI-Prolog 9</span>
                </span>
              </div>

              <div className="space-y-4">
                <h1 className="text-4xl font-semibold leading-[1.06] tracking-tight text-[#0E2630] sm:text-5xl lg:text-[54px]">
                  Razonamiento clínico verificable, paso a paso
                </h1>
                <p className="max-w-xl text-base leading-relaxed text-[#3D5763] sm:text-lg">
                  Investiga expedientes clínicos ficticios solicitando síntomas,
                  signos, pruebas y declaraciones bajo demanda, con inferencia
                  determinista y trazable ejecutada al 100 % en SWI-Prolog.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <Link
                  href="/casos"
                  className="inline-flex items-center gap-3 rounded-full bg-[#104B5A] py-3 pl-5 pr-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B3945]"
                >
                  <span>Explorar casos</span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15">
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                  </span>
                </Link>

                <Link
                  href="/admin"
                  className="inline-flex items-center gap-2 rounded-full border border-[#CBD9DF] bg-white px-5 py-3 text-xs font-semibold text-[#0E2630] transition-colors hover:bg-[#F5F7F8]"
                >
                  <Shield
                    className="h-3.5 w-3.5 text-[#104B5A]"
                    strokeWidth={1.75}
                  />
                  <span>Portal Administrativo</span>
                </Link>

                <a
                  href="#casos-activos"
                  className="inline-flex items-center gap-1 px-2 py-2 text-xs font-medium text-[#2A424D] underline-offset-4 hover:text-[#0E2630] hover:underline"
                >
                  <span>Ver expedientes abajo</span>
                </a>
              </div>

              <p className="inline-flex items-center gap-2 rounded-xl border border-[#CBD9DF] bg-white/85 px-3.5 py-2 text-xs font-medium text-[#2A424D]">
                <ShieldAlert
                  className="h-3.5 w-3.5 shrink-0 text-[#104B5A]"
                  strokeWidth={1.75}
                />
                <span>
                  Sistema experto académico. No sustituye criterio médico real.
                </span>
              </p>
            </div>

            <div className="relative lg:col-span-6">
              <div className="overflow-hidden rounded-3xl border border-[#CBD9DF] bg-white p-2.5 shadow-sm">
                <img
                  src="/images/hero-editorial-clinical.jpg"
                  alt="Estetoscopio de acero cepillado, vial de vidrio limpio y expediente clínico cerrado sobre mesa de piedra clara"
                  className="aspect-[16/11] w-full rounded-[20px] object-cover object-center"
                />
              </div>

              <div className="mt-4 rounded-2xl border border-[#DCE5E9] bg-white/95 p-4 shadow-lg backdrop-blur sm:absolute sm:bottom-6 sm:right-6 sm:mt-0 sm:w-72">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        motorHealthy ? "bg-emerald-500" : "bg-[#BE123C]"
                      }`}
                    />
                    <span className="text-xs font-semibold text-[#0E2630]">
                      {motorHealthy
                        ? "Motor lógico listo"
                        : "Motor sin conexión"}
                    </span>
                  </div>
                  <Link
                    href="/casos"
                    aria-label="Ir al selector de casos"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-[#DCE5E9] bg-[#F5F7F8] text-[#0E2630] transition-colors hover:bg-[#0E2630] hover:text-white"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </Link>
                </div>

                <div className="mt-3 flex items-baseline justify-between border-t border-[#EDF2F4] pt-2.5 text-xs text-[#556C77]">
                  <span>Expedientes activos</span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#0E2630]">
                    {casesResult.ok ? totalCases : "-"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid divide-y divide-[#D7E2E6] border-t border-[#D7E2E6] bg-white/75 text-xs text-[#2A424D] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="flex items-center justify-center gap-2 px-5 py-3.5 font-medium">
              <Cpu className="h-4 w-4 text-[#104B5A]" strokeWidth={1.75} />
              <span>SWI-Prolog 9 · Inferencia 100 % declarativa</span>
            </div>
            <div className="flex items-center justify-center gap-2 px-5 py-3.5 font-medium">
              <ShieldCheck
                className="h-4 w-4 text-[#104B5A]"
                strokeWidth={1.75}
              />
              <span>Revelado sin adelantos de datos ocultos</span>
            </div>
            <div className="flex items-center justify-center gap-2 px-5 py-3.5 font-medium">
              <Lock className="h-4 w-4 text-[#104B5A]" strokeWidth={1.75} />
              <span>Sesiones aisladas con bitácora cronológica</span>
            </div>
          </div>
        </div>
      </section>

      <section id="metodologia" className="scroll-mt-24 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#104B5A]">
              Arquitectura científica
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#0E2630] sm:text-3xl">
              Diseño pensado para investigar sin adelantos
            </h2>
          </div>
          <p className="max-w-md text-sm text-[#556C77]">
            Cada interacción consulta únicamente el contexto revelado de tu
            sesión en PostgreSQL y SWI-Prolog 9.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <article className="flex flex-col justify-between rounded-3xl border border-[#DCE5E9] bg-white p-7 lg:col-span-7">
            <div className="space-y-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EDF5F7] text-[#104B5A]">
                <ClipboardList className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <h3 className="text-xl font-semibold text-[#0E2630]">
                Investigación progresiva por categorías clínicas
              </h3>
              <p className="text-sm leading-relaxed text-[#556C77]">
                Empiezas únicamente con el motivo de consulta del paciente. A
                medida que solicitas síntomas, signos físicos, pruebas de
                laboratorio, antecedentes o declaraciones, el sistema registra
                cada hallazgo en tu bitácora.
              </p>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#DCE5E9] bg-[#F5F7F8] p-4">
                <p className="font-mono text-xs font-semibold text-[#104B5A]">
                  01 · Motivo
                </p>
                <p className="mt-1 text-xs text-[#3B525E]">
                  Lectura inicial libre de sesgos previos.
                </p>
              </div>
              <div className="rounded-2xl border border-[#DCE5E9] bg-[#F5F7F8] p-4">
                <p className="font-mono text-xs font-semibold text-[#104B5A]">
                  02 · Hallazgos
                </p>
                <p className="mt-1 text-xs text-[#3B525E]">
                  Revelado idempotente guardado en sesión.
                </p>
              </div>
              <div className="rounded-2xl border border-[#DCE5E9] bg-[#F5F7F8] p-4">
                <p className="font-mono text-xs font-semibold text-[#104B5A]">
                  03 · Reglas
                </p>
                <p className="mt-1 text-xs text-[#3B525E]">
                  Justificación exacta por cada hipótesis.
                </p>
              </div>
            </div>
          </article>

          <article
            id="motor-prolog"
            className="scroll-mt-24 flex flex-col overflow-hidden rounded-3xl border border-[#DCE5E9] bg-white lg:col-span-5"
          >
            <div className="h-52 w-full overflow-hidden border-b border-[#DCE5E9] bg-[#F3F6F7]">
              <img
                src="/images/bento-lab-stilllife.jpg"
                alt="Cristalería de laboratorio limpia sobre piedra mineral clara"
                className="h-full w-full object-cover object-center"
              />
            </div>
            <div className="flex flex-1 flex-col justify-between p-6">
              <div>
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#104B5A]">
                  <Cpu className="h-4 w-4" strokeWidth={1.75} />
                  <span>Motor determinista SWI-Prolog</span>
                </p>
                <h3 className="mt-2 text-lg font-semibold text-[#0E2630]">
                  Inferencia y descartes sin heurísticas ocultas
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#556C77]">
                  FastAPI nunca decide diagnósticos ni tratamientos en Python:
                  envía únicamente tus hallazgos revelados a SWI-Prolog.
                </p>
              </div>
            </div>
          </article>

          <article className="flex flex-col justify-between rounded-3xl border border-[#DCE5E9] bg-[#0E2630] p-6 text-white lg:col-span-5">
            <div className="space-y-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-teal-300">
                <Lock className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <h3 className="text-lg font-semibold">
                Aislamiento por sesión y cero fugas
              </h3>
              <p className="text-sm leading-relaxed text-slate-300">
                Dos sesiones simultáneas sobre el mismo caso conservan
                evidencias y evaluaciones independientes. Los valores ocultos no
                viajan al navegador antes de ser solicitados.
              </p>
            </div>
            <div className="mt-5 flex items-center gap-2 border-t border-white/10 pt-4 text-xs text-teal-200">
              <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
              <span>Consultas serializadas con exclusión mutua en PySwip</span>
            </div>
          </article>

          <article className="flex flex-col justify-between rounded-3xl border border-[#DCE5E9] bg-white p-6 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-lg space-y-2.5">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EDF5F7] text-[#104B5A]">
                  <History className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <h3 className="text-lg font-semibold text-[#0E2630]">
                  Trazabilidad clínica completa y recarga administrativa
                </h3>
                <p className="text-sm leading-relaxed text-[#556C77]">
                  Cada acción queda registrada en orden cronológico en PostgreSQL
                  con su marca temporal del servidor, soportando reintentos
                  seguros sin duplicar la bitácora.
                </p>
              </div>
              <Activity
                className="hidden h-6 w-6 text-[#104B5A]/40 sm:block"
                strokeWidth={1.75}
              />
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#EDF2F4] pt-4 text-xs">
              <span className="text-[#556C77]">
                Explora el catálogo completo o administra casos y farmacia
              </span>
              <div className="flex items-center gap-3">
                <Link
                  href="/casos"
                  className="font-semibold text-[#104B5A] hover:text-[#0B3945]"
                >
                  Ir a Casos →
                </Link>
                <Link
                  href="/admin"
                  className="font-semibold text-[#0E2630] hover:text-[#104B5A]"
                >
                  Administración →
                </Link>
              </div>
            </div>
          </article>
        </div>
      </section>

      <LandingCasePreviewClient initialCases={casesResult} />
    </div>
  );
}
