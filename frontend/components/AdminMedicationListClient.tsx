"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  LogOut,
  Pencil,
  Pill,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import { AdminAccessGate } from "@/components/AdminAccessGate";
import { endAdminSessionFromClient } from "@/lib/backend";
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
  si: "border-[#0F766E]/25 bg-[#F0FDFA] text-[#0F766E]",
  no: "border-[#BE123C]/25 bg-[#FFF1F2] text-[#9F1239]",
  precaucion: "border-[#B45309]/25 bg-[#FFFBEB] text-[#92400E]",
  desconocido: "border-[#DCE5E9] bg-[#F3F6F7] text-[#556C77]",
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

  async function handleSignOut() {
    await endAdminSessionFromClient();
    setItems([]);
    setNeedsAuth(true);
  }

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
              <Pill className="h-5 w-5" strokeWidth={1.75} />
              <span className="text-xs font-semibold uppercase tracking-wide">
                Gestión farmacéutica
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#0E2630]">
              Catálogo de medicamentos
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-[#556C77]">
              Administra medicamentos, principios activos, indicaciones,
              contraindicaciones, interacciones, límites poblacionales y
              posología de referencia sincronizados con PostgreSQL y SWI-Prolog.
            </p>
          </div>

          {!needsAuth && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void loadMedications()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5E9] bg-white px-3.5 py-2 text-xs font-medium text-[#0E2630] hover:bg-[#F7FAFB] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                  strokeWidth={1.75}
                />
                <span>Actualizar</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5E9] bg-white px-3.5 py-2 text-xs font-medium text-[#3B525E] hover:bg-[#F7FAFB]"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Cerrar sesión</span>
              </button>
              <Link
                href="/admin/medicamentos/nuevo"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#104B5A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0B3945]"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                <span>Nuevo medicamento</span>
              </Link>
            </div>
          )}
        </div>
      </section>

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
          className="rounded-2xl border border-[#BE123C]/30 bg-[#FFF1F2] p-5 text-sm text-[#9F1239]"
        >
          <p className="font-semibold">
            No se pudo cargar el catálogo farmacéutico.
          </p>
          <p className="mt-1 text-xs">{error}</p>
          <button
            type="button"
            onClick={() => void loadMedications()}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#BE123C]/35 bg-white px-3 py-1.5 text-xs font-semibold text-[#9F1239] hover:bg-[#FFF8F8]"
          >
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Reintentar</span>
          </button>
        </section>
      )}

      {!needsAuth && !error && loading && (
        <div
          role="status"
          className="rounded-2xl border border-[#DCE5E9] bg-white p-6 text-center text-sm text-[#556C77]"
        >
          Cargando catálogo farmacéutico desde PostgreSQL…
        </div>
      )}

      {!needsAuth && !error && !loading && items.length === 0 && (
        <section className="rounded-2xl border border-[#DCE5E9] bg-white p-8 text-center">
          <p className="text-sm font-semibold text-[#0E2630]">
            No hay medicamentos registrados todavía.
          </p>
          <p className="mt-1 text-xs text-[#556C77]">
            Crea un nuevo medicamento para incorporarlo al catálogo y al motor
            Prolog.
          </p>
          <Link
            href="/admin/medicamentos/nuevo"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#104B5A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B3945]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Nuevo medicamento</span>
          </Link>
        </section>
      )}

      {!needsAuth && !error && !loading && items.length > 0 && (
        <div className="space-y-4">
          <section className="rounded-2xl border border-[#DCE5E9] bg-white p-4">
            <div className="grid gap-3 md:grid-cols-[1.6fr_0.8fr_0.9fr_auto] md:items-center">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#647985]"
                  strokeWidth={1.75}
                />
                <input
                  type="search"
                  aria-label="Buscar medicamento"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por nombre, identificador, principio activo o clase…"
                  className="w-full rounded-xl border border-[#C8D7DD] bg-white py-2 pl-9 pr-3 text-xs text-[#0E2630] outline-none focus:border-[#104B5A]"
                />
              </div>

              <select
                aria-label="Filtrar por vía"
                value={viaFilter}
                onChange={(e) => setViaFilter(e.target.value)}
                className="rounded-xl border border-[#C8D7DD] bg-white px-3 py-2 text-xs text-[#0E2630] outline-none focus:border-[#104B5A]"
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
                className="rounded-xl border border-[#C8D7DD] bg-white px-3 py-2 text-xs text-[#0E2630] outline-none focus:border-[#104B5A]"
              >
                <option value="todos">Embarazo: todos</option>
                <option value="si">Seguro en embarazo (si)</option>
                <option value="precaucion">Precaución (precaucion)</option>
                <option value="no">Evitar (no)</option>
                <option value="desconocido">Sin datos (desconocido)</option>
              </select>

              <p className="text-right font-mono text-xs text-[#556C77]">
                {filteredItems.length} de {items.length} medicamentos
              </p>
            </div>
          </section>

          {filteredItems.length === 0 ? (
            <section className="rounded-2xl border border-[#DCE5E9] bg-white p-6 text-center text-xs text-[#556C77]">
              Ningún medicamento coincide con los filtros seleccionados.
            </section>
          ) : (
            <section className="grid gap-4">
              {filteredItems.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl border border-[#DCE5E9] bg-white p-5 transition-colors hover:border-[#104B5A]/35"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-[#DCE5E9] bg-[#F3F6F7] px-2 py-0.5 font-mono text-[11px] font-medium text-[#29434F]">
                          {item.id}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            PREGNANCY_STYLES[item.seguro_embarazo] ??
                            PREGNANCY_STYLES.desconocido
                          }`}
                        >
                          {PREGNANCY_LABELS[item.seguro_embarazo] ??
                            item.seguro_embarazo}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            item.activo
                              ? "border-[#0F766E]/25 bg-[#F0FDFA] text-[#0F766E]"
                              : "border-[#DCE5E9] bg-[#F3F6F7] text-[#647985]"
                          }`}
                        >
                          {item.activo ? "Activo" : "Inactivo"}
                        </span>
                      </div>

                      <h2 className="text-base font-semibold text-[#0E2630]">
                        {item.nombre_comercial_o_generico}
                      </h2>

                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#556C77]">
                        <span>
                          Principio activo:{" "}
                          <strong className="font-mono font-medium text-[#0E2630]">
                            {item.principio_activo}
                          </strong>
                        </span>
                        <span>
                          Clase:{" "}
                          <strong className="font-mono font-medium text-[#0E2630]">
                            {item.clase_farmacologica}
                          </strong>
                        </span>
                        <span>Presentación: {item.presentacion}</span>
                        <span>
                          Vía:{" "}
                          <strong className="font-mono font-medium text-[#0E2630]">
                            {item.via}
                          </strong>
                        </span>
                        <span>
                          Edad:{" "}
                          {formatAgeRange(
                            item.edad_min_anios,
                            item.edad_max_anios
                          )}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-[#3B525E]">
                        <span className="rounded-lg border border-[#E2E8EC] bg-[#F7FAFB] px-2.5 py-1">
                          {item.counts.indicaciones} indicación(es)
                        </span>
                        <span className="rounded-lg border border-[#E2E8EC] bg-[#F7FAFB] px-2.5 py-1">
                          {item.counts.contraindicaciones} contraindicación(es)
                        </span>
                        <span className="rounded-lg border border-[#E2E8EC] bg-[#F7FAFB] px-2.5 py-1">
                          {item.counts.interacciones} interacción(es)
                        </span>
                        <span className="rounded-lg border border-[#E2E8EC] bg-[#F7FAFB] px-2.5 py-1">
                          {item.counts.grupos_alergia} grupo(s) alergia
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/admin/medicamentos/${encodeURIComponent(item.id)}/editar`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#104B5A]/30 bg-[#EDF5F7] px-3.5 py-2 text-xs font-semibold text-[#104B5A] transition-colors hover:bg-[#DFEFF3]"
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>Editar</span>
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
