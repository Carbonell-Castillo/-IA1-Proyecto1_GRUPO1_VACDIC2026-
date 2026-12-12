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
      window.location.assign("/admin");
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
        className="inline-flex items-center gap-2 rounded-lg border border-[#DCE5E9] bg-white px-3 py-2 text-xs font-semibold text-[#29434F] hover:bg-[#F3F6F7] disabled:opacity-60"
      >
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        {busy ? "Cerrando…" : "Cerrar sesión"}
      </button>
    </div>
  );
}
