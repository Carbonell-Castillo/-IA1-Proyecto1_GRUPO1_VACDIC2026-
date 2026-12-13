import Link from "next/link";
import {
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
  Star,
  Stethoscope,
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
    <div className="w-full overflow-x-clip">
      {/* SECCIÓN 1: HERO CLÍNICO FULL-WIDTH (Estilo captura 1 + fondo_medicos_landing.png PNG transparente) */}
      <section className="relative w-full overflow-hidden bg-gradient-to-b from-white via-[#F6FEFE] via-60% to-[#BFF0F9]">
        {/* Halo inferior suave azul-menta para fundir el recorte transparente de los médicos */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-[radial-gradient(ellipse_at_bottom,rgba(88,214,224,0.45)_0%,rgba(191,240,249,0.28)_48%,transparent_80%)]"
        />

        <div className="relative mx-auto w-full max-w-[1520px] px-4 pt-7 sm:px-8 sm:pt-9 lg:px-12 xl:px-16">
          <div className="flex justify-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#E8FAF7] px-4 py-1.5 text-xs font-semibold text-[#0B6B5F]">
              <Microscope
                className="h-4 w-4 shrink-0 text-[#0BB59B]"
                strokeWidth={1.9}
              />
              <span>Sistema Experto Clínico · SWI-Prolog 9</span>
            </span>
          </div>

          <h1 className="animate-fade-up relative z-0 mx-auto mt-4 max-w-6xl text-center text-3xl font-bold leading-[1.03] tracking-[-0.025em] text-[#071A21] sm:text-5xl lg:text-[60px] xl:text-[68px]">
            <span className="block">Razonamiento clínico</span>
            <span className="mb-6 mt-1 block text-[#0BB59B]">
              verificable, paso a paso
            </span>
          </h1>

          {/* Escenario editorial amplio: PNG transparente al centro-frente sobre el borde inferior del título, texto lateral y tarjetas superpuestas */}
          <div className="relative mt-4 flex flex-col items-center lg:mt-0 lg:block lg:min-h-[440px] xl:min-h-[510px] 2xl:min-h-[560px]">
            {/* Imagen PNG transparente centrada (z-10) */}
            <div className="relative z-10 flex w-full justify-center pointer-events-none select-none lg:-mt-12 xl:-mt-16 2xl:-mt-20">
              <img
                src="/images/fondo_medicos_landing.png"
                alt="Equipo médico clínico representando la investigación diagnóstica asistida por SWI-Prolog"
                className="h-auto w-full max-w-[540px] object-contain object-bottom drop-shadow-[0_14px_28px_rgba(7,26,33,0.08)] sm:max-w-[640px] lg:max-w-[660px] xl:max-w-[840px] 2xl:max-w-[940px]"
              />
            </div>

            {/* Bloque superior izquierdo: descripción clínica + aviso académico */}
            <div className="z-20 mt-4 w-full max-w-md space-y-3 text-center lg:absolute lg:left-0 lg:top-14 lg:mt-0 lg:max-w-[215px] lg:text-left xl:left-2 xl:top-20 xl:max-w-[265px]">
              <p className="text-sm leading-relaxed text-[#38535E]">
                Investiga expedientes clínicos ficticios solicitando síntomas,
                signos, pruebas y declaraciones bajo demanda, con inferencia
                determinista y trazable en SWI-Prolog.
              </p>

              <p className="inline-flex items-start gap-2 text-left text-xs font-medium leading-snug text-[#48636E]">
                <ShieldAlert
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#0BB59B]"
                  strokeWidth={1.75}
                />
                <span>
                  Sistema experto académico. No sustituye criterio médico real.
                </span>
              </p>
            </div>

            {/* Bloque superior derecho: estado del motor lógico + valoración */}
            <div className="z-20 mt-5 flex flex-col items-center lg:absolute lg:right-0 lg:top-20 lg:mt-0 lg:items-end xl:right-4 xl:top-24">
              <div className="text-center lg:text-right">
                <div className="inline-flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      motorHealthy ? "bg-emerald-500" : "bg-[#BE123C]"
                    }`}
                  />
                  <p className="text-base font-bold text-[#071A21]">
                    {motorHealthy
                      ? "Motor lógico listo"
                      : "Motor sin conexión"}
                  </p>
                </div>
                <p className="mt-0.5 text-xs text-[#48636E]">
                  Inferencia determinista verificable
                </p>
                <div
                  className="mt-2 flex items-center justify-center gap-1 lg:justify-end"
                  aria-hidden="true"
                >
                  {[0, 1, 2, 3, 4].map((star) => (
                    <Star
                      key={star}
                      className="h-4 w-4 fill-amber-400 text-amber-400"
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Tarjetas flotantes inferior izquierda + inferior derecha */}
            <div className="z-20 mt-6 grid w-full max-w-2xl gap-4 sm:grid-cols-2 lg:contents">
              {/* Tarjeta flotante izquierda: Expedientes activos */}
              <div className="rounded-[18px] bg-white/95 px-5 py-3.5 shadow-[0_14px_34px_-12px_rgba(7,26,33,0.14)] backdrop-blur-md lg:absolute lg:bottom-[104px] lg:left-2 lg:z-20 xl:bottom-[116px] xl:left-10">
                <div className="flex items-center gap-3.5">
                  <Stethoscope
                    className="h-7 w-7 shrink-0 text-[#0BB59B]"
                    strokeWidth={1.8}
                  />
                  <div className="leading-tight">
                    <p className="text-base font-bold tabular-nums text-[#0BB59B]">
                      {casesResult.ok ? totalCases : "-"}{" "}
                      <span className="text-sm font-semibold text-[#071A21]">
                        casos listos
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-[#48636E]">
                      Expedientes activos
                    </p>
                  </div>
                </div>
              </div>

              {/* Tarjeta flotante derecha: Portal Administrativo */}
              <div className="rounded-[18px] bg-white/95 px-4 py-3 shadow-[0_14px_34px_-12px_rgba(7,26,33,0.14)] backdrop-blur-md lg:absolute lg:bottom-[104px] lg:right-2 lg:z-20 xl:bottom-[116px] xl:right-10">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Shield
                      className="h-6 w-6 shrink-0 text-[#0BB59B]"
                      strokeWidth={1.75}
                    />
                    <div className="leading-tight">
                      <p className="whitespace-nowrap text-xs font-bold text-[#071A21] sm:text-sm">
                        Administración
                      </p>
                      <p className="whitespace-nowrap text-[11px] text-[#48636E]">
                        Casos y catálogo
                      </p>
                    </div>
                  </div>

                  <Link
                    href="/admin"
                    className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#071A21] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#104B5A]"
                  >
                    <span>Portal Administrativo</span>
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
                  </Link>
                </div>
              </div>
            </div>

            {/* Cápsula inferior centrada de CTA */}
            <div className="z-30 mt-6 mb-8 flex justify-center lg:absolute lg:bottom-6 lg:left-1/2 lg:mt-0 lg:mb-0 lg:-translate-x-1/2">
              <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full bg-white/95 p-2 shadow-[0_20px_48px_-12px_rgba(7,26,33,0.2)] backdrop-blur-md sm:flex-nowrap sm:whitespace-nowrap">
                <Link
                  href="/casos"
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#0BB59B] px-7 py-3 text-xs font-semibold text-white transition-colors hover:bg-[#099B84] sm:text-sm"
                >
                  <span>Explorar casos</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </Link>

                <a
                  href="#casos-activos"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#EFFAF8] px-6 py-3 text-xs font-semibold text-[#071A21] transition-colors hover:bg-[#DDF5F1] sm:text-sm"
                >
                  <span>Ver expedientes abajo</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECCIÓN 2: BANDA OSCURA — ARQUITECTURA CIENTÍFICA */}
      <section className="relative w-full overflow-hidden bg-[#06181C] py-16 text-white sm:py-20">
        <div className="mx-auto w-full max-w-[1520px] space-y-12 px-4 sm:px-8 lg:px-12 xl:px-16">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-xl">
              <p className="text-sm font-semibold text-[#14D3B4]">
                Arquitectura científica
              </p>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Diseño pensado para investigar sin adelantos
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-slate-300">
              Cada interacción consulta únicamente el contexto revelado de tu
              sesión en PostgreSQL y SWI-Prolog 9.
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-3">
            <div className="flex items-start gap-4">
              <Cpu
                className="mt-0.5 h-7 w-7 shrink-0 text-[#14D3B4]"
                strokeWidth={1.75}
              />
              <div>
                <h3 className="text-sm font-semibold text-white sm:text-base">
                  Inferencia declarativa en SWI-Prolog 9
                </h3>
                <p className="mt-1.5 max-w-[42ch] text-xs leading-relaxed text-slate-300 sm:text-sm">
                  Evaluación simbólica pura mediante PySwip sin reglas clínicas
                  duplicadas en Python.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <ShieldCheck
                className="mt-0.5 h-7 w-7 shrink-0 text-[#14D3B4]"
                strokeWidth={1.75}
              />
              <div>
                <h3 className="text-sm font-semibold text-white sm:text-base">
                  Revelado sin adelantos de datos ocultos
                </h3>
                <p className="mt-1.5 max-w-[42ch] text-xs leading-relaxed text-slate-300 sm:text-sm">
                  Ningún hallazgo pendiente viaja al navegador ni al motor hasta
                  que decides consultarlo.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <Lock
                className="mt-0.5 h-7 w-7 shrink-0 text-[#14D3B4]"
                strokeWidth={1.75}
              />
              <div>
                <h3 className="text-sm font-semibold text-white sm:text-base">
                  Sesiones aisladas con bitácora cronológica
                </h3>
                <p className="mt-1.5 max-w-[42ch] text-xs leading-relaxed text-slate-300 sm:text-sm">
                  Registro ordenado en PostgreSQL con tiempo, puntaje, pistas e
                  informe final inmutable.
                </p>
              </div>
            </div>
          </div>

          <div className="mx-auto grid max-w-5xl grid-cols-2 gap-6 rounded-[28px] bg-[#0B232B] px-8 py-8 text-center sm:grid-cols-4">
            <div>
              <p className="text-3xl font-bold tracking-tight tabular-nums text-[#14D3B4] sm:text-4xl">
                {casesResult.ok ? totalCases : "-"}
              </p>
              <p className="mt-1.5 text-xs text-slate-300 sm:text-sm">
                Expedientes activos
              </p>
            </div>
            <div>
              <p className="text-3xl font-bold tracking-tight tabular-nums text-[#14D3B4] sm:text-4xl">
                21
              </p>
              <p className="mt-1.5 text-xs text-slate-300 sm:text-sm">
                Medicamentos DailyMed
              </p>
            </div>
            <div>
              <p className="text-3xl font-bold tracking-tight tabular-nums text-[#14D3B4] sm:text-4xl">
                14
              </p>
              <p className="mt-1.5 text-xs text-slate-300 sm:text-sm">
                Módulos SWI-Prolog
              </p>
            </div>
            <div>
              <p className="text-3xl font-bold tracking-tight tabular-nums text-[#14D3B4] sm:text-4xl">
                100 %
              </p>
              <p className="mt-1.5 text-xs text-slate-300 sm:text-sm">
                Inferencia declarativa
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECCIÓN 3: METODOLOGÍA Y MOTOR PROLOG */}
      <section
        id="metodologia"
        className="relative w-full scroll-mt-24 overflow-hidden bg-white py-16 sm:py-24"
      >
        <img
          src="/images/fondo_landing.jpeg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-85"
        />

        <div className="relative z-10 mx-auto w-full max-w-[1520px] px-4 sm:px-8 lg:px-12 xl:px-16">
          <div className="text-center">
            <span className="inline-flex items-center rounded-full bg-[#E8FAF8] px-5 py-2 text-xs font-semibold text-[#0B6B5F]">
              Metodología y Motor Prolog
            </span>
            <h2 className="mx-auto mt-4 max-w-4xl text-3xl font-bold tracking-[-0.02em] text-[#071A21] sm:text-4xl lg:text-[44px] lg:leading-tight">
              Investigación progresiva por{" "}
              <span className="text-[#0BB59B]">
                Categorías Clínicas y Reglas
              </span>
            </h2>
          </div>

          <div className="mx-auto mt-12 grid max-w-[1220px] gap-6 md:grid-cols-2">
            {/* Tarjeta 1 */}
            <article className="flex items-start gap-5 rounded-3xl bg-[#F0FBF9]/95 p-8 shadow-[0_10px_28px_-18px_rgba(7,26,33,0.12)] backdrop-blur-sm sm:p-9">
              <ClipboardList
                className="mt-1 h-8 w-8 shrink-0 text-[#0BB59B]"
                strokeWidth={1.75}
              />
              <div>
                <h3 className="text-lg font-bold text-[#071A21]">
                  Investigación progresiva por categorías clínicas
                </h3>
                <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-[#48636E]">
                  Empiezas únicamente con el motivo de consulta del paciente. A
                  medida que solicitas síntomas, signos físicos, pruebas de
                  laboratorio, antecedentes o declaraciones, el sistema registra
                  cada hallazgo en tu bitácora sin sesgos previos.
                </p>
              </div>
            </article>

            {/* Tarjeta 2 */}
            <article
              id="motor-prolog"
              className="scroll-mt-24 flex items-start gap-5 rounded-3xl bg-[#F0FBF9]/95 p-8 shadow-[0_10px_28px_-18px_rgba(7,26,33,0.12)] backdrop-blur-sm sm:p-9"
            >
              <Cpu
                className="mt-1 h-8 w-8 shrink-0 text-[#0BB59B]"
                strokeWidth={1.75}
              />
              <div>
                <h3 className="text-lg font-bold text-[#071A21]">
                  Inferencia y descartes sin heurísticas ocultas
                </h3>
                <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-[#48636E]">
                  FastAPI nunca decide diagnósticos ni tratamientos en Python:
                  envía únicamente tus hallazgos revelados a SWI-Prolog con
                  precedencia estricta de descarte sobre compatibilidad.
                </p>
              </div>
            </article>

            {/* Tarjeta 3 */}
            <article className="flex items-start gap-5 rounded-3xl bg-[#F0FBF9]/95 p-8 shadow-[0_10px_28px_-18px_rgba(7,26,33,0.12)] backdrop-blur-sm sm:p-9">
              <Lock
                className="mt-1 h-8 w-8 shrink-0 text-[#0BB59B]"
                strokeWidth={1.75}
              />
              <div>
                <h3 className="text-lg font-bold text-[#071A21]">
                  Aislamiento por sesión y cero fugas
                </h3>
                <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-[#48636E]">
                  Dos sesiones simultáneas sobre el mismo caso conservan
                  evidencias y evaluaciones independientes. Los valores ocultos
                  no viajan al navegador antes de ser solicitados.
                </p>
              </div>
            </article>

            {/* Tarjeta 4 */}
            <article className="flex items-start gap-5 rounded-3xl bg-[#F0FBF9]/95 p-8 shadow-[0_10px_28px_-18px_rgba(7,26,33,0.12)] backdrop-blur-sm sm:p-9">
              <History
                className="mt-1 h-8 w-8 shrink-0 text-[#0BB59B]"
                strokeWidth={1.75}
              />
              <div>
                <h3 className="text-lg font-bold text-[#071A21]">
                  Trazabilidad clínica completa y recarga administrativa
                </h3>
                <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-[#48636E]">
                  Cada acción queda registrada en orden cronológico en
                  PostgreSQL con su marca temporal del servidor, soportando
                  reintentos seguros sin duplicar la bitácora.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-5 text-xs font-semibold">
                  <Link
                    href="/casos"
                    className="inline-flex items-center gap-1.5 text-[#0B6B5F] transition-colors hover:text-[#085A4E]"
                  >
                    <span>Explorar casos</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                  </Link>
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1.5 text-[#071A21] transition-colors hover:text-[#0BB59B]"
                  >
                    <span>Abrir administración</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                  </Link>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* SECCIÓN 4: EXPEDIENTES ACTIVOS (Captura 3 + fondo_landing.jpeg) */}
      <LandingCasePreviewClient initialCases={casesResult} />
    </div>
  );
}
