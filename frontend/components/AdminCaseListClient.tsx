"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ClipboardList,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
} from "lucide-react";
import { AdminAccessGate } from "@/components/AdminAccessGate";
import { endAdminSessionFromClient } from "@/lib/backend";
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

  async function handleSignOut() {
    await endAdminSessionFromClient();
    setItems([]);
    setNeedsAuth(true);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#DCE5E9] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526B77] hover:text-[#104B5A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Administración</span>
            </Link>
            <div className="flex items-center gap-2 text-[#104B5A]">
              <ClipboardList className="h-5 w-5" strokeWidth={1.75} />
              <span className="text-xs font-semibold uppercase tracking-wide">
                Gestión de expedientes
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#0E2630]">
              Casos clínicos y pacientes
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-[#556C77]">
              Crea o edita casos clínicos, perfil del paciente, candidatas,
              síntomas, signos, pruebas, antecedentes y declaraciones con
              validación transaccional en PostgreSQL.
            </p>
          </div>

          {!needsAuth && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void loadCases()}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl border border-[#C8D7DD] bg-white px-4 py-2.5 text-xs font-semibold text-[#104B5A] transition-colors hover:bg-[#F3F8F9] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                  strokeWidth={1.75}
                />
                <span>Actualizar</span>
              </button>
              <Link
                href="/admin/casos/nuevo"
                className="inline-flex items-center gap-2 rounded-xl bg-[#104B5A] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B3945]"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                <span>Nuevo caso</span>
              </Link>
              <Link
                href="/admin/casos/importar"
                className="inline-flex items-center gap-2 rounded-xl border border-[#C8D7DD] bg-white px-4 py-2.5 text-xs font-semibold text-[#104B5A] transition-colors hover:bg-[#F3F8F9]"
              >
                <span>Importar JSON o CSV</span>
              </Link>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-2 rounded-xl border border-[#C8D7DD] bg-white px-4 py-2.5 text-xs font-semibold text-[#526B77] hover:bg-[#F3F8F9]"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Cerrar acceso</span>
              </button>
            </div>
          )}
        </div>
      </section>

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
          className="rounded-2xl border border-[#DCE5E9] bg-white p-6 text-center text-sm text-[#556C77]"
        >
          Cargando expedientes clínicos desde PostgreSQL…
        </p>
      )}

      {!needsAuth && !loading && error && (
        <section
          role="alert"
          className="rounded-2xl border border-[#BE123C]/30 bg-[#FFF1F2] p-5 text-sm text-[#9F1239]"
        >
          <p className="font-semibold">
            No se pudo cargar el listado administrativo de casos.
          </p>
          <p className="mt-1 text-xs leading-relaxed">{error}</p>
          <button
            type="button"
            onClick={() => void loadCases()}
            className="mt-3 rounded-lg border border-[#BE123C]/35 bg-white px-3 py-1.5 text-xs font-semibold text-[#9F1239]"
          >
            Reintentar
          </button>
        </section>
      )}

      {!needsAuth && !loading && !error && items.length === 0 && (
        <section className="rounded-2xl border border-[#DCE5E9] bg-white p-8 text-center">
          <p className="text-sm font-medium text-[#0E2630]">
            No hay casos clínicos registrados en PostgreSQL.
          </p>
          <p className="mt-1 text-xs text-[#556C77]">
            Crea el primer expediente clínico con su paciente y evidencias
            investigables.
          </p>
          <Link
            href="/admin/casos/nuevo"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#104B5A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0B3945]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Crear primer caso</span>
          </Link>
        </section>
      )}

      {!needsAuth && !loading && !error && items.length > 0 && (
        <section className="space-y-4" aria-label="Listado administrativo de casos">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#556C77]">
            <span>{items.length} expediente(s) en PostgreSQL</span>
            <span>Los identificadores existentes se conservan al editar</span>
          </div>

          <div className="grid gap-4">
            {items.map((item) => {
              const diffLabel =
                DIFFICULTY_LABELS[item.dificultad_sugerida] ??
                item.dificultad_sugerida;
              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-[#DCE5E9] bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-[#DCE5E9] bg-[#F3F6F7] px-2.5 py-0.5 font-mono text-xs font-medium text-[#0E2630]">
                          {item.id}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            item.activo
                              ? "border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E]"
                              : "border-slate-300 bg-[#F7FAFB] text-[#556C77]"
                          }`}
                        >
                          {item.activo ? "Activo" : "Inactivo"}
                        </span>
                        <span className="rounded-full border border-[#DCE5E9] bg-[#F7FAFB] px-2.5 py-0.5 text-[11px] font-medium text-[#3B525E]">
                          Dificultad: {diffLabel}
                        </span>
                        {item.has_sessions && (
                          <span className="rounded-full border border-[#104B5A]/25 bg-[#EDF5F7] px-2.5 py-0.5 font-mono text-[11px] text-[#104B5A]">
                            {item.sessions_count} sesión(es)
                          </span>
                        )}
                      </div>

                      <h2 className="text-base font-semibold text-[#0E2630]">
                        {item.titulo}
                      </h2>
                      <p className="max-w-3xl text-xs leading-relaxed text-[#556C77]">
                        {item.motivo_consulta}
                      </p>
                    </div>

                    <Link
                      href={`/admin/casos/${encodeURIComponent(item.id)}/editar`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#104B5A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0B3945]"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Editar</span>
                    </Link>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#EDF2F4] pt-3 text-[11px] text-[#3B525E]">
                    {item.patient && (
                      <span className="rounded-lg border border-[#DCE5E9] bg-[#F7FAFB] px-2.5 py-1">
                        Paciente: {Number(item.patient.edad_anios)} años ·{" "}
                        {Number(item.patient.peso_kg)} kg · {item.patient.sexo}{" "}
                        · embarazo: {item.patient.embarazo.replace("_", " ")}
                      </span>
                    )}
                    <span className="rounded-lg border border-[#DCE5E9] bg-white px-2.5 py-1 font-mono">
                      {item.counts.candidates} candidatas
                    </span>
                    <span className="rounded-lg border border-[#DCE5E9] bg-white px-2.5 py-1 font-mono">
                      {item.counts.sintomas} síntomas · {item.counts.signos}{" "}
                      signos · {item.counts.pruebas} pruebas
                    </span>
                    <span className="rounded-lg border border-[#DCE5E9] bg-white px-2.5 py-1 font-mono">
                      {item.counts.risk_factors} antecedentes ·{" "}
                      {item.counts.statements} declaraciones
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
