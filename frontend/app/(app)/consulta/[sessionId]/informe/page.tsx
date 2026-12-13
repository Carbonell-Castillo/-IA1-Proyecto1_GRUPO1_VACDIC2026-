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
    badgeClass: "bg-emerald-400/15 text-emerald-200",
    summary:
      "El diagnóstico emitido coincide con la evaluación de SWI-Prolog y la referencia del expediente.",
  },
  parcial: {
    label: "Parcial · Evidencia incompleta",
    badgeClass: "bg-amber-400/15 text-amber-200",
    summary:
      "El diagnóstico requiere mayor respaldo de hallazgos en la evaluación progresiva.",
  },
  desacierto: {
    label: "Desacierto diagnóstico",
    badgeClass: "bg-rose-400/15 text-rose-200",
    summary:
      "El diagnóstico emitido difiere de la hipótesis principal sustentada para este caso.",
  },
  evidencia_insuficiente: {
    label: "Evidencia insuficiente",
    badgeClass: "bg-white/10 text-slate-200",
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
    badgeClass: "bg-white text-[#0B6B5F]",
    cardClass: "border-l-4 border-l-[#0BB59B] bg-[#EFFBF9]",
    icon: CheckCircle2,
  },
  descartada: {
    label: "Descartada",
    badgeClass: "bg-white text-[#BE123C]",
    cardClass: "border-l-4 border-l-[#BE123C] bg-[#FFF4F5]",
    icon: XCircle,
  },
  evidencia_insuficiente: {
    label: "Evidencia insuficiente",
    badgeClass: "bg-white text-[#38535E]",
    cardClass: "border-l-4 border-l-slate-300 bg-[#F4F8F9]",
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
      <section className="relative w-full overflow-hidden bg-white py-14 sm:py-20">
        <img
          src="/images/fondo_burbujas.jpeg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-80"
        />
        <div className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <section className="rounded-3xl bg-white/95 p-8 shadow-[0_16px_42px_-16px_rgba(7,26,33,0.12)] backdrop-blur-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                {isStillOpen ? (
                  <Clock
                    className="mt-0.5 h-6 w-6 shrink-0 text-amber-600"
                    strokeWidth={1.75}
                  />
                ) : isNotFound ? (
                  <FileSearch
                    className="mt-0.5 h-6 w-6 shrink-0 text-[#BE123C]"
                    strokeWidth={1.75}
                  />
                ) : (
                  <AlertCircle
                    className="mt-0.5 h-6 w-6 shrink-0 text-[#BE123C]"
                    strokeWidth={1.75}
                  />
                )}
                <div>
                  <h1 className="font-display text-xl font-bold text-[#071A21]">
                    {isStillOpen
                      ? "Esta sesión clínica aún sigue abierta"
                      : isNotFound
                        ? "Informe de sesión no encontrado"
                        : "No se pudo cargar la resolución clínica"}
                  </h1>
                  <p className="mt-1 max-w-xl text-sm text-[#48636E]">
                    {result.error ??
                      "No fue posible recuperar el informe persistido de esta sesión."}
                  </p>
                  <p className="mt-2 font-mono text-xs text-[#48636E]">
                    Sesión: {sessionId}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {!isStillOpen && !isNotFound && <RetryPageButton />}
                {isStillOpen && (
                  <Link
                    href={`/consulta/${encodeURIComponent(sessionId)}`}
                    className="inline-flex items-center gap-2 rounded-full bg-[#0BB59B] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#099B84]"
                  >
                    <Stethoscope className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Volver a la consulta</span>
                  </Link>
                )}
                <Link
                  href="/historial"
                  className="inline-flex items-center gap-2 rounded-full bg-[#F1F7F8] px-5 py-2.5 text-xs font-semibold text-[#071A21] hover:bg-[#E1EFEF]"
                >
                  <History className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Ir a Historial</span>
                </Link>
                <Link
                  href="/casos"
                  className="inline-flex items-center gap-2 rounded-full bg-[#071A21] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#104B5A]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Selector de Casos</span>
                </Link>
              </div>
            </div>
          </section>
        </div>
      </section>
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
  const totalCandidates = report.evaluacion_prolog.length;
  const resolvedCandidates = report.evaluacion_prolog.filter(
    (c) => c.estado !== "evidencia_insuficiente"
  ).length;
  const resolvedPct =
    totalCandidates > 0
      ? Math.round((resolvedCandidates / totalCandidates) * 100)
      : 0;
  const topScorePct =
    totalCandidates > 0
      ? Math.max(
          0,
          ...report.evaluacion_prolog.map((c) => c.puntaje_academico ?? 0)
        )
      : 0;
  const hintsLeftPct =
    report.hints_limit > 0
      ? Math.round(
          ((report.hints_limit - report.hints_used) / report.hints_limit) * 100
        )
      : 100;
  const pharmacySafeCount = farmacia ? farmacia.recomendados.length : 0;
  const pharmacyDiscardCount = farmacia ? farmacia.descartados.length : 0;
  const pharmacyTotalEval = pharmacySafeCount + pharmacyDiscardCount;
  const pharmacySafePct =
    pharmacyTotalEval > 0
      ? Math.round((pharmacySafeCount / pharmacyTotalEval) * 100)
      : farmacia && farmacia.estado_farmacia === "referencia_prioritaria"
        ? 0
        : 100;

  const ringRadius = 32;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = (pct: number) =>
    ringCirc - (Math.min(100, Math.max(0, pct)) / 100) * ringCirc;

  return (
    <div className="w-full">
      {/* Cabecera oscura compacta de expediente */}
      <section className="w-full bg-[#06181C] py-8 text-white sm:py-10">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-0.5 text-xs font-medium text-[#14D3B4]">
                  <Lock className="h-3 w-3" strokeWidth={1.75} />
                  <span>Resolución inmutable</span>
                </span>
                <span className="rounded-lg bg-white/10 px-2.5 py-0.5 font-mono text-xs font-medium text-slate-200">
                  {report.case_id}
                </span>
                <span className="rounded-lg bg-white/10 px-2.5 py-0.5 text-xs font-medium text-slate-200">
                  Dificultad:{" "}
                  {DIFFICULTY_LABELS[report.difficulty] ?? report.difficulty}
                </span>
                <span
                  className={`rounded-full px-3 py-0.5 text-xs font-semibold ${outcomeMeta.badgeClass}`}
                >
                  {outcomeMeta.label}
                </span>
              </div>

              <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {report.case_title}
              </h1>
              <p className="max-w-3xl text-sm leading-relaxed text-slate-300">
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
                className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
              >
                <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Ver expediente</span>
              </Link>
              <Link
                href="/historial"
                className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
              >
                <History className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Historial</span>
              </Link>
              <Link
                href="/casos"
                className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-xs font-semibold text-[#071A21] transition-colors hover:bg-[#E8FAF7]"
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Casos</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Cuerpo scrollable del informe sobre fondo_grafos.jpeg */}
      <section className="relative w-full overflow-hidden bg-[#F5FBFA] py-10 sm:py-12">
        <img
          src="/images/fondo_grafos.jpeg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50"
        />

        <div className="relative z-10 mx-auto max-w-[1440px] space-y-6 px-4 sm:px-6 lg:px-10">
      {report.referral_required && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-3xl bg-[#FFF1F2] p-5 text-xs text-[#9F1239] shadow-[0_14px_34px_-16px_rgba(190,18,60,0.2)]"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.75} />
          <div>
            <p className="text-sm font-bold">
              Signo de alarma clínica revelado durante la investigación
            </p>
            <p className="mt-1">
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
                      className="rounded-md bg-white px-2 py-0.5 font-mono text-[10px]"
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

      {/* Bloque ejecutivo bicolor (estilo Captura 6): Veredicto + Telemetría y reglas */}
      <section className="grid overflow-hidden rounded-3xl shadow-[0_20px_50px_-18px_rgba(7,26,33,0.22)] lg:grid-cols-12">
        <div className="flex flex-col justify-between bg-[#0BB59B] p-7 text-white sm:p-8 lg:col-span-5">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">
                <ClipboardCheck className="h-3.5 w-3.5" strokeWidth={1.85} />
                <span>Veredicto clínico</span>
              </span>
              <span className="font-mono text-[11px] text-white/85">
                {report.case_id}
              </span>
            </div>

            <div className="grid gap-4 border-t border-white/20 pt-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-white/85">
                  Diagnóstico del investigador
                </p>
                <h2 className="mt-1 font-display text-xl font-bold leading-snug text-white">
                  {report.user_diagnosis_name}
                </h2>
                <p className="mt-0.5 font-mono text-[11px] text-white/80">
                  {report.user_diagnosis}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-white/85">
                  Evaluación SWI-Prolog
                </p>
                <h2 className="mt-1 font-display text-xl font-bold leading-snug text-white">
                  {report.engine_diagnosis_name}
                </h2>
                <p className="mt-0.5 font-mono text-[11px] text-white/80">
                  {report.engine_diagnosis}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#071A21]/15 p-4">
              <p className="text-xs font-medium text-white/85">
                Referencia del caso
              </p>
              <p className="mt-0.5 font-display text-base font-bold text-white">
                {report.reference_diagnosis_name ?? "No determinada"}
              </p>
              {report.clinical_notes && (
                <p className="mt-2 text-xs leading-relaxed text-white/90">
                  Nota clínica: &ldquo;{report.clinical_notes}&rdquo;
                </p>
              )}
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-white/20 pt-5">
            <div>
              <dt className="text-[11px] font-medium text-white/85">
                Duración congelada
              </dt>
              <dd
                data-testid="report-duration"
                className="mt-0.5 text-2xl font-extrabold tabular-nums text-white"
              >
                {formatDurationMMSS(report.duration_seconds)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium text-white/85">
                Acciones y pistas usadas
              </dt>
              <dd className="mt-0.5 text-2xl font-extrabold tabular-nums text-white">
                {report.actions_count} · {report.hints_used}/{report.hints_limit}
              </dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-col justify-between bg-[#06181C] p-7 text-white sm:p-8 lg:col-span-7">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-xs font-semibold text-[#14D3B4]">
                <Cpu className="h-4 w-4" strokeWidth={1.85} />
                <span>Síntesis lógica y trazabilidad temporal</span>
              </p>
              <span className="font-mono text-[11px] text-slate-300">
                {report.activated_rules.length} regla(s) activadas
              </span>
            </div>

            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-[#0B232B] px-4 py-3">
                <dt className="text-[11px] text-slate-300">Inicio de sesión (GT)</dt>
                <dd className="mt-0.5 text-xs font-semibold tabular-nums text-white sm:text-sm">
                  {formatDateTimeWithSecondsGT(report.started_at)}
                </dd>
              </div>
              <div className="rounded-2xl bg-[#0B232B] px-4 py-3">
                <dt className="text-[11px] text-slate-300">Cierre de sesión (GT)</dt>
                <dd className="mt-0.5 text-xs font-semibold tabular-nums text-white sm:text-sm">
                  {formatDateTimeWithSecondsGT(report.finished_at)}
                </dd>
              </div>
            </dl>

            {/* Barras de métricas horizontales estilo Captura 6 */}
            <div className="space-y-3 rounded-2xl bg-[#0B232B] p-4">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">Afinidad máxima registrada</span>
                  <span className="font-bold tabular-nums text-[#14D3B4]">
                    {topScorePct}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#14D3B4]"
                    style={{ width: `${topScorePct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">Candidatas con definición clínica</span>
                  <span className="font-bold tabular-nums text-white">
                    {resolvedCandidates}/{totalCandidates} ({resolvedPct}%)
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-sky-400"
                    style={{ width: `${resolvedPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">Presupuesto de pistas conservado</span>
                  <span className="font-bold tabular-nums text-white">
                    {hintsLeftPct}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-emerald-400"
                    style={{ width: `${hintsLeftPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-white/10 pt-4">
            <p className="text-[11px] font-semibold text-slate-300">
              Reglas activadas en el motor ({report.activated_rules.length})
            </p>
            {report.activated_rules.length === 0 ? (
              <p className="mt-1 text-xs text-slate-400">
                No se completaron reglas suficientes con los hallazgos revelados.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {report.activated_rules.map((rule) => (
                  <span
                    key={rule}
                    className="rounded-md bg-white/10 px-2.5 py-1 font-mono text-[10px] text-[#14D3B4]"
                  >
                    {rule}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Indicadores circulares SVG (estilo Captura 7) */}
      <section className="grid gap-5 md:grid-cols-3">
        <article className="flex items-center justify-between gap-4 rounded-3xl bg-white/95 p-6 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm">
          <div>
            <p className="text-xs font-semibold text-[#48636E]">
              Definición diagnóstica
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#071A21]">
              {resolvedCandidates} de {totalCandidates}
            </p>
            <p className="mt-1 text-xs text-[#48636E]">
              Hipótesis diferenciadas por SWI-Prolog
            </p>
          </div>
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
            <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                stroke="#E6F2F3"
                strokeWidth="7"
                fill="none"
              />
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                stroke="#0BB59B"
                strokeWidth="7"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset(resolvedPct)}
              />
            </svg>
            <span className="absolute text-xs font-bold tabular-nums text-[#071A21]">
              {resolvedPct}%
            </span>
          </div>
        </article>

        <article className="flex items-center justify-between gap-4 rounded-3xl bg-white/95 p-6 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm">
          <div>
            <p className="text-xs font-semibold text-[#48636E]">
              Afinidad principal
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#071A21]">
              {topScorePct}%
            </p>
            <p className="mt-1 text-xs text-[#48636E]">
              {report.engine_diagnosis_name}
            </p>
          </div>
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
            <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                stroke="#E6F2F3"
                strokeWidth="7"
                fill="none"
              />
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                stroke="#0891B2"
                strokeWidth="7"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset(topScorePct)}
              />
            </svg>
            <span className="absolute text-xs font-bold tabular-nums text-[#071A21]">
              {topScorePct}%
            </span>
          </div>
        </article>

        <article className="flex items-center justify-between gap-4 rounded-3xl bg-white/95 p-6 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm">
          <div>
            <p className="text-xs font-semibold text-[#48636E]">
              Seguridad farmacológica
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#071A21]">
              {pharmacyTotalEval > 0
                ? `${pharmacySafeCount} / ${pharmacyTotalEval}`
                : `${hintsLeftPct}%`}
            </p>
            <p className="mt-1 text-xs text-[#48636E]">
              {pharmacyTotalEval > 0
                ? "Opciones seguras vs evaluadas"
                : "Presupuesto de pistas conservado"}
            </p>
          </div>
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
            <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                stroke="#E6F2F3"
                strokeWidth="7"
                fill="none"
              />
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                stroke="#071A21"
                strokeWidth="7"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset(
                  pharmacyTotalEval > 0 ? pharmacySafePct : hintsLeftPct
                )}
              />
            </svg>
            <span className="absolute text-xs font-bold tabular-nums text-[#071A21]">
              {pharmacyTotalEval > 0 ? pharmacySafePct : hintsLeftPct}%
            </span>
          </div>
        </article>
      </section>

      {farmacia && pharmacyStatus ? (
        <section className="space-y-5 rounded-3xl bg-white/95 p-7 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-2">
            <div>
              <p className="flex items-center gap-2 text-xs font-semibold text-[#0B6B5F]">
                <Pill className="h-4 w-4 text-[#0BB59B]" strokeWidth={1.85} />
                <span>Recomendación farmacéutica y seguridad (SWI-Prolog)</span>
              </p>
              <h2 className="mt-1.5 font-display text-xl font-bold text-[#071A21]">
                {farmacia.estado_farmacia === "evidencia_insuficiente"
                  ? "No se emite recomendación terapéutica"
                  : `Conducta terapéutica para ${farmacia.diagnostico_evaluado_nombre}`}
              </h2>
              <p className="mt-1 text-xs text-[#48636E]">
                Base evaluada:{" "}
                <span className="font-semibold text-[#071A21]">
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
              className={`rounded-full px-3.5 py-1 text-xs font-semibold ${pharmacyStatus.badgeClass.replace(/border-[^\s]+/g, "")}`}
            >
              {pharmacyStatus.label}
            </span>
          </div>

          {pharmacySummary && (
            <div className={`rounded-2xl p-4 text-xs leading-relaxed ${pharmacyStatus.boxClass.replace(/border-[^\s]+/g, "")}`}>
              <p className="font-semibold">{pharmacySummary}</p>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#071A21]">
                  <CheckCircle2 className="h-4 w-4 text-[#0BB59B]" strokeWidth={1.85} />
                  <span>Opciones seguras recomendadas</span>
                </h3>
                <span className="rounded-full bg-[#EFF7F6] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#0B6B5F]">
                  {farmacia.recomendados.length}
                </span>
              </div>

              {farmacia.recomendados.length === 0 ? (
                <p className="rounded-2xl bg-[#F4FAF9] p-4 text-xs text-[#48636E]">
                  {farmacia.estado_farmacia === "referencia_prioritaria"
                    ? "No se recomiendan fármacos ambulatorios por presencia de signos de alarma."
                    : farmacia.estado_farmacia === "evidencia_insuficiente"
                      ? "No se emitieron recomendaciones: los hallazgos revelados no sustentan una selección de tratamiento."
                    : farmacia.estado_farmacia === "datos_insuficientes"
                      ? "No se emitieron recomendaciones farmacológicas hasta completar edad o embarazo del paciente."
                      : "No quedaron opciones farmacológicas seguras tras aplicar los filtros del paciente."}
                </p>
              ) : (
                <div className="space-y-3">
                  {farmacia.recomendados.map((med) => {
                    const sourceUrl = getSafeExternalHttpUrl(
                      med.fuente_dailymed?.url
                    );
                    return (
                      <article
                        key={`${med.medicamento_id}-${med.regla_id}`}
                        className="rounded-2xl border-l-4 border-l-[#0BB59B] bg-[#EFFBF9] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-bold text-[#071A21]">
                              {med.nombre}
                            </h4>
                            <p className="mt-0.5 text-xs text-[#38535E]">
                              Principio activo: <strong>{med.principio_activo}</strong> · Vía:{" "}
                              <strong>{med.via}</strong>
                              {med.presentacion ? ` · ${med.presentacion}` : ""}
                            </p>
                          </div>
                          <span className="rounded-md bg-[#071A21] px-2 py-0.5 font-mono text-[10px] text-white">
                            {med.regla_id}
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-[#38535E]">
                          {formatDoseSummary(med.dosis_referencia)}
                        </p>
                        {med.dosis_calculada ? (
                          <p
                            data-testid={`dosis-calculada-${med.medicamento_id}`}
                            className="mt-1.5 text-xs leading-relaxed text-[#071A21]"
                          >
                            <strong>Dosis por peso y edad:</strong>{" "}
                            {formatCalculatedDose(med.dosis_calculada)}{" "}
                            <span className="font-mono text-[10px] text-[#48636E]">
                              {med.dosis_calculada.regla_id}
                            </span>
                          </p>
                        ) : null}
                        {sourceUrl && (
                          <a
                            href={sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B6B5F] hover:underline"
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

              <div className="space-y-2 pt-2">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#071A21]">
                  <ArrowRight className="h-4 w-4 text-[#0BB59B]" strokeWidth={1.85} />
                  <span>Alternativas seguras propuestas</span>
                </h3>
                {farmacia.alternativas.length === 0 ? (
                  <p className="rounded-2xl bg-[#F4FAF9] p-4 text-xs text-[#48636E]">
                    No se propusieron alternativas farmacológicas adicionales para esta conducta.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {farmacia.alternativas.map((alt) => (
                      <div
                        key={`${alt.medicamento_id}-${alt.reemplaza_a_medicamento_id}`}
                        className="rounded-2xl bg-[#F4FAF9] p-3.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#071A21]">
                            {alt.nombre}
                          </span>
                          <span className="rounded-md bg-[#071A21] px-2 py-0.5 font-mono text-[10px] text-white">
                            {alt.regla_id}
                          </span>
                        </div>
                        <p className="mt-1 text-[#38535E]">
                          Principio activo alternativo: <strong>{alt.principio_activo}</strong> · Reemplaza a{" "}
                          <strong>{alt.reemplaza_a_nombre}</strong>
                        </p>
                        {alt.dosis_calculada ? (
                          <p className="mt-1 text-[#071A21]">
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
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#071A21]">
                  <Ban className="h-4 w-4 text-[#BE123C]" strokeWidth={1.85} />
                  <span>Medicamentos descartados por seguridad</span>
                </h3>
                <span className="rounded-full bg-[#FFF1F2] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#BE123C]">
                  {farmacia.descartados.length}
                </span>
              </div>

              {farmacia.descartados.length === 0 ? (
                <p className="rounded-2xl bg-[#F4FAF9] p-4 text-xs text-[#48636E]">
                  No se registraron descartes terapéuticos por seguridad para este perfil de paciente.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {farmacia.descartados.map((item, idx) => (
                    <article
                      key={`${item.medicamento_id}-${item.categoria}-${item.dato_paciente}-${idx}`}
                      className="rounded-2xl border-l-4 border-l-[#BE123C] bg-[#FFF4F5] p-4 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h4 className="font-bold text-[#071A21]">
                            {item.nombre}
                          </h4>
                          <p className="mt-0.5 text-[#38535E]">
                            Filtro:{" "}
                            <strong>
                              {PHARMACY_DISCARD_CATEGORY_LABELS[item.categoria] ??
                                item.categoria}
                            </strong>{" "}
                            · Dato clínico:{" "}
                            <span className="font-mono text-[#071A21]">
                              {item.dato_paciente}
                            </span>
                          </p>
                        </div>
                        <span className="rounded-md bg-[#071A21] px-2 py-0.5 font-mono text-[10px] text-white">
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
        <section className="space-y-3 rounded-3xl bg-white/95 p-7 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm">
          <p className="flex items-center gap-2 text-xs font-semibold text-[#0B6B5F]">
            <Pill className="h-4 w-4 text-[#0BB59B]" strokeWidth={1.85} />
            <span>Recomendación farmacéutica y seguridad (SWI-Prolog)</span>
          </p>
          <p className="rounded-2xl bg-[#F4FAF9] p-4 text-xs text-[#48636E]">
            No se registró desglose farmacéutico detallado en este informe persistido.
          </p>
        </section>
      )}

      <section
        className={`rounded-3xl p-6 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.09)] ${
          contradictions.length > 0
            ? "bg-amber-50/95"
            : "bg-white/95 backdrop-blur-sm"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#071A21]">
            <AlertTriangle
              className={`h-4 w-4 ${
                contradictions.length > 0 ? "text-amber-700" : "text-[#0BB59B]"
              }`}
              strokeWidth={1.85}
            />
            <span>Contradicciones detectadas en declaraciones</span>
          </h2>
          <span
            className={`rounded-full bg-[#F4FAF9] px-3 py-0.5 text-xs font-semibold tabular-nums ${
              contradictions.length > 0 ? "bg-white text-amber-900" : "text-[#48636E]"
            }`}
          >
            {contradictions.length}
          </span>
        </div>
        {contradictions.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-[#F4FAF9] p-4 text-xs text-[#48636E]">
            No se detectaron contradicciones entre las declaraciones y los hallazgos clínicos registrados al cierre.
          </p>
        ) : (
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {contradictions.map((c) => (
              <div
                key={`${c.regla_id}-${c.id_1}-${c.id_2}`}
                className="rounded-2xl bg-white p-4 text-xs shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-amber-900">
                    {c.id_1} vs {c.id_2}
                  </span>
                  <span className="rounded-md bg-[#071A21] px-2 py-0.5 font-mono text-[10px] text-white">
                    {c.regla_id}
                  </span>
                </div>
                <p className="mt-1.5 text-[#38535E]">{c.motivo}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-3xl bg-white/95 p-6 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm sm:p-7 lg:col-span-6">
          <div className="flex items-center justify-between gap-2 pb-4">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-[#0BB59B]" strokeWidth={1.85} />
              <h2 className="font-display text-base font-bold text-[#071A21]">
                Desglose persistido de hipótesis (SWI-Prolog)
              </h2>
            </div>
            <span className="rounded-full bg-[#EFF7F6] px-3 py-0.5 text-xs font-semibold tabular-nums text-[#0B6B5F]">
              {report.evaluacion_prolog.length} candidatas
            </span>
          </div>

          <div className="space-y-3">
            {report.evaluacion_prolog.length === 0 ? (
              <p className="rounded-2xl bg-[#F4FAF9] p-6 text-center text-xs text-[#48636E]">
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
                    className={`rounded-2xl p-4 ${statusMeta.cardClass}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-[#071A21]">
                          {cand.nombre}
                        </h3>
                        <p className="font-mono text-[11px] text-[#48636E]">
                          {cand.id}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold tabular-nums text-[#0B6B5F]">
                          {cand.puntaje_academico ?? 0}%
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                        >
                          <StatusIcon className="h-3 w-3" strokeWidth={2} />
                          <span>{statusMeta.label}</span>
                        </span>
                      </div>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-[#38535E]">
                      {cand.explicacion ||
                        "Sin explicación detallada registrada para los hallazgos consultados."}
                    </p>

                    {cand.reglas_activadas.length > 0 ? (
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {cand.reglas_activadas.map((rule) => (
                          <span
                            key={rule}
                            className="rounded-md bg-[#071A21] px-2 py-0.5 font-mono text-[10px] text-white"
                          >
                            {rule}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-[11px] text-[#48636E]">
                        Sin reglas específicas activadas para esta hipótesis.
                      </p>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </section>

        <section className="rounded-3xl bg-white/95 p-6 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm sm:p-7 lg:col-span-6">
          <div className="flex items-center justify-between gap-2 pb-4">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#0BB59B]" strokeWidth={1.85} />
              <h2 className="font-display text-base font-bold text-[#071A21]">
                Bitácora cronológica congelada
              </h2>
            </div>
            <span className="rounded-full bg-[#EFF7F6] px-3 py-0.5 text-xs font-semibold tabular-nums text-[#0B6B5F]">
              {report.actions_count} registro(s)
            </span>
          </div>

          {report.bitacora.length === 0 ? (
            <p className="rounded-2xl bg-[#F4FAF9] p-6 text-center text-xs text-[#48636E]">
              La sesión se cerró sin hallazgos consultados en bitácora.
            </p>
          ) : (
            <ol className="space-y-2.5">
              {report.bitacora.map((entry) => (
                <li
                  key={`${entry.sequence_order}-${entry.target_id}`}
                  className="flex items-start justify-between gap-3 rounded-2xl bg-[#F4FAF9] p-3.5 text-xs"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="rounded-md bg-[#071A21] px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-white">
                      #{String(entry.sequence_order).padStart(2, "0")}
                    </span>
                    <div>
                      <p className="font-medium text-[#071A21]">
                        {entry.resumen}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-[#48636E]">
                        {entry.categoria} · {entry.target_id}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#48636E]">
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

      <p className="rounded-2xl bg-white/85 px-5 py-3.5 text-center text-[11px] text-[#48636E]">
        Simulación académica con inferencia lógica en SWI-Prolog. Los resultados
        diagnósticos y farmacéuticos tienen fines exclusivamente educativos y no
        constituyen prescripción médica real.
      </p>
        </div>
      </section>
    </div>
  );
}
