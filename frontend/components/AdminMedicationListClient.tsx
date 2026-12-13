"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Pencil,
  Pill,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import { AdminAccessGate } from "@/components/AdminAccessGate";
import {
  fetchAdminMedicationsFromClient,
  type AdminMedicationSummaryItem,
} from "@/lib/adminMedications";

const PREGNANCY_LABELS: Record<string, string> = {
  si: "Seguro en embarazo",
  no: "Evitar en embarazo",
  precaucion: "Precaución en embarazo",
  desconocido: "Embarazo sin datos",
};

const PREGNANCY_STYLES: Record<string, string> = {
  si: "bg-[#E6F9F6] text-[#0B6B5F]",
  no: "bg-[#FFF1F2] text-[#9F1239]",
  precaucion: "bg-amber-50 text-amber-900",
  desconocido: "bg-[#F3F7F8] text-[#48636E]",
};

function formatAgeRange(
  minAge: number | string | null,
  maxAge: number | string | null
): string {
  const hasMin = minAge !== null && minAge !== undefined && String(minAge) !== "";
  const hasMax = maxAge !== null && maxAge !== undefined && String(maxAge) !== "";
  if (!hasMin && !hasMax) return "Todas las edades";
  if (hasMin && !hasMax) return `Desde ${Number(minAge)} años`;
  if (!hasMin && hasMax) return `Hasta ${Number(maxAge)} años`;
  return `${Number(minAge)} a ${Number(maxAge)} años`;
}

export function AdminMedicationListClient() {
  const [items, setItems] = useState<AdminMedicationSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [viaFilter, setViaFilter] = useState("todas");
  const [pregnancyFilter, setPregnancyFilter] = useState("todos");

  const loadMedications = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await fetchAdminMedicationsFromClient();
    if (result.ok && result.data) {
      setItems(result.data.items);
      setNeedsAuth(false);
    } else if (result.status === 401) {
      setItems([]);
      setNeedsAuth(true);
    } else {
      setError(
        result.error ?? "No se pudo consultar el catálogo farmacéutico."
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadMedications();
  }, [loadMedications]);

  const availableVias = useMemo(() => {
    return Array.from(new Set(items.map((item) => item.via))).sort();
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (viaFilter !== "todas" && item.via !== viaFilter) return false;
      if (
        pregnancyFilter !== "todos" &&
        item.seguro_embarazo !== pregnancyFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        item.nombre_comercial_o_generico.toLowerCase().includes(q) ||
        item.principio_activo.toLowerCase().includes(q) ||
        item.clase_farmacologica.toLowerCase().includes(q)
      );
    });
  }, [items, pregnancyFilter, search, viaFilter]);

  return (
    <section className="relative min-h-[calc(100vh-120px)] w-full overflow-hidden bg-[#F5FBFA] py-10 sm:py-12">
      <img
        src="/images/fondo_grafos2.jpeg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] space-y-7 px-4 sm:px-6 lg:px-10">
        {/* Cabecera sin borde: texto a la izquierda + tarjetas rectangulares a la derecha */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <div className="flex items-center gap-2 text-[#0B6B5F]">
              <Pill className="h-5 w-5 text-[#0BB59B]" strokeWidth={1.85} />
              <span className="text-xs font-semibold">
                Gestión farmacéutica
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#071A21] sm:text-4xl">
              Catálogo de medicamentos
            </h1>
            <p className="text-sm leading-relaxed text-[#48636E]">
              Administra medicamentos, principios activos, indicaciones,
              contraindicaciones, interacciones, límites poblacionales y
              posología de referencia sincronizados con PostgreSQL y SWI-Prolog.
            </p>
          </div>

          {!needsAuth && (
            <div className="grid shrink-0 grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => void loadMedications()}
                disabled={loading}
                className="flex min-w-[155px] items-center gap-3 rounded-2xl bg-white/95 px-5 py-4 text-left shadow-[0_12px_30px_-14px_rgba(7,26,33,0.14)] backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:bg-white disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-5 w-5 shrink-0 text-[#0BB59B] ${loading ? "animate-spin" : ""}`}
                  strokeWidth={1.9}
                />
                <div>
                  <span className="block text-xs font-bold text-[#071A21]">
                    Actualizar
                  </span>
                  <span className="block text-[11px] text-[#48636E]">
                    Sincronizar lista
                  </span>
                </div>
              </button>

              <Link
                href="/admin/medicamentos/nuevo"
                className="flex min-w-[180px] items-center gap-3 rounded-2xl bg-[#071A21] px-5 py-4 text-left text-white shadow-[0_14px_30px_-12px_rgba(7,26,33,0.32)] transition-all hover:-translate-y-0.5 hover:bg-[#0BB59B]"
              >
                <Plus className="h-5 w-5 shrink-0 text-[#14D3B4]" strokeWidth={2.1} />
                <div>
                  <span className="block text-xs font-bold">
                    Nuevo medicamento
                  </span>
                  <span className="block text-[11px] text-slate-300">
                    Alta en catálogo
                  </span>
                </div>
              </Link>
            </div>
          )}
        </div>

        {needsAuth && (
          <AdminAccessGate
            onAuthenticated={async () => {
              await loadMedications();
            }}
          />
        )}

        {!needsAuth && error && (
          <section
            role="alert"
            className="rounded-3xl bg-[#FFF1F2] p-6 text-sm text-[#9F1239] shadow-sm"
          >
            <p className="font-semibold">
              No se pudo cargar el catálogo farmacéutico.
            </p>
            <p className="mt-1 text-xs">{error}</p>
            <button
              type="button"
              onClick={() => void loadMedications()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#9F1239] shadow-sm hover:bg-[#FFF8F8]"
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Reintentar</span>
            </button>
          </section>
        )}

        {!needsAuth && !error && loading && (
          <div
            role="status"
            className="rounded-3xl bg-white/95 p-8 text-center text-sm text-[#48636E] shadow-sm backdrop-blur-sm"
          >
            Cargando catálogo farmacéutico desde PostgreSQL…
          </div>
        )}

        {!needsAuth && !error && !loading && items.length === 0 && (
          <section className="rounded-3xl bg-white/95 p-10 text-center shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm">
            <p className="text-sm font-semibold text-[#071A21]">
              No hay medicamentos registrados todavía.
            </p>
            <p className="mt-1 text-xs text-[#48636E]">
              Crea un nuevo medicamento para incorporarlo al catálogo y al motor
              Prolog.
            </p>
            <Link
              href="/admin/medicamentos/nuevo"
              className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#071A21] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0BB59B]"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Nuevo medicamento</span>
            </Link>
          </section>
        )}

        {!needsAuth && !error && !loading && items.length > 0 && (
          <div className="space-y-6">
            <section className="rounded-3xl bg-white/95 p-4 shadow-[0_12px_32px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm sm:p-5">
              <div className="grid gap-3 md:grid-cols-[1.6fr_0.8fr_0.9fr_auto] md:items-center">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C747E]"
                    strokeWidth={1.75}
                  />
                  <input
                    type="search"
                    aria-label="Buscar medicamento"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar por nombre, identificador, principio activo o clase…"
                    className="w-full rounded-full border border-[#DCE8EB] bg-[#F8FCFC] py-2.5 pl-10 pr-4 text-xs text-[#071A21] outline-none transition-all focus:border-[#0BB59B] focus:bg-white"
                  />
                </div>

                <select
                  aria-label="Filtrar por vía"
                  value={viaFilter}
                  onChange={(e) => setViaFilter(e.target.value)}
                  className="rounded-full border border-[#DCE8EB] bg-[#F8FCFC] px-4 py-2.5 text-xs text-[#071A21] outline-none focus:border-[#0BB59B]"
                >
                  <option value="todas">Todas las vías</option>
                  {availableVias.map((via) => (
                    <option key={via} value={via}>
                      Vía: {via}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filtrar por embarazo"
                  value={pregnancyFilter}
                  onChange={(e) => setPregnancyFilter(e.target.value)}
                  className="rounded-full border border-[#DCE8EB] bg-[#F8FCFC] px-4 py-2.5 text-xs text-[#071A21] outline-none focus:border-[#0BB59B]"
                >
                  <option value="todos">Embarazo: todos</option>
                  <option value="si">Seguro en embarazo (si)</option>
                  <option value="precaucion">Precaución (precaucion)</option>
                  <option value="no">Evitar (no)</option>
                  <option value="desconocido">Sin datos (desconocido)</option>
                </select>

                <p className="text-right font-mono text-xs font-semibold text-[#48636E]">
                  {filteredItems.length} de {items.length}
                </p>
              </div>
            </section>

            {filteredItems.length === 0 ? (
              <section className="rounded-3xl bg-white/95 p-8 text-center text-xs text-[#48636E] shadow-sm">
                Ningún medicamento coincide con los filtros seleccionados.
              </section>
            ) : (
              /* Grid de 3 medicamentos por fila */
              <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {filteredItems.map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between rounded-3xl bg-white/95 p-6 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-lg bg-[#EFF7F6] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#071A21]">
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
                      </div>

                      <div>
                        <h2 className="font-display text-base font-bold leading-snug text-[#071A21]">
                          {item.nombre_comercial_o_generico}
                        </h2>
                        <span
                          className={`mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            PREGNANCY_STYLES[item.seguro_embarazo] ??
                            PREGNANCY_STYLES.desconocido
                          }`}
                        >
                          {PREGNANCY_LABELS[item.seguro_embarazo] ??
                            item.seguro_embarazo}
                        </span>
                      </div>

                      <dl className="grid grid-cols-2 gap-2 rounded-2xl bg-[#F4FAF9] p-3 text-xs">
                        <div>
                          <dt className="text-[10px] text-[#48636E]">
                            Principio activo
                          </dt>
                          <dd className="truncate font-mono font-semibold text-[#071A21]">
                            {item.principio_activo}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] text-[#48636E]">Vía</dt>
                          <dd className="font-mono font-semibold text-[#071A21]">
                            {item.via}
                          </dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="text-[10px] text-[#48636E]">
                            Clase y presentación
                          </dt>
                          <dd className="truncate text-[#38535E]">
                            <span className="font-mono text-[#071A21]">
                              {item.clase_farmacologica}
                            </span>{" "}
                            · {item.presentacion}
                          </dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="text-[10px] text-[#48636E]">Edad</dt>
                          <dd className="font-medium text-[#071A21]">
                            {formatAgeRange(
                              item.edad_min_anios,
                              item.edad_max_anios
                            )}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#EDF3F5] pt-3.5">
                      <div className="flex flex-wrap gap-1.5 text-[10px] font-medium text-[#48636E]">
                        <span className="rounded-lg bg-[#F4FAF9] px-2 py-0.5">
                          {item.counts.indicaciones} ind.
                        </span>
                        <span className="rounded-lg bg-[#FFF4F5] px-2 py-0.5 text-[#9F1239]">
                          {item.counts.contraindicaciones} contr.
                        </span>
                        <span className="rounded-lg bg-[#F4FAF9] px-2 py-0.5">
                          {item.counts.interacciones} int.
                        </span>
                        <span className="rounded-lg bg-[#F4FAF9] px-2 py-0.5">
                          {item.counts.grupos_alergia} alerg.
                        </span>
                      </div>

                      <Link
                        href={`/admin/medicamentos/${encodeURIComponent(item.id)}/editar`}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#071A21] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0BB59B]"
                      >
                        <Pencil className="h-3 w-3" strokeWidth={1.85} />
                        <span>Editar</span>
                      </Link>
                    </div>
                  </article>
                ))}
              </section>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
