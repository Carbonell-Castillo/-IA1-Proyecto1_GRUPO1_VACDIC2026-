"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Activity,
  ArrowRight,
  Database,
  Loader2,
  Lock,
  RefreshCw,
  X,
} from "lucide-react";
import {
  createAdminSessionFromClient,
  type BackendResult,
  type HealthResponse,
} from "@/lib/backend";

interface AppShellProps {
  children: ReactNode;
  activeSessionId?: string | null;
  initialHealth?: BackendResult<HealthResponse>;
  fullWidthMain?: boolean;
}

export function AppShell({
  children,
  activeSessionId = null,
  initialHealth,
  fullWidthMain = false,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isAdminRoute = pathname.startsWith("/admin");

  const navItems = [
    {
      href: "/",
      matchPrefix: "/",
      label: "Inicio",
    },
    {
      href: "/casos",
      matchPrefix: "/casos",
      label: "Casos",
    },
    {
      href: activeSessionId
        ? `/consulta/${encodeURIComponent(activeSessionId)}`
        : "/consulta",
      matchPrefix: "/consulta",
      label: "Consulta",
    },
    {
      href: "/historial",
      matchPrefix: "/historial",
      label: "Historial",
    },
    {
      href: "/multicaso",
      matchPrefix: "/multicaso",
      label: "Multicaso",
    },
  ] as const;

  const [healthState, setHealthState] = useState<
    BackendResult<HealthResponse> | undefined
  >(initialHealth);
  const [loadingHealth, setLoadingHealth] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const [adminOpen, setAdminOpen] = useState(false);
  const [adminUser, setAdminUser] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminError, setAdminError] = useState<string | null>(null);
  const [adminLoading, setAdminLoading] = useState(false);
  const adminPopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!popoverOpen && !adminOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node;
      if (
        popoverOpen &&
        popoverRef.current &&
        !popoverRef.current.contains(target)
      ) {
        setPopoverOpen(false);
      }
      if (
        adminOpen &&
        adminPopoverRef.current &&
        !adminPopoverRef.current.contains(target)
      ) {
        setAdminOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [popoverOpen, adminOpen]);

  async function handleAdminSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdminLoading(true);
    setAdminError(null);
    const result = await createAdminSessionFromClient(adminUser, adminPassword);
    setAdminLoading(false);
    if (!result.ok) {
      setAdminError(
        result.error ?? "No se pudo validar el acceso administrativo."
      );
      return;
    }
    setAdminPassword("");
    setAdminOpen(false);
    router.push("/admin");
    router.refresh();
  }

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
      dot: "bg-slate-400 ring-slate-300/50",
      label: "Estado del motor",
    }
    : isHealthy
      ? {
        dot: "bg-emerald-500 ring-emerald-400/30",
        label: "Sistema listo",
      }
      : {
        dot: "bg-[#BE123C] ring-[#BE123C]/25",
        label: "Motor con alerta",
      };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F8F9] text-[#071A21]">
      <header className="sticky top-0 z-40 border-b border-[#E6EEF0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-10">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/images/logo.png"
              alt="Logic Detective"
              className="h-8 w-8 shrink-0 object-contain"
            />
            <span className="font-display text-lg font-bold tracking-[-0.02em] text-[#071A21]">
              Logic Detective
            </span>
          </Link>

          <nav
            aria-label="Navegación principal"
            className="order-3 flex w-full flex-wrap items-center gap-6 border-t border-[#EDF3F5] pt-2.5 lg:order-2 lg:w-auto lg:gap-8 lg:border-t-0 lg:pt-0"
          >
            {navItems.map((item) => {
              const isActive =
                item.matchPrefix === "/"
                  ? pathname === "/"
                  : pathname === item.matchPrefix ||
                    pathname.startsWith(`${item.matchPrefix}/`);

              return (
                <Link
                  key={item.matchPrefix}
                  href={item.href}
                  className={`relative py-1 text-sm transition-colors ${
                    isActive
                      ? "font-semibold text-[#0BB59B] after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[2px] after:rounded-full after:bg-[#0BB59B]"
                      : "font-medium text-[#071A21] hover:text-[#0BB59B]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="order-2 flex items-center gap-3 lg:order-3">
            {isAdminRoute ? (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0BB59B]/10 px-3.5 py-1.5 text-xs font-semibold text-[#0B6B5F] transition-colors hover:bg-[#0BB59B]/20"
              >
                <Lock className="h-3.5 w-3.5" strokeWidth={1.85} />
                <span>Panel admin</span>
              </Link>
            ) : (
              <div className="relative" ref={adminPopoverRef}>
                <button
                  type="button"
                  aria-expanded={adminOpen}
                  aria-haspopup="dialog"
                  onClick={() => {
                    setPopoverOpen(false);
                    setAdminOpen((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F1F7F8] px-3.5 py-1.5 text-xs font-semibold text-[#071A21] transition-colors hover:bg-[#E4F4F1] hover:text-[#0B6B5F]"
                >
                  <Lock className="h-3.5 w-3.5 text-[#0BB59B]" strokeWidth={1.85} />
                  <span>Acceso admin</span>
                </button>

                {adminOpen && (
                  <div
                    role="dialog"
                    aria-label="Iniciar sesión como administrador"
                    className="absolute right-0 z-50 mt-2.5 w-80 rounded-3xl bg-white p-6 shadow-[0_24px_60px_-14px_rgba(7,26,33,0.22)] ring-1 ring-[#DCE8EB]"
                  >
                    <div className="flex items-start justify-between gap-2 pb-4">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E8FAF7] text-[#0BB59B]">
                          <Lock className="h-4 w-4" strokeWidth={1.85} />
                        </span>
                        <span className="font-display text-sm font-bold text-[#071A21]">
                          Acceso administrativo
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAdminOpen(false)}
                        aria-label="Cerrar acceso administrativo"
                        className="rounded-full p-1.5 text-[#556C77] transition-colors hover:bg-[#F3F8F9] hover:text-[#071A21]"
                      >
                        <X className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </div>

                    <form className="space-y-3.5" onSubmit={handleAdminSignIn}>
                      <div>
                        <label
                          htmlFor="nav-admin-email"
                          className="block text-xs font-semibold text-[#071A21]"
                        >
                          Correo
                        </label>
                        <input
                          id="nav-admin-email"
                          type="email"
                          required
                          autoComplete="username"
                          value={adminUser}
                          onChange={(e) => setAdminUser(e.target.value)}
                          placeholder="admin@ejemplo.com"
                          className="mt-1.5 w-full rounded-2xl border border-[#DCE8EB] bg-white px-3.5 py-2.5 text-xs text-[#071A21] placeholder:text-[#8CA0AA] outline-none transition-all focus:border-[#0BB59B] focus:ring-2 focus:ring-[#0BB59B]/20"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="nav-admin-password"
                          className="block text-xs font-semibold text-[#071A21]"
                        >
                          Contraseña
                        </label>
                        <input
                          id="nav-admin-password"
                          type="password"
                          required
                          autoComplete="current-password"
                          value={adminPassword}
                          onChange={(e) => setAdminPassword(e.target.value)}
                          placeholder="Ingresa tu contraseña"
                          className="mt-1.5 w-full rounded-2xl border border-[#DCE8EB] bg-white px-3.5 py-2.5 text-xs text-[#071A21] placeholder:text-[#8CA0AA] outline-none transition-all focus:border-[#0BB59B] focus:ring-2 focus:ring-[#0BB59B]/20"
                        />
                      </div>

                      {adminError && (
                        <p role="alert" className="text-xs text-[#BE123C]">
                          {adminError}
                        </p>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-2">
                        <Link
                          href="/admin"
                          onClick={() => setAdminOpen(false)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#48636E] hover:text-[#0BB59B]"
                        >
                          <span>Ir al portal</span>
                          <ArrowRight className="h-3 w-3" strokeWidth={2} />
                        </Link>
                        <button
                          type="submit"
                          disabled={adminLoading}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#0BB59B] px-5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#099B84] disabled:opacity-60"
                        >
                          {adminLoading && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          <span>Entrar</span>
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            )}

            <span
              className="h-4 w-px bg-[#E2ECEF]"
              aria-hidden="true"
            />

            <div className="relative" ref={popoverRef}>
              <button
                type="button"
                aria-label={statusTone.label}
                title={statusTone.label}
                aria-expanded={popoverOpen}
                aria-haspopup="dialog"
                onClick={() => {
                  setAdminOpen(false);
                  const next = !popoverOpen;
                  setPopoverOpen(next);
                  if (next && !healthState) {
                    void refreshHealth();
                  }
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0BB59B]"
              >
                <span
                  className={`h-3 w-3 rounded-full ring-4 ${statusTone.dot}`}
                  aria-hidden="true"
                />
              </button>

              {popoverOpen && (
                <div
                  role="dialog"
                  aria-label="Estado técnico del motor clínico"
                  className="absolute right-0 z-50 mt-2.5 w-80 rounded-3xl bg-white p-5 shadow-[0_24px_60px_-14px_rgba(7,26,33,0.22)] ring-1 ring-[#DCE8EB]"
                >
                  <div className="flex items-center justify-between gap-2 pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E8FAF7] text-[#0BB59B]">
                        <Activity className="h-4 w-4" strokeWidth={1.85} />
                      </span>
                      <span className="font-display text-sm font-bold text-[#071A21]">
                        Diagnóstico de servicios
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPopoverOpen(false)}
                      aria-label="Cerrar panel de estado"
                      className="rounded-full p-1.5 text-[#556C77] transition-colors hover:bg-[#F3F8F9] hover:text-[#071A21]"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  </div>

                  {healthState?.ok && healthState.data ? (
                    <dl className="mt-1 grid grid-cols-2 gap-2.5 text-xs">
                      <div className="rounded-2xl border border-[#DCE8EB] bg-[#FAFCFC] p-3">
                        <dt className="text-[11px] text-[#556C77]">API</dt>
                        <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[#071A21]">
                          {healthState.data.status}
                        </dd>
                      </div>
                      <div className="rounded-2xl border border-[#DCE8EB] bg-[#FAFCFC] p-3">
                        <dt className="text-[11px] text-[#556C77]">
                          PostgreSQL
                        </dt>
                        <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[#071A21]">
                          {healthState.data.database}
                        </dd>
                      </div>
                      <div className="rounded-2xl border border-[#DCE8EB] bg-[#FAFCFC] p-3">
                        <dt className="text-[11px] text-[#556C77]">Alembic</dt>
                        <dd className="mt-0.5 truncate font-mono text-[11px] font-semibold tabular-nums text-[#071A21]">
                          {healthState.data.alembic_revision ?? "sin_tabla"}
                        </dd>
                      </div>
                      <div className="rounded-2xl border border-[#DCE8EB] bg-[#FAFCFC] p-3">
                        <dt className="text-[11px] text-[#556C77]">
                          SWI-Prolog
                        </dt>
                        <dd className="mt-0.5 truncate font-mono text-[11px] font-semibold tabular-nums text-[#071A21]">
                          {healthState.data.prolog}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <div className="mt-1 rounded-2xl border border-[#BE123C]/20 bg-[#FFF1F2] p-3.5 text-xs text-[#9F1239]">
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

                  <div className="mt-4 flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-[#556C77]">
                      Verificación en vivo
                    </span>
                    <button
                      type="button"
                      onClick={() => void refreshHealth()}
                      disabled={loadingHealth}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE8EB] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#071A21] transition-colors hover:bg-[#F3F8F9] disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${loadingHealth ? "animate-spin" : ""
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

      <main
        className={
          fullWidthMain || !isAdminRoute
            ? "w-full flex-1"
            : "mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8"
        }
      >
        {children}
      </main>

      <footer className="border-t border-[#E6EEF0] bg-white/80 py-3.5">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 text-xs text-[#48636E] sm:px-6 lg:px-10">
          <span className="flex items-center gap-2 font-medium text-[#071A21]">
            <img
              src="/images/logo_negro.png"
              alt="Logic Detective"
              className="h-4 w-4 object-contain"
            />
            <span className="font-display font-semibold">Logic Detective</span>
          </span>
          <span>
            Sistema experto académico. No sustituye criterio médico real.
          </span>
        </div>
      </footer>
    </div>
  );
}
