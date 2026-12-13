"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, ArrowRight, Loader2, Play } from "lucide-react";
import { createSessionFromClient, type CaseDifficulty } from "@/lib/backend";

interface StartCaseSessionButtonProps {
  caseId: string;
  difficulty: CaseDifficulty;
  label?: string;
}

export function StartCaseSessionButton({
  caseId,
  difficulty,
  label = "Iniciar consulta clínica",
}: StartCaseSessionButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleStart() {
    setLoading(true);
    setError(null);
    const result = await createSessionFromClient({
      case_id: caseId,
      difficulty,
    });
    if (!result.ok || !result.data) {
      setLoading(false);
      setError(result.error ?? "No se pudo iniciar la sesión.");
      return;
    }
    router.push(`/consulta/${encodeURIComponent(result.data.id)}`);
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={loading}
        onClick={() => void handleStart()}
        className="inline-flex items-center gap-2.5 rounded-full bg-[#0BB59B] py-2.5 pl-5 pr-3 text-xs font-semibold text-white shadow-md shadow-[#0BB59B]/20 transition-colors hover:bg-[#099B84] disabled:cursor-wait disabled:opacity-70"
      >
        {loading ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
            <span>Iniciando sesión...</span>
          </>
        ) : (
          <>
            <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{label}</span>
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15">
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
            </span>
          </>
        )}
      </button>

      {error && (
        <p className="flex items-center gap-1.5 text-xs text-[#BE123C]">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
