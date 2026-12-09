"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity,
  ChevronDown,
  Database,
  History,
  Layers,
  LayoutGrid,
  RefreshCw,
  Shield,
  ShieldAlert,
  Stethoscope,
  UserCheck,
  X,
} from "lucide-react";
import type { BackendResult, HealthResponse } from "@/lib/backend";

interface AppShellProps {
  children: ReactNode;
  activeSessionId?: string | null;
  initialHealth?: BackendResult<HealthResponse>;
}

const NAV_ITEMS = [
  {
    href: "/",
    label: "Inicio / Casos",
    icon: LayoutGrid,
    requiresSession: false,
  },
  {
    href: "/consulta",
    label: "Consulta Activa",
    icon: Stethoscope,
    requiresSession: true,
  },
  {
    href: "/historial",
    label: "Historial",
    icon: History,
    requiresSession: false,
  },
  {
    href: "/multicaso",
    label: "Multicaso",
    icon: Layers,
    requiresSession: false,
  },
] as const;

export function AppShell({
  children,
  activeSessionId = null,
  initialHealth,
}: AppShellProps) {
  const pathname = usePathname();
  const isAdminRoute = pathname.startsWith("/admin");

  const [healthState, setHealthState] = useState<
    BackendResult<HealthResponse> | undefined
  >(initialHealth);
  const [loadingHealth, setLoadingHealth] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!popoverOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        setPopoverOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [popoverOpen]);

  async function refreshHealth() {
    setLoadingHealth(true);
    try {
      const response = await fetch("/api/demo-prolog", { cache: "no-store" });
      const data = await response.json();
      if (data?.health) {
        setHealthState(data.health as BackendResult<HealthResponse>);
      }
    } catch (error) {
      setHealthState({
        ok: false,
        status: 503,
        error:
          error instanceof Error
            ? error.message
            : "Error al verificar estado del motor.",
      });
    } finally {
      setLoadingHealth(false);
    }
  }

  const isHealthy = Boolean(
    healthState?.ok &&
      healthState.data?.status === "ok" &&
      healthState.data?.database === "ok" &&
      healthState.data?.prolog === "ok_logic_detective"
  );

  const statusTone = !healthState
    ? {
        dot: "bg-slate-400",
        pill: "border-[#E2E8EC] bg-[#F3F6F7] text-[#3B525E]",
        label: "Estado del motor",
      }
    : isHealthy
      ? {
          dot: "bg-emerald-500",
          pill: "border-emerald-200/80 bg-emerald-50/70 text-[#0E2630]",
          label: "Sistema listo",
        }
      : {
          dot: "bg-[#BE123C]",
          pill: "border-[#BE123C]/25 bg-[#FFF1F2] text-[#9F1239]",
          label: "Motor con alerta",
        };

  return (
    <div className="flex min-h-screen flex-col bg-[#F3F6F7] text-[#0E2630]">
      <div className="border-b border-[#D8E2E7] bg-[#E8EFF2] px-4 py-1.5 text-xs text-[#1E3A46]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 sm:px-2 lg:px-4">
          <p className="flex items-center gap-1.5 font-medium">
            <ShieldAlert
              className="h-3.5 w-3.5 shrink-0 text-[#104B5A]"
              strokeWidth={1.75}
            />
            <span>
              Sistema experto académico. No sustituye criterio médico real.
            </span>
          </p>
          <p className="hidden text-[11px] text-[#45606D] sm:block">
            Inferencia clínica y farmacéutica ejecutada en SWI-Prolog 9
          </p>
        </div>
      </div>

      <header className="sticky top-0 z-30 border-b border-[#E2E8EC] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0E2630] text-white">
              <Stethoscope className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <div>
              <p className="text-sm font-semibold tracking-tight text-[#0E2630] sm:text-base">
                Logic Detective
              </p>
              <p className="text-xs text-[#556C77]">Diagnóstico y Farmacia</p>
            </div>
          </Link>

          <nav
            aria-label="Navegación principal"
            className="order-3 flex w-full flex-wrap items-center gap-1.5 rounded-2xl border border-[#E2E8EC] bg-[#F3F6F7] p-1 lg:order-2 lg:w-auto lg:rounded-full"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;

              if (item.requiresSession && !activeSessionId) {
                return (
                  <span
                    key={item.href}
                    aria-disabled="true"
                    title="Inicia o reanuda un caso para habilitar la sala de consulta"
                    className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-[#8B9EA7]"
                  >
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>{item.label}</span>
                  </span>
                );
              }

              const targetHref =
                item.requiresSession && activeSessionId
                  ? `/consulta/${activeSessionId}`
                  : item.href;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={targetHref}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? "bg-[#0E2630] text-white"
                      : "text-[#3B525E] hover:bg-white hover:text-[#0E2630]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="order-2 flex flex-wrap items-center gap-2 lg:order-3">
            <span
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium sm:inline-flex ${
                isAdminRoute
                  ? "border-[#104B5A]/25 bg-[#EDF5F7] text-[#104B5A]"
                  : "border-[#E2E8EC] bg-[#F3F6F7] text-[#2A424D]"
              }`}
            >
              {isAdminRoute ? (
                <Shield
                  className="h-3.5 w-3.5 text-[#104B5A]"
                  strokeWidth={1.75}
                />
              ) : (
                <UserCheck
                  className="h-3.5 w-3.5 text-[#104B5A]"
                  strokeWidth={1.75}
                />
              )}
              <span>
                {isAdminRoute ? "Modo: Administración" : "Médico Investigador"}
              </span>
            </span>

            <Link
              href="/admin"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                isAdminRoute
                  ? "border-[#0E2630] bg-[#0E2630] text-white"
                  : "border-[#E2E8EC] bg-white text-[#2A424D] hover:border-[#104B5A]/40 hover:bg-[#EDF5F7] hover:text-[#0E2630]"
              }`}
            >
              <Shield className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Administración</span>
            </Link>

            <div className="relative" ref={popoverRef}>
              <button
                type="button"
                aria-expanded={popoverOpen}
                aria-haspopup="dialog"
                onClick={() => {
                  const next = !popoverOpen;
                  setPopoverOpen(next);
                  if (next && !healthState) {
                    void refreshHealth();
                  }
                }}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors hover:brightness-95 ${statusTone.pill}`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${statusTone.dot}`}
                  aria-hidden="true"
                />
                <span>{statusTone.label}</span>
                <ChevronDown
                  className="h-3.5 w-3.5 opacity-70"
                  strokeWidth={1.75}
                />
              </button>

              {popoverOpen && (
                <div
                  role="dialog"
                  aria-label="Estado técnico del motor clínico"
                  className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#E2E8EC] bg-white p-4 shadow-lg"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#EDF2F4] pb-2.5">
                    <div className="flex items-center gap-2">
                      <Activity
                        className="h-4 w-4 text-[#104B5A]"
                        strokeWidth={1.75}
                      />
                      <span className="text-xs font-semibold text-[#0E2630]">
                        Diagnóstico de servicios
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPopoverOpen(false)}
                      aria-label="Cerrar panel de estado"
                      className="rounded-lg p-1 text-[#556C77] hover:bg-[#F3F6F7] hover:text-[#0E2630]"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  </div>

                  {healthState?.ok && healthState.data ? (
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-2.5">
                        <dt className="text-[11px] text-[#556C77]">API</dt>
                        <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[#0E2630]">
                          {healthState.data.status}
                        </dd>
                      </div>
                      <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-2.5">
                        <dt className="text-[11px] text-[#556C77]">
                          PostgreSQL
                        </dt>
                        <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[#0E2630]">
                          {healthState.data.database}
                        </dd>
                      </div>
                      <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-2.5">
                        <dt className="text-[11px] text-[#556C77]">Alembic</dt>
                        <dd className="mt-0.5 truncate font-mono text-[11px] font-semibold tabular-nums text-[#0E2630]">
                          {healthState.data.alembic_revision ?? "sin_tabla"}
                        </dd>
                      </div>
                      <div className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-2.5">
                        <dt className="text-[11px] text-[#556C77]">
                          SWI-Prolog
                        </dt>
                        <dd className="mt-0.5 truncate font-mono text-[11px] font-semibold tabular-nums text-[#0E2630]">
                          {healthState.data.prolog}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <div className="mt-3 rounded-xl border border-[#BE123C]/25 bg-[#FFF1F2] p-3 text-xs text-[#9F1239]">
                      <p className="flex items-center gap-1.5 font-semibold">
                        <Database className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>Sin conexión completa con el backend</span>
                      </p>
                      <p className="mt-1 text-[11px]">
                        {healthState?.error ??
                          "No se pudo obtener respuesta de /health."}
                      </p>
                    </div>
                  )}

                  <div className="mt-3 flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-[#556C77]">
                      Verificación en vivo
                    </span>
                    <button
                      type="button"
                      onClick={() => void refreshHealth()}
                      disabled={loadingHealth}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8EC] bg-white px-3 py-1.5 text-xs font-medium text-[#0E2630] hover:bg-[#F3F6F7] disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${
                          loadingHealth ? "animate-spin" : ""
                        }`}
                        strokeWidth={1.75}
                      />
                      <span>
                        {loadingHealth ? "Verificando..." : "Actualizar"}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>

      <footer className="border-t border-[#E2E8EC] bg-white/80 py-3">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-[#556C77] sm:px-6 lg:px-8">
          <span>Logic Detective · Diagnóstico y Farmacia</span>
          <span>
            Sistema experto académico. No sustituye criterio médico real.
          </span>
        </div>
      </footer>
    </div>
  );
}
