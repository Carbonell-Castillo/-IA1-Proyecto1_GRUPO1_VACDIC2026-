"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Database, LogOut, RefreshCw, ShieldAlert } from "lucide-react";
import {
  createAdminSessionFromClient,
  endAdminSessionFromClient,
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
}: {
  title: string;
  category: KnowledgeBaseCategory;
}) {
  return (
    <section className="rounded-xl border border-[#E2E8EC] bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-[#0E2630]">{title}</h3>
        <span className="rounded-full border border-[#DCE5E9] bg-[#F3F6F7] px-2 py-0.5 text-[10px] font-medium text-[#556C77]">
          {category.estado === "integrada" ? "Integrada" : "No integrada"}
        </span>
      </div>

      {category.estado === "no_integrada" ? (
        <p className="mt-3 text-xs leading-relaxed text-[#647985]">
          El motor todavía no carga hechos de esta categoría.
        </p>
      ) : category.hechos.length === 0 ? (
        <p className="mt-3 text-xs text-[#647985]">Sin hechos cargados.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {category.hechos.map((fact) => {
            const details = describeFact(fact);
            return (
              <li
                key={fact.id}
                className="rounded-lg border border-[#EDF2F4] bg-[#F7FAFB] px-3 py-2"
              >
                <span className="font-mono text-xs font-medium text-[#29434F]">
                  {fact.id}
                </span>
                {details.length > 0 && (
                  <span className="mt-1 block text-[10px] leading-relaxed text-[#647985]">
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
  const [credential, setCredential] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authenticating, setAuthenticating] = useState(false);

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

  const handleSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthenticating(true);
    setAuthError(null);
    const result = await createAdminSessionFromClient(credential);
    setAuthenticating(false);
    if (!result.ok) {
      setAuthError(result.error ?? "No fue posible validar el acceso administrativo.");
      return;
    }
    setCredential("");
    setNeedsAuth(false);
    await loadKnowledgeBase();
  };

  const handleSignOut = async () => {
    await endAdminSessionFromClient();
    setData(null);
    setNeedsAuth(true);
  };

  useEffect(() => {
    void loadKnowledgeBase();
  }, [loadKnowledgeBase]);

  const isEmpty =
    data?.estado === "sin_hechos" ||
    (data?.casos.length === 0 && data.catalogo_farmacia.hechos.length === 0);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#E2E8EC] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526B77] hover:text-[#104B5A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              Administración
            </Link>
            <div className="flex items-center gap-2 text-[#104B5A]">
              <Database className="h-5 w-5" strokeWidth={1.75} />
              <span className="text-xs font-semibold uppercase tracking-wide">
                Inspección del motor
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#0E2630]">
              Base de conocimiento
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-[#556C77]">
              Hechos activos consultados directamente desde SWI-Prolog y
              agrupados por caso. Esta vista presenta identificadores y
              categorías; omite valores de evidencia, texto de declaraciones y
              datos demográficos.
            </p>
          </div>

          {!needsAuth && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void loadKnowledgeBase()}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl border border-[#C8D7DD] bg-white px-4 py-2.5 text-xs font-semibold text-[#104B5A] transition-colors hover:bg-[#F3F8F9] disabled:cursor-wait disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                  strokeWidth={1.75}
                />
                Actualizar vista
              </button>
              {data && (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#C8D7DD] bg-white px-4 py-2.5 text-xs font-semibold text-[#526B77] hover:bg-[#F3F8F9]"
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Cerrar acceso
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {needsAuth && !loading && (
        <section className="mx-auto w-full max-w-md rounded-2xl border border-[#DCE5E9] bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-[#104B5A]">
            <ShieldAlert className="h-4 w-4" strokeWidth={1.75} />
            <h2 className="text-sm font-semibold">Acceso administrativo</h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#647985]">
            Ingresa la credencial compartida del equipo. Se valida en el servidor
            y no se guarda en el navegador.
          </p>
          <form className="mt-5 space-y-3" onSubmit={handleSignIn}>
            <label className="block text-xs font-medium text-[#29434F]" htmlFor="admin-credential">
              Credencial administrativa
            </label>
            <input
              id="admin-credential"
              type="password"
              autoComplete="current-password"
              required
              value={credential}
              onChange={(event) => setCredential(event.target.value)}
              className="w-full rounded-lg border border-[#C8D7DD] px-3 py-2.5 text-sm outline-none focus:border-[#398397] focus:ring-2 focus:ring-[#D7EEF2]"
            />
            {authError && (
              <p role="alert" className="text-xs text-rose-700">
                {authError}
              </p>
            )}
            <button
              type="submit"
              disabled={authenticating}
              className="w-full rounded-lg bg-[#104B5A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0B3D49] disabled:opacity-60"
            >
              {authenticating ? "Validando…" : "Ingresar"}
            </button>
          </form>
        </section>
      )}

      {loading && !needsAuth && (
        <p
          role="status"
          className="rounded-xl border border-[#DCE5E9] bg-white p-6 text-center text-sm text-[#556C77]"
        >
          Consultando los hechos cargados en SWI-Prolog…
        </p>
      )}

      {!needsAuth && !loading && error && (
        <section
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-950"
        >
          <p className="font-semibold">No se pudo cargar la base de conocimiento.</p>
          <p className="mt-1 text-xs leading-relaxed">{error}</p>
          <button
            type="button"
            onClick={() => void loadKnowledgeBase()}
            className="mt-3 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold"
          >
            Reintentar
          </button>
        </section>
      )}

      {!needsAuth && !loading && !error && isEmpty && (
        <p className="rounded-xl border border-[#DCE5E9] bg-white p-8 text-center text-sm text-[#556C77]">
          No hay hechos activos cargados en SWI-Prolog.
        </p>
      )}

      {!needsAuth && !loading && !error && data && !isEmpty && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#556C77]">
            <span className="rounded-full border border-[#DCE5E9] bg-white px-3 py-1.5">
              Motor: SWI-Prolog
            </span>
            <span className="rounded-full border border-[#DCE5E9] bg-white px-3 py-1.5">
              {data.casos.length} caso(s) cargado(s)
            </span>
          </div>

          <div className="space-y-5">
            {data.casos.map((caso) => (
              <article
                key={caso.caso_id}
                className="space-y-4 rounded-2xl border border-[#DCE5E9] bg-[#F8FAFB] p-5"
              >
                <header className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-[#526B77]">
                      {caso.caso_id}
                    </p>
                    <h2 className="mt-1 text-lg font-semibold text-[#0E2630]">
                      {caso.titulo}
                    </h2>
                  </div>
                  <span className="rounded-full border border-[#DCE5E9] bg-white px-3 py-1 text-[10px] font-medium capitalize text-[#556C77]">
                    Dificultad: {caso.dificultad}
                  </span>
                </header>

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {CATEGORIES.map(([key, label]) => (
                    <CategoryCard
                      key={key}
                      title={label}
                      category={caso[key]}
                    />
                  ))}
                </div>
              </article>
            ))}

            <section className="space-y-3 rounded-2xl border border-[#DCE5E9] bg-[#F8FAFB] p-5">
              <header>
                <h2 className="text-lg font-semibold text-[#0E2630]">
                  Catálogo farmacéutico global
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#647985]">
                  Medicamentos activos consultados desde
                  {" "}catalogo_farmacia:medicamento_catalogo/7 en SWI-Prolog.
                </p>
              </header>
              <CategoryCard
                title={`Medicamentos (${data.catalogo_farmacia.hechos.length})`}
                category={data.catalogo_farmacia}
              />
            </section>
          </div>
        </>
      )}
    </div>
  );
}
