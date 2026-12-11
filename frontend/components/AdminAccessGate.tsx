"use client";

import { useState, type FormEvent } from "react";
import { ShieldAlert } from "lucide-react";
import { createAdminSessionFromClient } from "@/lib/backend";

interface AdminAccessGateProps {
  onAuthenticated: () => void | Promise<void>;
}

export function AdminAccessGate({ onAuthenticated }: AdminAccessGateProps) {
  const [credential, setCredential] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authenticating, setAuthenticating] = useState(false);

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthenticating(true);
    setAuthError(null);
    const result = await createAdminSessionFromClient(credential);
    setAuthenticating(false);
    if (!result.ok) {
      setAuthError(
        result.error ?? "No fue posible validar el acceso administrativo."
      );
      return;
    }
    setCredential("");
    await onAuthenticated();
  }

  return (
    <section className="mx-auto w-full max-w-md rounded-2xl border border-[#DCE5E9] bg-white p-6 shadow-sm">
      <div className="flex items-center gap-2 text-[#104B5A]">
        <ShieldAlert className="h-4 w-4" strokeWidth={1.75} />
        <h2 className="text-sm font-semibold">Acceso administrativo</h2>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-[#647985]">
        Ingresa la credencial compartida del equipo. Se valida en el servidor y
        no se guarda en el navegador.
      </p>
      <form className="mt-5 space-y-3" onSubmit={handleSignIn}>
        <label
          className="block text-xs font-medium text-[#29434F]"
          htmlFor="admin-credential"
        >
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
          <p role="alert" className="text-xs text-[#BE123C]">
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
  );
}
