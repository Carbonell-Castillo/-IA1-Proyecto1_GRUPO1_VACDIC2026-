"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Cpu,
  Database,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { createAdminSessionFromClient } from "@/lib/backend";

interface AdminAccessGateProps {
  onAuthenticated?: () => void | Promise<void>;
}

export function AdminAccessGate({ onAuthenticated }: AdminAccessGateProps) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authenticating, setAuthenticating] = useState(false);

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthenticating(true);
    setAuthError(null);
    const result = await createAdminSessionFromClient(username, password);
    setAuthenticating(false);
    if (!result.ok) {
      setAuthError(
        result.error ?? "No fue posible validar el acceso administrativo."
      );
      return;
    }
    setPassword("");
    if (onAuthenticated) {
      await onAuthenticated();
    } else {
      router.refresh();
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid min-h-screen w-full overflow-y-auto bg-white lg:grid-cols-2">
      {/* Columna izquierda: fotografía clínica limpia con degradado inferior, logo y lema */}
      <div className="relative hidden min-h-screen overflow-hidden bg-[#071A21] lg:flex lg:flex-col lg:justify-end">
        <img
          src="/images/login_admin.jpeg"
          alt="Profesional médica sosteniendo estetoscopio clínico"
          className="absolute inset-0 h-full w-full object-cover object-top"
        />

        {/* Degradado suave únicamente en la parte inferior para lectura nítida */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-[#071A21] via-[#0BB59B]/80 via-40% to-transparent"
        />

        <div className="relative z-10 max-w-xl p-12 text-white xl:p-16">
          <div className="flex items-center gap-3">
            <img
              src="/images/logo_blanco.png"
              alt="Logic Detective"
              className="h-10 w-10 object-contain"
            />
            <span className="font-display text-lg font-bold tracking-[0.08em] text-white uppercase">
              Logic Detective
            </span>
          </div>

          <p className="mt-5 font-display text-2xl font-semibold leading-snug text-white">
            Control clínico y farmacológico en un clic: tus expedientes, tus
            reglas, tu motor lógico.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-4 text-xs font-medium text-[#E6FAF6]">
            <span className="inline-flex items-center gap-1.5">
              <Cpu className="h-4 w-4 text-[#14D3B4]" strokeWidth={1.9} />
              <span>SWI-Prolog 9</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Database className="h-4 w-4 text-[#14D3B4]" strokeWidth={1.9} />
              <span>Catálogo DailyMed</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck
                className="h-4 w-4 text-[#14D3B4]"
                strokeWidth={1.9}
              />
              <span>Sesión verificada</span>
            </span>
          </div>
        </div>
      </div>

      {/* Columna derecha: formulario limpio estilo editorial sobre fondo blanco */}
      <div className="flex min-h-screen flex-col justify-center bg-white px-6 py-10 sm:px-12 lg:px-16 xl:px-24">
        <div className="mx-auto w-full max-w-[390px]">
          <img
            src="/images/logo.png"
            alt="Logic Detective"
            className="h-11 w-11 object-contain"
          />

          <h2 className="mt-6 font-display text-2xl font-bold tracking-tight text-[#071A21] sm:text-[26px]">
            Acceso administrativo
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#5C747E]">
            Inicia sesión para gestionar expedientes, medicamentos y reglas en
            SWI-Prolog.
          </p>

          <form className="mt-7 space-y-4" onSubmit={handleSignIn}>
            <div>
              <label
                className="block text-xs font-semibold text-[#071A21]"
                htmlFor="admin-username"
              >
                Usuario
              </label>
              <input
                id="admin-username"
                type="email"
                autoComplete="username"
                required
                placeholder="Ingresa tu correo administrativo"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#DCE8EB] bg-white px-3.5 py-2.5 text-sm text-[#071A21] placeholder:text-[#9AB0B9] outline-none transition-all focus:border-[#0BB59B] focus:ring-2 focus:ring-[#0BB59B]/20"
              />
            </div>

            <div>
              <label
                className="block text-xs font-semibold text-[#071A21]"
                htmlFor="admin-password"
              >
                Contraseña
              </label>
              <div className="relative mt-1.5">
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  placeholder="Ingresa tu contraseña"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full rounded-xl border border-[#DCE8EB] bg-white py-2.5 pl-3.5 pr-10 text-sm text-[#071A21] placeholder:text-[#9AB0B9] outline-none transition-all focus:border-[#0BB59B] focus:ring-2 focus:ring-[#0BB59B]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7A929C] transition-colors hover:text-[#071A21]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </button>
              </div>
            </div>

            {authError && (
              <p
                role="alert"
                className="rounded-xl bg-[#FFF1F2] px-3.5 py-2.5 text-xs font-medium text-[#BE123C]"
              >
                {authError}
              </p>
            )}

            <div className="space-y-3 pt-2">
              <button
                type="submit"
                disabled={authenticating}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0BB59B] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#099B84] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {authenticating && (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
                )}
                <span>{authenticating ? "Validando…" : "Ingresar"}</span>
              </button>

              <Link
                href="/"
                className="flex w-full items-center justify-center gap-2 rounded-full border border-[#DCE8EB] bg-white px-5 py-2.5 text-xs font-semibold text-[#071A21] transition-colors hover:border-[#0BB59B]/60 hover:bg-[#F4FAF9]"
              >
                <ArrowLeft
                  className="h-3.5 w-3.5 text-[#0BB59B]"
                  strokeWidth={2}
                />
                <span>Volver al inicio</span>
              </Link>
            </div>
          </form>

          <div className="mt-8 space-y-3 border-t border-[#EDF3F5] pt-5 text-xs text-[#5C747E]">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[#0BB59B]"
                strokeWidth={1.85}
              />
              <p className="leading-relaxed">
                Autenticación validada en servidor con cookie firmada; el portal
                público de investigación no requiere credenciales.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <Database
                className="mt-0.5 h-4 w-4 shrink-0 text-[#0BB59B]"
                strokeWidth={1.85}
              />
              <p className="leading-relaxed">
                Cada actualización de casos o fármacos sincroniza PostgreSQL y
                recarga dinámicamente los hechos en SWI-Prolog.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
