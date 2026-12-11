import Link from "next/link";
import {
  ArrowLeft,
  ClipboardList,
  Database,
  Lock,
  Pill,
  Shield,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default function AdminPortalPage() {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#E2E8EC] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#104B5A]/20 bg-[#EDF5F7] px-3 py-1 text-xs font-semibold text-[#104B5A]">
              <Shield className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Portal Administrativo · Gestión de Catálogos</span>
            </span>
            <h1 className="text-2xl font-semibold tracking-tight text-[#0E2630]">
              Administración de Casos y Farmacia
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#556C77]">
              Espacio separado del flujo clínico de investigación para
              administrar expedientes, datos de paciente y catálogo farmacéutico
              sincronizados con PostgreSQL y SWI-Prolog.
            </p>
          </div>

          <Link
            href="/casos"
            className="inline-flex items-center gap-2 rounded-xl bg-[#104B5A] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B3945]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Volver al Selector de Casos</span>
          </Link>
        </div>
      </section>

      <section
        aria-label="Módulos administrativos preparados"
        className="grid gap-5 md:grid-cols-2 xl:grid-cols-3"
      >
        <Link
          href="/admin/casos"
          className="group flex flex-col justify-between rounded-2xl border border-[#D5E3E8] bg-white p-6 transition-colors hover:border-[#104B5A]/40 hover:bg-[#F7FAFB]"
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDF5F7] text-[#104B5A]">
                <ClipboardList className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <span className="rounded-lg border border-[#E2E8EC] bg-[#F3F6F7] px-2.5 py-1 font-mono text-xs text-[#3B525E]">
                /admin/casos
              </span>
            </div>

            <h2 className="mt-4 text-lg font-semibold text-[#0E2630] group-hover:text-[#104B5A]">
              Gestión de Casos y Pacientes
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#556C77]">
              Alta, edición y validación estructural de casos clínicos, perfil
              del paciente, enfermedades candidatas, evidencias, antecedentes y
              declaraciones preservando identificadores estables.
            </p>
          </div>

          <p className="mt-5 rounded-xl border border-[#DCE5E9] bg-[#F3F6F7] p-3.5 text-xs font-semibold text-[#104B5A]">
            Administrar casos y pacientes
          </p>
        </Link>

        <Link
          href="/admin/medicamentos"
          className="group flex flex-col justify-between rounded-2xl border border-[#D5E3E8] bg-white p-6 transition-colors hover:border-[#104B5A]/40 hover:bg-[#F7FAFB]"
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDF5F7] text-[#104B5A]">
                <Pill className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <span className="rounded-lg border border-[#E2E8EC] bg-[#F3F6F7] px-2.5 py-1 font-mono text-xs text-[#3B525E]">
                /admin/medicamentos
              </span>
            </div>

            <h2 className="mt-4 text-lg font-semibold text-[#0E2630] group-hover:text-[#104B5A]">
              Catálogo Farmacéutico
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#556C77]">
              Administración de medicamentos, principio activo, presentación,
              indicaciones, contraindicaciones, interacciones, rango etario y
              dosis académica de referencia para evaluación en Prolog.
            </p>
          </div>

          <p className="mt-5 rounded-xl border border-[#DCE5E9] bg-[#F3F6F7] p-3.5 text-xs font-semibold text-[#104B5A]">
            Administrar catálogo farmacéutico
          </p>
        </Link>

        <Link
          href="/admin/knowledge-base"
          className="group flex flex-col justify-between rounded-2xl border border-[#D5E3E8] bg-white p-6 transition-colors hover:border-[#104B5A]/40 hover:bg-[#F7FAFB]"
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDF5F7] text-[#104B5A]">
                <Database className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <span className="rounded-lg border border-[#E2E8EC] bg-[#F3F6F7] px-2.5 py-1 font-mono text-xs text-[#3B525E]">
                /admin/knowledge-base
              </span>
            </div>
            <h2 className="mt-4 text-lg font-semibold text-[#0E2630] group-hover:text-[#104B5A]">
              Base de conocimiento
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#556C77]">
              Inspecciona los identificadores y categorías de los hechos activos
              cargados en SWI-Prolog, agrupados por caso.
            </p>
          </div>
          <p className="mt-5 rounded-xl border border-[#DCE5E9] bg-[#F3F6F7] p-3.5 text-xs font-semibold text-[#104B5A]">
            Consultar hechos activos
          </p>
        </Link>
      </section>

      <section className="rounded-2xl border border-[#E2E8EC] bg-white p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-start gap-3 rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-4">
            <Lock
              className="mt-0.5 h-4 w-4 shrink-0 text-[#104B5A]"
              strokeWidth={1.75}
            />
            <div className="text-xs leading-relaxed text-[#3B525E]">
              <p className="font-semibold text-[#0E2630]">
                Aislamiento de evidencias clínicas
              </p>
              <p className="mt-1">
                Este portal de entrada no consulta ni serializa evidencias
                ocultas, candidatas ni diagnósticos hacia el navegador.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-4">
            <Database
              className="mt-0.5 h-4 w-4 shrink-0 text-[#104B5A]"
              strokeWidth={1.75}
            />
            <div className="text-xs leading-relaxed text-[#3B525E]">
              <p className="font-semibold text-[#0E2630]">
                Persistencia y motor lógico sincronizados
              </p>
              <p className="mt-1">
                Las ediciones administrativas futuras se validan de forma
                transaccional en PostgreSQL antes de recargar hechos en
                SWI-Prolog.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
