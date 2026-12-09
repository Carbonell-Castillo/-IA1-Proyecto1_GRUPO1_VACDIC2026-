"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

interface AppShellProps {
  children: ReactNode;
  activeSessionId?: string | null;
}

const NAV_ITEMS = [
  { href: "/", label: "Inicio / Casos", requiresSession: false },
  { href: "/consulta", label: "Consulta Activa", requiresSession: true },
  { href: "/historial", label: "Historial", requiresSession: false },
  { href: "/multicaso", label: "Multicaso", requiresSession: false },
] as const;

export function AppShell({ children, activeSessionId = null }: AppShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <p className="text-base font-semibold tracking-tight text-slate-900">
              Logic Detective · Diagnóstico y Farmacia
            </p>
            <p className="text-xs text-slate-600">
              Sistema experto académico. No sustituye criterio médico real.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
              Modo activo: Médico Investigador
            </span>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[220px_1fr]">
        <aside aria-label="Navegación principal" className="space-y-4">
          <nav className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Investigación
            </p>
            <ul className="space-y-1 text-sm">
              {NAV_ITEMS.map((item) => {
                if (item.requiresSession && !activeSessionId) {
                  return (
                    <li key={item.href}>
                      <span
                        aria-disabled="true"
                        title="Inicia o reanuda un caso para habilitar la consulta"
                        className="block cursor-not-allowed rounded-md px-3 py-2 text-slate-400"
                      >
                        {item.label}
                      </span>
                    </li>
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
                  <li key={item.href}>
                    <Link
                      href={targetHref}
                      className={`block rounded-md px-3 py-2 font-medium transition-colors ${
                        isActive
                          ? "bg-slate-900 text-white"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600">
            <p className="font-medium text-slate-800">Alcance académico</p>
            <p className="mt-1 leading-relaxed">
              Las inferencias clínicas y farmacéuticas se evalúan exclusivamente
              en SWI-Prolog sobre evidencias reveladas.
            </p>
          </div>
        </aside>

        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
