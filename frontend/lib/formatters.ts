export const GUATEMALA_TIME_ZONE = "America/Guatemala";

export function formatDurationMMSS(
  totalSeconds: number | null | undefined,
  fallback = "En curso"
): string {
  if (totalSeconds === null || totalSeconds === undefined || !Number.isFinite(totalSeconds)) {
    return fallback;
  }
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatDateTimeGT(iso: string | null | undefined): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat("es-GT", {
    timeZone: GUATEMALA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(parsed);
}

export function formatDateTimeWithSecondsGT(
  iso: string | null | undefined
): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat("es-GT", {
    timeZone: GUATEMALA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(parsed);
}

export function formatTimeOnlyGT(iso: string | null | undefined): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat("es-GT", {
    timeZone: GUATEMALA_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(parsed);
}

export const PHARMACY_STATUS_META: Record<
  string,
  { label: string; badgeClass: string; boxClass: string }
> = {
  referencia_prioritaria: {
    label: "Referencia médica prioritaria",
    badgeClass: "border-[#BE123C]/30 bg-[#FFF1F2] text-[#BE123C]",
    boxClass: "border-[#BE123C]/30 bg-[#FFF1F2] text-[#9F1239]",
  },
  alternativa_recomendada: {
    label: "Alternativa segura recomendada",
    badgeClass: "border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E]",
    boxClass: "border-[#0F766E]/30 bg-[#F0FDFA] text-[#115E59]",
  },
  recomendado: {
    label: "Tratamiento seguro recomendado",
    badgeClass: "border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E]",
    boxClass: "border-[#0F766E]/30 bg-[#F0FDFA] text-[#115E59]",
  },
  datos_insuficientes: {
    label: "Datos del paciente insuficientes",
    badgeClass: "border-amber-300 bg-amber-50 text-amber-900",
    boxClass: "border-amber-300 bg-amber-50 text-amber-900",
  },
  evidencia_insuficiente: {
    label: "Evidencia clínica insuficiente",
    badgeClass: "border-amber-300 bg-amber-50 text-amber-900",
    boxClass: "border-amber-300 bg-amber-50 text-amber-900",
  },
  sin_opcion_segura: {
    label: "Sin opción segura en catálogo",
    badgeClass: "border-[#BE123C]/30 bg-[#FFF1F2] text-[#BE123C]",
    boxClass: "border-[#BE123C]/30 bg-[#FFF1F2] text-[#9F1239]",
  },
};

export const PHARMACY_RESUMEN_LABELS: Record<string, string> = {
  referir_a_medico_de_inmediato_por_alarma:
    "Existen signos de alarma activos; la prioridad clínica es referir a atención médica inmediata sin prescribir manejo ambulatorio.",
  referir_a_medico_sin_opcion_segura_en_catalogo:
    "Ningún medicamento evaluado superó todos los filtros de seguridad para este paciente; se recomienda referencia médica.",
  completar_edad_o_embarazo_antes_de_recomendar:
    "Se requiere confirmar edad exacta o estado de embarazo antes de emitir una recomendación farmacológica segura.",
  no_recomendar_por_evidencia_insuficiente:
    "La evidencia revelada en esta sesión no sustenta un diagnóstico para seleccionar tratamiento. No se emite una recomendación farmacológica; continúe la evaluación o solicite valoración médica.",
  alternativa_con_otro_principio_activo_segura:
    "Se descartaron opciones por riesgo clínico y SWI-Prolog propone alternativas seguras con otro principio activo.",
  opciones_terapeuticas_seguras_disponibles:
    "Todas las opciones recomendadas superaron los filtros de alergias, contraindicaciones, edad, embarazo e interacciones.",
  revision_clinica_requerida:
    "Se requiere revisión clínica individualizada antes de definir el esquema terapéutico.",
};

export const PHARMACY_DISCARD_CATEGORY_LABELS: Record<string, string> = {
  alergia: "Alergia",
  contraindicacion: "Contraindicación",
  edad: "Edad",
  embarazo: "Embarazo",
  interaccion: "Interacción",
  alarma: "Signo de alarma",
};

const DOSE_STATUS_LABELS: Record<string, string> = {
  dato_faltante: "falta un dato del paciente",
  fuera_de_alcance: "fuera del rango documentado",
  contraindicado: "contraindicado para este paciente",
};

// Dosis por peso y edad calculada por dosis.pl (O07); null si no hay cálculo.
export function formatCalculatedDose(
  dosis:
    | {
        estado: string;
        valor: number | null;
        unidad: string | null;
        frecuencia_horas: number | null;
        max_diario: string | null;
        regla_id: string;
        motivo: string;
      }
    | null
    | undefined
): string | null {
  if (!dosis) return null;
  if (dosis.estado === "calculada" && dosis.valor !== null) {
    let text = `${dosis.valor} ${dosis.unidad ?? ""}`.trim();
    if (dosis.frecuencia_horas !== null) text += ` cada ${dosis.frecuencia_horas} h`;
    if (dosis.max_diario) text += ` (máx. ${dosis.max_diario} en 24 h)`;
    return text;
  }
  const label = DOSE_STATUS_LABELS[dosis.estado] ?? dosis.estado;
  return `No calculada: ${label} (${dosis.motivo.replace(/_/g, " ")})`;
}

export function formatDoseSummary(
  dosis: Record<string, unknown> | null | undefined
): string {
  if (!dosis) return "Consultar referencia posológica estándar.";
  const parts: string[] = [];
  if (dosis.valor !== undefined && dosis.valor !== null && dosis.unidad) {
    parts.push(`${String(dosis.valor)} ${String(dosis.unidad)}`);
  }
  if (dosis.frecuencia_horas !== undefined && dosis.frecuencia_horas !== null) {
    parts.push(`cada ${String(dosis.frecuencia_horas)} h`);
  }
  if (
    dosis.max_diario !== undefined &&
    dosis.max_diario !== null &&
    dosis.max_diario_unidad
  ) {
    parts.push(
      `máx. ${String(dosis.max_diario)} ${String(dosis.max_diario_unidad)} en 24 h`
    );
  }
  const nota =
    typeof dosis.nota_posologia === "string" ? dosis.nota_posologia.trim() : "";
  if (parts.length > 0 && nota) {
    return `${parts.join(" · ")} — ${nota}`;
  }
  if (nota) return nota;
  if (parts.length > 0) return parts.join(" · ");
  return "Consultar referencia posológica estándar.";
}

export function getSafeExternalHttpUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
