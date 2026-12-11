export type PregnancySafety = "si" | "no" | "precaucion" | "desconocido";

export interface AdminMedicationFieldIssue {
  field: string;
  message: string;
}

export interface AdminMedicationCounts {
  indicaciones: number;
  contraindicaciones: number;
  interacciones: number;
  grupos_alergia: number;
}

export interface AdminMedicationSummaryItem {
  id: string;
  nombre_comercial_o_generico: string;
  principio_activo: string;
  clase_farmacologica: string;
  presentacion: string;
  via: string;
  edad_min_anios: number | string | null;
  edad_max_anios: number | string | null;
  seguro_embarazo: PregnancySafety | string;
  estado_verificacion: string;
  activo: boolean;
  counts: AdminMedicationCounts;
}

export interface AdminMedicationListResponse {
  items: AdminMedicationSummaryItem[];
  total: number;
}

export interface AdminDosisReferencia {
  valor: number | string | null;
  unidad: string;
  poblacion: string;
  frecuencia_horas: number | string;
  max_diario: number | string | null;
  max_diario_unidad: string;
  estado_verificacion: string;
  nota_posologia: string | null;
  tabla_peso_kg?: Array<Record<string, unknown>> | null;
  dosis_por_kg_dia?: Record<string, unknown> | null;
}

export interface AdminFuenteDailyMed {
  url: string;
  setid: string | null;
  producto_etiqueta: string | null;
  seccion: string;
  fecha_consulta: string;
}

export interface AdminMedicationWritePayload {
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
  edad_min_anios: number | null;
  edad_max_anios: number | null;
  seguro_embarazo: PregnancySafety;
  dosis_referencia: AdminDosisReferencia;
  fuente_dailymed: AdminFuenteDailyMed;
  activo: boolean;
}

export interface AdminMedicationDetail extends AdminMedicationWritePayload {
  prolog_facts: string[];
}

export interface AdminMedicationApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
  code?: string;
  retryable?: boolean;
  fieldErrors: Record<string, string>;
  errorsList: AdminMedicationFieldIssue[];
}

function parseErrorsPayload(
  payload: Record<string, unknown> | null,
  fallbackMessage: string
): {
  error: string;
  fieldErrors: Record<string, string>;
  errorsList: AdminMedicationFieldIssue[];
} {
  const fieldErrors: Record<string, string> = {};
  const errorsList: AdminMedicationFieldIssue[] = [];

  if (payload && Array.isArray(payload.errors)) {
    for (const item of payload.errors) {
      if (
        item &&
        typeof item === "object" &&
        typeof (item as Record<string, unknown>).field === "string" &&
        typeof (item as Record<string, unknown>).message === "string"
      ) {
        const field = String((item as Record<string, unknown>).field);
        const message = String((item as Record<string, unknown>).message);
        if (!fieldErrors[field]) {
          fieldErrors[field] = message;
        }
        errorsList.push({ field, message });
      }
    }
  } else if (payload && Array.isArray(payload.detail)) {
    for (const item of payload.detail) {
      if (item && typeof item === "object") {
        const rec = item as Record<string, unknown>;
        const loc = Array.isArray(rec.loc)
          ? rec.loc.filter((part) => part !== "body").map(String)
          : [];
        const field = loc.length > 0 ? loc.join(".") : "id";
        const message =
          typeof rec.msg === "string" ? rec.msg : "Valor inválido en el campo.";
        if (!fieldErrors[field]) {
          fieldErrors[field] = message;
        }
        errorsList.push({ field, message });
      }
    }
  }

  const error =
    typeof payload?.detail === "string" ? payload.detail : fallbackMessage;
  return { error, fieldErrors, errorsList };
}

async function callAdminMedicationsApi<T>(
  url: string,
  options: RequestInit,
  fallbackError: string
): Promise<AdminMedicationApiResult<T>> {
  try {
    const response = await fetch(url, {
      ...options,
      cache: "no-store",
    });
    const text = await response.text();
    let payload: Record<string, unknown> | null = null;
    try {
      payload = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const parsed = parseErrorsPayload(
        payload,
        `${fallbackError} (HTTP ${response.status}).`
      );
      return {
        ok: false,
        status: response.status,
        error: parsed.error,
        code: typeof payload?.code === "string" ? payload.code : undefined,
        retryable:
          typeof payload?.retryable === "boolean"
            ? payload.retryable
            : response.status === 503,
        fieldErrors: parsed.fieldErrors,
        errorsList: parsed.errorsList,
      };
    }

    return {
      ok: true,
      status: response.status,
      data: payload as unknown as T,
      fieldErrors: {},
      errorsList: [],
    };
  } catch (err) {
    return {
      ok: false,
      status: 503,
      error:
        err instanceof Error
          ? `No se pudo contactar el servicio (${err.message}).`
          : fallbackError,
      retryable: true,
      fieldErrors: {},
      errorsList: [],
    };
  }
}

export async function fetchAdminMedicationsFromClient(): Promise<
  AdminMedicationApiResult<AdminMedicationListResponse>
> {
  return callAdminMedicationsApi<AdminMedicationListResponse>(
    "/api/admin/medications",
    { method: "GET" },
    "No se pudo cargar el listado del catálogo farmacéutico."
  );
}

export async function fetchAdminMedicationDetailFromClient(
  medicationId: string
): Promise<AdminMedicationApiResult<AdminMedicationDetail>> {
  return callAdminMedicationsApi<AdminMedicationDetail>(
    `/api/admin/medications/${encodeURIComponent(medicationId)}`,
    { method: "GET" },
    "No se pudo cargar el detalle del medicamento."
  );
}

export async function createAdminMedicationFromClient(
  payload: AdminMedicationWritePayload
): Promise<AdminMedicationApiResult<AdminMedicationDetail>> {
  return callAdminMedicationsApi<AdminMedicationDetail>(
    "/api/admin/medications",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "No se pudo registrar el medicamento."
  );
}

export async function updateAdminMedicationFromClient(
  medicationId: string,
  payload: AdminMedicationWritePayload
): Promise<AdminMedicationApiResult<AdminMedicationDetail>> {
  return callAdminMedicationsApi<AdminMedicationDetail>(
    `/api/admin/medications/${encodeURIComponent(medicationId)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "No se pudieron guardar los cambios del medicamento."
  );
}
