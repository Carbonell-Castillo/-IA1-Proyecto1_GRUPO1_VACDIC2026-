"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Cpu,
  Eye,
  FileSearch,
  FlaskConical,
  History,
  Loader2,
  Lock,
  MessageSquareQuote,
  ShieldAlert,
  Stethoscope,
  UserRound,
  XCircle,
} from "lucide-react";
import {
  revealSessionActionFromClient,
  type ActionCategory,
  type ActionInputType,
  type EvidenceCatalogItem,
  type RiskCatalogItem,
  type SessionDetailResponse,
  type StatementCatalogItem,
} from "@/lib/backend";

interface ConsultationWorkspaceProps {
  initialSession: SessionDetailResponse;
}

const TABS: Array<{
  key: ActionCategory;
  label: string;
  icon: typeof Stethoscope;
}> = [
  { key: "sintoma", label: "Síntomas", icon: Activity },
  { key: "signo", label: "Signos", icon: Stethoscope },
  { key: "prueba", label: "Pruebas", icon: FlaskConical },
  { key: "antecedente", label: "Antecedentes", icon: FileSearch },
  { key: "declaracion", label: "Declaraciones", icon: MessageSquareQuote },
];

const DIFFICULTY_LABELS: Record<string, string> = {
  facil: "Fácil",
  normal: "Normal",
  dificil: "Difícil",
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

function formatDurationMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatMetricNumber(value: number | string): string {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) {
    return String(value);
  }
  if (Number.isInteger(numeric)) {
    return String(numeric);
  }
  return String(Number(numeric.toFixed(2)));
}

function formatResultBadge(val: string): string {
  if (val === "positivo") {
    return "border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E]";
  }
  if (val === "negativo") {
    return "border-slate-300 bg-[#F7FAFB] text-[#3B525E]";
  }
  return "border-amber-200 bg-amber-50 text-amber-800";
}

function getRevealedAccentClass(value: string, isAlarm = false): string {
  if (isAlarm) {
    return "border-[#BE123C]/35 border-l-4 border-l-[#BE123C] bg-[#FFF1F2]";
  }
  if (value === "positivo") {
    return "border-[#DCE5E9] border-l-4 border-l-[#0F766E] bg-white";
  }
  return "border-[#DCE5E9] border-l-4 border-l-slate-400 bg-white";
}

function formatDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleTimeString("es-GT", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function ConsultationWorkspace({
  initialSession,
}: ConsultationWorkspaceProps) {
  const [session, setSession] = useState<SessionDetailResponse>(initialSession);
  const [activeTab, setActiveTab] = useState<ActionCategory>("sintoma");
  const [pendingTargetId, setPendingTargetId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() => {
    if (session.status === "closed") {
      if (typeof session.duration_seconds === "number") {
        return session.duration_seconds;
      }
      if (session.finished_at) {
        return Math.max(
          0,
          Math.floor(
            (Date.parse(session.finished_at) - Date.parse(session.started_at)) /
              1000
          )
        );
      }
    }
    return Math.max(
      0,
      Math.floor((Date.now() - Date.parse(session.started_at)) / 1000)
    );
  });

  useEffect(() => {
    if (session.status !== "open") {
      if (typeof session.duration_seconds === "number") {
        setElapsedSeconds(session.duration_seconds);
      }
      return;
    }

    const startedMs = Date.parse(session.started_at);
    const updateClock = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startedMs) / 1000)));
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, [session.status, session.started_at, session.duration_seconds]);

  async function handleReveal(actionType: ActionInputType, targetId: string) {
    if (pendingTargetId || session.status !== "open") return;
    setPendingTargetId(targetId);
    setActionError(null);

    const result = await revealSessionActionFromClient(session.id, {
      action_type: actionType,
      target_id: targetId,
      idempotency_key: `${session.id}:${actionType}:${targetId}`,
    });

    if (!result.ok || !result.data) {
      setActionError(
        result.error ?? "No se pudo consultar este hallazgo en el servidor."
      );
      setPendingTargetId(null);
      return;
    }

    setSession(result.data.session);
    setPendingTargetId(null);
  }

  const allGroups = session.acciones_disponibles;
  const totalItems =
    allGroups.sintoma.length +
    allGroups.signo.length +
    allGroups.prueba.length +
    allGroups.antecedente.length +
    allGroups.declaracion.length;

  const revealedItemsCount =
    allGroups.sintoma.filter((i) => i.revelado).length +
    allGroups.signo.filter((i) => i.revelado).length +
    allGroups.prueba.filter((i) => i.revelado).length +
    allGroups.antecedente.filter((i) => i.revelado).length +
    allGroups.declaracion.filter((i) => i.revelado).length;

  const activeItems = allGroups[activeTab];

  return (
    <div className="space-y-6">
      <section className="bg-clinical-grid rounded-2xl border border-[#193845] p-6 text-white">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg border border-white/15 bg-white/[0.08] px-2.5 py-0.5 font-mono text-xs font-medium text-teal-200">
                {session.case_id}
              </span>
              <span className="rounded-lg border border-white/15 bg-white/[0.08] px-2.5 py-0.5 text-xs font-medium text-slate-200">
                Dificultad:{" "}
                {DIFFICULTY_LABELS[session.difficulty] ?? session.difficulty}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  session.status === "open"
                    ? "border-emerald-400/30 bg-emerald-400/15 text-emerald-200"
                    : "border-white/20 bg-white/10 text-slate-200"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    session.status === "open"
                      ? "bg-emerald-400"
                      : "bg-slate-400"
                  }`}
                />
                <span>{session.status === "open" ? "Abierta" : "Cerrada"}</span>
              </span>
            </div>

            <h1 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
              {session.case_title}
            </h1>
            <p className="font-mono text-[11px] tabular-nums text-slate-300">
              Sesión: {session.id}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl border border-white/15 bg-white/[0.07] px-4 py-2 text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                Tiempo de sesión
              </p>
              <p className="mt-0.5 flex items-center justify-end gap-1.5 font-mono text-base font-semibold tabular-nums text-white">
                <Clock className="h-4 w-4 text-teal-300" strokeWidth={1.75} />
                <span>{formatDurationMMSS(elapsedSeconds)}</span>
              </p>
            </div>

            <div className="rounded-xl border border-white/15 bg-white/[0.07] px-4 py-2 text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                Hallazgos revelados
              </p>
              <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-white">
                {revealedItemsCount} / {totalItems}
              </p>
            </div>

            <Link
              href="/casos"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Cambiar de caso</span>
            </Link>
          </div>
        </div>
      </section>

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-[#BE123C]/30 bg-[#FFF1F2] p-4 text-xs text-[#9F1239]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <div>
            <p className="font-semibold">Error al revelar hallazgo</p>
            <p className="mt-0.5">{actionError}</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-2xl border border-[#DCE5E9] bg-white p-6">
            <div className="flex items-center gap-2 border-b border-[#EDF2F4] pb-3">
              <UserRound
                className="h-4 w-4 text-[#104B5A]"
                strokeWidth={1.75}
              />
              <h2 className="text-sm font-semibold text-[#0E2630]">
                Ficha inicial del paciente
              </h2>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-3">
                <dt className="text-[11px] text-[#556C77]">Edad</dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#0E2630]">
                  {formatMetricNumber(session.paciente.edad_anios)} años
                </dd>
              </div>
              <div className="rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-3">
                <dt className="text-[11px] text-[#556C77]">Peso</dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#0E2630]">
                  {formatMetricNumber(session.paciente.peso_kg)} kg
                </dd>
              </div>
              <div className="rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-3">
                <dt className="text-[11px] text-[#556C77]">Sexo</dt>
                <dd className="mt-0.5 text-sm font-semibold capitalize text-[#0E2630]">
                  {session.paciente.sexo}
                </dd>
              </div>
              <div className="rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-3">
                <dt className="text-[11px] text-[#556C77]">Gestación</dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#0E2630]">
                  {session.paciente.embarazo.replace("_", " ")}
                </dd>
              </div>
            </dl>

            <div className="mt-4 rounded-xl border border-[#DCE5E9] border-l-4 border-l-[#104B5A] bg-[#F1F6F8] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#104B5A]">
                Motivo de consulta
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#0E2630]">
                {session.paciente.motivo_consulta}
              </p>
            </div>
          </section>

          <section className="rounded-2xl border border-[#DCE5E9] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF2F4] pb-4">
              <div>
                <h2 className="text-base font-semibold text-[#0E2630]">
                  Investigación progresiva del expediente
                </h2>
                <p className="mt-0.5 text-xs text-[#556C77]">
                  Solicita hallazgos por categoría; solo lo revelado se envía a
                  SWI-Prolog.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5E9] bg-[#F7FAFB] px-3 py-1 text-[11px] font-medium text-[#3B525E]">
                <Lock className="h-3 w-3 text-[#104B5A]" strokeWidth={1.75} />
                <span>
                  Pistas: {session.hints_used}/{session.hints_limit}
                </span>
              </span>
            </div>

            <div
              role="tablist"
              aria-label="Categorías clínicas"
              className="mt-4 flex flex-wrap gap-1 rounded-2xl border border-[#DCE5E9] bg-[#EEF3F5] p-1 lg:flex-nowrap"
            >
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const groupItems = allGroups[tab.key];
                const revealedInTab = groupItems.filter(
                  (i) => i.revelado
                ).length;
                const isActive = activeTab === tab.key;

                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.key)}
                    className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-[11px] font-medium transition-colors lg:flex-1 ${
                      isActive
                        ? "bg-[#0E2630] text-white"
                        : "text-[#3B525E] hover:bg-white hover:text-[#0E2630]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                        isActive
                          ? "bg-white/15 text-white"
                          : "bg-white text-[#556C77]"
                      }`}
                    >
                      {revealedInTab}/{groupItems.length}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 space-y-3">
              {activeItems.length === 0 ? (
                <p className="rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-6 text-center text-xs text-[#556C77]">
                  No existen elementos registrados en esta categoría.
                </p>
              ) : (
                activeItems.map((item) => {
                  const isPending = pendingTargetId === item.id;

                  if (!item.revelado) {
                    return (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8EC] bg-[#F7FAFB] p-4"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md border border-[#DCE5E9] bg-white px-2 py-0.5 font-mono text-[11px] text-[#556C77]">
                              {item.id}
                            </span>
                            {"fuente" in item && (
                              <span className="rounded-md border border-[#DCE5E9] bg-white px-2 py-0.5 text-[11px] font-medium capitalize text-[#3B525E]">
                                Fuente: {item.fuente}
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-medium text-[#0E2630]">
                            {item.etiqueta_accion}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={
                            pendingTargetId !== null ||
                            session.status !== "open"
                          }
                          onClick={() =>
                            void handleReveal(item.action_type, item.id)
                          }
                          className="inline-flex items-center gap-2 rounded-xl bg-[#104B5A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0B3945] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isPending ? (
                            <>
                              <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                strokeWidth={2}
                              />
                              <span>Consultando...</span>
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                              <span>Consultar</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  }

                  if (
                    item.categoria === "sintoma" ||
                    item.categoria === "signo" ||
                    item.categoria === "prueba"
                  ) {
                    const evItem = item as Extract<
                      EvidenceCatalogItem,
                      { revelado: true }
                    >;
                    return (
                      <article
                        key={evItem.id}
                        className={`rounded-xl border p-4 ${getRevealedAccentClass(
                          evItem.resultado,
                          evItem.es_alarma
                        )}`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md border border-[#DCE5E9] bg-[#F7FAFB] px-2 py-0.5 font-mono text-[11px] text-[#3B525E]">
                                {evItem.id}
                              </span>
                              {evItem.dia_inicio !== null && (
                                <span className="rounded-md border border-[#DCE5E9] bg-[#F7FAFB] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#556C77]">
                                  Día {evItem.dia_inicio}
                                </span>
                              )}
                              {evItem.es_alarma && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#BE123C] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                                  <ShieldAlert
                                    className="h-3 w-3"
                                    strokeWidth={2}
                                  />
                                  <span>Alarma clínica</span>
                                </span>
                              )}
                            </div>
                            <p className="text-sm font-medium text-[#0E2630]">
                              {evItem.descripcion}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {evItem.valor_medido && (
                              <span className="rounded-lg border border-[#DCE5E9] bg-[#F7FAFB] px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-[#0E2630]">
                                {evItem.valor_medido}
                                {evItem.unidad && evItem.unidad !== "no_aplica"
                                  ? ` ${evItem.unidad}`
                                  : ""}
                              </span>
                            )}
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${formatResultBadge(
                                evItem.resultado
                              )}`}
                            >
                              {evItem.resultado}
                            </span>
                          </div>
                        </div>
                      </article>
                    );
                  }

                  if (item.categoria === "antecedente") {
                    const riskItem = item as Extract<
                      RiskCatalogItem,
                      { revelado: true }
                    >;
                    return (
                      <article
                        key={riskItem.id}
                        className={`rounded-xl border p-4 ${getRevealedAccentClass(
                          riskItem.valor
                        )}`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md border border-[#DCE5E9] bg-[#F7FAFB] px-2 py-0.5 font-mono text-[11px] text-[#3B525E]">
                                {riskItem.id}
                              </span>
                              <span className="rounded-md border border-[#DCE5E9] bg-[#F7FAFB] px-2 py-0.5 text-[11px] capitalize text-[#556C77]">
                                {riskItem.subcategoria}
                              </span>
                            </div>
                            <p className="text-sm font-medium text-[#0E2630]">
                              {riskItem.descripcion}
                            </p>
                          </div>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${formatResultBadge(
                              riskItem.valor
                            )}`}
                          >
                            {riskItem.valor}
                          </span>
                        </div>
                      </article>
                    );
                  }

                  const stItem = item as Extract<
                    StatementCatalogItem,
                    { revelado: true }
                  >;
                  return (
                    <article
                      key={stItem.id}
                      className={`rounded-xl border p-4 ${getRevealedAccentClass(
                        stItem.valor_declarado
                      )}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md border border-[#DCE5E9] bg-[#F7FAFB] px-2 py-0.5 font-mono text-[11px] text-[#3B525E]">
                              {stItem.id}
                            </span>
                            <span className="rounded-md border border-[#DCE5E9] bg-[#F7FAFB] px-2 py-0.5 text-[11px] font-medium capitalize text-[#3B525E]">
                              Fuente: {stItem.fuente}
                            </span>
                            {stItem.momento_temporal && (
                              <span className="rounded-md border border-[#DCE5E9] bg-[#F7FAFB] px-2 py-0.5 font-mono text-[11px] text-[#556C77]">
                                {stItem.momento_temporal}
                              </span>
                            )}
                          </div>
                          <p className="text-sm italic leading-relaxed text-[#0E2630]">
                            &ldquo;{stItem.texto}&rdquo;
                          </p>
                        </div>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${formatResultBadge(
                            stItem.valor_declarado
                          )}`}
                        >
                          {stItem.valor_declarado}
                        </span>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-6 lg:col-span-5">
          <section className="rounded-2xl border border-[#DCE5E9] bg-white p-6">
            <div className="flex items-center justify-between gap-2 border-b border-[#EDF2F4] pb-3">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-[#104B5A]" strokeWidth={1.75} />
                <h2 className="text-sm font-semibold text-[#0E2630]">
                  Hipótesis y Explicación (SWI-Prolog)
                </h2>
              </div>
              <span className="rounded-full border border-[#DCE5E9] bg-[#F7FAFB] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#556C77]">
                En vivo
              </span>
            </div>

            <div className="mt-4 space-y-3.5">
              {session.evaluacion_prolog.map((cand) => {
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

                    <p className="mt-2.5 text-xs leading-relaxed text-[#3B525E]">
                      {cand.explicacion}
                    </p>

                    {cand.criterios_cumplidos.length > 0 && (
                      <div className="mt-2.5">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#0F766E]">
                          Criterios cumplidos
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {cand.criterios_cumplidos.map((crit) => (
                            <span
                              key={crit}
                              className="rounded-md border border-[#0F766E]/25 bg-white px-2 py-0.5 font-mono text-[10px] text-[#0F766E]"
                            >
                              {crit}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {cand.criterios_faltantes.length > 0 &&
                      cand.estado !== "descartada" && (
                        <div className="mt-2.5">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#556C77]">
                            Criterios faltantes
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {cand.criterios_faltantes.map((crit) => (
                              <span
                                key={crit}
                                className="rounded-md border border-[#DCE5E9] bg-white px-2 py-0.5 font-mono text-[10px] text-[#556C77]"
                              >
                                {crit}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                    {cand.reglas_activadas.length > 0 && (
                      <div className="mt-2.5 border-t border-[#DCE5E9]/70 pt-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#556C77]">
                          Reglas activadas
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {cand.reglas_activadas.map((rule) => (
                            <span
                              key={rule}
                              className="rounded-md bg-[#0E2630] px-2 py-0.5 font-mono text-[10px] text-white"
                            >
                              {rule}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-[#DCE5E9] bg-white p-6">
            <div className="flex items-center justify-between gap-2 border-b border-[#EDF2F4] pb-3">
              <div className="flex items-center gap-2">
                <History
                  className="h-4 w-4 text-[#104B5A]"
                  strokeWidth={1.75}
                />
                <h2 className="text-sm font-semibold text-[#0E2630]">
                  Bitácora de hallazgos revelados
                </h2>
              </div>
              <span className="font-mono text-xs tabular-nums text-[#556C77]">
                {session.bitacora.length} registro(s)
              </span>
            </div>

            {session.bitacora.length === 0 ? (
              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-4 text-xs text-[#556C77]">
                <AlertTriangle
                  className="h-4 w-4 shrink-0 text-[#556C77]"
                  strokeWidth={1.75}
                />
                <span>
                  Aún no se han revelado hallazgos en esta sesión. Selecciona
                  cualquier acción del expediente para iniciar.
                </span>
              </div>
            ) : (
              <ol className="mt-4 max-h-80 space-y-2.5 overflow-y-auto pr-1">
                {session.bitacora.map((entry) => (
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
                      {formatDateTime(entry.created_at)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
