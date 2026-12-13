"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  FileSearch,
  FlaskConical,
  Loader2,
  Lock,
  MessageSquareQuote,
  Plus,
  Save,
  Stethoscope,
  Trash2,
} from "lucide-react";
import { AdminAccessGate } from "@/components/AdminAccessGate";
import {
  createAdminCaseFromClient,
  fetchAdminCaseDetailFromClient,
  updateAdminCaseFromClient,
  type AdminCandidateRecord,
  type AdminCaseDetail,
  type AdminCaseFieldIssue,
  type AdminCaseWritePayload,
  type AdminDifficulty,
  type AdminEvidenceRecord,
  type AdminEvidenceResult,
  type AdminEvidenceType,
  type AdminRiskFactorRecord,
  type AdminRiskValue,
  type AdminStatementRecord,
  type AdminStatementSource,
  type AdminStatementValue,
  type PatientSex,
  type PregnancyStatus,
} from "@/lib/adminCases";

type FormTabKey =
  | "general"
  | "candidates"
  | "sintomas"
  | "signos"
  | "pruebas"
  | "antecedentes"
  | "declaraciones";

interface AdminCaseFormProps {
  mode: "create" | "edit";
  caseId?: string;
  initialSavedBanner?: boolean;
}

type AdminEvidenceFormItem = Omit<AdminEvidenceRecord, "dia_inicio"> & {
  dia_inicio: string;
};

type AdminCaseFormState = Omit<AdminCaseWritePayload, "evidences"> & {
  evidences: AdminEvidenceFormItem[];
};

function parseDiaInicioForPayload(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (Number.isInteger(parsed)) {
    return parsed;
  }
  return trimmed as unknown as number;
}

const RISK_CATEGORIES = [
  "epidemiologico",
  "patologico",
  "farmacologico",
  "alimentario",
  "ambiental",
  "alergico",
  "habitos",
];

function createEmptyFormState(): AdminCaseFormState {
  return {
    case: {
      id: "",
      titulo: "",
      motivo_consulta: "",
      dificultad_sugerida: "intermedio",
      activo: true,
    },
    patient: {
      id: null,
      case_id: null,
      edad_anios: 30,
      peso_kg: 65,
      sexo: "femenino",
      embarazo: "negativo",
      alergias: [],
      enfermedades_cronicas: [],
      medicamentos_actuales: [],
    },
    candidates: [
      {
        id: "",
        nombre: "",
        complicaciones_asociadas: [],
      },
    ],
    evidences: [
      {
        id: "",
        tipo: "sintoma",
        descripcion: "",
        resultado: "positivo",
        valor_medido: null,
        unidad: "no_aplica",
        dia_inicio: "1",
        orden_temporal: 1,
        visible_inicio: false,
        es_alarma: false,
      },
    ],
    risk_factors: [],
    statements: [],
  };
}

function normalizeDetailToForm(detail: AdminCaseDetail): AdminCaseFormState {
  const diffRaw = String(detail.case.dificultad_sugerida).toLowerCase();
  const normalizedDiff: AdminDifficulty =
    diffRaw === "facil" || diffRaw === "basico"
      ? "basico"
      : diffRaw === "dificil"
        ? "dificil"
        : "intermedio";

  return {
    case: {
      id: detail.case.id,
      titulo: detail.case.titulo,
      motivo_consulta: detail.case.motivo_consulta,
      dificultad_sugerida: normalizedDiff,
      activo: detail.case.activo,
    },
    patient: {
      id: detail.patient.id ?? null,
      case_id: detail.patient.case_id ?? detail.case.id,
      edad_anios: Number(detail.patient.edad_anios),
      peso_kg: Number(detail.patient.peso_kg),
      sexo: detail.patient.sexo === "masculino" ? "masculino" : "femenino",
      embarazo: detail.patient.embarazo,
      alergias: detail.patient.alergias ?? [],
      enfermedades_cronicas: detail.patient.enfermedades_cronicas ?? [],
      medicamentos_actuales: detail.patient.medicamentos_actuales ?? [],
    },
    candidates: detail.candidates.map((cand) => ({
      id: cand.id,
      nombre: cand.nombre,
      complicaciones_asociadas: [...(cand.complicaciones_asociadas ?? [])],
    })),
    evidences: detail.evidences.map((ev) => ({
      id: ev.id,
      tipo: ev.tipo,
      descripcion: ev.descripcion,
      resultado: ev.resultado,
      valor_medido: ev.valor_medido ?? null,
      unidad: ev.unidad ?? "no_aplica",
      dia_inicio:
        ev.dia_inicio === null || ev.dia_inicio === undefined
          ? ""
          : String(ev.dia_inicio),
      orden_temporal: ev.orden_temporal ?? 1,
      visible_inicio: Boolean(ev.visible_inicio),
      es_alarma: Boolean(ev.es_alarma),
    })),
    risk_factors: detail.risk_factors.map((rf) => ({
      id: rf.id,
      categoria: rf.categoria,
      descripcion: rf.descripcion,
      valor: rf.valor,
      visible_inicio: Boolean(rf.visible_inicio),
    })),
    statements: detail.statements.map((st) => ({
      id: st.id,
      fuente: st.fuente,
      texto: st.texto,
      momento_temporal: st.momento_temporal ?? null,
      ref_concepto: st.ref_concepto,
      valor_declarado: st.valor_declarado,
      visible_inicio: Boolean(st.visible_inicio),
    })),
  };
}

function getTabForField(
  field: string,
  evidences: Array<Pick<AdminEvidenceRecord, "tipo">>
): FormTabKey {
  if (field.startsWith("candidates")) return "candidates";
  if (field.startsWith("risk_factors")) return "antecedentes";
  if (field.startsWith("statements")) return "declaraciones";
  if (field.startsWith("evidences.")) {
    const parts = field.split(".");
    const idx = Number(parts[1]);
    if (Number.isInteger(idx) && evidences[idx]) {
      const tipo = evidences[idx].tipo;
      if (tipo === "sintoma") return "sintomas";
      if (tipo === "signo") return "signos";
      if (tipo === "prueba") return "pruebas";
    }
    return "sintomas";
  }
  if (field === "evidences") return "sintomas";
  return "general";
}

function inputBorderClass(hasError: boolean): string {
  return hasError
    ? "border-[#BE123C] bg-[#FFF1F2]/40 focus:border-[#BE123C] focus:ring-[#BE123C]/15"
    : "border-[#C8D7DD] bg-white focus:border-[#104B5A] focus:ring-[#D7EEF2]";
}

export function AdminCaseForm({
  mode,
  caseId,
  initialSavedBanner = false,
}: AdminCaseFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<AdminCaseFormState>(createEmptyFormState);
  const [activeTab, setActiveTab] = useState<FormTabKey>("general");
  const [loading, setLoading] = useState(mode === "edit");
  const [needsAuth, setNeedsAuth] = useState(false);
  const [sessionExpiredOnSubmit, setSessionExpiredOnSubmit] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const isSubmittingRef = useRef(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitRetryable, setSubmitRetryable] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorsList, setErrorsList] = useState<AdminCaseFieldIssue[]>([]);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(
    initialSavedBanner
      ? "Expediente clínico creado y persistido en PostgreSQL."
      : null
  );

  const [persistedCandidateIds, setPersistedCandidateIds] = useState<Set<string>>(
    () => new Set()
  );
  const [persistedEvidenceIds, setPersistedEvidenceIds] = useState<Set<string>>(
    () => new Set()
  );
  const [persistedRiskIds, setPersistedRiskIds] = useState<Set<string>>(
    () => new Set()
  );
  const [persistedStatementIds, setPersistedStatementIds] = useState<Set<string>>(
    () => new Set()
  );
  const [referencedCandidateIds, setReferencedCandidateIds] = useState<Set<string>>(
    () => new Set()
  );
  const [referencedTargetIds, setReferencedTargetIds] = useState<Set<string>>(
    () => new Set()
  );
  const [sessionsCount, setSessionsCount] = useState(0);

  const hydrateFromDetail = useCallback((detail: AdminCaseDetail) => {
    setForm(normalizeDetailToForm(detail));
    setPersistedCandidateIds(new Set(detail.candidates.map((c) => c.id)));
    setPersistedEvidenceIds(new Set(detail.evidences.map((e) => e.id)));
    setPersistedRiskIds(new Set(detail.risk_factors.map((r) => r.id)));
    setPersistedStatementIds(new Set(detail.statements.map((s) => s.id)));
    setReferencedCandidateIds(new Set(detail.referenced_candidate_ids ?? []));
    setReferencedTargetIds(new Set(detail.referenced_target_ids ?? []));
    setSessionsCount(detail.sessions_count ?? 0);
  }, []);

  const loadExistingCase = useCallback(async () => {
    if (mode !== "edit" || !caseId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    const result = await fetchAdminCaseDetailFromClient(caseId);
    if (result.ok && result.data) {
      hydrateFromDetail(result.data);
      setNeedsAuth(false);
    } else if (result.status === 401) {
      setNeedsAuth(true);
    } else {
      setLoadError(
        result.error ?? "No se pudo cargar el expediente clínico para editar."
      );
    }
    setLoading(false);
  }, [caseId, hydrateFromDetail, mode]);

  useEffect(() => {
    if (mode === "edit") {
      void loadExistingCase();
    }
  }, [loadExistingCase, mode]);

  function clearFieldError(field: string) {
    if (!fieldErrors[field]) return;
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function focusFieldError(field: string) {
    const targetTab = getTabForField(field, form.evidences);
    setActiveTab(targetTab);
    requestAnimationFrame(() => {
      const el = document.getElementById(`field-${field}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus();
      }
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || isSubmittingRef.current) return;

    isSubmittingRef.current = true;
    setSaving(true);
    setSubmitError(null);
    setSubmitRetryable(false);
    setSaveSuccess(null);
    setFieldErrors({});
    setErrorsList([]);

    try {
      const payloadToSend: AdminCaseWritePayload = {
        ...form,
        case: {
          ...form.case,
          id: form.case.id.trim(),
          titulo: form.case.titulo.trim(),
          motivo_consulta: form.case.motivo_consulta.trim(),
        },
        evidences: form.evidences.map((ev) => ({
          ...ev,
          dia_inicio: parseDiaInicioForPayload(ev.dia_inicio),
        })),
        patient: {
          ...form.patient,
          case_id:
            mode === "edit"
              ? form.case.id.trim()
              : form.patient.case_id || form.case.id.trim() || null,
          edad_anios: Number(form.patient.edad_anios),
          peso_kg: Number(form.patient.peso_kg),
          alergias: form.patient.alergias.filter((item) => String(item.id ?? "").trim()),
          enfermedades_cronicas: form.patient.enfermedades_cronicas.filter((item) =>
            String(item.id ?? "").trim()
          ),
          medicamentos_actuales: form.patient.medicamentos_actuales.filter((item) =>
            String(item.id ?? "").trim()
          ),
        },
      };

      const result =
        mode === "create"
          ? await createAdminCaseFromClient(payloadToSend)
          : await updateAdminCaseFromClient(caseId ?? form.case.id, payloadToSend);

      if (result.status === 401) {
        setSessionExpiredOnSubmit(true);
        setSubmitError(
          "Tu sesión administrativa expiró. Inicia sesión nuevamente para guardar sin perder los datos cargados."
        );
        setNeedsAuth(true);
        return;
      }

      if (!result.ok || !result.data) {
        setSubmitError(
          result.error ?? "No se pudo guardar el expediente clínico."
        );
        setSubmitRetryable(Boolean(result.retryable || result.status === 503));
        setFieldErrors(result.fieldErrors);
        setErrorsList(result.errorsList);
        if (result.errorsList.length > 0) {
          setActiveTab(getTabForField(result.errorsList[0].field, form.evidences));
        }
        return;
      }

      setSubmitRetryable(false);
      setSessionExpiredOnSubmit(false);
      hydrateFromDetail(result.data);
      if (mode === "create") {
        router.push(
          `/admin/casos/${encodeURIComponent(result.data.case.id)}/editar?saved=1`
        );
        return;
      }
      setSaveSuccess(
        "Cambios guardados en PostgreSQL conservando los identificadores del expediente."
      );
    } finally {
      isSubmittingRef.current = false;
      setSaving(false);
    }
  }

  const sintomaEntries = form.evidences
    .map((ev, idx) => ({ ev, idx }))
    .filter(({ ev }) => ev.tipo === "sintoma");
  const signoEntries = form.evidences
    .map((ev, idx) => ({ ev, idx }))
    .filter(({ ev }) => ev.tipo === "signo");
  const pruebaEntries = form.evidences
    .map((ev, idx) => ({ ev, idx }))
    .filter(({ ev }) => ev.tipo === "prueba");

  const tabErrorCounts: Record<FormTabKey, number> = {
    general: 0,
    candidates: 0,
    sintomas: 0,
    signos: 0,
    pruebas: 0,
    antecedentes: 0,
    declaraciones: 0,
  };
  for (const field of Object.keys(fieldErrors)) {
    tabErrorCounts[getTabForField(field, form.evidences)] += 1;
  }

  function addEvidenceOfType(tipo: AdminEvidenceType) {
    const nextOrder =
      form.evidences.reduce((acc, item) => Math.max(acc, item.orden_temporal), 0) +
      1;
    setForm((prev) => ({
      ...prev,
      evidences: [
        ...prev.evidences,
        {
          id: "",
          tipo,
          descripcion: "",
          resultado: "positivo",
          valor_medido: null,
          unidad: "no_aplica",
          dia_inicio: "1",
          orden_temporal: nextOrder,
          visible_inicio: false,
          es_alarma: false,
        },
      ],
    }));
  }

  function updateEvidenceAt(
    idx: number,
    patch: Partial<AdminEvidenceFormItem>
  ) {
    setForm((prev) => {
      const next = [...prev.evidences];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, evidences: next };
    });
  }

  function removeEvidenceAt(idx: number) {
    setForm((prev) => ({
      ...prev,
      evidences: prev.evidences.filter((_, index) => index !== idx),
    }));
  }

  function renderEvidenceSection(
    tipo: AdminEvidenceType,
    sectionTitle: string,
    entries: Array<{ ev: AdminEvidenceFormItem; idx: number }>,
    emptyLabel: string
  ) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0E2630]">
              {sectionTitle}
            </h2>
            <p className="text-xs text-[#556C77]">
              Identificador en formato átomo seguro (
              <code className="font-mono text-[#0E2630]">^[a-z][a-z0-9_]*$</code>),
              resultado clínico, cronología y marcador de alarma.
            </p>
          </div>
          <button
            type="button"
            onClick={() => addEvidenceOfType(tipo)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#104B5A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B3945]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Agregar {tipo}</span>
          </button>
        </div>

        {fieldErrors.evidences && (
          <p role="alert" className="text-xs font-medium text-[#BE123C]">
            {fieldErrors.evidences}
          </p>
        )}

        {entries.length === 0 ? (
          <p className="rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-6 text-center text-xs text-[#556C77]">
            {emptyLabel}
          </p>
        ) : (
          <div className="space-y-4">
            {entries.map(({ ev, idx }) => {
              const isPersisted = mode === "edit" && persistedEvidenceIds.has(ev.id);
              const isReferenced = referencedTargetIds.has(ev.id);
              const idErr = fieldErrors[`evidences.${idx}.id`];
              const resErr = fieldErrors[`evidences.${idx}.resultado`];
              const descErr = fieldErrors[`evidences.${idx}.descripcion`];
              const diaErr = fieldErrors[`evidences.${idx}.dia_inicio`];
              const ordErr = fieldErrors[`evidences.${idx}.orden_temporal`];

              return (
                <article
                  key={`${tipo}-${idx}`}
                  className="rounded-xl border border-[#DCE5E9] bg-[#F8FAFB] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[#0E2630] px-2 py-0.5 font-mono text-[11px] text-white">
                        #{idx + 1} · {tipo}
                      </span>
                      {isPersisted && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#DCE5E9] bg-white px-2.5 py-0.5 text-[11px] text-[#556C77]">
                          <Lock className="h-3 w-3" strokeWidth={1.75} />
                          <span>ID conservado</span>
                        </span>
                      )}
                      {isReferenced && (
                        <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-900">
                          En uso en sesiones
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isReferenced || form.evidences.length <= 1}
                      title={
                        isReferenced
                          ? "No se puede eliminar porque existen sesiones clínicas que la referencian."
                          : form.evidences.length <= 1
                            ? "El caso debe conservar al menos una evidencia."
                            : undefined
                      }
                      onClick={() => removeEvidenceAt(idx)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#BE123C]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#BE123C] hover:bg-[#FFF1F2] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Trash2 className="h-3 w-3" strokeWidth={1.75} />
                      <span>Quitar</span>
                    </button>
                  </div>

                  <div className="grid gap-3 md:grid-cols-4">
                    <div>
                      <label
                        htmlFor={`field-evidences.${idx}.id`}
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        ID *
                      </label>
                      <input
                        id={`field-evidences.${idx}.id`}
                        type="text"
                        readOnly={isPersisted}
                        value={ev.id}
                        placeholder={`ev_${tipo}_ejemplo`}
                        onChange={(e) => {
                          clearFieldError(`evidences.${idx}.id`);
                          updateEvidenceAt(idx, { id: e.target.value });
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${
                          isPersisted
                            ? "border-[#DCE5E9] bg-[#EEF3F5] text-[#556C77]"
                            : inputBorderClass(Boolean(idErr))
                        }`}
                      />
                      {idErr && (
                        <p className="mt-1 text-[11px] text-[#BE123C]">{idErr}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`field-evidences.${idx}.resultado`}
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Resultado *
                      </label>
                      <select
                        id={`field-evidences.${idx}.resultado`}
                        value={ev.resultado}
                        onChange={(e) => {
                          clearFieldError(`evidences.${idx}.resultado`);
                          updateEvidenceAt(idx, {
                            resultado: e.target.value as AdminEvidenceResult,
                          });
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 ${inputBorderClass(
                          Boolean(resErr)
                        )}`}
                      >
                        <option value="positivo">positivo</option>
                        <option value="negativo">negativo</option>
                        <option value="inconcluso">inconcluso</option>
                      </select>
                      {resErr && (
                        <p className="mt-1 text-[11px] text-[#BE123C]">{resErr}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`field-evidences.${idx}.dia_inicio`}
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Día de inicio
                      </label>
                      <input
                        id={`field-evidences.${idx}.dia_inicio`}
                        type="number"
                        min={0}
                        placeholder="Sin día específico"
                        value={ev.dia_inicio}
                        onChange={(e) => {
                          clearFieldError(`evidences.${idx}.dia_inicio`);
                          updateEvidenceAt(idx, {
                            dia_inicio: e.target.value,
                          });
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                          Boolean(diaErr)
                        )}`}
                      />
                      {diaErr && (
                        <p className="mt-1 text-[11px] text-[#BE123C]">{diaErr}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`field-evidences.${idx}.orden_temporal`}
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Orden temporal *
                      </label>
                      <input
                        id={`field-evidences.${idx}.orden_temporal`}
                        type="number"
                        min={1}
                        value={ev.orden_temporal}
                        onChange={(e) => {
                          clearFieldError(`evidences.${idx}.orden_temporal`);
                          updateEvidenceAt(idx, {
                            orden_temporal: Number(e.target.value),
                          });
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                          Boolean(ordErr)
                        )}`}
                      />
                      {ordErr && (
                        <p className="mt-1 text-[11px] text-[#BE123C]">{ordErr}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`field-evidences.${idx}.descripcion`}
                      className="block text-xs font-medium text-[#29434F]"
                    >
                      Descripción clínica *
                    </label>
                    <textarea
                      id={`field-evidences.${idx}.descripcion`}
                      rows={2}
                      value={ev.descripcion}
                      onChange={(e) => {
                        clearFieldError(`evidences.${idx}.descripcion`);
                        updateEvidenceAt(idx, { descripcion: e.target.value });
                      }}
                      className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 ${inputBorderClass(
                        Boolean(descErr)
                      )}`}
                    />
                    {descErr && (
                      <p className="mt-1 text-[11px] text-[#BE123C]">{descErr}</p>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-4 items-end">
                    <div>
                      <label
                        htmlFor={`field-evidences.${idx}.valor_medido`}
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Valor medido (opcional)
                      </label>
                      <input
                        id={`field-evidences.${idx}.valor_medido`}
                        type="text"
                        value={ev.valor_medido ?? ""}
                        placeholder="Ej. 39.2"
                        onChange={(e) =>
                          updateEvidenceAt(idx, {
                            valor_medido: e.target.value.trim() || null,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-[#C8D7DD] bg-white px-3 py-2 text-xs outline-none focus:border-[#104B5A]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`field-evidences.${idx}.unidad`}
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Unidad
                      </label>
                      <input
                        id={`field-evidences.${idx}.unidad`}
                        type="text"
                        value={ev.unidad ?? "no_aplica"}
                        onChange={(e) =>
                          updateEvidenceAt(idx, {
                            unidad: e.target.value || "no_aplica",
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-[#C8D7DD] bg-white px-3 py-2 text-xs outline-none focus:border-[#104B5A]"
                      />
                    </div>

                    <label className="inline-flex items-center gap-2 rounded-lg border border-[#DCE5E9] bg-white px-3 py-2 text-xs text-[#29434F]">
                      <input
                        type="checkbox"
                        checked={ev.visible_inicio}
                        onChange={(e) =>
                          updateEvidenceAt(idx, {
                            visible_inicio: e.target.checked,
                          })
                        }
                      />
                      <span>Visible al inicio</span>
                    </label>

                    <label className="inline-flex items-center gap-2 rounded-lg border border-[#BE123C]/25 bg-white px-3 py-2 text-xs font-medium text-[#9F1239]">
                      <input
                        type="checkbox"
                        checked={ev.es_alarma}
                        onChange={(e) =>
                          updateEvidenceAt(idx, {
                            es_alarma: e.target.checked,
                          })
                        }
                      />
                      <span>Es signo de alarma</span>
                    </label>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const tabs: Array<{
    key: FormTabKey;
    label: string;
    count?: number;
    icon: typeof ClipboardList;
  }> = [
    { key: "general", label: "Expediente y Paciente", icon: ClipboardList },
    {
      key: "candidates",
      label: "Candidatas",
      count: form.candidates.length,
      icon: Stethoscope,
    },
    {
      key: "sintomas",
      label: "Síntomas",
      count: sintomaEntries.length,
      icon: Activity,
    },
    {
      key: "signos",
      label: "Signos",
      count: signoEntries.length,
      icon: Stethoscope,
    },
    {
      key: "pruebas",
      label: "Pruebas",
      count: pruebaEntries.length,
      icon: FlaskConical,
    },
    {
      key: "antecedentes",
      label: "Antecedentes",
      count: form.risk_factors.length,
      icon: FileSearch,
    },
    {
      key: "declaraciones",
      label: "Declaraciones",
      count: form.statements.length,
      icon: MessageSquareQuote,
    },
  ];

  return (
    <div className="w-full">
      {/* Cabecera oscura de edición/creación */}
      <section className="w-full bg-[#06181C] py-8 text-white sm:py-10">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-start justify-between gap-5 px-4 sm:px-6 lg:px-10">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#0BB59B]/20 px-3 py-0.5 text-xs font-semibold text-[#14D3B4]">
                {mode === "create" ? "Alta de expediente" : "Edición de expediente"}
              </span>
              {form.case.id && (
                <span className="rounded-lg bg-white/10 px-2.5 py-0.5 font-mono text-xs text-slate-200">
                  {form.case.id}
                </span>
              )}
              {mode === "edit" && sessionsCount > 0 && (
                <span className="rounded-full bg-[#0B232B] px-3 py-0.5 font-mono text-xs font-medium text-[#14D3B4]">
                  {sessionsCount} sesión(es) histórica(s) asociada(s)
                </span>
              )}
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {mode === "create"
                ? "Nuevo caso clínico y paciente"
                : `Editar expediente · ${caseId ?? form.case.id}`}
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-slate-300">
              {mode === "create"
                ? "Completa los datos del caso, perfil del paciente, candidatas y elementos clínicos investigables."
                : "Actualiza los datos preservando identificadores estables del caso, del paciente y de los hallazgos persistidos."}
            </p>
          </div>

          <Link
            href="/admin/casos"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Volver al listado de casos</span>
          </Link>
        </div>
      </section>

      <section className="relative min-h-[calc(100vh-220px)] w-full overflow-hidden bg-[#F5FBFA] py-8 sm:py-10">
        <img
          src="/images/fondo_grafos.jpeg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50"
        />

        <div className="relative z-10 mx-auto max-w-[1440px] space-y-6 px-4 sm:px-6 lg:px-10">

      {needsAuth && (
        <div className="space-y-4">
          {sessionExpiredOnSubmit && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-[#BE123C]/30 bg-[#FFF1F2] p-4 text-xs text-[#9F1239]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} />
              <div>
                <p className="font-semibold">
                  Tu sesión administrativa expiró antes de guardar.
                </p>
                <p className="mt-0.5">
                  Tus cambios siguen intactos en el borrador actual. Inicia sesión nuevamente para continuar y guardar el expediente.
                </p>
              </div>
            </div>
          )}
          <AdminAccessGate
            onAuthenticated={async () => {
              const shouldReloadFromServer =
                mode === "edit" && !sessionExpiredOnSubmit;
              setNeedsAuth(false);
              setSessionExpiredOnSubmit(false);
              if (shouldReloadFromServer) {
                await loadExistingCase();
              }
            }}
          />
        </div>
      )}

      {!needsAuth && loading && (
        <p
          role="status"
          className="rounded-2xl border border-[#DCE5E9] bg-white p-6 text-center text-sm text-[#556C77]"
        >
          Cargando expediente clínico desde PostgreSQL…
        </p>
      )}

      {!needsAuth && !loading && loadError && (
        <section
          role="alert"
          className="rounded-2xl border border-[#BE123C]/30 bg-[#FFF1F2] p-5 text-sm text-[#9F1239]"
        >
          <p className="font-semibold">No se pudo cargar el expediente.</p>
          <p className="mt-1 text-xs">{loadError}</p>
          <button
            type="button"
            onClick={() => void loadExistingCase()}
            className="mt-3 rounded-lg border border-[#BE123C]/35 bg-white px-3 py-1.5 text-xs font-semibold text-[#9F1239]"
          >
            Reintentar
          </button>
        </section>
      )}

      {!needsAuth && !loading && !loadError && (
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          {saveSuccess && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0F766E]/30 bg-[#F0FDFA] p-4 text-xs text-[#0F766E]"
            >
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={2} />
                <span>{saveSuccess}</span>
              </div>
              <Link
                href="/admin/casos"
                className="rounded-xl border border-[#0F766E]/30 bg-white px-3 py-1.5 font-semibold text-[#0F766E] hover:bg-[#ECFDF5]"
              >
                Volver al listado
              </Link>
            </div>
          )}

          {submitError && (
            <section
              role="alert"
              className="rounded-2xl border border-[#BE123C]/35 bg-[#FFF1F2] p-4 text-xs text-[#9F1239]"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                <div className="space-y-2">
                  <p className="font-semibold">{submitError}</p>
                  {submitRetryable && (
                    <p className="text-[11px] text-[#881337]">
                      Tu borrador permanece intacto en el formulario y no se aplicaron cambios parciales. Puedes volver a pulsar{" "}
                      <strong>
                        {mode === "create" ? "Crear caso clínico" : "Guardar cambios"}
                      </strong>{" "}
                      para reintentar.
                    </p>
                  )}
                  {errorsList.length > 0 && (
                    <ul className="space-y-1">
                      {errorsList.map((issue, idx) => (
                        <li key={`${issue.field}-${idx}`}>
                          <button
                            type="button"
                            onClick={() => focusFieldError(issue.field)}
                            className="text-left underline decoration-[#BE123C]/40 underline-offset-2 hover:text-[#881337]"
                          >
                            <span className="font-mono font-semibold">
                              {issue.field}
                            </span>
                            : {issue.message}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>
          )}

          <div
            role="tablist"
            aria-label="Secciones del expediente administrativo"
            className="flex flex-wrap items-center justify-start gap-2"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              const errCount = tabErrorCounts[tab.key];

              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-all duration-300 ease-out ${
                    isActive
                      ? "bg-[#071A21] text-white shadow-md scale-[1.02]"
                      : "bg-white text-[#071A21] shadow-sm hover:bg-[#EDF7F5] hover:text-[#0B6B5F]"
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${isActive ? "text-[#14D3B4]" : "text-[#0BB59B]"}`}
                    strokeWidth={1.85}
                  />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                        isActive
                          ? "bg-white/15 text-white"
                          : "bg-[#F3F8F9] text-[#48636E]"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                  {errCount > 0 && (
                    <span className="rounded-full bg-[#BE123C] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                      {errCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <section className="rounded-3xl bg-white/95 p-6 shadow-[0_16px_42px_-16px_rgba(7,26,33,0.12)] backdrop-blur-sm sm:p-8">
            {activeTab === "general" && (
              <div className="space-y-8">
                <div className="space-y-4">
                  <div className="rounded-2xl bg-[#071A21] px-5 py-3 text-white">
                    <h2 className="font-display text-sm font-bold tracking-wide">
                      Datos del caso clínico
                    </h2>
                  </div>

                  <div className="grid gap-4 md:grid-cols-3">
                    <div>
                      <label
                        htmlFor="field-case.id"
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        ID del caso *
                      </label>
                      <input
                        id="field-case.id"
                        type="text"
                        readOnly={mode === "edit"}
                        value={form.case.id}
                        placeholder="ej. caso_gripe_01"
                        onChange={(e) => {
                          clearFieldError("case.id");
                          setForm((prev) => ({
                            ...prev,
                            case: { ...prev.case, id: e.target.value },
                          }));
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${
                          mode === "edit"
                            ? "border-[#DCE5E9] bg-[#EEF3F5] text-[#556C77]"
                            : inputBorderClass(Boolean(fieldErrors["case.id"]))
                        }`}
                      />
                      <p className="mt-1 text-[11px] text-[#647985]">
                        {mode === "edit"
                          ? "Identificador bloqueado en edición para conservar referencias."
                          : "Minúsculas ASCII, números y guion bajo (^[a-z][a-z0-9_]*$)."}
                      </p>
                      {fieldErrors["case.id"] && (
                        <p className="mt-1 text-[11px] text-[#BE123C]">
                          {fieldErrors["case.id"]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="field-case.dificultad_sugerida"
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Dificultad sugerida *
                      </label>
                      <select
                        id="field-case.dificultad_sugerida"
                        value={form.case.dificultad_sugerida}
                        onChange={(e) => {
                          clearFieldError("case.dificultad_sugerida");
                          setForm((prev) => ({
                            ...prev,
                            case: {
                              ...prev.case,
                              dificultad_sugerida: e.target
                                .value as AdminDifficulty,
                            },
                          }));
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 ${inputBorderClass(
                          Boolean(fieldErrors["case.dificultad_sugerida"])
                        )}`}
                      >
                        <option value="basico">Básico</option>
                        <option value="intermedio">Intermedio</option>
                        <option value="dificil">Difícil</option>
                      </select>
                    </div>

                    <div className="flex items-center pt-5">
                      <label className="inline-flex items-center gap-2 rounded-lg border border-[#DCE5E9] bg-[#F7FAFB] px-3 py-2 text-xs font-medium text-[#0E2630]">
                        <input
                          type="checkbox"
                          checked={form.case.activo}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              case: { ...prev.case, activo: e.target.checked },
                            }))
                          }
                        />
                        <span>Caso activo en selector público</span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="field-case.titulo"
                      className="block text-xs font-medium text-[#29434F]"
                    >
                      Título del caso *
                    </label>
                    <input
                      id="field-case.titulo"
                      type="text"
                      value={form.case.titulo}
                      placeholder="Ej. Fiebre aguda y dolor retroocular tras viaje reciente"
                      onChange={(e) => {
                        clearFieldError("case.titulo");
                        setForm((prev) => ({
                          ...prev,
                          case: { ...prev.case, titulo: e.target.value },
                        }));
                      }}
                      className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 ${inputBorderClass(
                        Boolean(fieldErrors["case.titulo"])
                      )}`}
                    />
                    {fieldErrors["case.titulo"] && (
                      <p className="mt-1 text-[11px] text-[#BE123C]">
                        {fieldErrors["case.titulo"]}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="field-case.motivo_consulta"
                      className="block text-xs font-medium text-[#29434F]"
                    >
                      Motivo de consulta *
                    </label>
                    <textarea
                      id="field-case.motivo_consulta"
                      rows={3}
                      value={form.case.motivo_consulta}
                      placeholder="Descripción clínica inicial visible al abrir la consulta."
                      onChange={(e) => {
                        clearFieldError("case.motivo_consulta");
                        setForm((prev) => ({
                          ...prev,
                          case: {
                            ...prev.case,
                            motivo_consulta: e.target.value,
                          },
                        }));
                      }}
                      className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 ${inputBorderClass(
                        Boolean(fieldErrors["case.motivo_consulta"])
                      )}`}
                    />
                    {fieldErrors["case.motivo_consulta"] && (
                      <p className="mt-1 text-[11px] text-[#BE123C]">
                        {fieldErrors["case.motivo_consulta"]}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="rounded-2xl bg-[#071A21] px-5 py-3 text-white">
                    <h2 className="font-display text-sm font-bold tracking-wide">
                      Perfil del paciente ficticio
                    </h2>
                  </div>

                  <div className="grid gap-4 md:grid-cols-5">
                    <div className="md:col-span-2">
                      <label
                        htmlFor="field-patient.id"
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        ID del paciente (UUID)
                      </label>
                      <input
                        id="field-patient.id"
                        type="text"
                        readOnly={mode === "edit"}
                        value={form.patient.id ?? ""}
                        placeholder="Opcional: se genera UUID automático"
                        onChange={(e) => {
                          clearFieldError("patient.id");
                          setForm((prev) => ({
                            ...prev,
                            patient: {
                              ...prev.patient,
                              id: e.target.value.trim() || null,
                            },
                          }));
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${
                          mode === "edit"
                            ? "border-[#DCE5E9] bg-[#EEF3F5] text-[#556C77]"
                            : inputBorderClass(Boolean(fieldErrors["patient.id"]))
                        }`}
                      />
                      {fieldErrors["patient.id"] && (
                        <p className="mt-1 text-[11px] text-[#BE123C]">
                          {fieldErrors["patient.id"]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="field-patient.edad_anios"
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Edad (años) *
                      </label>
                      <input
                        id="field-patient.edad_anios"
                        type="number"
                        step="0.5"
                        min={0}
                        max={130}
                        value={form.patient.edad_anios}
                        onChange={(e) => {
                          clearFieldError("patient.edad_anios");
                          setForm((prev) => ({
                            ...prev,
                            patient: {
                              ...prev.patient,
                              edad_anios: e.target.value,
                            },
                          }));
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                          Boolean(fieldErrors["patient.edad_anios"])
                        )}`}
                      />
                      {fieldErrors["patient.edad_anios"] && (
                        <p className="mt-1 text-[11px] text-[#BE123C]">
                          {fieldErrors["patient.edad_anios"]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="field-patient.peso_kg"
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Peso (kg) *
                      </label>
                      <input
                        id="field-patient.peso_kg"
                        type="number"
                        step="0.1"
                        min={0.5}
                        max={500}
                        value={form.patient.peso_kg}
                        onChange={(e) => {
                          clearFieldError("patient.peso_kg");
                          setForm((prev) => ({
                            ...prev,
                            patient: {
                              ...prev.patient,
                              peso_kg: e.target.value,
                            },
                          }));
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                          Boolean(fieldErrors["patient.peso_kg"])
                        )}`}
                      />
                      {fieldErrors["patient.peso_kg"] && (
                        <p className="mt-1 text-[11px] text-[#BE123C]">
                          {fieldErrors["patient.peso_kg"]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="field-patient.sexo"
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Sexo *
                      </label>
                      <select
                        id="field-patient.sexo"
                        value={form.patient.sexo}
                        onChange={(e) => {
                          const nextSexo = e.target.value as PatientSex;
                          clearFieldError("patient.sexo");
                          clearFieldError("patient.embarazo");
                          setForm((prev) => ({
                            ...prev,
                            patient: {
                              ...prev.patient,
                              sexo: nextSexo,
                              embarazo:
                                nextSexo === "masculino"
                                  ? "no_aplica"
                                  : prev.patient.embarazo,
                            },
                          }));
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 ${inputBorderClass(
                          Boolean(fieldErrors["patient.sexo"])
                        )}`}
                      >
                        <option value="femenino">femenino</option>
                        <option value="masculino">masculino</option>
                      </select>
                      {fieldErrors["patient.sexo"] && (
                        <p className="mt-1 text-[11px] text-[#BE123C]">
                          {fieldErrors["patient.sexo"]}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="max-w-xs">
                    <label
                      htmlFor="field-patient.embarazo"
                      className="block text-xs font-medium text-[#29434F]"
                    >
                      Estado de embarazo *
                    </label>
                    <select
                      id="field-patient.embarazo"
                      value={form.patient.embarazo}
                      onChange={(e) => {
                        clearFieldError("patient.embarazo");
                        setForm((prev) => ({
                          ...prev,
                          patient: {
                            ...prev.patient,
                            embarazo: e.target.value as PregnancyStatus,
                          },
                        }));
                      }}
                      className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 ${inputBorderClass(
                        Boolean(fieldErrors["patient.embarazo"])
                      )}`}
                    >
                      <option value="positivo">positivo</option>
                      <option value="negativo">negativo</option>
                      <option value="desconocido">desconocido</option>
                      <option value="no_aplica">no_aplica</option>
                    </select>
                    <p className="mt-1 text-[11px] text-[#647985]">
                      En sexo masculino debe corresponder a{" "}
                      <code className="font-mono text-[#0E2630]">no_aplica</code>.
                    </p>
                    {fieldErrors["patient.embarazo"] && (
                      <p className="mt-1 text-[11px] text-[#BE123C]">
                        {fieldErrors["patient.embarazo"]}
                      </p>
                    )}
                  </div>

                  <div className="grid gap-4 border-t border-[#EDF2F4] pt-4 md:grid-cols-3">
                    {(
                      [
                        ["alergias", "Alergias del paciente", "ej. penicilina"],
                        [
                          "enfermedades_cronicas",
                          "Enfermedades crónicas",
                          "ej. hipertension_arterial",
                        ],
                        [
                          "medicamentos_actuales",
                          "Medicamentos actuales",
                          "ej. loratadina",
                        ],
                      ] as const
                    ).map(([listKey, listTitle, placeholder]) => {
                      const listRows = form.patient[listKey] ?? [];
                      return (
                        <div
                          key={listKey}
                          className="rounded-xl border border-[#DCE5E9] bg-[#F8FAFB] p-3.5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-[#0E2630]">
                              {listTitle}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  patient: {
                                    ...prev.patient,
                                    [listKey]: [
                                      ...prev.patient[listKey],
                                      listKey === "alergias"
                                        ? {
                                            id: "",
                                            tipo: "principio_activo",
                                            estado: "positivo",
                                          }
                                        : { id: "", estado: "positivo" },
                                    ],
                                  },
                                }))
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[#C8D7DD] bg-white px-2 py-1 text-[11px] font-semibold text-[#104B5A] hover:bg-[#EDF5F7]"
                            >
                              <Plus className="h-3 w-3" strokeWidth={2} />
                              <span>Agregar</span>
                            </button>
                          </div>

                          {listRows.length === 0 ? (
                            <p className="text-[11px] text-[#647985]">
                              Sin registros configurados.
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {listRows.map((entry, entryIdx) => (
                                <div
                                  key={`${listKey}-${entryIdx}`}
                                  className="flex items-center gap-1.5"
                                >
                                  <input
                                    type="text"
                                    value={String(entry.id ?? "")}
                                    placeholder={placeholder}
                                    onChange={(e) =>
                                      setForm((prev) => {
                                        const nextRows = [
                                          ...prev.patient[listKey],
                                        ];
                                        nextRows[entryIdx] = {
                                          ...nextRows[entryIdx],
                                          id: e.target.value,
                                        };
                                        return {
                                          ...prev,
                                          patient: {
                                            ...prev.patient,
                                            [listKey]: nextRows,
                                          },
                                        };
                                      })
                                    }
                                    className="min-w-0 flex-1 rounded-lg border border-[#C8D7DD] bg-white px-2 py-1 font-mono text-[11px] outline-none focus:border-[#104B5A]"
                                  />
                                  <select
                                    value={String(entry.estado ?? "positivo")}
                                    onChange={(e) =>
                                      setForm((prev) => {
                                        const nextRows = [
                                          ...prev.patient[listKey],
                                        ];
                                        nextRows[entryIdx] = {
                                          ...nextRows[entryIdx],
                                          estado: e.target.value,
                                        };
                                        return {
                                          ...prev,
                                          patient: {
                                            ...prev.patient,
                                            [listKey]: nextRows,
                                          },
                                        };
                                      })
                                    }
                                    className="rounded-lg border border-[#C8D7DD] bg-white px-2 py-1 text-[11px] outline-none focus:border-[#104B5A]"
                                  >
                                    <option value="positivo">positivo</option>
                                    <option value="negativo">negativo</option>
                                    <option value="desconocido">desconocido</option>
                                  </select>
                                  <button
                                    type="button"
                                    aria-label={`Quitar fila ${entryIdx + 1}`}
                                    onClick={() =>
                                      setForm((prev) => ({
                                        ...prev,
                                        patient: {
                                          ...prev.patient,
                                          [listKey]: prev.patient[
                                            listKey
                                          ].filter((_, i) => i !== entryIdx),
                                        },
                                      }))
                                    }
                                    className="rounded-lg border border-[#BE123C]/25 bg-white p-1 text-[#BE123C] hover:bg-[#FFF1F2]"
                                  >
                                    <Trash2 className="h-3 w-3" strokeWidth={1.75} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "candidates" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#0E2630]">
                      Enfermedades candidatas
                    </h2>
                    <p className="text-xs text-[#556C77]">
                      Cada caso requiere al menos una hipótesis clínica
                      registrada.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        candidates: [
                          ...prev.candidates,
                          {
                            id: "",
                            nombre: "",
                            complicaciones_asociadas: [],
                          } as AdminCandidateRecord,
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#104B5A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B3945]"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>Agregar candidata</span>
                  </button>
                </div>

                {fieldErrors.candidates && (
                  <p role="alert" className="text-xs font-medium text-[#BE123C]">
                    {fieldErrors.candidates}
                  </p>
                )}

                <div className="space-y-3">
                  {form.candidates.map((cand, idx) => {
                    const isPersisted =
                      mode === "edit" && persistedCandidateIds.has(cand.id);
                    const isReferenced = referencedCandidateIds.has(cand.id);
                    const idErr = fieldErrors[`candidates.${idx}.id`];
                    const nameErr = fieldErrors[`candidates.${idx}.nombre`];
                    const compErr =
                      fieldErrors[`candidates.${idx}.complicaciones_asociadas`];

                    return (
                      <article
                        key={`cand-${idx}`}
                        className="rounded-xl border border-[#DCE5E9] bg-[#F8FAFB] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-[#0E2630] px-2 py-0.5 font-mono text-[11px] text-white">
                              Candidata #{idx + 1}
                            </span>
                            {isPersisted && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#DCE5E9] bg-white px-2.5 py-0.5 text-[11px] text-[#556C77]">
                                <Lock className="h-3 w-3" strokeWidth={1.75} />
                                <span>ID conservado</span>
                              </span>
                            )}
                            {isReferenced && (
                              <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-900">
                                Referenciada en informes
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={isReferenced || form.candidates.length <= 1}
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                candidates: prev.candidates.filter(
                                  (_, index) => index !== idx
                                ),
                              }))
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#BE123C]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#BE123C] hover:bg-[#FFF1F2] disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            <Trash2 className="h-3 w-3" strokeWidth={1.75} />
                            <span>Quitar</span>
                          </button>
                        </div>

                        <div className="grid gap-3 md:grid-cols-3">
                          <div>
                            <label
                              htmlFor={`field-candidates.${idx}.id`}
                              className="block text-xs font-medium text-[#29434F]"
                            >
                              ID *
                            </label>
                            <input
                              id={`field-candidates.${idx}.id`}
                              type="text"
                              readOnly={isPersisted}
                              value={cand.id}
                              placeholder="ej. dengue"
                              onChange={(e) => {
                                clearFieldError(`candidates.${idx}.id`);
                                setForm((prev) => {
                                  const next = [...prev.candidates];
                                  next[idx] = { ...next[idx], id: e.target.value };
                                  return { ...prev, candidates: next };
                                });
                              }}
                              className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${
                                isPersisted
                                  ? "border-[#DCE5E9] bg-[#EEF3F5] text-[#556C77]"
                                  : inputBorderClass(Boolean(idErr))
                              }`}
                            />
                            {idErr && (
                              <p className="mt-1 text-[11px] text-[#BE123C]">
                                {idErr}
                              </p>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor={`field-candidates.${idx}.nombre`}
                              className="block text-xs font-medium text-[#29434F]"
                            >
                              Nombre clínico *
                            </label>
                            <input
                              id={`field-candidates.${idx}.nombre`}
                              type="text"
                              value={cand.nombre}
                              placeholder="Ej. Dengue clásico"
                              onChange={(e) => {
                                clearFieldError(`candidates.${idx}.nombre`);
                                setForm((prev) => {
                                  const next = [...prev.candidates];
                                  next[idx] = {
                                    ...next[idx],
                                    nombre: e.target.value,
                                  };
                                  return { ...prev, candidates: next };
                                });
                              }}
                              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 ${inputBorderClass(
                                Boolean(nameErr)
                              )}`}
                            />
                            {nameErr && (
                              <p className="mt-1 text-[11px] text-[#BE123C]">
                                {nameErr}
                              </p>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor={`field-candidates.${idx}.complicaciones_asociadas`}
                              className="block text-xs font-medium text-[#29434F]"
                            >
                              Complicaciones (separadas por coma)
                            </label>
                            <input
                              id={`field-candidates.${idx}.complicaciones_asociadas`}
                              type="text"
                              value={cand.complicaciones_asociadas.join(", ")}
                              placeholder="ej. deshidratacion, choque_hipovolemico"
                              onChange={(e) => {
                                clearFieldError(
                                  `candidates.${idx}.complicaciones_asociadas`
                                );
                                const items = e.target.value
                                  .split(",")
                                  .map((item) => item.trim())
                                  .filter(Boolean);
                                setForm((prev) => {
                                  const next = [...prev.candidates];
                                  next[idx] = {
                                    ...next[idx],
                                    complicaciones_asociadas: items,
                                  };
                                  return { ...prev, candidates: next };
                                });
                              }}
                              className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                                Boolean(compErr)
                              )}`}
                            />
                            {compErr && (
                              <p className="mt-1 text-[11px] text-[#BE123C]">
                                {compErr}
                              </p>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === "sintomas" &&
              renderEvidenceSection(
                "sintoma",
                "Síntomas investigables",
                sintomaEntries,
                "No hay síntomas registrados todavía. Agrega uno usando el botón superior."
              )}

            {activeTab === "signos" &&
              renderEvidenceSection(
                "signo",
                "Signos físicos",
                signoEntries,
                "No hay signos físicos registrados todavía. Agrega uno usando el botón superior."
              )}

            {activeTab === "pruebas" &&
              renderEvidenceSection(
                "prueba",
                "Pruebas diagnósticas y laboratorio",
                pruebaEntries,
                "No hay pruebas registradas todavía. Agrega una usando el botón superior."
              )}

            {activeTab === "antecedentes" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#0E2630]">
                      Antecedentes y factores de riesgo
                    </h2>
                    <p className="text-xs text-[#556C77]">
                      Registra exposiciones epidemiológicas, hábitos o
                      antecedentes médicos del caso.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        risk_factors: [
                          ...prev.risk_factors,
                          {
                            id: "",
                            categoria: "epidemiologico",
                            descripcion: "",
                            valor: "positivo",
                            visible_inicio: false,
                          } as AdminRiskFactorRecord,
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#104B5A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B3945]"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>Agregar antecedente</span>
                  </button>
                </div>

                {fieldErrors.risk_factors && (
                  <p role="alert" className="text-xs font-medium text-[#BE123C]">
                    {fieldErrors.risk_factors}
                  </p>
                )}

                {form.risk_factors.length === 0 ? (
                  <p className="rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-6 text-center text-xs text-[#556C77]">
                    No hay antecedentes registrados todavía.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {form.risk_factors.map((rf, idx) => {
                      const isPersisted =
                        mode === "edit" && persistedRiskIds.has(rf.id);
                      const isReferenced = referencedTargetIds.has(rf.id);
                      const idErr = fieldErrors[`risk_factors.${idx}.id`];
                      const catErr = fieldErrors[`risk_factors.${idx}.categoria`];
                      const valErr = fieldErrors[`risk_factors.${idx}.valor`];
                      const descErr =
                        fieldErrors[`risk_factors.${idx}.descripcion`];

                      return (
                        <article
                          key={`rf-${idx}`}
                          className="rounded-xl border border-[#DCE5E9] bg-[#F8FAFB] p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md bg-[#0E2630] px-2 py-0.5 font-mono text-[11px] text-white">
                                Antecedente #{idx + 1}
                              </span>
                              {isPersisted && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-[#DCE5E9] bg-white px-2.5 py-0.5 text-[11px] text-[#556C77]">
                                  <Lock className="h-3 w-3" strokeWidth={1.75} />
                                  <span>ID conservado</span>
                                </span>
                              )}
                              {isReferenced && (
                                <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-900">
                                  En uso en sesiones
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={isReferenced}
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  risk_factors: prev.risk_factors.filter(
                                    (_, index) => index !== idx
                                  ),
                                }))
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[#BE123C]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#BE123C] hover:bg-[#FFF1F2] disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <Trash2 className="h-3 w-3" strokeWidth={1.75} />
                              <span>Quitar</span>
                            </button>
                          </div>

                          <div className="grid gap-3 md:grid-cols-3">
                            <div>
                              <label
                                htmlFor={`field-risk_factors.${idx}.id`}
                                className="block text-xs font-medium text-[#29434F]"
                              >
                                ID *
                              </label>
                              <input
                                id={`field-risk_factors.${idx}.id`}
                                type="text"
                                readOnly={isPersisted}
                                value={rf.id}
                                placeholder="ej. ant_viaje_reciente"
                                onChange={(e) => {
                                  clearFieldError(`risk_factors.${idx}.id`);
                                  setForm((prev) => {
                                    const next = [...prev.risk_factors];
                                    next[idx] = { ...next[idx], id: e.target.value };
                                    return { ...prev, risk_factors: next };
                                  });
                                }}
                                className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${
                                  isPersisted
                                    ? "border-[#DCE5E9] bg-[#EEF3F5] text-[#556C77]"
                                    : inputBorderClass(Boolean(idErr))
                                }`}
                              />
                              {idErr && (
                                <p className="mt-1 text-[11px] text-[#BE123C]">
                                  {idErr}
                                </p>
                              )}
                            </div>

                            <div>
                              <label
                                htmlFor={`field-risk_factors.${idx}.categoria`}
                                className="block text-xs font-medium text-[#29434F]"
                              >
                                Categoría *
                              </label>
                              <select
                                id={`field-risk_factors.${idx}.categoria`}
                                value={rf.categoria}
                                onChange={(e) => {
                                  clearFieldError(
                                    `risk_factors.${idx}.categoria`
                                  );
                                  setForm((prev) => {
                                    const next = [...prev.risk_factors];
                                    next[idx] = {
                                      ...next[idx],
                                      categoria: e.target.value,
                                    };
                                    return { ...prev, risk_factors: next };
                                  });
                                }}
                                className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 ${inputBorderClass(
                                  Boolean(catErr)
                                )}`}
                              >
                                {RISK_CATEGORIES.map((cat) => (
                                  <option key={cat} value={cat}>
                                    {cat}
                                  </option>
                                ))}
                              </select>
                              {catErr && (
                                <p className="mt-1 text-[11px] text-[#BE123C]">
                                  {catErr}
                                </p>
                              )}
                            </div>

                            <div>
                              <label
                                htmlFor={`field-risk_factors.${idx}.valor`}
                                className="block text-xs font-medium text-[#29434F]"
                              >
                                Valor *
                              </label>
                              <select
                                id={`field-risk_factors.${idx}.valor`}
                                value={rf.valor}
                                onChange={(e) => {
                                  clearFieldError(`risk_factors.${idx}.valor`);
                                  setForm((prev) => {
                                    const next = [...prev.risk_factors];
                                    next[idx] = {
                                      ...next[idx],
                                      valor: e.target.value as AdminRiskValue,
                                    };
                                    return { ...prev, risk_factors: next };
                                  });
                                }}
                                className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 ${inputBorderClass(
                                  Boolean(valErr)
                                )}`}
                              >
                                <option value="positivo">positivo</option>
                                <option value="negativo">negativo</option>
                                <option value="desconocido">desconocido</option>
                              </select>
                              {valErr && (
                                <p className="mt-1 text-[11px] text-[#BE123C]">
                                  {valErr}
                                </p>
                              )}
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor={`field-risk_factors.${idx}.descripcion`}
                              className="block text-xs font-medium text-[#29434F]"
                            >
                              Descripción *
                            </label>
                            <textarea
                              id={`field-risk_factors.${idx}.descripcion`}
                              rows={2}
                              value={rf.descripcion}
                              onChange={(e) => {
                                clearFieldError(
                                  `risk_factors.${idx}.descripcion`
                                );
                                setForm((prev) => {
                                  const next = [...prev.risk_factors];
                                  next[idx] = {
                                    ...next[idx],
                                    descripcion: e.target.value,
                                  };
                                  return { ...prev, risk_factors: next };
                                });
                              }}
                              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 ${inputBorderClass(
                                Boolean(descErr)
                              )}`}
                            />
                            {descErr && (
                              <p className="mt-1 text-[11px] text-[#BE123C]">
                                {descErr}
                              </p>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === "declaraciones" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#0E2630]">
                      Declaraciones del paciente o acompañante
                    </h2>
                    <p className="text-xs text-[#556C77]">
                      Afirmaciones clínicas utilizadas en el interrogatorio y en
                      detección de contradicciones.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        statements: [
                          ...prev.statements,
                          {
                            id: "",
                            fuente: "paciente",
                            texto: "",
                            momento_temporal: "dia_1",
                            ref_concepto: "",
                            valor_declarado: "positivo",
                            visible_inicio: false,
                          } as AdminStatementRecord,
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#104B5A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B3945]"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>Agregar declaración</span>
                  </button>
                </div>

                {fieldErrors.statements && (
                  <p role="alert" className="text-xs font-medium text-[#BE123C]">
                    {fieldErrors.statements}
                  </p>
                )}

                {form.statements.length === 0 ? (
                  <p className="rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-6 text-center text-xs text-[#556C77]">
                    No hay declaraciones registradas todavía.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {form.statements.map((st, idx) => {
                      const isPersisted =
                        mode === "edit" && persistedStatementIds.has(st.id);
                      const isReferenced = referencedTargetIds.has(st.id);
                      const idErr = fieldErrors[`statements.${idx}.id`];
                      const srcErr = fieldErrors[`statements.${idx}.fuente`];
                      const conceptErr =
                        fieldErrors[`statements.${idx}.ref_concepto`];
                      const valErr =
                        fieldErrors[`statements.${idx}.valor_declarado`];
                      const textErr = fieldErrors[`statements.${idx}.texto`];

                      return (
                        <article
                          key={`st-${idx}`}
                          className="rounded-xl border border-[#DCE5E9] bg-[#F8FAFB] p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md bg-[#0E2630] px-2 py-0.5 font-mono text-[11px] text-white">
                                Declaración #{idx + 1}
                              </span>
                              {isPersisted && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-[#DCE5E9] bg-white px-2.5 py-0.5 text-[11px] text-[#556C77]">
                                  <Lock className="h-3 w-3" strokeWidth={1.75} />
                                  <span>ID conservado</span>
                                </span>
                              )}
                              {isReferenced && (
                                <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-900">
                                  En uso en sesiones
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={isReferenced}
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  statements: prev.statements.filter(
                                    (_, index) => index !== idx
                                  ),
                                }))
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[#BE123C]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#BE123C] hover:bg-[#FFF1F2] disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <Trash2 className="h-3 w-3" strokeWidth={1.75} />
                              <span>Quitar</span>
                            </button>
                          </div>

                          <div className="grid gap-3 md:grid-cols-4">
                            <div>
                              <label
                                htmlFor={`field-statements.${idx}.id`}
                                className="block text-xs font-medium text-[#29434F]"
                              >
                                ID *
                              </label>
                              <input
                                id={`field-statements.${idx}.id`}
                                type="text"
                                readOnly={isPersisted}
                                value={st.id}
                                placeholder="ej. dec_niega_fiebre"
                                onChange={(e) => {
                                  clearFieldError(`statements.${idx}.id`);
                                  setForm((prev) => {
                                    const next = [...prev.statements];
                                    next[idx] = { ...next[idx], id: e.target.value };
                                    return { ...prev, statements: next };
                                  });
                                }}
                                className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${
                                  isPersisted
                                    ? "border-[#DCE5E9] bg-[#EEF3F5] text-[#556C77]"
                                    : inputBorderClass(Boolean(idErr))
                                }`}
                              />
                              {idErr && (
                                <p className="mt-1 text-[11px] text-[#BE123C]">
                                  {idErr}
                                </p>
                              )}
                            </div>

                            <div>
                              <label
                                htmlFor={`field-statements.${idx}.fuente`}
                                className="block text-xs font-medium text-[#29434F]"
                              >
                                Emisor *
                              </label>
                              <select
                                id={`field-statements.${idx}.fuente`}
                                value={st.fuente}
                                onChange={(e) => {
                                  clearFieldError(`statements.${idx}.fuente`);
                                  setForm((prev) => {
                                    const next = [...prev.statements];
                                    next[idx] = {
                                      ...next[idx],
                                      fuente: e.target
                                        .value as AdminStatementSource,
                                    };
                                    return { ...prev, statements: next };
                                  });
                                }}
                                className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 ${inputBorderClass(
                                  Boolean(srcErr)
                                )}`}
                              >
                                <option value="paciente">paciente</option>
                                <option value="familiar">familiar</option>
                              </select>
                              {srcErr && (
                                <p className="mt-1 text-[11px] text-[#BE123C]">
                                  {srcErr}
                                </p>
                              )}
                            </div>

                            <div>
                              <label
                                htmlFor={`field-statements.${idx}.ref_concepto`}
                                className="block text-xs font-medium text-[#29434F]"
                              >
                                Concepto de referencia *
                              </label>
                              <input
                                id={`field-statements.${idx}.ref_concepto`}
                                type="text"
                                value={st.ref_concepto}
                                placeholder="ej. fiebre_alta"
                                onChange={(e) => {
                                  clearFieldError(
                                    `statements.${idx}.ref_concepto`
                                  );
                                  setForm((prev) => {
                                    const next = [...prev.statements];
                                    next[idx] = {
                                      ...next[idx],
                                      ref_concepto: e.target.value,
                                    };
                                    return { ...prev, statements: next };
                                  });
                                }}
                                className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                                  Boolean(conceptErr)
                                )}`}
                              />
                              {conceptErr && (
                                <p className="mt-1 text-[11px] text-[#BE123C]">
                                  {conceptErr}
                                </p>
                              )}
                            </div>

                            <div>
                              <label
                                htmlFor={`field-statements.${idx}.valor_declarado`}
                                className="block text-xs font-medium text-[#29434F]"
                              >
                                Valor declarado *
                              </label>
                              <select
                                id={`field-statements.${idx}.valor_declarado`}
                                value={st.valor_declarado}
                                onChange={(e) => {
                                  clearFieldError(
                                    `statements.${idx}.valor_declarado`
                                  );
                                  setForm((prev) => {
                                    const next = [...prev.statements];
                                    next[idx] = {
                                      ...next[idx],
                                      valor_declarado: e.target
                                        .value as AdminStatementValue,
                                    };
                                    return { ...prev, statements: next };
                                  });
                                }}
                                className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 ${inputBorderClass(
                                  Boolean(valErr)
                                )}`}
                              >
                                <option value="positivo">positivo</option>
                                <option value="negativo">negativo</option>
                                <option value="desconocido">desconocido</option>
                                <option value="no_aplica">no_aplica</option>
                              </select>
                              {valErr && (
                                <p className="mt-1 text-[11px] text-[#BE123C]">
                                  {valErr}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="grid gap-3 md:grid-cols-3">
                            <div className="md:col-span-2">
                              <label
                                htmlFor={`field-statements.${idx}.texto`}
                                className="block text-xs font-medium text-[#29434F]"
                              >
                                Texto de la declaración *
                              </label>
                              <textarea
                                id={`field-statements.${idx}.texto`}
                                rows={2}
                                value={st.texto}
                                onChange={(e) => {
                                  clearFieldError(`statements.${idx}.texto`);
                                  setForm((prev) => {
                                    const next = [...prev.statements];
                                    next[idx] = {
                                      ...next[idx],
                                      texto: e.target.value,
                                    };
                                    return { ...prev, statements: next };
                                  });
                                }}
                                className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 ${inputBorderClass(
                                  Boolean(textErr)
                                )}`}
                              />
                              {textErr && (
                                <p className="mt-1 text-[11px] text-[#BE123C]">
                                  {textErr}
                                </p>
                              )}
                            </div>

                            <div>
                              <label
                                htmlFor={`field-statements.${idx}.momento_temporal`}
                                className="block text-xs font-medium text-[#29434F]"
                              >
                                Momento temporal
                              </label>
                              <input
                                id={`field-statements.${idx}.momento_temporal`}
                                type="text"
                                value={st.momento_temporal ?? ""}
                                placeholder="ej. dia_1"
                                onChange={(e) =>
                                  setForm((prev) => {
                                    const next = [...prev.statements];
                                    next[idx] = {
                                      ...next[idx],
                                      momento_temporal:
                                        e.target.value.trim() || null,
                                    };
                                    return { ...prev, statements: next };
                                  })
                                }
                                className="mt-1 w-full rounded-lg border border-[#C8D7DD] bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#104B5A]"
                              />
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-[#06181C] p-5 text-white shadow-[0_14px_34px_-14px_rgba(7,26,33,0.35)]">
            <Link
              href="/admin/casos"
              className="rounded-full bg-white/10 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
            >
              Cancelar
            </Link>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-[#0BB59B] px-6 py-2.5 text-xs font-semibold text-white shadow-md shadow-[#0BB59B]/20 transition-colors hover:bg-[#099B84] disabled:cursor-wait disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
                  <span>Guardando…</span>
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>
                    {mode === "create"
                      ? "Crear caso clínico"
                      : "Guardar cambios"}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
        </div>
      </section>
    </div>
  );
}
