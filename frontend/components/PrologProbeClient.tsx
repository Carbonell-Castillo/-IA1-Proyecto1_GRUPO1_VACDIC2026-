"use client";

import { useState } from "react";
import type {
  BackendResult,
  EvaluarRequest,
  EvaluarResponse,
  HealthResponse,
} from "@/lib/backend";

interface PrologProbeClientProps {
  initialHealth: BackendResult<HealthResponse>;
  initialSinEvidencias: BackendResult<EvaluarResponse>;
  initialConEvidencias: BackendResult<EvaluarResponse>;
}

const PRESET_SCENARIOS: Record<string, { label: string; payload: EvaluarRequest }> = {
  insuficiente: {
    label: "Sesión 1 — Sin evidencias reveladas ([])",
    payload: {
      caso_id: "caso_demo",
      sesion_id: "sesion_1",
      candidata_id: "enf_demo_a",
      evidencias_reveladas: [],
    },
  },
  compatible: {
    label: "Sesión 2 — Con fiebre y dolor retroocular positivos",
    payload: {
      caso_id: "caso_demo",
      sesion_id: "sesion_2",
      candidata_id: "enf_demo_a",
      evidencias_reveladas: [
        { id: "ev_fiebre", valor: "positivo" },
        { id: "ev_dolor_retroocular", valor: "positivo" },
      ],
    },
  },
  descartada: {
    label: "Sesión 3 — Con prueba de descarte negativa (exclusión)",
    payload: {
      caso_id: "caso_demo",
      sesion_id: "sesion_3",
      candidata_id: "enf_demo_a",
      evidencias_reveladas: [
        { id: "ev_prueba_descarte", valor: "negativo" },
      ],
    },
  },
};

export function PrologProbeClient({
  initialHealth,
  initialSinEvidencias,
  initialConEvidencias,
}: PrologProbeClientProps) {
  const [health, setHealth] = useState(initialHealth);
  const [sinEvidencias, setSinEvidencias] = useState(initialSinEvidencias);
  const [conEvidencias, setConEvidencias] = useState(initialConEvidencias);
  const [selectedPreset, setSelectedPreset] = useState<string>("compatible");
  const [customResult, setCustomResult] =
    useState<BackendResult<EvaluarResponse> | null>(null);
  const [loading, setLoading] = useState(false);

  async function refreshIntegration() {
    setLoading(true);
    try {
      const response = await fetch("/api/demo-prolog", { cache: "no-store" });
      const data = await response.json();
      setHealth(data.health);
      setSinEvidencias(data.sinEvidencias);
      setConEvidencias(data.conEvidencias);
    } catch (error) {
      setHealth({
        ok: false,
        error:
          error instanceof Error ? error.message : "Error al consultar Next.js",
      });
    } finally {
      setLoading(false);
    }
  }

  async function runScenario(key: string) {
    setSelectedPreset(key);
    setLoading(true);
    try {
      const scenario = PRESET_SCENARIOS[key];
      const response = await fetch("/api/demo-prolog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(scenario.payload),
      });
      const data = (await response.json()) as BackendResult<EvaluarResponse>;
      setCustomResult(data);
    } catch (error) {
      setCustomResult({
        ok: false,
        error:
          error instanceof Error ? error.message : "Error al ejecutar escenario",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Estado del Stack (Next.js → FastAPI → PostgreSQL / SWI-Prolog)
            </h2>
            <p className="text-sm text-slate-600">
              Verificación en vivo desde el servidor de Next.js vía red interna.
            </p>
          </div>
          <button
            type="button"
            onClick={refreshIntegration}
            disabled={loading}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {loading ? "Consultando..." : "Re-ejecutar verificación"}
          </button>
        </div>

        {health.ok && health.data ? (
          <dl className="mt-4 grid gap-4 sm:grid-cols-4">
            <div className="rounded-lg bg-emerald-50 p-3">
              <dt className="text-xs font-medium uppercase text-emerald-700">
                API FastAPI
              </dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-emerald-950">
                {health.data.status}
              </dd>
            </div>
            <div className="rounded-lg bg-emerald-50 p-3">
              <dt className="text-xs font-medium uppercase text-emerald-700">
                PostgreSQL
              </dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-emerald-950">
                {health.data.database}
              </dd>
            </div>
            <div className="rounded-lg bg-emerald-50 p-3">
              <dt className="text-xs font-medium uppercase text-emerald-700">
                Alembic Revision
              </dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-emerald-950">
                {health.data.alembic_revision ?? "sin_tabla"}
              </dd>
            </div>
            <div className="rounded-lg bg-emerald-50 p-3">
              <dt className="text-xs font-medium uppercase text-emerald-700">
                SWI-Prolog (ping_motor/1)
              </dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-emerald-950">
                {health.data.prolog}
              </dd>
            </div>
          </dl>
        ) : (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
            <strong>Backend no disponible:</strong>{" "}
            {health.error ?? "Error desconocido"}
          </div>
        )}
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Sesión 1 · Sin evidencias reveladas
          </h3>
          {sinEvidencias.ok && sinEvidencias.data ? (
            <div className="mt-3 space-y-1 text-sm">
              <p>
                <span className="font-medium">Estado:</span>{" "}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">
                  {sinEvidencias.data.estado}
                </code>
              </p>
              <p>
                <span className="font-medium">Regla:</span>{" "}
                <code>{sinEvidencias.data.regla_id}</code>
              </p>
              <p>
                <span className="font-medium">Motivo:</span>{" "}
                <code>{sinEvidencias.data.motivo}</code>
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-rose-700">
              {sinEvidencias.error ?? "Sin respuesta"}
            </p>
          )}
        </article>

        <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Sesión 2 · Evidencias reveladas compatibles
          </h3>
          {conEvidencias.ok && conEvidencias.data ? (
            <div className="mt-3 space-y-1 text-sm">
              <p>
                <span className="font-medium">Estado:</span>{" "}
                <code className="rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-900">
                  {conEvidencias.data.estado}
                </code>
              </p>
              <p>
                <span className="font-medium">Regla:</span>{" "}
                <code>{conEvidencias.data.regla_id}</code>
              </p>
              <p>
                <span className="font-medium">Motivo:</span>{" "}
                <code>{conEvidencias.data.motivo}</code>
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-rose-700">
              {conEvidencias.error ?? "Sin respuesta"}
            </p>
          )}
        </article>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          Prueba Interactiva de Contrato (evaluar_candidata/7)
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Ejecuta consultas aisladas por sesión mediante{" "}
          <code>POST /api/demo-prolog</code> sin exponer evidencias ocultas.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {Object.entries(PRESET_SCENARIOS).map(([key, item]) => (
            <button
              key={key}
              type="button"
              onClick={() => runScenario(key)}
              disabled={loading}
              className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
                selectedPreset === key
                  ? "border-sky-600 bg-sky-50 text-sky-900"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {customResult && (
          <pre className="mt-4 overflow-x-auto rounded-lg bg-slate-950 p-4 text-xs text-slate-100">
            {JSON.stringify(customResult, null, 2)}
          </pre>
        )}
      </section>
    </div>
  );
}
