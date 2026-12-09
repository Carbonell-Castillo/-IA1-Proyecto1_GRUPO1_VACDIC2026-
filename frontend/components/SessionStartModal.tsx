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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E2630]/55 p-4 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#E2E8EC] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#EDF2F4] pb-4">
          <div>
            <h2
              id="modal-session-title"
              className="text-base font-semibold text-[#0E2630]"
            >
              Configurar e Iniciar Sesión
            </h2>
            <p className="mt-1 text-sm text-[#3B525E]">
              {caseItem.titulo}{" "}
              <span className="rounded-md bg-[#F3F6F7] px-2 py-0.5 font-mono text-xs tabular-nums text-[#556C77]">
                {caseItem.id}
              </span>
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Cerrar modal"
            className="rounded-lg p-1.5 text-[#556C77] hover:bg-[#F3F6F7] hover:text-[#0E2630] disabled:opacity-50"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <fieldset className="mt-4 space-y-2.5" disabled={submitting}>
          <legend className="text-xs font-semibold uppercase tracking-wider text-[#556C77]">
            Nivel de dificultad y pistas
          </legend>
          {DIFFICULTY_OPTIONS.map((opt) => {
            const selected = selectedDifficulty === opt.value;
            return (
              <label
                key={opt.value}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm transition-colors ${
                  selected
                    ? "border-[#104B5A] bg-[#EDF5F7]"
                    : "border-[#E2E8EC] bg-white hover:bg-[#F3F6F7]"
                }`}
              >
                <span className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="difficulty"
                    value={opt.value}
                    checked={selected}
                    onChange={() => setSelectedDifficulty(opt.value)}
                    className="accent-[#104B5A]"
                  />
                  <span>
                    <span className="block font-semibold text-[#0E2630]">
                      {opt.label}{" "}
                      <span
                        className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          opt.value === "dificil"
                            ? "bg-[#FFF1F2] text-[#BE123C]"
                            : "bg-white text-[#3B525E]"
                        }`}
                      >
                        {opt.hintsTag}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-xs text-[#556C77]">
                      {opt.summary}
                    </span>
                  </span>
                </span>
              </label>
            );
          })}
        </fieldset>

        <div className="mt-4 space-y-2 rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-3.5 text-xs text-[#3B525E]">
          <p className="flex items-center gap-2 font-medium text-[#0E2630]">
            <Clock
              className="h-3.5 w-3.5 text-[#104B5A]"
              strokeWidth={1.75}
            />
            <span>
              El temporizador inicia al crear la sesión, sobrevive recargas de
              página y se congela al cerrar el caso.
            </span>
          </p>
          <p className="flex items-center gap-2 text-[#556C77]">
            <Lock
              className="h-3.5 w-3.5 text-[#104B5A]"
              strokeWidth={1.75}
            />
            <span>
              Cada sesión mantiene su propia bitácora e historial aislado.
            </span>
          </p>
        </div>

        {submitError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-[#BE123C]/25 bg-[#FFF1F2] p-3 text-xs text-[#9F1239]"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={1.75}
            />
            <span>{submitError}</span>
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2.5 border-t border-[#EDF2F4] pt-4">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-xl border border-[#E2E8EC] bg-white px-4 py-2 text-xs font-semibold text-[#3B525E] hover:bg-[#F3F6F7] disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleConfirmStart()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#104B5A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B3945] disabled:cursor-wait disabled:opacity-70"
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
