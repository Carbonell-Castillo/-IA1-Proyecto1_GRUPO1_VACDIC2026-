"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Code2,
  Loader2,
  Lock,
  Pill,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { AdminAccessGate } from "@/components/AdminAccessGate";
import {
  createAdminMedicationFromClient,
  fetchAdminMedicationDetailFromClient,
  updateAdminMedicationFromClient,
  type AdminMedicationDetail,
  type AdminMedicationFieldIssue,
  type AdminMedicationWritePayload,
  type PregnancySafety,
} from "@/lib/adminMedications";

type FormTabKey = "identificacion" | "seguridad" | "posologia";

interface AdminMedicationFormProps {
  mode: "create" | "edit";
  medicationId?: string;
  initialSavedBanner?: boolean;
}

interface AdminMedicationFormState {
  id: string;
  nombre_comercial_o_generico: string;
  principio_activo: string;
  clase_farmacologica: string;
  grupos_alergia: string[];
  presentacion: string;
  via: string;
  indicaciones: string[];
  contraindicaciones: string[];
  interacciones: string[];
  edad_min_anios: string;
  edad_max_anios: string;
  seguro_embarazo: PregnancySafety;
  dosis_referencia: {
    valor: string;
    unidad: string;
    poblacion: string;
    frecuencia_horas: string;
    max_diario: string;
    max_diario_unidad: string;
    estado_verificacion: string;
    nota_posologia: string;
    tabla_peso_kg?: Array<Record<string, unknown>> | null;
    dosis_por_kg_dia?: Record<string, unknown> | null;
  };
  fuente_dailymed: {
    url: string;
    setid: string;
    producto_etiqueta: string;
    seccion: string;
    fecha_consulta: string;
  };
  activo: boolean;
}

function nullableNumberToString(val: number | string | null | undefined): string {
  if (val === null || val === undefined) return "";
  const trimmed = String(val).trim();
  if (!trimmed) return "";
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? String(parsed) : trimmed;
}

function parseOptionalNumberInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (Number.isFinite(parsed)) {
    return parsed;
  }
  return trimmed as unknown as number;
}

function createEmptyFormState(): AdminMedicationFormState {
  const todayIso = new Date().toISOString().slice(0, 10);
  return {
    id: "",
    nombre_comercial_o_generico: "",
    principio_activo: "",
    clase_farmacologica: "",
    grupos_alergia: [],
    presentacion: "",
    via: "oral",
    indicaciones: [""],
    contraindicaciones: [],
    interacciones: [],
    edad_min_anios: "",
    edad_max_anios: "",
    seguro_embarazo: "desconocido",
    dosis_referencia: {
      valor: "",
      unidad: "mg",
      poblacion: "adultos",
      frecuencia_horas: "8",
      max_diario: "",
      max_diario_unidad: "mg",
      estado_verificacion: "verificado",
      nota_posologia: "",
      tabla_peso_kg: null,
      dosis_por_kg_dia: null,
    },
    fuente_dailymed: {
      url: "https://dailymed.nlm.nih.gov/dailymed/",
      setid: "",
      producto_etiqueta: "",
      seccion: "",
      fecha_consulta: todayIso,
    },
    activo: true,
  };
}

function normalizeDetailToForm(
  detail: AdminMedicationDetail
): AdminMedicationFormState {
  return {
    id: detail.id,
    nombre_comercial_o_generico: detail.nombre_comercial_o_generico,
    principio_activo: detail.principio_activo,
    clase_farmacologica: detail.clase_farmacologica,
    grupos_alergia:
      detail.grupos_alergia.length > 0
        ? [...detail.grupos_alergia]
        : [detail.principio_activo],
    presentacion: detail.presentacion,
    via: detail.via,
    indicaciones: [...detail.indicaciones],
    contraindicaciones: [...detail.contraindicaciones],
    interacciones: [...detail.interacciones],
    edad_min_anios: nullableNumberToString(detail.edad_min_anios),
    edad_max_anios: nullableNumberToString(detail.edad_max_anios),
    seguro_embarazo: detail.seguro_embarazo,
    dosis_referencia: {
      valor: nullableNumberToString(detail.dosis_referencia.valor),
      unidad: detail.dosis_referencia.unidad ?? "mg",
      poblacion: detail.dosis_referencia.poblacion ?? "general",
      frecuencia_horas: nullableNumberToString(
        detail.dosis_referencia.frecuencia_horas
      ),
      max_diario: nullableNumberToString(detail.dosis_referencia.max_diario),
      max_diario_unidad:
        detail.dosis_referencia.max_diario_unidad ?? "no_aplica",
      estado_verificacion:
        detail.dosis_referencia.estado_verificacion ?? "verificado",
      nota_posologia: detail.dosis_referencia.nota_posologia ?? "",
      tabla_peso_kg: detail.dosis_referencia.tabla_peso_kg ?? null,
      dosis_por_kg_dia: detail.dosis_referencia.dosis_por_kg_dia ?? null,
    },
    fuente_dailymed: {
      url: detail.fuente_dailymed.url ?? "",
      setid: detail.fuente_dailymed.setid ?? "",
      producto_etiqueta: detail.fuente_dailymed.producto_etiqueta ?? "",
      seccion: detail.fuente_dailymed.seccion ?? "",
      fecha_consulta: detail.fuente_dailymed.fecha_consulta ?? "",
    },
    activo: Boolean(detail.activo),
  };
}

function getTabForField(field: string): FormTabKey {
  if (
    field.startsWith("indicaciones") ||
    field.startsWith("contraindicaciones") ||
    field.startsWith("interacciones") ||
    field.startsWith("grupos_alergia") ||
    field === "edad_min_anios" ||
    field === "edad_max_anios" ||
    field === "seguro_embarazo"
  ) {
    return "seguridad";
  }
  if (
    field.startsWith("dosis_referencia") ||
    field.startsWith("fuente_dailymed")
  ) {
    return "posologia";
  }
  return "identificacion";
}

function inputBorderClass(hasError: boolean): string {
  return hasError
    ? "border-[#BE123C] bg-[#FFF1F2]/40 focus:border-[#BE123C] focus:ring-[#BE123C]/15"
    : "border-[#C8D7DD] bg-white focus:border-[#104B5A] focus:ring-[#D7EEF2]";
}

interface AtomListEditorProps {
  sectionKey:
    | "indicaciones"
    | "grupos_alergia"
    | "contraindicaciones"
    | "interacciones";
  title: string;
  description: string;
  placeholder: string;
  addLabel: string;
  emptyLabel: string;
  items: string[];
  fieldErrors: Record<string, string>;
  onClearFieldError: (field: string) => void;
  onChange: (nextItems: string[]) => void;
}

function AtomListEditor({
  sectionKey,
  title,
  description,
  placeholder,
  addLabel,
  emptyLabel,
  items,
  fieldErrors,
  onClearFieldError,
  onChange,
}: AtomListEditorProps) {
  const sectionErr = fieldErrors[sectionKey];
  return (
    <div className="rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#0E2630]">{title}</h3>
          <p className="text-[11px] text-[#556C77]">{description}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            onClearFieldError(sectionKey);
            onChange([...items, ""]);
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-[#104B5A]/30 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#104B5A] hover:bg-[#EDF5F7]"
        >
          <Plus className="h-3 w-3" strokeWidth={2} />
          <span>{addLabel}</span>
        </button>
      </div>

      {sectionErr && (
        <p role="alert" className="text-xs font-medium text-[#BE123C]">
          {sectionErr}
        </p>
      )}

      {items.length === 0 ? (
        <p className="text-xs text-[#647985]">{emptyLabel}</p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {items.map((item, idx) => {
            const itemField = `${sectionKey}.${idx}`;
            const itemErr = fieldErrors[itemField];
            return (
              <div key={`${sectionKey}-${idx}`} className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <input
                    id={`field-${itemField}`}
                    type="text"
                    value={item}
                    placeholder={placeholder}
                    onChange={(e) => {
                      onClearFieldError(itemField);
                      onClearFieldError(sectionKey);
                      const next = [...items];
                      next[idx] = e.target.value;
                      onChange(next);
                    }}
                    className={`w-full rounded-lg border px-2.5 py-1.5 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                      Boolean(itemErr)
                    )}`}
                  />
                  <button
                    type="button"
                    aria-label={`Eliminar elemento ${idx + 1} de ${title}`}
                    onClick={() => {
                      onClearFieldError(itemField);
                      onClearFieldError(sectionKey);
                      onChange(items.filter((_, i) => i !== idx));
                    }}
                    className="rounded-lg border border-[#DCE5E9] bg-white p-1.5 text-[#556C77] hover:border-[#BE123C]/40 hover:text-[#BE123C]"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </div>
                {itemErr && (
                  <p className="text-[11px] text-[#BE123C]">{itemErr}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AdminMedicationForm({
  mode,
  medicationId,
  initialSavedBanner = false,
}: AdminMedicationFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<AdminMedicationFormState>(createEmptyFormState);
  const [prologFacts, setPrologFacts] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<FormTabKey>("identificacion");
  const [loading, setLoading] = useState(mode === "edit");
  const [needsAuth, setNeedsAuth] = useState(false);
  const [sessionExpiredOnSubmit, setSessionExpiredOnSubmit] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const isSubmittingRef = useRef(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitRetryable, setSubmitRetryable] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorsList, setErrorsList] = useState<AdminMedicationFieldIssue[]>([]);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(
    initialSavedBanner
      ? "Medicamento registrado en PostgreSQL y sincronizado en SWI-Prolog."
      : null
  );

  const hydrateFromDetail = useCallback((detail: AdminMedicationDetail) => {
    setForm(normalizeDetailToForm(detail));
    setPrologFacts(detail.prolog_facts ?? []);
  }, []);

  const loadExistingMedication = useCallback(async () => {
    if (mode !== "edit" || !medicationId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    const result = await fetchAdminMedicationDetailFromClient(medicationId);
    if (result.ok && result.data) {
      hydrateFromDetail(result.data);
      setNeedsAuth(false);
    } else if (result.status === 401) {
      setNeedsAuth(true);
    } else {
      setLoadError(
        result.error ?? "No se pudo cargar el detalle del medicamento."
      );
    }
    setLoading(false);
  }, [hydrateFromDetail, medicationId, mode]);

  useEffect(() => {
    if (mode === "edit") {
      void loadExistingMedication();
    }
  }, [loadExistingMedication, mode]);

  function clearFieldError(field: string) {
    if (!fieldErrors[field]) return;
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function focusFieldError(field: string) {
    const targetTab = getTabForField(field);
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
      const freqRaw = form.dosis_referencia.frecuencia_horas.trim();
      const freqNumber = freqRaw
        ? Number(freqRaw)
        : ("" as unknown as number);

      const payloadToSend: AdminMedicationWritePayload = {
        id: form.id.trim(),
        nombre_comercial_o_generico: form.nombre_comercial_o_generico.trim(),
        principio_activo: form.principio_activo.trim(),
        clase_farmacologica: form.clase_farmacologica.trim(),
        grupos_alergia: form.grupos_alergia.map((item) => item.trim()),
        presentacion: form.presentacion.trim(),
        via: form.via.trim(),
        indicaciones: form.indicaciones.map((item) => item.trim()),
        contraindicaciones: form.contraindicaciones.map((item) => item.trim()),
        interacciones: form.interacciones.map((item) => item.trim()),
        edad_min_anios: parseOptionalNumberInput(form.edad_min_anios),
        edad_max_anios: parseOptionalNumberInput(form.edad_max_anios),
        seguro_embarazo: form.seguro_embarazo,
        dosis_referencia: {
          valor: parseOptionalNumberInput(form.dosis_referencia.valor),
          unidad: form.dosis_referencia.unidad.trim(),
          poblacion: form.dosis_referencia.poblacion.trim(),
          frecuencia_horas: Number.isFinite(freqNumber)
            ? freqNumber
            : (freqRaw as unknown as number),
          max_diario: parseOptionalNumberInput(form.dosis_referencia.max_diario),
          max_diario_unidad:
            form.dosis_referencia.max_diario_unidad.trim() || "no_aplica",
          estado_verificacion:
            form.dosis_referencia.estado_verificacion.trim() || "verificado",
          nota_posologia: form.dosis_referencia.nota_posologia.trim() || null,
          ...(form.dosis_referencia.tabla_peso_kg
            ? { tabla_peso_kg: form.dosis_referencia.tabla_peso_kg }
            : {}),
          ...(form.dosis_referencia.dosis_por_kg_dia
            ? { dosis_por_kg_dia: form.dosis_referencia.dosis_por_kg_dia }
            : {}),
        },
        fuente_dailymed: {
          url: form.fuente_dailymed.url.trim(),
          setid: form.fuente_dailymed.setid.trim() || null,
          producto_etiqueta:
            form.fuente_dailymed.producto_etiqueta.trim() || null,
          seccion: form.fuente_dailymed.seccion.trim(),
          fecha_consulta: form.fuente_dailymed.fecha_consulta.trim(),
        },
        activo: Boolean(form.activo),
      };

      const result =
        mode === "create"
          ? await createAdminMedicationFromClient(payloadToSend)
          : await updateAdminMedicationFromClient(
              medicationId ?? form.id,
              payloadToSend
            );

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
          result.error ?? "No se pudo guardar el medicamento en el catálogo."
        );
        setSubmitRetryable(Boolean(result.retryable || result.status === 503));
        setFieldErrors(result.fieldErrors);
        setErrorsList(result.errorsList);
        if (result.errorsList.length > 0) {
          setActiveTab(getTabForField(result.errorsList[0].field));
        }
        return;
      }

      setSubmitRetryable(false);
      setSessionExpiredOnSubmit(false);
      hydrateFromDetail(result.data);
      if (mode === "create") {
        router.push(
          `/admin/medicamentos/${encodeURIComponent(result.data.id)}/editar?saved=1`
        );
        return;
      }
      setSaveSuccess(
        "Cambios guardados en PostgreSQL y hechos Prolog sincronizados conservando el identificador del medicamento."
      );
    } finally {
      isSubmittingRef.current = false;
      setSaving(false);
    }
  }

  const tabErrorCounts: Record<FormTabKey, number> = {
    identificacion: 0,
    seguridad: 0,
    posologia: 0,
  };
  for (const field of Object.keys(fieldErrors)) {
    tabErrorCounts[getTabForField(field)] += 1;
  }

  const tabs: Array<{ key: FormTabKey; label: string; icon: typeof Pill }> = [
    {
      key: "identificacion",
      label: "Identificación y Presentación",
      icon: Pill,
    },
    {
      key: "seguridad",
      label: "Indicaciones y Seguridad Clínica",
      icon: ShieldAlert,
    },
    {
      key: "posologia",
      label: "Posología, Fuente y Vista Prolog",
      icon: ClipboardList,
    },
  ];

  return (
    <div className="w-full">
      {/* Cabecera oscura de edición/creación farmacéutica */}
      <section className="w-full bg-[#06181C] py-8 text-white sm:py-10">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-start justify-between gap-5 px-4 sm:px-6 lg:px-10">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#0BB59B]/20 px-3 py-0.5 text-xs font-semibold text-[#14D3B4]">
                {mode === "create"
                  ? "Alta farmacéutica"
                  : "Edición de medicamento"}
              </span>
              {form.id && (
                <span className="rounded-lg bg-white/10 px-2.5 py-0.5 font-mono text-xs text-slate-200">
                  {form.id}
                </span>
              )}
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {mode === "create"
                ? "Nuevo medicamento"
                : `Editar medicamento: ${medicationId ?? form.id}`}
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-slate-300">
              {mode === "create"
                ? "Registra un medicamento completo con sus indicaciones, contraindicaciones, interacciones, límites poblacionales, posología y fuente clínica."
                : "Actualiza los datos clínicos y posológicos conservando el identificador estable del medicamento y sincronizando las cláusulas Prolog tras confirmar."}
            </p>
          </div>

          <Link
            href="/admin/medicamentos"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Catálogo de medicamentos</span>
          </Link>
        </div>
      </section>

      <section className="relative min-h-[calc(100vh-220px)] w-full overflow-hidden bg-[#F5FBFA] py-8 sm:py-10">
        <img
          src="/images/fondo_grafos2.jpeg"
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
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                strokeWidth={2}
              />
              <div>
                <p className="font-semibold">
                  Tu sesión administrativa expiró antes de guardar.
                </p>
                <p className="mt-0.5">
                  Tus cambios siguen intactos en el borrador actual. Inicia
                  sesión nuevamente para continuar y guardar el medicamento.
                </p>
              </div>
            </div>
          )}
          <AdminAccessGate
            onAuthenticated={async () => {
              const shouldReload = mode === "edit" && !sessionExpiredOnSubmit;
              setNeedsAuth(false);
              setSessionExpiredOnSubmit(false);
              if (shouldReload) {
                await loadExistingMedication();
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
          Cargando ficha del medicamento desde PostgreSQL…
        </p>
      )}

      {!needsAuth && !loading && loadError && (
        <section
          role="alert"
          className="rounded-2xl border border-[#BE123C]/30 bg-[#FFF1F2] p-5 text-sm text-[#9F1239]"
        >
          <p className="font-semibold">No se pudo cargar el medicamento.</p>
          <p className="mt-1 text-xs">{loadError}</p>
          <button
            type="button"
            onClick={() => void loadExistingMedication()}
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
                href="/admin/medicamentos"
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
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  strokeWidth={1.75}
                />
                <div className="space-y-2">
                  <p className="font-semibold">{submitError}</p>
                  {submitRetryable && (
                    <p className="text-[11px] text-[#881337]">
                      Tu borrador permanece intacto y no se aplicaron cambios
                      parciales. Puedes volver a pulsar{" "}
                      <strong>
                        {mode === "create"
                          ? "Crear medicamento"
                          : "Guardar cambios"}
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
            aria-label="Secciones del medicamento"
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
            {activeTab === "identificacion" && (
              <div className="space-y-5">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label
                      htmlFor="field-id"
                      className="flex items-center gap-1.5 text-xs font-medium text-[#29434F]"
                    >
                      <span>Identificador del medicamento *</span>
                      {mode === "edit" && (
                        <Lock
                          className="h-3 w-3 text-[#647985]"
                          strokeWidth={1.75}
                        />
                      )}
                    </label>
                    <input
                      id="field-id"
                      type="text"
                      value={form.id}
                      readOnly={mode === "edit"}
                      placeholder="med_paracetamol_500_tab"
                      onChange={(e) => {
                        clearFieldError("id");
                        setForm((prev) => ({ ...prev, id: e.target.value }));
                      }}
                      className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${
                        mode === "edit"
                          ? "cursor-not-allowed bg-[#F3F6F7] text-[#556C77]"
                          : ""
                      } ${inputBorderClass(Boolean(fieldErrors.id))}`}
                    />
                    <p className="mt-1 text-[11px] text-[#647985]">
                      Átomo Prolog seguro (
                      <code className="font-mono text-[#0E2630]">
                        ^[a-z][a-z0-9_]*$
                      </code>
                      ). Inmutable tras crear.
                    </p>
                    {fieldErrors.id && (
                      <p className="mt-1 text-[11px] text-[#BE123C]">
                        {fieldErrors.id}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="field-nombre_comercial_o_generico"
                      className="block text-xs font-medium text-[#29434F]"
                    >
                      Nombre comercial o genérico *
                    </label>
                    <input
                      id="field-nombre_comercial_o_generico"
                      type="text"
                      value={form.nombre_comercial_o_generico}
                      placeholder="Acetaminofen 500 mg (tableta recubierta)"
                      onChange={(e) => {
                        clearFieldError("nombre_comercial_o_generico");
                        setForm((prev) => ({
                          ...prev,
                          nombre_comercial_o_generico: e.target.value,
                        }));
                      }}
                      className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 ${inputBorderClass(
                        Boolean(fieldErrors.nombre_comercial_o_generico)
                      )}`}
                    />
                    {fieldErrors.nombre_comercial_o_generico && (
                      <p className="mt-1 text-[11px] text-[#BE123C]">
                        {fieldErrors.nombre_comercial_o_generico}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="field-principio_activo"
                      className="block text-xs font-medium text-[#29434F]"
                    >
                      Principio activo *
                    </label>
                    <input
                      id="field-principio_activo"
                      type="text"
                      value={form.principio_activo}
                      placeholder="acetaminofen"
                      onChange={(e) => {
                        clearFieldError("principio_activo");
                        setForm((prev) => ({
                          ...prev,
                          principio_activo: e.target.value,
                        }));
                      }}
                      className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                        Boolean(fieldErrors.principio_activo)
                      )}`}
                    />
                    {fieldErrors.principio_activo && (
                      <p className="mt-1 text-[11px] text-[#BE123C]">
                        {fieldErrors.principio_activo}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="field-clase_farmacologica"
                      className="block text-xs font-medium text-[#29434F]"
                    >
                      Clase farmacológica
                    </label>
                    <input
                      id="field-clase_farmacologica"
                      type="text"
                      value={form.clase_farmacologica}
                      placeholder="analgesico_antipiretico"
                      onChange={(e) => {
                        clearFieldError("clase_farmacologica");
                        setForm((prev) => ({
                          ...prev,
                          clase_farmacologica: e.target.value,
                        }));
                      }}
                      className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                        Boolean(fieldErrors.clase_farmacologica)
                      )}`}
                    />
                    <p className="mt-1 text-[11px] text-[#647985]">
                      Si se deja vacío se asignará{" "}
                      <code className="font-mono text-[#0E2630]">
                        sin_clasificar
                      </code>
                      .
                    </p>
                    {fieldErrors.clase_farmacologica && (
                      <p className="mt-1 text-[11px] text-[#BE123C]">
                        {fieldErrors.clase_farmacologica}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="field-presentacion"
                      className="block text-xs font-medium text-[#29434F]"
                    >
                      Presentación *
                    </label>
                    <input
                      id="field-presentacion"
                      type="text"
                      value={form.presentacion}
                      placeholder="Tableta recubierta 500 mg"
                      onChange={(e) => {
                        clearFieldError("presentacion");
                        setForm((prev) => ({
                          ...prev,
                          presentacion: e.target.value,
                        }));
                      }}
                      className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 ${inputBorderClass(
                        Boolean(fieldErrors.presentacion)
                      )}`}
                    />
                    {fieldErrors.presentacion && (
                      <p className="mt-1 text-[11px] text-[#BE123C]">
                        {fieldErrors.presentacion}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="field-via"
                      className="block text-xs font-medium text-[#29434F]"
                    >
                      Vía de administración *
                    </label>
                    <input
                      id="field-via"
                      type="text"
                      list="medication-via-options"
                      value={form.via}
                      placeholder="oral"
                      onChange={(e) => {
                        clearFieldError("via");
                        setForm((prev) => ({ ...prev, via: e.target.value }));
                      }}
                      className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                        Boolean(fieldErrors.via)
                      )}`}
                    />
                    <datalist id="medication-via-options">
                      <option value="oral" />
                      <option value="nasal" />
                      <option value="inhalatoria_oral" />
                      <option value="intravenosa" />
                      <option value="intramuscular" />
                      <option value="topica" />
                    </datalist>
                    {fieldErrors.via && (
                      <p className="mt-1 text-[11px] text-[#BE123C]">
                        {fieldErrors.via}
                      </p>
                    )}
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 pt-2 text-xs font-medium text-[#0E2630]">
                  <input
                    type="checkbox"
                    checked={form.activo}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, activo: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-[#C8D7DD] text-[#104B5A]"
                  />
                  <span>
                    Medicamento activo en catálogo y disponible en SWI-Prolog
                  </span>
                </label>
              </div>
            )}

            {activeTab === "seguridad" && (
              <div className="space-y-5">
                <div className="grid gap-4 rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-4 md:grid-cols-3">
                  <div>
                    <label
                      htmlFor="field-edad_min_anios"
                      className="block text-xs font-medium text-[#29434F]"
                    >
                      Edad mínima (años)
                    </label>
                    <input
                      id="field-edad_min_anios"
                      type="number"
                      step="0.01"
                      min={0}
                      max={130}
                      value={form.edad_min_anios}
                      placeholder="Sin límite inferior"
                      onChange={(e) => {
                        clearFieldError("edad_min_anios");
                        setForm((prev) => ({
                          ...prev,
                          edad_min_anios: e.target.value,
                        }));
                      }}
                      className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                        Boolean(fieldErrors.edad_min_anios)
                      )}`}
                    />
                    <p className="mt-1 text-[11px] text-[#647985]">
                      Vacío para sin restricción; acepta 0 o decimales (ej. 0.25).
                    </p>
                    {fieldErrors.edad_min_anios && (
                      <p className="mt-1 text-[11px] text-[#BE123C]">
                        {fieldErrors.edad_min_anios}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="field-edad_max_anios"
                      className="block text-xs font-medium text-[#29434F]"
                    >
                      Edad máxima (años)
                    </label>
                    <input
                      id="field-edad_max_anios"
                      type="number"
                      step="0.01"
                      min={0}
                      max={130}
                      value={form.edad_max_anios}
                      placeholder="Sin límite superior"
                      onChange={(e) => {
                        clearFieldError("edad_max_anios");
                        setForm((prev) => ({
                          ...prev,
                          edad_max_anios: e.target.value,
                        }));
                      }}
                      className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                        Boolean(fieldErrors.edad_max_anios)
                      )}`}
                    />
                    {fieldErrors.edad_max_anios && (
                      <p className="mt-1 text-[11px] text-[#BE123C]">
                        {fieldErrors.edad_max_anios}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="field-seguro_embarazo"
                      className="block text-xs font-medium text-[#29434F]"
                    >
                      Seguridad en embarazo *
                    </label>
                    <select
                      id="field-seguro_embarazo"
                      value={form.seguro_embarazo}
                      onChange={(e) => {
                        clearFieldError("seguro_embarazo");
                        setForm((prev) => ({
                          ...prev,
                          seguro_embarazo: e.target.value as PregnancySafety,
                        }));
                      }}
                      className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 ${inputBorderClass(
                        Boolean(fieldErrors.seguro_embarazo)
                      )}`}
                    >
                      <option value="si">si (compatible)</option>
                      <option value="precaucion">precaucion</option>
                      <option value="no">no (contraindicado)</option>
                      <option value="desconocido">desconocido</option>
                    </select>
                    {fieldErrors.seguro_embarazo && (
                      <p className="mt-1 text-[11px] text-[#BE123C]">
                        {fieldErrors.seguro_embarazo}
                      </p>
                    )}
                  </div>
                </div>

                <AtomListEditor
                  sectionKey="indicaciones"
                  title="Indicaciones terapéuticas *"
                  description="Identificadores de enfermedades candidatas donde aplica este medicamento (ej. dengue, influenza)."
                  placeholder="dengue"
                  addLabel="Agregar indicación"
                  emptyLabel="Debe definir al menos una indicación clínica."
                  items={form.indicaciones}
                  fieldErrors={fieldErrors}
                  onClearFieldError={clearFieldError}
                  onChange={(nextItems) =>
                    setForm((prev) => ({ ...prev, indicaciones: nextItems }))
                  }
                />

                <AtomListEditor
                  sectionKey="grupos_alergia"
                  title="Grupos de alergia y reactividad cruzada"
                  description="Átomos asociados al principio activo o clase (ej. aines, penicilina). Si se deja vacío se usará el principio activo."
                  placeholder="acetaminofen"
                  addLabel="Agregar grupo"
                  emptyLabel="Sin grupos explícitos (se usará el principio activo)."
                  items={form.grupos_alergia}
                  fieldErrors={fieldErrors}
                  onClearFieldError={clearFieldError}
                  onChange={(nextItems) =>
                    setForm((prev) => ({ ...prev, grupos_alergia: nextItems }))
                  }
                />

                <AtomListEditor
                  sectionKey="contraindicaciones"
                  title="Contraindicaciones"
                  description="Diagnósticos, condiciones crónicas o alergias que descartan este medicamento (ej. ulcera_peptica, dengue)."
                  placeholder="insuficiencia_hepatica_grave"
                  addLabel="Agregar contraindicación"
                  emptyLabel="Sin contraindicaciones adicionales registradas."
                  items={form.contraindicaciones}
                  fieldErrors={fieldErrors}
                  onClearFieldError={clearFieldError}
                  onChange={(nextItems) =>
                    setForm((prev) => ({
                      ...prev,
                      contraindicaciones: nextItems,
                    }))
                  }
                />

                <AtomListEditor
                  sectionKey="interacciones"
                  title="Interacciones medicamentosas"
                  description="Principios activos, sustancias o clases con interacción relevante (ej. warfarina, alcohol)."
                  placeholder="warfarina"
                  addLabel="Agregar interacción"
                  emptyLabel="Sin interacciones registradas."
                  items={form.interacciones}
                  fieldErrors={fieldErrors}
                  onClearFieldError={clearFieldError}
                  onChange={(nextItems) =>
                    setForm((prev) => ({ ...prev, interacciones: nextItems }))
                  }
                />
              </div>
            )}

            {activeTab === "posologia" && (
              <div className="space-y-6">
                <div className="space-y-4">
                  <h2 className="text-sm font-semibold text-[#0E2630]">
                    Posología de referencia
                  </h2>
                  <div className="grid gap-4 md:grid-cols-3">
                    <div>
                      <label
                        htmlFor="field-dosis_referencia.valor"
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Dosis de referencia (valor)
                      </label>
                      <input
                        id="field-dosis_referencia.valor"
                        type="number"
                        step="0.01"
                        min={0}
                        value={form.dosis_referencia.valor}
                        placeholder="Sin valor fijo (no aplica)"
                        onChange={(e) => {
                          clearFieldError("dosis_referencia.valor");
                          setForm((prev) => ({
                            ...prev,
                            dosis_referencia: {
                              ...prev.dosis_referencia,
                              valor: e.target.value,
                            },
                          }));
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                          Boolean(fieldErrors["dosis_referencia.valor"])
                        )}`}
                      />
                      {fieldErrors["dosis_referencia.valor"] && (
                        <p className="mt-1 text-[11px] text-[#BE123C]">
                          {fieldErrors["dosis_referencia.valor"]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="field-dosis_referencia.unidad"
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Unidad de dosis *
                      </label>
                      <input
                        id="field-dosis_referencia.unidad"
                        type="text"
                        value={form.dosis_referencia.unidad}
                        placeholder="mg"
                        onChange={(e) => {
                          clearFieldError("dosis_referencia.unidad");
                          setForm((prev) => ({
                            ...prev,
                            dosis_referencia: {
                              ...prev.dosis_referencia,
                              unidad: e.target.value,
                            },
                          }));
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                          Boolean(fieldErrors["dosis_referencia.unidad"])
                        )}`}
                      />
                      {fieldErrors["dosis_referencia.unidad"] && (
                        <p className="mt-1 text-[11px] text-[#BE123C]">
                          {fieldErrors["dosis_referencia.unidad"]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="field-dosis_referencia.frecuencia_horas"
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Frecuencia (horas) *
                      </label>
                      <input
                        id="field-dosis_referencia.frecuencia_horas"
                        type="number"
                        step="0.5"
                        min={0.5}
                        max={168}
                        value={form.dosis_referencia.frecuencia_horas}
                        placeholder="8"
                        onChange={(e) => {
                          clearFieldError("dosis_referencia.frecuencia_horas");
                          setForm((prev) => ({
                            ...prev,
                            dosis_referencia: {
                              ...prev.dosis_referencia,
                              frecuencia_horas: e.target.value,
                            },
                          }));
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                          Boolean(
                            fieldErrors["dosis_referencia.frecuencia_horas"]
                          )
                        )}`}
                      />
                      {fieldErrors["dosis_referencia.frecuencia_horas"] && (
                        <p className="mt-1 text-[11px] text-[#BE123C]">
                          {fieldErrors["dosis_referencia.frecuencia_horas"]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="field-dosis_referencia.max_diario"
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Máximo diario
                      </label>
                      <input
                        id="field-dosis_referencia.max_diario"
                        type="number"
                        step="0.01"
                        min={0}
                        value={form.dosis_referencia.max_diario}
                        placeholder="Sin techo numérico"
                        onChange={(e) => {
                          clearFieldError("dosis_referencia.max_diario");
                          setForm((prev) => ({
                            ...prev,
                            dosis_referencia: {
                              ...prev.dosis_referencia,
                              max_diario: e.target.value,
                            },
                          }));
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                          Boolean(fieldErrors["dosis_referencia.max_diario"])
                        )}`}
                      />
                      {fieldErrors["dosis_referencia.max_diario"] && (
                        <p className="mt-1 text-[11px] text-[#BE123C]">
                          {fieldErrors["dosis_referencia.max_diario"]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="field-dosis_referencia.max_diario_unidad"
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Unidad máximo diario
                      </label>
                      <input
                        id="field-dosis_referencia.max_diario_unidad"
                        type="text"
                        value={form.dosis_referencia.max_diario_unidad}
                        placeholder="mg"
                        onChange={(e) => {
                          clearFieldError("dosis_referencia.max_diario_unidad");
                          setForm((prev) => ({
                            ...prev,
                            dosis_referencia: {
                              ...prev.dosis_referencia,
                              max_diario_unidad: e.target.value,
                            },
                          }));
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                          Boolean(
                            fieldErrors["dosis_referencia.max_diario_unidad"]
                          )
                        )}`}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="field-dosis_referencia.poblacion"
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Población objetivo *
                      </label>
                      <input
                        id="field-dosis_referencia.poblacion"
                        type="text"
                        value={form.dosis_referencia.poblacion}
                        placeholder="adultos_y_adolescentes_12_mas"
                        onChange={(e) => {
                          clearFieldError("dosis_referencia.poblacion");
                          setForm((prev) => ({
                            ...prev,
                            dosis_referencia: {
                              ...prev.dosis_referencia,
                              poblacion: e.target.value,
                            },
                          }));
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                          Boolean(fieldErrors["dosis_referencia.poblacion"])
                        )}`}
                      />
                      {fieldErrors["dosis_referencia.poblacion"] && (
                        <p className="mt-1 text-[11px] text-[#BE123C]">
                          {fieldErrors["dosis_referencia.poblacion"]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="field-dosis_referencia.estado_verificacion"
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Estado de verificación *
                      </label>
                      <input
                        id="field-dosis_referencia.estado_verificacion"
                        type="text"
                        value={form.dosis_referencia.estado_verificacion}
                        placeholder="verificado"
                        onChange={(e) => {
                          clearFieldError(
                            "dosis_referencia.estado_verificacion"
                          );
                          setForm((prev) => ({
                            ...prev,
                            dosis_referencia: {
                              ...prev.dosis_referencia,
                              estado_verificacion: e.target.value,
                            },
                          }));
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                          Boolean(
                            fieldErrors["dosis_referencia.estado_verificacion"]
                          )
                        )}`}
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label
                        htmlFor="field-dosis_referencia.nota_posologia"
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Nota clínica de posología
                      </label>
                      <textarea
                        id="field-dosis_referencia.nota_posologia"
                        rows={2}
                        value={form.dosis_referencia.nota_posologia}
                        placeholder="Indicaciones de frecuencia, duración y precauciones de ficha técnica..."
                        onChange={(e) => {
                          clearFieldError("dosis_referencia.nota_posologia");
                          setForm((prev) => ({
                            ...prev,
                            dosis_referencia: {
                              ...prev.dosis_referencia,
                              nota_posologia: e.target.value,
                            },
                          }));
                        }}
                        className="mt-1 w-full rounded-lg border border-[#C8D7DD] bg-white px-3 py-2 text-xs outline-none focus:border-[#104B5A]"
                      />
                    </div>
                  </div>

                  {(Boolean(form.dosis_referencia.tabla_peso_kg?.length) ||
                    Boolean(form.dosis_referencia.dosis_por_kg_dia)) && (
                    <div className="rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-3.5 text-xs text-[#3B525E]">
                      <p className="font-semibold text-[#0E2630]">
                        Reglas ponderales asociadas (conservadas al guardar)
                      </p>
                      {form.dosis_referencia.tabla_peso_kg &&
                        form.dosis_referencia.tabla_peso_kg.length > 0 && (
                          <p className="mt-1">
                            Tabla por bandas de peso:{" "}
                            <span className="font-mono font-medium">
                              {form.dosis_referencia.tabla_peso_kg.length}{" "}
                              banda(s) configurada(s)
                            </span>
                            .
                          </p>
                        )}
                      {form.dosis_referencia.dosis_por_kg_dia && (
                        <p className="mt-1">
                          Posología por kg/día:{" "}
                          <span className="font-mono font-medium">
                            {String(
                              form.dosis_referencia.dosis_por_kg_dia.min ?? ""
                            )}
                            –
                            {String(
                              form.dosis_referencia.dosis_por_kg_dia.max ?? ""
                            )}{" "}
                            {String(
                              form.dosis_referencia.dosis_por_kg_dia.unidad ??
                                "mg/kg/dia"
                            )}
                          </span>
                          .
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-4 border-t border-[#EDF2F4] pt-5">
                  <h2 className="text-sm font-semibold text-[#0E2630]">
                    Fuente oficial (DailyMed / literatura)
                  </h2>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <label
                        htmlFor="field-fuente_dailymed.url"
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        URL de ficha clínica *
                      </label>
                      <input
                        id="field-fuente_dailymed.url"
                        type="url"
                        value={form.fuente_dailymed.url}
                        placeholder="https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=..."
                        onChange={(e) => {
                          clearFieldError("fuente_dailymed.url");
                          setForm((prev) => ({
                            ...prev,
                            fuente_dailymed: {
                              ...prev.fuente_dailymed,
                              url: e.target.value,
                            },
                          }));
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                          Boolean(fieldErrors["fuente_dailymed.url"])
                        )}`}
                      />
                      {fieldErrors["fuente_dailymed.url"] && (
                        <p className="mt-1 text-[11px] text-[#BE123C]">
                          {fieldErrors["fuente_dailymed.url"]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="field-fuente_dailymed.fecha_consulta"
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Fecha de consulta (YYYY-MM-DD) *
                      </label>
                      <input
                        id="field-fuente_dailymed.fecha_consulta"
                        type="date"
                        value={form.fuente_dailymed.fecha_consulta}
                        onChange={(e) => {
                          clearFieldError("fuente_dailymed.fecha_consulta");
                          setForm((prev) => ({
                            ...prev,
                            fuente_dailymed: {
                              ...prev.fuente_dailymed,
                              fecha_consulta: e.target.value,
                            },
                          }));
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs outline-none focus:ring-2 ${inputBorderClass(
                          Boolean(fieldErrors["fuente_dailymed.fecha_consulta"])
                        )}`}
                      />
                      {fieldErrors["fuente_dailymed.fecha_consulta"] && (
                        <p className="mt-1 text-[11px] text-[#BE123C]">
                          {fieldErrors["fuente_dailymed.fecha_consulta"]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="field-fuente_dailymed.seccion"
                        className="block text-xs font-medium text-[#29434F]"
                      >
                        Sección consultada *
                      </label>
                      <input
                        id="field-fuente_dailymed.seccion"
                        type="text"
                        value={form.fuente_dailymed.seccion}
                        placeholder="INDICATIONS AND USAGE, DOSAGE AND ADMINISTRATION"
                        onChange={(e) => {
                          clearFieldError("fuente_dailymed.seccion");
                          setForm((prev) => ({
                            ...prev,
                            fuente_dailymed: {
                              ...prev.fuente_dailymed,
                              seccion: e.target.value,
                            },
                          }));
                        }}
                        className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 ${inputBorderClass(
                          Boolean(fieldErrors["fuente_dailymed.seccion"])
                        )}`}
                      />
                      {fieldErrors["fuente_dailymed.seccion"] && (
                        <p className="mt-1 text-[11px] text-[#BE123C]">
                          {fieldErrors["fuente_dailymed.seccion"]}
                        </p>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="field-fuente_dailymed.setid"
                          className="block text-xs font-medium text-[#29434F]"
                        >
                          SetID (opcional)
                        </label>
                        <input
                          id="field-fuente_dailymed.setid"
                          type="text"
                          value={form.fuente_dailymed.setid}
                          placeholder="60b17fc3-..."
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              fuente_dailymed: {
                                ...prev.fuente_dailymed,
                                setid: e.target.value,
                              },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-[#C8D7DD] bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#104B5A]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="field-fuente_dailymed.producto_etiqueta"
                          className="block text-xs font-medium text-[#29434F]"
                        >
                          Producto etiqueta (opcional)
                        </label>
                        <input
                          id="field-fuente_dailymed.producto_etiqueta"
                          type="text"
                          value={form.fuente_dailymed.producto_etiqueta}
                          placeholder="Acetaminophen 500 mg tablet"
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              fuente_dailymed: {
                                ...prev.fuente_dailymed,
                                producto_etiqueta: e.target.value,
                              },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-[#C8D7DD] bg-white px-3 py-2 text-xs outline-none focus:border-[#104B5A]"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {prologFacts.length > 0 && (
                  <div className="space-y-2 border-t border-[#EDF2F4] pt-5">
                    <div className="flex items-center gap-2 text-[#0E2630]">
                      <Code2 className="h-4 w-4 text-[#104B5A]" strokeWidth={1.75} />
                      <h2 className="text-sm font-semibold">
                        Cláusulas Prolog generadas (solo lectura)
                      </h2>
                    </div>
                    <p className="text-xs text-[#556C77]">
                      Representación exacta publicada en SWI-Prolog tras guardar
                      en PostgreSQL:
                    </p>
                    <pre className="max-h-72 overflow-x-auto rounded-xl border border-[#DCE5E9] bg-[#0E2630] p-4 font-mono text-[11px] leading-relaxed text-[#E6F1F4]">
                      {prologFacts.join("\n")}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-[#06181C] p-5 text-white shadow-[0_14px_34px_-14px_rgba(7,26,33,0.35)]">
            <Link
              href="/admin/medicamentos"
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
                      ? "Crear medicamento"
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
