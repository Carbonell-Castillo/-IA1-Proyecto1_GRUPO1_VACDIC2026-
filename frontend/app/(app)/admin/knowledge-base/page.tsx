"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronDown, Database, RefreshCw } from "lucide-react";
import { AdminAccessGate } from "@/components/AdminAccessGate";
import {
  fetchKnowledgeBaseFromClient,
  type KnowledgeBaseCategory,
  type KnowledgeBaseFact,
  type KnowledgeBaseResponse,
} from "@/lib/backend";

const CATEGORIES = [
  ["pacientes", "Pacientes"],
  ["candidatas", "Candidatas"],
  ["evidencias", "Evidencias"],
  ["antecedentes", "Antecedentes"],
  ["declaraciones", "Declaraciones"],
] as const;

function describeFact(fact: KnowledgeBaseFact): string[] {
  const details: string[] = [];
  if (fact.categoria) details.push(`Categoría: ${fact.categoria}`);
  if (fact.orden_temporal !== null && fact.orden_temporal !== undefined) {
    details.push(`Orden: ${fact.orden_temporal}`);
  }
  if (fact.fuente) details.push(`Fuente: ${fact.fuente}`);
  if (fact.concepto) details.push(`Concepto: ${fact.concepto}`);
  if (fact.nombre) details.push(`Nombre: ${fact.nombre}`);
  if (fact.principio_activo) {
    details.push(`Principio activo: ${fact.principio_activo}`);
  }
  if (fact.clase_farmacologica) {
    details.push(`Clase: ${fact.clase_farmacologica}`);
  }
  if (fact.presentacion) details.push(`Presentación: ${fact.presentacion}`);
  if (fact.via) details.push(`Vía: ${fact.via}`);
  if (fact.activo !== null && fact.activo !== undefined) {
    details.push(fact.activo ? "Activo" : "Inactivo");
  }
  return details;
}

function CategoryCard({
  title,
  category,
  gridClass = "space-y-2",
}: {
  title: string;
  category: KnowledgeBaseCategory;
  gridClass?: string;
}) {
  return (
    <section className="rounded-2xl bg-[#F4FAF9] p-4">
      <div className="flex items-center justify-between gap-2 pb-2">
        <h3 className="text-sm font-bold text-[#071A21]">{title}</h3>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
            category.estado === "integrada"
              ? "bg-[#E6F9F6] text-[#0B6B5F]"
              : "bg-white text-[#556C77]"
          }`}
        >
          {category.estado === "integrada" ? "Integrada" : "No integrada"}
        </span>
      </div>

      {category.estado === "no_integrada" ? (
        <p className="mt-2 text-xs leading-relaxed text-[#48636E]">
          El motor todavía no carga hechos de esta categoría.
        </p>
      ) : category.hechos.length === 0 ? (
        <p className="mt-2 text-xs text-[#48636E]">Sin hechos cargados.</p>
      ) : (
        <ul className={`mt-2 max-h-60 overflow-y-auto pr-1 ${gridClass}`}>
          {category.hechos.map((fact) => {
            const details = describeFact(fact);
            return (
              <li
                key={fact.id}
                className="rounded-xl bg-white px-3.5 py-2.5 shadow-[0_4px_12px_-6px_rgba(7,26,33,0.08)]"
              >
                <span className="font-mono text-xs font-semibold text-[#071A21]">
                  {fact.id}
                </span>
                {details.length > 0 && (
                  <span className="mt-1 block text-[11px] leading-relaxed text-[#48636E]">
                    {details.join(" · ")}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function KnowledgeBasePage() {
  const [data, setData] = useState<KnowledgeBaseResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [collapsedCases, setCollapsedCases] = useState<Record<string, boolean>>(
    {}
  );
  const [pharmacyExpanded, setPharmacyExpanded] = useState(true);

  const loadKnowledgeBase = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await fetchKnowledgeBaseFromClient();
    if (result.ok && result.data) {
      setData(result.data);
      setNeedsAuth(false);
    } else if (result.status === 401) {
      setData(null);
      setNeedsAuth(true);
    } else {
      setError(result.error ?? "No se pudo consultar la base de conocimiento.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadKnowledgeBase();
  }, [loadKnowledgeBase]);

  const isEmpty =
    data?.estado === "sin_hechos" ||
    (data?.casos.length === 0 && data.catalogo_farmacia.hechos.length === 0);

  return (
    <section className="relative min-h-[calc(100vh-120px)] w-full overflow-hidden bg-[#F5FBFA] py-10 sm:py-12">
      <img
        src="/images/fondo_base.jpeg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right-top opacity-70"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] space-y-7 px-4 sm:px-6 lg:px-10">
        {/* Cabecera limpia sin bordes ni enlaces redundantes */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-3xl space-y-2.5">
            <div className="flex items-center gap-2 text-[#0B6B5F]">
              <Database className="h-5 w-5 text-[#0BB59B]" strokeWidth={1.85} />
              <span className="text-xs font-semibold">
                Inspección del motor
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#071A21] sm:text-4xl">
              Base de conocimiento
            </h1>
            <p className="text-sm leading-relaxed text-[#48636E]">
              Hechos activos consultados directamente desde SWI-Prolog y
              agrupados por caso. Esta vista presenta identificadores y
              categorías; omite valores de evidencia, texto de declaraciones y
              datos demográficos.
            </p>
          </div>

          {!needsAuth && (
            <button
              type="button"
              onClick={() => void loadKnowledgeBase()}
              disabled={loading}
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#071A21] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#0BB59B] disabled:cursor-wait disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                strokeWidth={1.85}
              />
              <span>Actualizar vista</span>
            </button>
          )}
        </div>

        {needsAuth && !loading && (
          <AdminAccessGate onAuthenticated={loadKnowledgeBase} />
        )}

        {loading && !needsAuth && (
          <p
            role="status"
            className="rounded-3xl bg-white/95 p-8 text-center text-sm text-[#48636E] shadow-sm backdrop-blur-sm"
          >
            Consultando los hechos cargados en SWI-Prolog…
          </p>
        )}

        {!needsAuth && !loading && error && (
          <section
            role="alert"
            className="rounded-3xl bg-[#FFF1F2] p-6 text-sm text-rose-950 shadow-sm"
          >
            <p className="font-semibold">
              No se pudo cargar la base de conocimiento.
            </p>
            <p className="mt-1 text-xs leading-relaxed">{error}</p>
            <button
              type="button"
              onClick={() => void loadKnowledgeBase()}
              className="mt-4 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#9F1239] shadow-sm"
            >
              Reintentar
            </button>
          </section>
        )}

        {!needsAuth && !loading && !error && isEmpty && (
          <p className="rounded-3xl bg-white/95 p-10 text-center text-sm text-[#48636E] shadow-sm backdrop-blur-sm">
            No hay hechos activos cargados en SWI-Prolog.
          </p>
        )}

        {!needsAuth && !loading && !error && data && !isEmpty && (
          <>
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold text-[#071A21]">
              <span className="rounded-full bg-white/95 px-4 py-1.5 shadow-sm backdrop-blur-sm">
                Motor: SWI-Prolog
              </span>
              <span className="rounded-full bg-[#E6F9F6] px-4 py-1.5 text-[#0B6B5F]">
                {data.casos.length} caso(s) cargado(s)
              </span>
              <span className="rounded-full bg-white/95 px-4 py-1.5 text-[#48636E] shadow-sm">
                Haz clic en cada tarjeta para contraer o desplegar sus hechos
              </span>
            </div>

            <div className="space-y-5">
              {data.casos.map((caso) => {
                const isExpanded = !collapsedCases[caso.caso_id];
                const totalCaseFacts = CATEGORIES.reduce(
                  (acc, [key]) => acc + caso[key].hechos.length,
                  0
                );

                return (
                  <article
                    key={caso.caso_id}
                    className="rounded-3xl bg-white/95 p-6 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm transition-all"
                  >
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setCollapsedCases((prev) => ({
                          ...prev,
                          [caso.caso_id]: isExpanded,
                        }))
                      }
                      className="flex w-full flex-wrap items-center justify-between gap-3 text-left"
                    >
                      <div>
                        <p className="font-mono text-xs font-semibold text-[#0BB59B]">
                          {caso.caso_id}
                        </p>
                        <h2 className="mt-1 font-display text-lg font-bold text-[#071A21]">
                          {caso.titulo}
                        </h2>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span className="rounded-full bg-[#F4FAF9] px-3 py-1 text-xs font-semibold text-[#071A21]">
                          {totalCaseFacts} hechos
                        </span>
                        <span className="rounded-full bg-[#EFF7F6] px-3 py-1 text-[11px] font-medium capitalize text-[#48636E]">
                          Dificultad: {caso.dificultad}
                        </span>
                        <ChevronDown
                          className={`h-5 w-5 text-[#48636E] transition-transform duration-200 ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                          strokeWidth={1.85}
                        />
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="mt-5 grid gap-4 border-t border-[#EDF3F5] pt-5 sm:grid-cols-2 xl:grid-cols-3">
                        {CATEGORIES.map(([key, label]) => (
                          <CategoryCard
                            key={key}
                            title={label}
                            category={caso[key]}
                          />
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}

              <section className="rounded-3xl bg-white/95 p-6 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm">
                <button
                  type="button"
                  aria-expanded={pharmacyExpanded}
                  onClick={() => setPharmacyExpanded((prev) => !prev)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 text-left"
                >
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#071A21]">
                      Catálogo farmacéutico global
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[#48636E]">
                      Medicamentos activos consultados desde{" "}
                      <code className="font-mono text-[#071A21]">
                        catalogo_farmacia:medicamento_catalogo/7
                      </code>{" "}
                      en SWI-Prolog.
                    </p>
                  </div>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-[#48636E] transition-transform duration-200 ${
                      pharmacyExpanded ? "rotate-180" : ""
                    }`}
                    strokeWidth={1.85}
                  />
                </button>

                {pharmacyExpanded && (
                  <div className="mt-5 border-t border-[#EDF3F5] pt-5">
                    <CategoryCard
                      title={`Medicamentos (${data.catalogo_farmacia.hechos.length})`}
                      category={data.catalogo_farmacia}
                      gridClass="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3 max-h-80 overflow-y-auto pr-1"
                    />
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
