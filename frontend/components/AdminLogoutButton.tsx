"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { endAdminSessionFromClient } from "@/lib/backend";

export function AdminLogoutButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    setBusy(true);
    setError(null);
    try {
      await endAdminSessionFromClient();
      window.location.assign("/");
    } catch {
      setError("No se pudo cerrar la sesión. Intenta nuevamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {error && <span role="alert" className="text-xs text-rose-700">{error}</span>}
      <button
        type="button"
        onClick={() => void signOut()}
        disabled={busy}
        className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE8EB] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#071A21] transition-colors hover:border-[#BE123C]/40 hover:bg-[#FFF1F2] hover:text-[#BE123C] disabled:opacity-60"
      >
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.85} />
        <span>{busy ? "Cerrando…" : "Cerrar sesión"}</span>
      </button>
    </div>
  );
}
