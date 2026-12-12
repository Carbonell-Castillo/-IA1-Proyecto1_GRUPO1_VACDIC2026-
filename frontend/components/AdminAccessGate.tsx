"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { createAdminSessionFromClient } from "@/lib/backend";

interface AdminAccessGateProps {
  onAuthenticated?: () => void | Promise<void>;
}

export function AdminAccessGate({ onAuthenticated }: AdminAccessGateProps) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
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
    <section className="mx-auto w-full max-w-md rounded-2xl border border-[#DCE5E9] bg-white p-6 shadow-sm">
      <div className="flex items-center gap-2 text-[#104B5A]">
        <ShieldAlert className="h-4 w-4" strokeWidth={1.75} />
        <h2 className="text-sm font-semibold">Acceso administrativo</h2>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-[#647985]">
        Ingresa la cuenta administrativa de demostración. La sesión se valida
        en el servidor; la contraseña no se almacena en el navegador.
      </p>
      <form className="mt-5 space-y-3" onSubmit={handleSignIn}>
        <label
          className="block text-xs font-medium text-[#29434F]"
          htmlFor="admin-username"
        >
          Usuario
        </label>
        <input
          id="admin-username"
          type="email"
          autoComplete="username"
          required
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          className="w-full rounded-lg border border-[#C8D7DD] px-3 py-2.5 text-sm outline-none focus:border-[#398397] focus:ring-2 focus:ring-[#D7EEF2]"
        />
        <label
          className="block text-xs font-medium text-[#29434F]"
          htmlFor="admin-password"
        >
          Contraseña
        </label>
        <input
          id="admin-password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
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
