import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  ClipboardList,
  Cpu,
  Database,
  Lock,
  Pill,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { fetchCases } from "@/lib/backend";

export const dynamic = "force-dynamic";

export default async function AdminPortalPage() {
  const casesResult = await fetchCases();
  const totalCases = casesResult.data?.total ?? 3;

  return (
    <div className="w-full">
      {/* SECCIÓN 1: HERO ADMINISTRATIVO SOBRE fondo_admin.png (estilo Captura 1 ampliado) */}
      <section className="relative w-full overflow-hidden bg-gradient-to-br from-[#F7FBFC] via-[#EAF7FA] to-[#D4EEF5]">
        {/* Halo luminoso detrás de la doctora PNG */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[8%] top-[10%] h-[420px] w-[420px] rounded-full bg-white/65 blur-3xl"
        />

        <div className="relative z-10 mx-auto max-w-[1440px] px-4 pt-12 sm:px-6 sm:pt-16 lg:min-h-[540px] lg:px-10 lg:pt-20 xl:min-h-[590px]">
          <div className="grid items-end gap-10 lg:grid-cols-12">
            <div className="max-w-xl space-y-7 pb-12 sm:pb-16 lg:col-span-6 lg:pb-20">
              <div className="space-y-4">
                <p className="text-xs font-semibold text-[#0B6B5F]">
                  Portal Administrativo · Gestión de Catálogos
                </p>
                <h1 className="font-display text-4xl font-bold leading-[1.06] tracking-tight text-[#071A21] sm:text-5xl lg:text-[54px]">
                  Gestión clínica{" "}
                  <span className="italic font-semibold text-[#0BB59B]">
                    precisa y verificable
                  </span>
                </h1>
                <p className="max-w-lg text-sm leading-relaxed text-[#38535E] sm:text-base">
                  Espacio separado del flujo de consulta para administrar
                  expedientes clínicos, catálogo farmacéutico DailyMed y hechos
                  activos sincronizados en PostgreSQL y SWI-Prolog.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3.5">
                <Link
                  href="/admin/casos"
                  className="inline-flex items-center gap-3 rounded-full bg-[#071A21] px-7 py-3.5 text-sm font-semibold text-white shadow-md transition-colors hover:bg-[#0BB59B]"
                >
                  <ClipboardList className="h-4 w-4 text-[#14D3B4]" strokeWidth={2} />
                  <span>Administrar casos</span>
                </Link>
                <Link
                  href="/admin/medicamentos"
                  className="inline-flex items-center gap-2.5 rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-[#071A21] shadow-sm transition-colors hover:bg-[#E8FAF7]"
                >
                  <span>Catálogo farmacéutico</span>
                  <ArrowUpRight className="h-4 w-4 text-[#0BB59B]" strokeWidth={2} />
                </Link>
              </div>

              <div className="grid gap-5 border-t border-[#D3E6EC] pt-6 sm:grid-cols-2">
                <div>
                  <h2 className="text-sm font-bold text-[#071A21]">
                    Edición sin interrupciones
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#48636E]">
                    Los cambios validados se guardan de forma transaccional sin
                    alterar sesiones cerradas ni informes previos.
                  </p>
                </div>
                <div className="sm:border-l sm:border-[#D3E6EC] sm:pl-5">
                  <h2 className="text-sm font-bold text-[#071A21]">
                    Recarga directa en Prolog
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#48636E]">
                    Cada actualización sincroniza al instante los hechos activos
                    consultados por SWI-Prolog 9.
                  </p>
                </div>
              </div>
            </div>

            {/* Doctora PNG ampliada a la derecha + tarjetas flotantes */}
            <div className="relative flex min-h-[420px] items-end justify-center lg:col-span-6 lg:min-h-[580px] xl:min-h-[640px]">
              <img
                src="/images/fondo_admin.png"
                alt="Especialista clínica en gestión de expedientes"
                className="pointer-events-none relative z-10 h-[420px] w-auto max-w-none object-contain object-bottom drop-shadow-[0_14px_30px_rgba(7,26,33,0.1)] sm:h-[490px] lg:h-[580px] xl:h-[645px]"
              />

              {/* Difuminado suave únicamente en la base inferior del PNG */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-20 bg-gradient-to-t from-white/75 via-white/30 to-transparent"
              />

              <div className="absolute -right-2 top-16 z-30 hidden max-w-[235px] rounded-2xl bg-white/95 px-4 py-3 shadow-[0_14px_34px_-12px_rgba(7,26,33,0.14)] backdrop-blur-md lg:-right-4 lg:block xl:-right-6">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#0BB59B]" strokeWidth={1.9} />
                  <p className="text-xs font-semibold text-[#071A21]">
                    Validación atómica en PostgreSQL
                  </p>
                </div>
              </div>

              <div className="absolute bottom-14 left-0 z-30 hidden max-w-[250px] rounded-2xl bg-white/95 px-4 py-3 shadow-[0_14px_34px_-12px_rgba(7,26,33,0.14)] backdrop-blur-md lg:block">
                <div className="flex items-center gap-2.5">
                  <Cpu className="h-4 w-4 shrink-0 text-[#0BB59B]" strokeWidth={1.9} />
                  <div>
                    <p className="text-xs font-bold text-[#071A21]">
                      Motor SWI-Prolog 9
                    </p>
                    <p className="text-[11px] text-[#48636E]">
                      Hechos declarativos sincronizados
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECCIÓN 2: MÓDULOS DE ADMINISTRACIÓN + CUBOS APILADOS (estilo Captura 1) */}
      <section className="w-full bg-white py-14 sm:py-18">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <div className="grid items-start gap-12 lg:grid-cols-12">
            {/* Columna izquierda: opciones administrativas sin bordes pesados */}
            <div className="space-y-8 lg:col-span-6">
              <div>
                <p className="text-xs font-medium text-[#48636E]">
                  [ Módulos administrativos ]
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold leading-snug text-[#071A21] sm:text-3xl">
                  Administración integral de expedientes, farmacia y motor de
                  conocimiento.
                </h2>
              </div>

              <div className="space-y-3">
                <Link
                  href="/admin/casos"
                  className="group flex items-start justify-between gap-4 rounded-2xl bg-[#F6FBFA] p-5 transition-all hover:bg-[#ECF8F6]"
                >
                  <div className="flex items-start gap-4">
                    <ClipboardList
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#0BB59B]"
                      strokeWidth={1.85}
                    />
                    <div>
                      <h3 className="text-base font-bold text-[#071A21] group-hover:text-[#0B6B5F]">
                        Gestión de Casos y Pacientes
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#48636E]">
                        Alta, edición y validación estructural de casos clínicos,
                        candidatas, evidencias, antecedentes y declaraciones.
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    className="mt-1 h-4 w-4 shrink-0 text-[#48636E] transition-transform group-hover:translate-x-1 group-hover:text-[#0BB59B]"
                    strokeWidth={2}
                  />
                </Link>

                <Link
                  href="/admin/medicamentos"
                  className="group flex items-start justify-between gap-4 rounded-2xl bg-[#F6FBFA] p-5 transition-all hover:bg-[#ECF8F6]"
                >
                  <div className="flex items-start gap-4">
                    <Pill
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#0BB59B]"
                      strokeWidth={1.85}
                    />
                    <div>
                      <h3 className="text-base font-bold text-[#071A21] group-hover:text-[#0B6B5F]">
                        Catálogo Farmacéutico
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#48636E]">
                        Principios activos, indicaciones, contraindicaciones,
                        interacciones, rango etario y posología de referencia.
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    className="mt-1 h-4 w-4 shrink-0 text-[#48636E] transition-transform group-hover:translate-x-1 group-hover:text-[#0BB59B]"
                    strokeWidth={2}
                  />
                </Link>

                <Link
                  href="/admin/knowledge-base"
                  className="group flex items-start justify-between gap-4 rounded-2xl bg-[#F6FBFA] p-5 transition-all hover:bg-[#ECF8F6]"
                >
                  <div className="flex items-start gap-4">
                    <Database
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#0BB59B]"
                      strokeWidth={1.85}
                    />
                    <div>
                      <h3 className="text-base font-bold text-[#071A21] group-hover:text-[#0B6B5F]">
                        Base de conocimiento
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#48636E]">
                        Inspecciona los identificadores y categorías de los hechos
                        activos cargados en SWI-Prolog, agrupados por caso.
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    className="mt-1 h-4 w-4 shrink-0 text-[#48636E] transition-transform group-hover:translate-x-1 group-hover:text-[#0BB59B]"
                    strokeWidth={2}
                  />
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/admin/casos/importar"
                  className="inline-flex items-center gap-2 rounded-full bg-[#071A21] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0BB59B]"
                >
                  <Upload className="h-3.5 w-3.5" strokeWidth={1.9} />
                  <span>Importar expediente JSON / CSV</span>
                </Link>
              </div>
            </div>

            {/* Columna derecha: Cubos apilados (estilo mosaico de Captura 1) */}
            <div className="grid grid-cols-2 gap-4 lg:col-span-6">
              <div className="flex flex-col justify-between rounded-3xl bg-[#F4FAF9] p-6 sm:p-7">
                <p className="font-display text-4xl font-bold tabular-nums text-[#071A21] sm:text-5xl">
                  {totalCases}+
                </p>
                <p className="mt-6 text-xs font-medium leading-relaxed text-[#48636E]">
                  Expedientes clínicos activos listos para edición o consulta
                </p>
              </div>

              <div className="overflow-hidden rounded-3xl bg-[#E8F3F5]">
                <img
                  src="/images/hero-editorial-clinical.jpg"
                  alt="Estetoscopio y expediente clínico"
                  className="h-44 w-full object-cover sm:h-48"
                />
              </div>

              <div className="flex min-h-[195px] flex-col justify-between rounded-3xl bg-[#163840] p-6 text-white sm:p-7">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-display text-4xl font-bold tabular-nums sm:text-5xl">
                    100%
                  </p>
                  <Lock className="h-5 w-5 text-[#14D3B4]" strokeWidth={1.85} />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">
                    Aislamiento de evidencias clínicas
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    Este portal de entrada no filtra evidencias ocultas ni
                    diagnósticos hacia sesiones activas.
                  </p>
                </div>
              </div>

              <div className="flex min-h-[195px] flex-col justify-between rounded-3xl bg-[#071A21] p-6 text-white sm:p-7">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-display text-4xl font-bold tabular-nums text-[#14D3B4] sm:text-5xl">
                    21+
                  </p>
                  <Database className="h-5 w-5 text-[#14D3B4]" strokeWidth={1.85} />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">
                    Persistencia y motor lógico sincronizados
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    Validación transaccional en PostgreSQL y recarga en
                    SWI-Prolog.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
