"use client";

import { useState } from "react";
import type {
  BackendResult,
  CaseListItem,
  CaseListResponse,
  CaseStatus,
  DifficultyFilter,
  HealthResponse,
} from "@/lib/backend";

interface CaseSelectorClientProps {
  initialCases: BackendResult<CaseListResponse>;
  initialHealth: BackendResult<HealthResponse>;
}

const STATUS_META: Record<CaseStatus, { label: string; badgeClass: string }> = {
  sin_iniciar: {
    label: "Sin iniciar",
    badgeClass: "border-slate-200 bg-slate-100 text-slate-700",
  },
  en_progreso: {
    label: "En progreso",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
  resuelto: {
    label: "Resuelto",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
};

const DIFFICULTY_OPTIONS: Array<{
  value: DifficultyFilter;
  label: string;
  hintsLimit: number;
  summary: string;
}> = [
  {
    value: "facil",
    label: "Fácil",
    hintsLimit: 5,
    summary: "Hasta 5 pistas disponibles",
  },
  {
    value: "normal",
    label: "Normal",
    hintsLimit: 3,
    summary: "Hasta 3 pistas disponibles",
  },
  {
    value: "dificil",
    label: "Difícil",
    hintsLimit: 1,
    summary: "1 pista disponible",
  },
];

function mapSuggestedDifficulty(raw: string): DifficultyFilter {
  if (raw === "dificil") return "dificil";
  if (raw === "normal" || raw === "intermedio") return "normal";
  return "facil";
}

function formatDifficultyLabel(raw: string): string {
  if (raw === "basico" || raw === "facil") return "Fácil / Básico";
  if (raw === "intermedio" || raw === "normal") return "Normal / Intermedio";
  if (raw === "dificil") return "Difícil";
  return raw;
}

export function CaseSelectorClient({
  initialCases,
  initialHealth,
}: CaseSelectorClientProps) {
  const [casesState, setCasesState] = useState(initialCases);
  const [healthState, setHealthState] = useState(initialHealth);
  const [dificultad, setDificultad] = useState<string>("");
  const [estado, setEstado] = useState<string>("");
  const [loadingCases, setLoadingCases] = useState(false);
  const [loadingHealth, setLoadingHealth] = useState(false);

  const [modalCase, setModalCase] = useState<CaseListItem | null>(null);
  const [selectedDifficulty, setSelectedDifficulty] =
    useState<DifficultyFilter>("normal");
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  async function fetchFilteredCases(nextDiff: string, nextEstado: string) {
    setLoadingCases(true);
    setActionNotice(null);
    const params = new URLSearchParams();
    if (nextDiff) params.set("dificultad", nextDiff);
    if (nextEstado) params.set("estado", nextEstado);
    const qs = params.toString();

    try {
      const response = await fetch(`/api/cases${qs ? `?${qs}` : ""}`, {
        cache: "no-store",
      });
      const payload = await response.json();
      if (!response.ok) {
        setCasesState({
          ok: false,
          status: response.status,
          error:
            payload?.error ||
            payload?.detail ||
            `Error al cargar casos (HTTP ${response.status}).`,
        });
        return;
      }
      setCasesState({
        ok: true,
        status: response.status,
        data: payload as CaseListResponse,
      });
    } catch (error) {
      setCasesState({
        ok: false,
        status: 503,
        error:
          error instanceof Error
            ? `No se pudo contactar la API (${error.message}).`
            : "No se pudo contactar la API.",
      });
    } finally {
      setLoadingCases(false);
    }
  }

  async function refreshHealth() {
    setLoadingHealth(true);
    try {
      const response = await fetch("/api/demo-prolog", { cache: "no-store" });
      const data = await response.json();
      setHealthState(data.health);
    } catch (error) {
      setHealthState({
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Error al verificar estado técnico.",
      });
    } finally {
      setLoadingHealth(false);
    }
  }

  function handleOpenStartModal(caseItem: CaseListItem) {
    setActionNotice(null);
    setModalCase(caseItem);
    setSelectedDifficulty(mapSuggestedDifficulty(caseItem.dificultad_sugerida));
  }

  function handleConfirmStart() {
    if (!modalCase) return;
    const option = DIFFICULTY_OPTIONS.find(
      (item) => item.value === selectedDifficulty
    );
    setActionNotice(
      `Sesión configurada para "${modalCase.titulo}" (${modalCase.id}) en dificultad ${option?.label ?? selectedDifficulty} (${option?.summary ?? ""}). La creación de sesión e investigación progresiva se habilitará en el siguiente hito (#13).`
    );
    setModalCase(null);
  }

  const items = casesState.data?.items ?? [];

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-xl font-semibold text-slate-900">
              Selector de Casos Clínicos
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Investiga casos clínicos ficticios revelando síntomas, signos,
              pruebas y declaraciones paso a paso, con evaluación lógica
              exclusiva en SWI-Prolog.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="block text-xs font-medium text-slate-700">
              Dificultad
              <select
                aria-label="Filtrar por dificultad"
                value={dificultad}
                onChange={(e) => {
                  const value = e.target.value;
                  setDificultad(value);
                  void fetchFilteredCases(value, estado);
                }}
                className="mt-1 block rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-slate-500 focus:outline-none"
              >
                <option value="">Todas</option>
                <option value="facil">Fácil / Básico</option>
                <option value="normal">Normal / Intermedio</option>
                <option value="dificil">Difícil</option>
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Estado
              <select
                aria-label="Filtrar por estado"
                value={estado}
                onChange={(e) => {
                  const value = e.target.value;
                  setEstado(value);
                  void fetchFilteredCases(dificultad, value);
                }}
                className="mt-1 block rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-slate-500 focus:outline-none"
              >
                <option value="">Todos</option>
                <option value="sin_iniciar">Sin iniciar</option>
                <option value="en_progreso">En progreso</option>
                <option value="resuelto">Resuelto</option>
              </select>
            </label>
          </div>

          <div
            className="flex items-center gap-2 text-xs text-slate-500"
            data-slot="quick-actions"
          >
            <span>
              {loadingCases
                ? "Actualizando casos..."
                : `${casesState.data?.total ?? 0} caso(s) disponibles`}
            </span>
          </div>
        </div>
      </section>

      {actionNotice && (
        <div
          role="status"
          className="flex items-start justify-between gap-4 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900"
        >
          <p>{actionNotice}</p>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-xs font-medium text-sky-800 underline"
          >
            Ocultar
          </button>
        </div>
      )}

      {!casesState.ok ? (
        <section className="rounded-lg border border-rose-200 bg-rose-50 p-6">
          <h2 className="text-sm font-semibold text-rose-900">
            No se pudo cargar el catálogo de casos
          </h2>
          <p className="mt-1 text-sm text-rose-800">
            {casesState.error ?? "Error de comunicación con la API FastAPI."}
          </p>
          <button
            type="button"
            onClick={() => void fetchFilteredCases(dificultad, estado)}
            disabled={loadingCases}
            className="mt-4 rounded-md border border-rose-300 bg-white px-3.5 py-1.5 text-sm font-medium text-rose-900 hover:bg-rose-100 disabled:opacity-50"
          >
            {loadingCases ? "Reintentando..." : "Reintentar"}
          </button>
        </section>
      ) : items.length === 0 ? (
        <section className="rounded-lg border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-800">
            No hay casos clínicos activos que coincidan con los filtros
            seleccionados.
          </p>
          {(dificultad || estado) && (
            <button
              type="button"
              onClick={() => {
                setDificultad("");
                setEstado("");
                void fetchFilteredCases("", "");
              }}
              className="mt-3 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Limpiar filtros
            </button>
          )}
        </section>
      ) : (
        <section
          aria-label="Listado de casos disponibles"
          className="grid gap-4 md:grid-cols-2"
        >
          {items.map((caseItem) => {
            const meta = STATUS_META[caseItem.estado];
            return (
              <article
                key={caseItem.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        {caseItem.titulo}
                      </h2>
                      <p className="mt-0.5 font-mono text-xs text-slate-500">
                        {caseItem.id}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded border px-2 py-0.5 text-xs font-medium ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                  </div>

                  <p className="mt-3 text-xs text-slate-500">
                    Dificultad sugerida:{" "}
                    <span className="font-medium text-slate-700">
                      {formatDifficultyLabel(caseItem.dificultad_sugerida)}
                    </span>
                  </p>

                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
                    {caseItem.motivo_consulta}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                  {caseItem.estado === "sin_iniciar" && (
                    <button
                      type="button"
                      onClick={() => handleOpenStartModal(caseItem)}
                      className="rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
                    >
                      Configurar e Iniciar
                    </button>
                  )}

                  {caseItem.estado === "en_progreso" && (
                    <button
                      type="button"
                      onClick={() =>
                        setActionNotice(
                          `Sesión activa detectada (${caseItem.active_session_id}). La vista de consulta progresiva (/consulta/[sessionId]) se conecta en #13.`
                        )
                      }
                      className="rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
                    >
                      Reanudar Sesión
                    </button>
                  )}

                  {caseItem.estado === "resuelto" && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setActionNotice(
                            `Último informe cerrado (${caseItem.last_closed_session_id}). El visor de informes se habilitará en M3 (#29).`
                          )
                        }
                        className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                      >
                        Ver Informe
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenStartModal(caseItem)}
                        className="rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
                      >
                        Nuevo
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      <details className="rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-600">
        <summary className="cursor-pointer font-medium text-slate-800">
          Diagnóstico técnico del entorno (API / PostgreSQL / SWI-Prolog)
        </summary>
        <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
          {healthState.ok && healthState.data ? (
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                <p className="text-[11px] uppercase text-slate-500">API</p>
                <p className="mt-0.5 font-mono font-semibold text-slate-900">
                  {healthState.data.status}
                </p>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                <p className="text-[11px] uppercase text-slate-500">
                  PostgreSQL
                </p>
                <p className="mt-0.5 font-mono font-semibold text-slate-900">
                  {healthState.data.database}
                </p>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                <p className="text-[11px] uppercase text-slate-500">Alembic</p>
                <p className="mt-0.5 font-mono font-semibold text-slate-900">
                  {healthState.data.alembic_revision ?? "sin_tabla"}
                </p>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                <p className="text-[11px] uppercase text-slate-500">
                  SWI-Prolog
                </p>
                <p className="mt-0.5 font-mono font-semibold text-slate-900">
                  {healthState.data.prolog}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-rose-700">
              Backend no disponible:{" "}
              {healthState.error ?? "sin conexión con FastAPI"}
            </p>
          )}
          <button
            type="button"
            onClick={() => void refreshHealth()}
            disabled={loadingHealth}
            className="rounded border border-slate-300 bg-white px-3 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {loadingHealth ? "Verificando..." : "Actualizar estado técnico"}
          </button>
        </div>
      </details>

      {modalCase && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-session-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-lg">
            <h2
              id="modal-session-title"
              className="text-base font-semibold text-slate-900"
            >
              Configurar e Iniciar Sesión
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {modalCase.titulo}{" "}
              <span className="font-mono text-xs text-slate-500">
                ({modalCase.id})
              </span>
            </p>

            <fieldset className="mt-4 space-y-2">
              <legend className="text-xs font-medium text-slate-700">
                Nivel de dificultad
              </legend>
              {DIFFICULTY_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  className={`flex cursor-pointer items-center justify-between rounded-md border px-3 py-2 text-sm ${
                    selectedDifficulty === opt.value
                      ? "border-slate-900 bg-slate-50"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="difficulty"
                      value={opt.value}
                      checked={selectedDifficulty === opt.value}
                      onChange={() => setSelectedDifficulty(opt.value)}
                    />
                    <span className="font-medium text-slate-900">
                      {opt.label}
                    </span>
                  </span>
                  <span className="text-xs text-slate-500">{opt.summary}</span>
                </label>
              ))}
            </fieldset>

            <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              El temporizador inicia al crear la sesión, sobrevive recargas de
              página y se congela al emitir el diagnóstico final.
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalCase(null)}
                className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmStart}
                className="rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                Iniciar Sesión
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
