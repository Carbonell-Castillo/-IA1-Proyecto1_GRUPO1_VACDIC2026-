import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Cpu,
  ExternalLink,
  FileSearch,
  FileText,
  History,
  Lock,
  Pill,
  ShieldAlert,
  Stethoscope,
  XCircle,
} from "lucide-react";
import { ClinicalGraphPanel } from "@/components/ClinicalGraphPanel";
import { DownloadReportPdfButton } from "@/components/DownloadReportPdfButton";
import { RetryPageButton } from "@/components/RetryPageButton";
import { fetchSessionReport } from "@/lib/backend";
import {
  PHARMACY_DISCARD_CATEGORY_LABELS,
  PHARMACY_RESUMEN_LABELS,
  PHARMACY_STATUS_META,
  formatDateTimeWithSecondsGT,
  formatCalculatedDose,
  formatDoseSummary,
  formatDurationMMSS,
  formatTimeOnlyGT,
  getSafeExternalHttpUrl,
} from "@/lib/formatters";

export const dynamic = "force-dynamic";

interface SessionReportPageProps {
  params: Promise<{ sessionId: string }>;
}

const DIFFICULTY_LABELS: Record<string, string> = {
  facil: "Fácil",
  normal: "Normal",
  dificil: "Difícil",
};

const OUTCOME_META: Record<
  string,
  { label: string; badgeClass: string; summary: string }
> = {
  acierto: {
    label: "Acierto diagnóstico",
    badgeClass: "border-emerald-400/40 bg-emerald-400/15 text-emerald-200",
    summary:
      "El diagnóstico emitido coincide con la evaluación de SWI-Prolog y la referencia del expediente.",
  },
  parcial: {
    label: "Parcial · Evidencia incompleta",
    badgeClass: "border-amber-300/40 bg-amber-400/15 text-amber-200",
    summary:
      "El diagnóstico requiere mayor respaldo de hallazgos en la evaluación progresiva.",
  },
  desacierto: {
    label: "Desacierto diagnóstico",
    badgeClass: "border-rose-400/40 bg-rose-400/15 text-rose-200",
    summary:
      "El diagnóstico emitido difiere de la hipótesis principal sustentada para este caso.",
  },
  evidencia_insuficiente: {
    label: "Evidencia insuficiente",
    badgeClass: "border-white/25 bg-white/10 text-slate-200",
    summary:
      "No se reunieron criterios suficientes en el motor lógico al momento del cierre.",
  },
};

const CANDIDATE_STATUS_META: Record<
  string,
  {
    label: string;
    badgeClass: string;
    cardClass: string;
    icon: typeof CheckCircle2;
  }
> = {
  compatible: {
    label: "Compatible",
    badgeClass: "border-[#0F766E]/30 bg-white text-[#0F766E]",
    cardClass:
      "border-[#DCE5E9] border-l-4 border-l-[#0F766E] bg-[#F2FBF9]",
    icon: CheckCircle2,
  },
  descartada: {
    label: "Descartada",
    badgeClass: "border-[#BE123C]/30 bg-white text-[#BE123C]",
    cardClass:
      "border-[#DCE5E9] border-l-4 border-l-[#BE123C] bg-[#FFF5F6]",
    icon: XCircle,
  },
  evidencia_insuficiente: {
    label: "Evidencia insuficiente",
    badgeClass: "border-[#DCE5E9] bg-white text-[#3B525E]",
    cardClass: "border-[#DCE5E9] border-l-4 border-l-slate-400 bg-[#F7FAFB]",
    icon: Clock,
  },
};

export default async function SessionReportPage({
  params,
}: SessionReportPageProps) {
  const { sessionId } = await params;
  const result = await fetchSessionReport(sessionId);

  if (!result.ok || !result.data) {
    const isStillOpen = result.status === 409;
    const isNotFound = result.status === 404 || result.status === 422;

    return (
      <div className="space-y-6">
        <section
          className={`rounded-2xl border bg-white p-8 ${
            isStillOpen ? "border-amber-300" : "border-[#BE123C]/30"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                  isStillOpen
                    ? "bg-amber-50 text-amber-700"
                    : "bg-[#FFF1F2] text-[#BE123C]"
                }`}
              >
                {isStillOpen ? (
                  <Clock className="h-5 w-5" strokeWidth={1.75} />
                ) : isNotFound ? (
                  <FileSearch className="h-5 w-5" strokeWidth={1.75} />
                ) : (
                  <AlertCircle className="h-5 w-5" strokeWidth={1.75} />
                )}
              </span>
              <div>
                <h1 className="text-lg font-semibold text-[#0E2630]">
                  {isStillOpen
                    ? "Esta sesión clínica aún sigue abierta"
                    : isNotFound
                      ? "Informe de sesión no encontrado"
                      : "No se pudo cargar la resolución clínica"}
                </h1>
                <p className="mt-1 max-w-xl text-sm text-[#556C77]">
                  {result.error ??
                    "No fue posible recuperar el informe persistido de esta sesión."}
                </p>
                <p className="mt-2 font-mono text-xs text-[#556C77]">
                  Sesión: {sessionId}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!isStillOpen && !isNotFound && <RetryPageButton />}
              {isStillOpen && (
                <Link
                  href={`/consulta/${encodeURIComponent(sessionId)}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#104B5A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B3945]"
                >
                  <Stethoscope className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Volver a la consulta</span>
                </Link>
              )}
              <Link
                href="/historial"
                className="inline-flex items-center gap-2 rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] px-4 py-2 text-xs font-semibold text-[#0E2630] hover:bg-[#E7EEF1]"
              >
                <History className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Ir a Historial</span>
              </Link>
              <Link
                href="/casos"
                className="inline-flex items-center gap-2 rounded-xl border border-[#DCE5E9] bg-white px-4 py-2 text-xs font-semibold text-[#0E2630] hover:bg-[#F7FAFB]"
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Selector de Casos</span>
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const report = result.data;
  const outcomeMeta = OUTCOME_META[report.outcome] ?? OUTCOME_META.parcial;
  const farmacia = report.farmacia ?? null;
  const pharmacyStatus = farmacia
    ? PHARMACY_STATUS_META[farmacia.estado_farmacia] ?? {
        label: farmacia.estado_farmacia,
        badgeClass: "border-[#DCE5E9] bg-[#F7FAFB] text-[#3B525E]",
        boxClass: "border-[#DCE5E9] bg-[#F7FAFB] text-[#3B525E]",
      }
    : null;
  const pharmacySummary = farmacia
    ? PHARMACY_RESUMEN_LABELS[farmacia.resumen_codigo] ?? farmacia.resumen_codigo
    : null;
  const contradictions = report.contradicciones ?? [];

  return (
    <div className="space-y-6">
      <section className="bg-clinical-grid rounded-2xl border border-[#193845] p-6 text-white">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.08] px-2.5 py-0.5 text-xs font-medium text-teal-200">
                <Lock className="h-3 w-3" strokeWidth={1.75} />
                <span>Resolución inmutable</span>
              </span>
              <span className="rounded-lg border border-white/15 bg-white/[0.08] px-2.5 py-0.5 font-mono text-xs font-medium text-slate-200">
                {report.case_id}
              </span>
              <span className="rounded-lg border border-white/15 bg-white/[0.08] px-2.5 py-0.5 text-xs font-medium text-slate-200">
                Dificultad:{" "}
                {DIFFICULTY_LABELS[report.difficulty] ?? report.difficulty}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${outcomeMeta.badgeClass}`}
              >
                {outcomeMeta.label}
              </span>
            </div>

            <h1 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
              {report.case_title}
            </h1>
            <p className="max-w-3xl text-xs leading-relaxed text-slate-300">
              {outcomeMeta.summary}
            </p>
            <p className="font-mono text-[11px] tabular-nums text-slate-300">
              Sesión: {report.session_id} · Informe: {report.report_id}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <DownloadReportPdfButton
              sessionId={report.session_id}
              caseId={report.case_id}
            />
            <Link
              href={`/consulta/${encodeURIComponent(report.session_id)}`}
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
            >
              <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Ver expediente</span>
            </Link>
            <Link
              href="/historial"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
            >
              <History className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Historial</span>
            </Link>
            <Link
              href="/casos"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-[#0E2630] transition-colors hover:bg-[#EDF5F7]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Casos</span>
            </Link>
          </div>
        </div>

        <dl className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-white/15 bg-white/[0.06] p-3.5">
            <dt className="text-[11px] text-slate-300">Inicio de sesión (GT)</dt>
            <dd className="mt-1 font-mono text-xs font-semibold tabular-nums text-white">
              {formatDateTimeWithSecondsGT(report.started_at)}
            </dd>
          </div>
          <div className="rounded-xl border border-white/15 bg-white/[0.06] p-3.5">
            <dt className="text-[11px] text-slate-300">Cierre de sesión (GT)</dt>
            <dd className="mt-1 font-mono text-xs font-semibold tabular-nums text-white">
              {formatDateTimeWithSecondsGT(report.finished_at)}
            </dd>
          </div>
          <div className="rounded-xl border border-white/15 bg-white/[0.06] p-3.5">
            <dt className="text-[11px] text-slate-300">Duración congelada</dt>
            <dd
              data-testid="report-duration"
              className="mt-1 font-mono text-base font-semibold tabular-nums text-teal-200"
            >
              {formatDurationMMSS(report.duration_seconds)}
            </dd>
          </div>
          <div className="rounded-xl border border-white/15 bg-white/[0.06] p-3.5">
            <dt className="text-[11px] text-slate-300">
              Acciones · Pistas usadas
            </dt>
            <dd className="mt-1 font-mono text-base font-semibold tabular-nums text-white">
              {report.actions_count} · {report.hints_used}/{report.hints_limit}
            </dd>
          </div>
        </dl>
      </section>

      {report.referral_required && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-[#BE123C]/30 bg-[#FFF1F2] p-4 text-xs text-[#9F1239]"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <div>
            <p className="font-semibold">
              Signo de alarma clínica revelado durante la investigación
            </p>
            <p className="mt-0.5">
              El expediente cerró con al menos un signo de alarma positivo,
              indicando prioridad de referencia clínica en este caso académico.
            </p>
            {(report.alarmas ?? []).length > 0 && (
              <ul className="mt-2 space-y-1">
                {(report.alarmas ?? []).map((alarma) => (
                  <li key={alarma.regla_id} className="font-mono text-[11px]">
                    {alarma.evidencia_id} → {alarma.regla_id}
                  </li>
                ))}
              </ul>
            )}
            {(report.complicaciones ?? []).length > 0 && (
              <div className="mt-2">
                <p className="font-semibold">Complicaciones a vigilar</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {(report.complicaciones ?? []).map((comp) => (
                    <span
                      key={`${comp.regla_id}-${comp.complicacion_id}`}
                      className="rounded-md border border-[#BE123C]/30 bg-white px-2 py-0.5 font-mono text-[10px]"
                    >
                      {comp.complicacion_id}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <section className="grid gap-4 lg:grid-cols-3">
        <article className="rounded-2xl border border-[#DCE5E9] bg-white p-5">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#104B5A]">
            <ClipboardCheck className="h-4 w-4" strokeWidth={1.75} />
            <span>Diagnóstico del investigador</span>
          </p>
          <h2 className="mt-2 text-base font-semibold text-[#0E2630]">
            {report.user_diagnosis_name}
          </h2>
          <p className="mt-0.5 font-mono text-xs text-[#556C77]">
            {report.user_diagnosis}
          </p>
          {report.clinical_notes ? (
            <div className="mt-3 rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#556C77]">
                Nota clínica registrada
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#3B525E]">
                {report.clinical_notes}
              </p>
            </div>
          ) : (
            <p className="mt-3 text-xs text-[#556C77]">
              Sin nota clínica adicional al momento del cierre.
            </p>
          )}
        </article>

        <article className="rounded-2xl border border-[#DCE5E9] bg-white p-5">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#104B5A]">
            <Cpu className="h-4 w-4" strokeWidth={1.75} />
            <span>Evaluación SWI-Prolog</span>
          </p>
          <h2 className="mt-2 text-base font-semibold text-[#0E2630]">
            {report.engine_diagnosis_name}
          </h2>
          <p className="mt-0.5 font-mono text-xs text-[#556C77]">
            {report.engine_diagnosis}
          </p>
          <div className="mt-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#556C77]">
              Reglas activadas ({report.activated_rules.length})
            </p>
            {report.activated_rules.length === 0 ? (
              <p className="mt-1 text-xs text-[#556C77]">
                No se completaron reglas suficientes con los hallazgos revelados.
              </p>
            ) : (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {report.activated_rules.map((rule) => (
                  <span
                    key={rule}
                    className="rounded-md bg-[#0E2630] px-2 py-0.5 font-mono text-[10px] text-white"
                  >
                    {rule}
                  </span>
                ))}
              </div>
            )}
          </div>
        </article>

        <article className="rounded-2xl border border-[#DCE5E9] bg-white p-5">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#104B5A]">
            <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
            <span>Referencia del caso</span>
          </p>
          <h2 className="mt-2 text-base font-semibold text-[#0E2630]">
            {report.reference_diagnosis_name ?? "No determinada"}
          </h2>
          {report.reference_diagnosis && (
            <p className="mt-0.5 font-mono text-xs text-[#556C77]">
              {report.reference_diagnosis}
            </p>
          )}
          <p className="mt-3 text-xs leading-relaxed text-[#556C77]">
            Contrastada en SWI-Prolog sobre el expediente completo tras el
            cierre formal de la sesión.
          </p>
        </article>
      </section>

      {farmacia && pharmacyStatus ? (
        <section className="rounded-2xl border border-[#DCE5E9] bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EDF2F4] pb-4">
            <div>
              <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#104B5A]">
                <Pill className="h-4 w-4" strokeWidth={1.75} />
                <span>Recomendación farmacéutica y seguridad (SWI-Prolog)</span>
              </p>
              <h2 className="mt-1 text-base font-semibold text-[#0E2630]">
                {farmacia.estado_farmacia === "evidencia_insuficiente"
                  ? "No se emite recomendación terapéutica"
                  : `Conducta terapéutica para ${farmacia.diagnostico_evaluado_nombre}`}
              </h2>
              <p className="mt-0.5 text-xs text-[#556C77]">
                Base evaluada:{" "}
                <span className="font-medium text-[#0E2630]">
                  {farmacia.origen_diagnostico === "motor_prolog"
                    ? "Diagnóstico probable de SWI-Prolog"
                    : farmacia.origen_diagnostico === "evidencia_insuficiente"
                      ? "Sin diagnóstico sustentado por la sesión"
                      : "Diagnóstico propuesto por el investigador"}
                </span>{" "}
                (<span className="font-mono">{farmacia.diagnostico_evaluado}</span>)
              </p>
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${pharmacyStatus.badgeClass}`}
            >
              {pharmacyStatus.label}
            </span>
          </div>

          {pharmacySummary && (
            <div className={`rounded-xl border p-4 text-xs leading-relaxed ${pharmacyStatus.boxClass}`}>
              <p className="font-semibold">{pharmacySummary}</p>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0E2630]">
                  <CheckCircle2 className="h-4 w-4 text-[#0F766E]" strokeWidth={1.75} />
                  <span>Opciones seguras recomendadas</span>
                </h3>
                <span className="font-mono text-xs tabular-nums text-[#556C77]">
                  {farmacia.recomendados.length}
                </span>
              </div>

              {farmacia.recomendados.length === 0 ? (
                <p className="rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-4 text-xs text-[#556C77]">
                  {farmacia.estado_farmacia === "referencia_prioritaria"
                    ? "No se recomiendan fármacos ambulatorios por presencia de signos de alarma."
                    : farmacia.estado_farmacia === "evidencia_insuficiente"
                      ? "No se emitieron recomendaciones: los hallazgos revelados no sustentan una selección de tratamiento."
                    : farmacia.estado_farmacia === "datos_insuficientes"
                      ? "No se emitieron recomendaciones farmacológicas hasta completar edad o embarazo del paciente."
                      : "No quedaron opciones farmacológicas seguras tras aplicar los filtros del paciente."}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {farmacia.recomendados.map((med) => {
                    const sourceUrl = getSafeExternalHttpUrl(
                      med.fuente_dailymed?.url
                    );
                    return (
                      <article
                        key={`${med.medicamento_id}-${med.regla_id}`}
                        className="rounded-xl border border-[#DCE5E9] border-l-4 border-l-[#0F766E] bg-[#F2FBF9] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-semibold text-[#0E2630]">
                              {med.nombre}
                            </h4>
                            <p className="mt-0.5 text-xs text-[#3B525E]">
                              Principio activo: <strong>{med.principio_activo}</strong> · Vía:{" "}
                              <strong>{med.via}</strong>
                              {med.presentacion ? ` · ${med.presentacion}` : ""}
                            </p>
                          </div>
                          <span className="rounded-md bg-[#0E2630] px-2 py-0.5 font-mono text-[10px] text-white">
                            {med.regla_id}
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-[#3B525E]">
                          {formatDoseSummary(med.dosis_referencia)}
                        </p>
                        {med.dosis_calculada ? (
                          <p
                            data-testid={`dosis-calculada-${med.medicamento_id}`}
                            className="mt-1.5 text-xs leading-relaxed text-[#0E2630]"
                          >
                            <strong>Dosis por peso y edad:</strong>{" "}
                            {formatCalculatedDose(med.dosis_calculada)}{" "}
                            <span className="font-mono text-[10px] text-[#556C77]">
                              {med.dosis_calculada.regla_id}
                            </span>
                          </p>
                        ) : null}
                        {sourceUrl && (
                          <a
                            href={sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#104B5A] hover:underline"
                          >
                            <span>Referencia DailyMed</span>
                            <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                          </a>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}

              <div className="pt-2 space-y-2">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0E2630]">
                  <ArrowRight className="h-4 w-4 text-[#104B5A]" strokeWidth={1.75} />
                  <span>Alternativas seguras propuestas</span>
                </h3>
                {farmacia.alternativas.length === 0 ? (
                  <p className="rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-3.5 text-xs text-[#556C77]">
                    No se propusieron alternativas farmacológicas adicionales para esta conducta.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {farmacia.alternativas.map((alt) => (
                      <div
                        key={`${alt.medicamento_id}-${alt.reemplaza_a_medicamento_id}`}
                        className="rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#0E2630]">
                            {alt.nombre}
                          </span>
                          <span className="rounded-md bg-[#0E2630] px-2 py-0.5 font-mono text-[10px] text-white">
                            {alt.regla_id}
                          </span>
                        </div>
                        <p className="mt-1 text-[#3B525E]">
                          Principio activo alternativo: <strong>{alt.principio_activo}</strong> · Reemplaza a{" "}
                          <strong>{alt.reemplaza_a_nombre}</strong>
                        </p>
                        {alt.dosis_calculada ? (
                          <p className="mt-1 text-[#0E2630]">
                            <strong>Dosis por peso y edad:</strong>{" "}
                            {formatCalculatedDose(alt.dosis_calculada)}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3 lg:col-span-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0E2630]">
                  <Ban className="h-4 w-4 text-[#BE123C]" strokeWidth={1.75} />
                  <span>Medicamentos descartados por seguridad</span>
                </h3>
                <span className="font-mono text-xs tabular-nums text-[#556C77]">
                  {farmacia.descartados.length}
                </span>
              </div>

              {farmacia.descartados.length === 0 ? (
                <p className="rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-4 text-xs text-[#556C77]">
                  No se registraron descartes terapéuticos por seguridad para este perfil de paciente.
                </p>
              ) : (
                <div className="space-y-2">
                  {farmacia.descartados.map((item, idx) => (
                    <article
                      key={`${item.medicamento_id}-${item.categoria}-${item.dato_paciente}-${idx}`}
                      className="rounded-xl border border-[#DCE5E9] border-l-4 border-l-[#BE123C] bg-[#FFF5F6] p-3.5 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h4 className="font-semibold text-[#0E2630]">
                            {item.nombre}
                          </h4>
                          <p className="mt-0.5 text-[#3B525E]">
                            Filtro:{" "}
                            <strong>
                              {PHARMACY_DISCARD_CATEGORY_LABELS[item.categoria] ??
                                item.categoria}
                            </strong>{" "}
                            · Dato clínico:{" "}
                            <span className="font-mono text-[#0E2630]">
                              {item.dato_paciente}
                            </span>
                          </p>
                        </div>
                        <span className="rounded-md bg-[#0E2630] px-2 py-0.5 font-mono text-[10px] text-white">
                          {item.regla_id}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-[#DCE5E9] bg-white p-6 space-y-2">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#104B5A]">
            <Pill className="h-4 w-4" strokeWidth={1.75} />
            <span>Recomendación farmacéutica y seguridad (SWI-Prolog)</span>
          </p>
          <p className="rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-4 text-xs text-[#556C77]">
            No se registró desglose farmacéutico detallado en este informe persistido.
          </p>
        </section>
      )}

      <section
        className={`rounded-2xl border p-5 ${
          contradictions.length > 0
            ? "border-amber-300 bg-amber-50/70"
            : "border-[#DCE5E9] bg-white"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#0E2630]">
            <AlertTriangle
              className={`h-4 w-4 ${
                contradictions.length > 0 ? "text-amber-700" : "text-[#104B5A]"
              }`}
              strokeWidth={1.75}
            />
            <span>Contradicciones detectadas en declaraciones</span>
          </h2>
          <span
            className={`font-mono text-xs tabular-nums ${
              contradictions.length > 0 ? "text-amber-900" : "text-[#556C77]"
            }`}
          >
            {contradictions.length}
          </span>
        </div>
        {contradictions.length === 0 ? (
          <p className="mt-3 rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-3.5 text-xs text-[#556C77]">
            No se detectaron contradicciones entre las declaraciones y los hallazgos clínicos registrados al cierre.
          </p>
        ) : (
          <div className="mt-3 grid gap-2.5 md:grid-cols-2">
            {contradictions.map((c) => (
              <div
                key={`${c.regla_id}-${c.id_1}-${c.id_2}`}
                className="rounded-xl border border-amber-300 bg-white p-3.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-amber-900">
                    {c.id_1} vs {c.id_2}
                  </span>
                  <span className="rounded-md bg-[#0E2630] px-2 py-0.5 font-mono text-[10px] text-white">
                    {c.regla_id}
                  </span>
                </div>
                <p className="mt-1.5 text-[#3B525E]">{c.motivo}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-[#DCE5E9] bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b border-[#EDF2F4] pb-3">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-[#104B5A]" strokeWidth={1.75} />
              <h2 className="text-sm font-semibold text-[#0E2630]">
                Desglose persistido de hipótesis (SWI-Prolog)
              </h2>
            </div>
            <span className="font-mono text-xs tabular-nums text-[#556C77]">
              {report.evaluacion_prolog.length} candidatas
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {report.evaluacion_prolog.length === 0 ? (
              <p className="rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-6 text-center text-xs text-[#556C77]">
                No se registró evaluación detallada de hipótesis para esta sesión.
              </p>
            ) : (
              report.evaluacion_prolog.map((cand) => {
                const statusMeta =
                  CANDIDATE_STATUS_META[cand.estado] ??
                  CANDIDATE_STATUS_META.evidencia_insuficiente;
                const StatusIcon = statusMeta.icon;

                return (
                  <article
                    key={cand.id}
                    className={`rounded-xl border p-4 ${statusMeta.cardClass}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-[#0E2630]">
                          {cand.nombre}
                        </h3>
                        <p className="font-mono text-[11px] text-[#556C77]">
                          {cand.id}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                      >
                        <StatusIcon className="h-3 w-3" strokeWidth={2} />
                        <span>{statusMeta.label}</span>
                      </span>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-[#3B525E]">
                      {cand.explicacion ||
                        "Sin explicación detallada registrada para los hallazgos consultados."}
                    </p>

                    {cand.reglas_activadas.length > 0 ? (
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {cand.reglas_activadas.map((rule) => (
                          <span
                            key={rule}
                            className="rounded-md bg-[#0E2630] px-2 py-0.5 font-mono text-[10px] text-white"
                          >
                            {rule}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-[11px] text-[#556C77]">
                        Sin reglas específicas activadas para esta hipótesis.
                      </p>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-[#DCE5E9] bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b border-[#EDF2F4] pb-3">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#104B5A]" strokeWidth={1.75} />
              <h2 className="text-sm font-semibold text-[#0E2630]">
                Bitácora cronológica congelada
              </h2>
            </div>
            <span className="font-mono text-xs tabular-nums text-[#556C77]">
              {report.actions_count} registro(s)
            </span>
          </div>

          {report.bitacora.length === 0 ? (
            <p className="mt-4 rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-6 text-center text-xs text-[#556C77]">
              La sesión se cerró sin hallazgos consultados en bitácora.
            </p>
          ) : (
            <ol className="mt-4 space-y-2.5">
              {report.bitacora.map((entry) => (
                <li
                  key={`${entry.sequence_order}-${entry.target_id}`}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-3 text-xs"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="rounded-md bg-[#0E2630] px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-white">
                      #{String(entry.sequence_order).padStart(2, "0")}
                    </span>
                    <div>
                      <p className="font-medium text-[#0E2630]">
                        {entry.resumen}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-[#556C77]">
                        {entry.categoria} · {entry.target_id}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#556C77]">
                    {formatTimeOnlyGT(entry.created_at)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <div id="grafo-clinico">
        <ClinicalGraphPanel
          sessionId={report.session_id}
          mode="report"
          title="Grafo clínico de la resolución (Enfermedad · Síntoma · Medicamento)"
        />
      </div>

      <p className="rounded-xl border border-[#DCE5E9] bg-white px-4 py-3 text-center text-[11px] text-[#556C77]">
        Simulación académica con inferencia lógica en SWI-Prolog. Los resultados
        diagnósticos y farmacéuticos tienen fines exclusivamente educativos y no
        constituyen prescripción médica real.
      </p>
    </div>
  );
}
