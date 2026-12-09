import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Shield, ShieldAlert, Stethoscope } from "lucide-react";

export default function LandingLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F5F7F8] text-[#0E2630]">
      <header className="sticky top-0 z-30 border-b border-[#E2E8EC]/80 bg-[#F5F7F8]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0E2630] text-white">
              <Stethoscope className="h-4.5 w-4.5" strokeWidth={1.75} />
            </span>
            <div className="leading-tight">
              <p className="text-sm font-semibold tracking-tight text-[#0E2630] sm:text-base">
                Logic Detective
              </p>
              <p className="text-[11px] text-[#556C77]">
                Diagnóstico y Farmacia
              </p>
            </div>
          </Link>

          <nav
            aria-label="Secciones de portada"
            className="hidden items-center gap-7 text-xs font-medium text-[#3B525E] md:flex"
          >
            <a
              href="#metodologia"
              className="transition-colors hover:text-[#0E2630]"
            >
              Metodología
            </a>
            <a
              href="#motor-prolog"
              className="transition-colors hover:text-[#0E2630]"
            >
              Motor Prolog
            </a>
            <a
              href="#casos-activos"
              className="transition-colors hover:text-[#0E2630]"
            >
              Casos
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8EC] bg-white px-3.5 py-2 text-xs font-medium text-[#2A424D] transition-colors hover:border-[#104B5A]/40 hover:text-[#0E2630]"
            >
              <Shield className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Administración</span>
            </Link>

            <Link
              href="/casos"
              className="inline-flex items-center gap-2 rounded-full bg-[#0E2630] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#104B5A]"
            >
              <span>Abrir Casos</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>

      <footer className="border-t border-[#E2E8EC] bg-white/80 py-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 text-xs text-[#556C77] sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-medium text-[#0E2630]">
            <ShieldAlert
              className="h-4 w-4 shrink-0 text-[#104B5A]"
              strokeWidth={1.75}
            />
            <span>
              Sistema experto académico. No sustituye criterio médico real.
            </span>
          </div>
          <span>SWI-Prolog 9 · FastAPI · PostgreSQL · Next.js</span>
        </div>
      </footer>
    </div>
  );
}
