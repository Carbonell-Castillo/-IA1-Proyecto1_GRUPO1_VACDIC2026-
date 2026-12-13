"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertCircle, ArrowRight, Clock, Loader2, Lock, X } from "lucide-react";
import {
  createSessionFromClient,
  type CaseDifficulty,
  type CaseListItem,
} from "@/lib/backend";

export const DIFFICULTY_OPTIONS: Array<{
  value: CaseDifficulty;
  label: string;
  hintsTag: string;
  summary: string;
}> = [
  {
    value: "facil",
    label: "Fácil",
    hintsTag: "5 pistas",
    summary: "Hasta 5 pistas progresivas disponibles",
  },
  {
    value: "normal",
    label: "Normal",
    hintsTag: "3 pistas",
    summary: "Hasta 3 pistas progresivas disponibles",
  },
  {
    value: "dificil",
    label: "Difícil",
    hintsTag: "1 pista",
    summary: "1 pista disponible · mayor exigencia diagnóstica",
  },
];

export function mapSuggestedDifficulty(raw: string): CaseDifficulty {
  if (raw === "dificil") return "dificil";
  if (raw === "normal" || raw === "intermedio") return "normal";
  return "facil";
}

interface SessionStartModalProps {
  caseItem: CaseListItem | null;
  onClose: () => void;
  onSelectCase?: (caseItem: CaseListItem, difficulty: CaseDifficulty) => void;
}

export function SessionStartModal({
  caseItem,
  onClose,
  onSelectCase,
}: SessionStartModalProps) {
  const router = useRouter();
  const [selectedDifficulty, setSelectedDifficulty] =
    useState<CaseDifficulty>("normal");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (caseItem) {
      setSelectedDifficulty(mapSuggestedDifficulty(caseItem.dificultad_sugerida));
      setSubmitError(null);
      setSubmitting(false);
    }
  }, [caseItem]);

  if (!caseItem) {
    return null;
  }

  async function handleConfirmStart() {
    if (!caseItem) return;
    setSubmitting(true);
    setSubmitError(null);

    if (onSelectCase) {
      onSelectCase(caseItem, selectedDifficulty);
    }

    const result = await createSessionFromClient({
      case_id: caseItem.id,
      difficulty: selectedDifficulty,
    });

    if (!result.ok || !result.data) {
      setSubmitting(false);
      setSubmitError(
        result.error ?? "No se pudo abrir la sesión de consulta clínica."
      );
      return;
    }

    onClose();
    router.push(`/consulta/${encodeURIComponent(result.data.id)}`);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-session-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#071A21]/50 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-3xl bg-white p-7 shadow-[0_28px_70px_-16px_rgba(7,26,33,0.35)]">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E8FAF7] text-[#0BB59B]">
              <Clock className="h-5 w-5" strokeWidth={1.85} />
            </span>
            <div>
              <h2
                id="modal-session-title"
                className="font-display text-lg font-bold text-[#071A21]"
              >
                Configurar e Iniciar Sesión
              </h2>
              <p className="mt-0.5 text-xs text-[#48636E]">
                {caseItem.titulo} ({caseItem.id})
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Cerrar modal"
            className="rounded-full p-1.5 text-[#48636E] transition-colors hover:bg-[#F2F8F9] hover:text-[#071A21] disabled:opacity-50"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <fieldset className="mt-6 space-y-3" disabled={submitting}>
          <legend className="text-xs font-semibold text-[#071A21]">
            Nivel de dificultad y pistas *
          </legend>
          {DIFFICULTY_OPTIONS.map((opt) => {
            const selected = selectedDifficulty === opt.value;
            return (
              <label
                key={opt.value}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs transition-all ${
                  selected
                    ? "border-[#0BB59B] bg-[#F5FCFA] ring-1 ring-[#0BB59B]"
                    : "border-[#DCE8EB] bg-white hover:border-[#B6D6D3]"
                }`}
              >
                <span className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="difficulty"
                    value={opt.value}
                    checked={selected}
                    onChange={() => setSelectedDifficulty(opt.value)}
                    className="h-4 w-4 accent-[#0BB59B]"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-[#071A21]">
                      {opt.label}
                    </span>
                    <span className="block text-[11px] text-[#48636E]">
                      {opt.summary}
                    </span>
                  </span>
                </span>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    opt.value === "dificil"
                      ? "bg-[#FFF1F2] text-[#BE123C]"
                      : "bg-[#EFF7F6] text-[#0B6B5F]"
                  }`}
                >
                  {opt.hintsTag}
                </span>
              </label>
            );
          })}
        </fieldset>

        <p className="mt-4 flex items-center gap-2 text-[11px] text-[#48636E]">
          <Lock className="h-3.5 w-3.5 shrink-0 text-[#0BB59B]" strokeWidth={1.8} />
          <span>
            Temporizador persistente y bitácora aislada por sesión.
          </span>
        </p>

        {submitError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-2xl bg-[#FFF1F2] p-3 text-xs text-[#9F1239]"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={1.75}
            />
            <span>{submitError}</span>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-full border border-[#DCE8EB] bg-white px-5 py-2.5 text-xs font-semibold text-[#38535E] transition-colors hover:bg-[#F2F7F8] disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleConfirmStart()}
            className="inline-flex items-center gap-2 rounded-full bg-[#0BB59B] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#099B84] disabled:cursor-wait disabled:opacity-70"
          >
            {submitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
                <span>Abriendo sesión...</span>
              </>
            ) : (
              <>
                <span>Iniciar Sesión</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
