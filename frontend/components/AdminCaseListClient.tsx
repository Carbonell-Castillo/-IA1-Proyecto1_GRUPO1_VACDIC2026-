"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ClipboardList,
  Pencil,
  Plus,
  RefreshCw,
  Upload,
} from "lucide-react";
import { AdminAccessGate } from "@/components/AdminAccessGate";
import {
  fetchAdminCasesFromClient,
  type AdminCaseSummaryItem,
} from "@/lib/adminCases";

const DIFFICULTY_LABELS: Record<string, string> = {
  basico: "Básico",
  facil: "Básico",
  intermedio: "Intermedio",
  normal: "Intermedio",
  dificil: "Difícil",
};

export function AdminCaseListClient() {
  const [items, setItems] = useState<AdminCaseSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCases = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await fetchAdminCasesFromClient();
    if (result.ok && result.data) {
      setItems(result.data.items);
      setNeedsAuth(false);
    } else if (result.status === 401) {
      setItems([]);
      setNeedsAuth(true);
    } else {
      setError(result.error ?? "No se pudo consultar el catálogo de casos.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadCases();
  }, [loadCases]);

  return (
    <section className="relative min-h-[calc(100vh-120px)] w-full overflow-hidden bg-[#F5FBFA] py-10 sm:py-12">
      <img
        src="/images/fondo_grafos.jpeg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] space-y-8 px-4 sm:px-6 lg:px-10">
        {/* Cabecera sin borde: texto a la izquierda + acciones cuadradas a la derecha */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <div className="flex items-center gap-2 text-[#0B6B5F]">
              <ClipboardList className="h-5 w-5 text-[#0BB59B]" strokeWidth={1.85} />
              <span className="text-xs font-semibold">
                Gestión de expedientes
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#071A21] sm:text-4xl">
              Casos clínicos y pacientes
            </h1>
            <p className="text-sm leading-relaxed text-[#48636E]">
              Crea o edita casos clínicos, perfil del paciente, candidatas,
              síntomas, signos, pruebas, antecedentes y declaraciones con
              validación transaccional en PostgreSQL.
            </p>
          </div>

          {!needsAuth && (
            <div className="grid shrink-0 grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => void loadCases()}
                disabled={loading}
                className="flex h-24 w-24 flex-col items-center justify-center gap-2 rounded-2xl bg-white/95 p-3 text-center text-xs font-semibold text-[#071A21] shadow-[0_12px_30px_-14px_rgba(7,26,33,0.16)] backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:bg-white disabled:opacity-60 sm:h-28 sm:w-28"
              >
                <RefreshCw
                  className={`h-5 w-5 text-[#0BB59B] ${loading ? "animate-spin" : ""}`}
                  strokeWidth={1.9}
                />
                <span>Actualizar</span>
              </button>

              <Link
                href="/admin/casos/nuevo"
                className="flex h-24 w-24 flex-col items-center justify-center gap-2 rounded-2xl bg-[#071A21] p-3 text-center text-xs font-semibold text-white shadow-[0_14px_30px_-12px_rgba(7,26,33,0.35)] transition-all hover:-translate-y-0.5 hover:bg-[#0BB59B] sm:h-28 sm:w-28"
              >
                <Plus className="h-5 w-5 text-[#14D3B4]" strokeWidth={2.1} />
                <span>Nuevo caso</span>
              </Link>

              <Link
                href="/admin/casos/importar"
                className="flex h-24 w-24 flex-col items-center justify-center gap-2 rounded-2xl bg-[#0BB59B] p-3 text-center text-xs font-semibold leading-tight text-white shadow-[0_14px_30px_-12px_rgba(11,181,155,0.35)] transition-all hover:-translate-y-0.5 hover:bg-[#099B84] sm:h-28 sm:w-28"
              >
                <Upload className="h-5 w-5" strokeWidth={1.9} />
                <span>Importar JSON o CSV</span>
              </Link>
            </div>
          )}
        </div>

        {needsAuth && !loading && (
          <AdminAccessGate
            onAuthenticated={async () => {
              setNeedsAuth(false);
              await loadCases();
            }}
          />
        )}

        {loading && !needsAuth && (
          <p
            role="status"
            className="rounded-3xl bg-white/95 p-8 text-center text-sm text-[#48636E] shadow-sm backdrop-blur-sm"
          >
            Cargando expedientes clínicos desde PostgreSQL…
          </p>
        )}

        {!needsAuth && !loading && error && (
          <section
            role="alert"
            className="rounded-3xl bg-[#FFF1F2] p-6 text-sm text-[#9F1239] shadow-sm"
          >
            <p className="font-semibold">
              No se pudo cargar el listado administrativo de casos.
            </p>
            <p className="mt-1 text-xs leading-relaxed">{error}</p>
            <button
              type="button"
              onClick={() => void loadCases()}
              className="mt-4 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#9F1239] shadow-sm"
            >
              Reintentar
            </button>
          </section>
        )}

        {!needsAuth && !loading && !error && items.length === 0 && (
          <section className="rounded-3xl bg-white/95 p-10 text-center shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm">
            <p className="text-sm font-semibold text-[#071A21]">
              No hay casos clínicos registrados en PostgreSQL.
            </p>
            <p className="mt-1 text-xs text-[#48636E]">
              Crea el primer expediente clínico con su paciente y evidencias
              investigables.
            </p>
            <Link
              href="/admin/casos/nuevo"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#071A21] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0BB59B]"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Crear primer caso</span>
            </Link>
          </section>
        )}

        {!needsAuth && !loading && !error && items.length > 0 && (
          <section className="space-y-4" aria-label="Listado administrativo de casos">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#48636E]">
              <span>{items.length} expediente(s) en PostgreSQL</span>
              <span>Los identificadores existentes se conservan al editar</span>
            </div>

            {/* 2 tarjetas por fila */}
            <div className="grid gap-6 md:grid-cols-2">
              {items.map((item) => {
                const diffLabel =
                  DIFFICULTY_LABELS[item.dificultad_sugerida] ??
                  item.dificultad_sugerida;
                return (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between rounded-3xl bg-white/95 p-6 shadow-[0_16px_40px_-18px_rgba(7,26,33,0.12)] backdrop-blur-sm transition-transform duration-200 hover:-translate-y-0.5 sm:p-7"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg bg-[#EFF7F6] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#071A21]">
                            {item.id}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              item.activo
                                ? "bg-[#E6F9F6] text-[#0B6B5F]"
                                : "bg-[#F3F7F8] text-[#556C77]"
                            }`}
                          >
                            {item.activo ? "Activo" : "Inactivo"}
                          </span>
                          <span className="rounded-full bg-[#F4FAF9] px-2.5 py-0.5 text-[11px] font-medium text-[#38535E]">
                            {diffLabel}
                          </span>
                        </div>

                        {item.has_sessions && (
                          <span className="rounded-full bg-[#071A21] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#14D3B4]">
                            {item.sessions_count} sesión(es)
                          </span>
                        )}
                      </div>

                      <h2 className="mt-3 font-display text-lg font-bold leading-snug text-[#071A21]">
                        {item.titulo}
                      </h2>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#48636E]">
                        {item.motivo_consulta}
                      </p>
                    </div>

                    <div className="mt-5 space-y-3 border-t border-[#EDF3F5] pt-4">
                      {item.patient && (
                        <p className="text-xs text-[#38535E]">
                          Paciente:{" "}
                          <strong className="text-[#071A21]">
                            {Number(item.patient.edad_anios)} años ·{" "}
                            {Number(item.patient.peso_kg)} kg
                          </strong>{" "}
                          · {item.patient.sexo} · embarazo:{" "}
                          {item.patient.embarazo.replace("_", " ")}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap gap-2 font-mono text-[11px] text-[#48636E]">
                          <span className="rounded-xl bg-[#F4FAF9] px-2.5 py-1">
                            {item.counts.candidates} candidatas
                          </span>
                          <span className="rounded-xl bg-[#F4FAF9] px-2.5 py-1">
                            {item.counts.sintomas} sint. · {item.counts.signos} sig. ·{" "}
                            {item.counts.pruebas} pru.
                          </span>
                          <span className="rounded-xl bg-[#F4FAF9] px-2.5 py-1">
                            {item.counts.risk_factors} ant. ·{" "}
                            {item.counts.statements} decl.
                          </span>
                        </div>

                        <Link
                          href={`/admin/casos/${encodeURIComponent(item.id)}/editar`}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#071A21] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0BB59B]"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={1.85} />
                          <span>Editar</span>
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </section>
  );
}
