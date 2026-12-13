"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Cpu,
  Eye,
  FileSearch,
  FileText,
  FlaskConical,
  History,
  Lightbulb,
  Loader2,
  Lock,
  MessageSquareQuote,
  Network,
  RefreshCw,
  ShieldAlert,
  Stethoscope,
  UserRound,
  X,
  XCircle,
} from "lucide-react";
import {
  fetchSessionFromClient,
  finishSessionFromClient,
  requestSessionHintFromClient,
  revealSessionActionFromClient,
  type ActionCategory,
  type ActionInputType,
  type EvidenceCatalogItem,
  type RiskCatalogItem,
  type SessionDetailResponse,
  type SessionHintResponse,
  type StatementCatalogItem,
} from "@/lib/backend";
import { ClinicalGraphPanel } from "@/components/ClinicalGraphPanel";
import { formatDurationMMSS, formatTimeOnlyGT } from "@/lib/formatters";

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

type WorkspaceTab = ActionCategory | "linea_temporal" | "grafo_clinico";

function findActionLocationInSession(
  sessionData: SessionDetailResponse,
  targetId: string
): {
  category: ActionCategory;
  actionType: ActionInputType;
  item: EvidenceCatalogItem | RiskCatalogItem | StatementCatalogItem;
} | null {
  const categories: ActionCategory[] = [
    "sintoma",
    "signo",
    "prueba",
    "antecedente",
    "declaracion",
  ];
  for (const category of categories) {
    const found = sessionData.acciones_disponibles[category].find(
      (entry) => entry.id === targetId
    );
    if (found) {
      return {
        category,
        actionType: found.action_type,
        item: found,
      };
    }
  }
  return null;
}

const GLOBAL_DIAG_META: Record<
  string,
  { label: string; containerClass: string; badgeClass: string }
> = {
  confirmado_probable: {
    label: "Diagnóstico probable",
    containerClass: "bg-[#ECFAF7]",
    badgeClass: "bg-white text-[#0B6B5F]",
  },
  empate_clinico: {
    label: "Empate clínico",
    containerClass: "bg-amber-50",
    badgeClass: "bg-white text-amber-900",
  },
  evidencia_insuficiente: {
    label: "Evidencia insuficiente",
    containerClass: "bg-[#F3F8F9]",
    badgeClass: "bg-white text-[#38535E]",
  },
  todas_descartadas: {
    label: "Hipótesis descartadas",
    containerClass: "bg-[#FFF1F2]",
    badgeClass: "bg-white text-[#BE123C]",
  },
};

const PROBABILITY_LABELS: Record<string, string> = {
  alto: "Alta",
  medio: "Media",
  bajo: "Baja",
  indeterminado: "Indeterminada",
  descartada: "Descartada",
};

const OUTCOME_META: Record<
  string,
  { label: string; badgeClass: string; borderClass: string }
> = {
  acierto: {
    label: "Acierto",
    badgeClass: "bg-[#E6F9F6] text-[#0B6B5F]",
    borderClass: "border-l-4 border-l-[#0BB59B] bg-white/95",
  },
  parcial: {
    label: "Parcial · Evidencia incompleta",
    badgeClass: "bg-amber-50 text-amber-800",
    borderClass: "border-l-4 border-l-amber-500 bg-white/95",
  },
  desacierto: {
    label: "Desacierto",
    badgeClass: "bg-[#FFF1F2] text-[#BE123C]",
    borderClass: "border-l-4 border-l-[#BE123C] bg-white/95",
  },
  evidencia_insuficiente: {
    label: "Evidencia insuficiente",
    badgeClass: "bg-[#F3F8F9] text-[#38535E]",
    borderClass: "border-l-4 border-l-slate-400 bg-white/95",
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
    return "bg-[#E6F9F6] text-[#0B6B5F]";
  }
  if (val === "negativo") {
    return "bg-[#EFF5F6] text-[#38535E]";
  }
  return "bg-amber-50 text-amber-800";
}

function getRevealedAccentClass(value: string, isAlarm = false): string {
  if (isAlarm) {
    return "border-l-4 border-l-[#BE123C] bg-[#FFF2F3]";
  }
  if (value === "positivo") {
    return "border-l-4 border-l-[#0BB59B] bg-[#F2FBF9]";
  }
  return "border-l-4 border-l-slate-300 bg-[#F5F9FA]";
}

export function ConsultationWorkspace({
  initialSession,
}: ConsultationWorkspaceProps) {
  const [session, setSession] = useState<SessionDetailResponse>(initialSession);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("sintoma");
  const [expandedHypotheses, setExpandedHypotheses] = useState<
    Record<string, boolean>
  >({});
  const [pendingTargetId, setPendingTargetId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [retryingSync, setRetryingSync] = useState(false);
  const [hint, setHint] = useState<SessionHintResponse | null>(null);
  const [hintError, setHintError] = useState<string | null>(null);
  const [requestingHint, setRequestingHint] = useState(false);
  const [hasPendingHintRetry, setHasPendingHintRetry] = useState(false);
  const [executingHintAction, setExecutingHintAction] = useState(false);

  const [showFinishModal, setShowFinishModal] = useState(false);
  const [selectedDiagnosis, setSelectedDiagnosis] = useState<string>(
    () => initialSession.evaluacion_prolog[0]?.id ?? ""
  );
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [submittingFinish, setSubmittingFinish] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);
  const [finishIdempotencyKey] = useState(
    () => `finish:${initialSession.id}:${Date.now()}`
  );
  const hintIdempotencyStorageKey = `logic-detective:hint-request:${session.id}`;

  const isClosedRef = useRef<boolean>(initialSession.status === "closed");
  const pendingRevealsRef = useRef<number>(0);
  const pendingHintRef = useRef<boolean>(false);
  const hintIdempotencyKeyRef = useRef<string | null>(null);
  const isSyncingRef = useRef<boolean>(false);
  const isFinishingRef = useRef<boolean>(false);
  const stateVersionRef = useRef<number>(0);
  const revealAbortRef = useRef<AbortController | null>(null);
  const hintAbortRef = useRef<AbortController | null>(null);
  const syncAbortRef = useRef<AbortController | null>(null);

  const hasPendingReveal = pendingTargetId !== null;
  const hintsRemaining = Math.max(0, session.hints_limit - session.hints_used);
  const hintsExhausted = hintsRemaining === 0;
  const hintsRemainingLabel =
    hintsRemaining === 1 ? "pista restante" : "pistas restantes";
  const hasPendingAsyncAction =
    hasPendingReveal || requestingHint || executingHintAction || retryingSync;

  useEffect(() => {
    if (session.status === "closed") {
      isClosedRef.current = true;
    }
  }, [session.status]);

  useEffect(() => {
    try {
      const pendingKey = window.sessionStorage.getItem(hintIdempotencyStorageKey);
      hintIdempotencyKeyRef.current = pendingKey;
      setHasPendingHintRetry(pendingKey !== null);
    } catch {
      hintIdempotencyKeyRef.current = null;
      setHasPendingHintRetry(false);
    }
  }, [hintIdempotencyStorageKey]);

  useEffect(() => {
    return () => {
      revealAbortRef.current?.abort();
      hintAbortRef.current?.abort();
      syncAbortRef.current?.abort();
    };
  }, []);

  const computeServerAnchoredElapsedSeconds = (
    targetSession: SessionDetailResponse
  ): number => {
    if (targetSession.status === "closed") {
      if (typeof targetSession.duration_seconds === "number") {
        return Math.max(0, Math.floor(targetSession.duration_seconds));
      }
      if (targetSession.finished_at) {
        const startedMs = Date.parse(targetSession.started_at);
        const finishedMs = Date.parse(targetSession.finished_at);
        if (Number.isFinite(startedMs) && Number.isFinite(finishedMs)) {
          return Math.max(0, Math.floor((finishedMs - startedMs) / 1000));
        }
      }
    }

    const startedMs = Date.parse(targetSession.started_at);
    const serverNowMs = targetSession.server_now
      ? Date.parse(targetSession.server_now)
      : Number.NaN;
    if (Number.isFinite(startedMs) && Number.isFinite(serverNowMs)) {
      return Math.max(0, Math.floor((serverNowMs - startedMs) / 1000));
    }
    if (typeof targetSession.duration_seconds === "number") {
      return Math.max(0, Math.floor(targetSession.duration_seconds));
    }
    return 0;
  };

  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() =>
    computeServerAnchoredElapsedSeconds(session)
  );

  useEffect(() => {
    if (session.status !== "open") {
      setElapsedSeconds(computeServerAnchoredElapsedSeconds(session));
      return;
    }

    const startedMs = Date.parse(session.started_at);
    const serverNowMs = session.server_now
      ? Date.parse(session.server_now)
      : Number.NaN;
    const baseElapsedMs =
      Number.isFinite(startedMs) && Number.isFinite(serverNowMs)
        ? Math.max(0, serverNowMs - startedMs)
        : typeof session.duration_seconds === "number"
          ? Math.max(0, session.duration_seconds * 1000)
          : Number.isFinite(startedMs)
            ? Math.max(0, Date.now() - startedMs)
            : 0;
    const mountedAtClientMs = Date.now();

    const updateClock = () => {
      const liveElapsedMs = baseElapsedMs + (Date.now() - mountedAtClientMs);
      setElapsedSeconds(Math.max(0, Math.floor(liveElapsedMs / 1000)));
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, [
    session.status,
    session.started_at,
    session.finished_at,
    session.duration_seconds,
    session.server_now,
  ]);

  async function syncClosedSessionFromServer(noticeMessage?: string) {
    isClosedRef.current = true;
    stateVersionRef.current += 1;
    revealAbortRef.current?.abort();
    hintAbortRef.current?.abort();
    syncAbortRef.current?.abort();
    setShowFinishModal(false);
    setHint(null);
    setHintError(null);
    setActionError(
      noticeMessage ??
        "La sesión ya se encontraba cerrada en el servidor y permanece en solo lectura."
    );
    setSession((prev) =>
      prev.status === "closed" ? prev : { ...prev, status: "closed" }
    );

    const latest = await fetchSessionFromClient(session.id);
    if (latest.ok && latest.data) {
      const serverSession = latest.data;
      setSession((prev) => {
        if (serverSession.status === "closed") {
          return serverSession;
        }
        return prev.status === "closed" ? prev : { ...prev, status: "closed" };
      });
    }
  }

  async function handleReveal(
    actionType: ActionInputType,
    targetId: string,
    options?: { fromHint?: boolean; targetCategory?: ActionCategory }
  ) {
    if (
      pendingRevealsRef.current > 0 ||
      isSyncingRef.current ||
      isFinishingRef.current ||
      isClosedRef.current ||
      session.status !== "open"
    ) {
      return;
    }

    syncAbortRef.current?.abort();
    pendingRevealsRef.current += 1;
    const controller = new AbortController();
    revealAbortRef.current = controller;
    setPendingTargetId(targetId);
    setActionError(null);
    if (options?.fromHint) {
      setExecutingHintAction(true);
    } else {
      setHint(null);
    }

    try {
      const result = await revealSessionActionFromClient(
        session.id,
        {
          action_type: actionType,
          target_id: targetId,
          idempotency_key: `${session.id}:${actionType}:${targetId}`,
        },
        { signal: controller.signal }
      );

      if (controller.signal.aborted || isClosedRef.current) {
        return;
      }

      if (!result.ok || !result.data) {
        if (result.status === 409) {
          await syncClosedSessionFromServer();
          return;
        }

        setActionError(
          result.error ?? "No se pudo consultar este hallazgo en el servidor."
        );
        return;
      }

      stateVersionRef.current += 1;
      const nextSession = result.data.session;
      setSession((prev) => {
        if (prev.status === "closed" || isClosedRef.current) {
          return prev;
        }
        return nextSession;
      });
      setHint(null);
      setHintError(null);
      if (options?.fromHint) {
        if (options.targetCategory) {
          setActiveTab(options.targetCategory);
        }
      }
    } finally {
      pendingRevealsRef.current = Math.max(0, pendingRevealsRef.current - 1);
      if (revealAbortRef.current === controller) {
        revealAbortRef.current = null;
      }
      setPendingTargetId(null);
      if (options?.fromHint) {
        setExecutingHintAction(false);
      }
    }
  }

  async function handleRetrySync() {
    if (
      isSyncingRef.current ||
      retryingSync ||
      pendingRevealsRef.current > 0 ||
      pendingHintRef.current ||
      isFinishingRef.current
    ) {
      return;
    }
    isSyncingRef.current = true;
    const requestVersion = stateVersionRef.current;
    const controller = new AbortController();
    syncAbortRef.current = controller;
    setRetryingSync(true);
    try {
      const latest = await fetchSessionFromClient(session.id, {
        signal: controller.signal,
      });
      if (controller.signal.aborted || requestVersion !== stateVersionRef.current) {
        return;
      }
      if (!latest.ok || !latest.data) {
        setActionError(
          latest.error ?? "No se pudo sincronizar la sesión con el servidor."
        );
        return;
      }
      const nextSession = latest.data;
      if (nextSession.status === "closed") {
        isClosedRef.current = true;
      }
      setSession((prev) => {
        if (
          (prev.status === "closed" || isClosedRef.current) &&
          nextSession.status !== "closed"
        ) {
          return prev;
        }
        if (
          prev.status === "open" &&
          nextSession.status === "open" &&
          (nextSession.actions_count < prev.actions_count ||
            nextSession.bitacora.length < prev.bitacora.length)
        ) {
          return prev;
        }
        return nextSession;
      });
      setActionError(null);
    } finally {
      isSyncingRef.current = false;
      if (syncAbortRef.current === controller) {
        syncAbortRef.current = null;
      }
      setRetryingSync(false);
    }
  }

  async function handleRequestHint() {
    if (
      pendingHintRef.current ||
      requestingHint ||
      pendingRevealsRef.current > 0 ||
      isSyncingRef.current ||
      isFinishingRef.current ||
      isClosedRef.current ||
      session.status !== "open"
    ) {
      return;
    }

    pendingHintRef.current = true;
    const controller = new AbortController();
    hintAbortRef.current = controller;
    setRequestingHint(true);
    setHintError(null);
    try {
      let idempotencyKey = hintIdempotencyKeyRef.current;
      if (idempotencyKey === null) {
        try {
          idempotencyKey = window.sessionStorage.getItem(
            hintIdempotencyStorageKey
          );
        } catch {
          idempotencyKey = null;
        }
        if (idempotencyKey === null) {
          const randomBytes = crypto.getRandomValues(new Uint8Array(16));
          idempotencyKey = Array.from(randomBytes, (value) =>
            value.toString(16).padStart(2, "0")
          ).join("");
        }
        hintIdempotencyKeyRef.current = idempotencyKey;
        setHasPendingHintRetry(true);
        try {
          window.sessionStorage.setItem(
            hintIdempotencyStorageKey,
            idempotencyKey
          );
        } catch {
          // El ref conserva la clave durante reintentos aunque el storage no esté disponible.
        }
      }

      const result = await requestSessionHintFromClient(session.id, {
        idempotencyKey,
        signal: controller.signal,
      });
      if (controller.signal.aborted || isClosedRef.current) {
        return;
      }
      if (!result.ok || !result.data) {
        if (result.status === 409) {
          await syncClosedSessionFromServer();
          return;
        }
        setHintError(result.error ?? "No se pudo solicitar una pista.");
        return;
      }
      hintIdempotencyKeyRef.current = null;
      setHasPendingHintRetry(false);
      try {
        window.sessionStorage.removeItem(hintIdempotencyStorageKey);
      } catch {
        // El siguiente clic recibe una clave nueva en memoria aunque el storage no esté disponible.
      }
      const hintData = result.data;
      setSession((prev) => {
        if (prev.status === "closed" || isClosedRef.current) {
          return prev;
        }
        return {
          ...prev,
          hints_used: hintData.hints_used,
          puntuacion: hintData.puntuacion,
        };
      });
      setHint(hintData);
    } catch (error) {
      if (!controller.signal.aborted) {
        setHintError(
          error instanceof Error
            ? error.message
            : "No se pudo preparar la solicitud de pista."
        );
      }
    } finally {
      pendingHintRef.current = false;
      if (hintAbortRef.current === controller) {
        hintAbortRef.current = null;
      }
      setRequestingHint(false);
    }
  }

  async function handleExecuteHintAction() {
    if (
      !hint?.accion_sugerida ||
      pendingHintRef.current ||
      pendingRevealsRef.current > 0 ||
      isSyncingRef.current ||
      isFinishingRef.current ||
      isClosedRef.current ||
      session.status !== "open"
    ) {
      return;
    }
    const located = findActionLocationInSession(
      session,
      hint.accion_sugerida.target_id
    );
    if (located?.item.revelado) {
      setActiveTab(located.category);
      setHint(null);
      return;
    }
    await handleReveal(
      located?.actionType ?? hint.accion_sugerida.action_type,
      located?.item.id ?? hint.accion_sugerida.target_id,
      {
        fromHint: true,
        targetCategory: located?.category,
      }
    );
  }

  function handleOpenFinishModal() {
    if (
      pendingRevealsRef.current > 0 ||
      pendingHintRef.current ||
      isSyncingRef.current ||
      isFinishingRef.current ||
      isClosedRef.current ||
      session.status !== "open"
    ) {
      return;
    }
    setFinishError(null);
    setShowFinishModal(true);
  }

  async function handleConfirmFinish(e: React.FormEvent) {
    e.preventDefault();
    if (
      pendingRevealsRef.current > 0 ||
      pendingHintRef.current ||
      isSyncingRef.current ||
      isFinishingRef.current ||
      isClosedRef.current ||
      submittingFinish ||
      session.status !== "open" ||
      !selectedDiagnosis
    ) {
      return;
    }

    isFinishingRef.current = true;
    revealAbortRef.current?.abort();
    hintAbortRef.current?.abort();
    syncAbortRef.current?.abort();
    setSubmittingFinish(true);
    setFinishError(null);

    try {
      const result = await finishSessionFromClient(session.id, {
        user_diagnosis: selectedDiagnosis,
        clinical_notes: clinicalNotes.trim() || undefined,
        idempotency_key: finishIdempotencyKey,
      });

      if (!result.ok || !result.data) {
        setFinishError(
          result.error ?? "No se pudo cerrar la sesión clínica en el servidor."
        );
        return;
      }

      isClosedRef.current = true;
      stateVersionRef.current += 1;
      const report = result.data.report;
      setActionError(null);
      setElapsedSeconds(report.duration_seconds);
      setSession((prev) => ({
        ...prev,
        status: "closed",
        finished_at: report.finished_at,
        duration_seconds: report.duration_seconds,
        server_now: report.finished_at,
        actions_count: report.actions_count,
        has_report: true,
        evaluacion_prolog: report.evaluacion_prolog,
        bitacora: report.bitacora,
        puntuacion: report.puntuacion ?? prev.puntuacion,
        resumen_cierre: {
          user_diagnosis: report.user_diagnosis,
          user_diagnosis_name: report.user_diagnosis_name,
          engine_diagnosis: report.engine_diagnosis,
          engine_diagnosis_name: report.engine_diagnosis_name,
          reference_diagnosis: report.reference_diagnosis,
          reference_diagnosis_name: report.reference_diagnosis_name,
          outcome: report.outcome,
          clinical_notes: report.clinical_notes,
          referral_required: report.referral_required,
          report_created_at: report.created_at,
        },
      }));
      setShowFinishModal(false);
    } finally {
      isFinishingRef.current = false;
      setSubmittingFinish(false);
    }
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

  const timelineEvents = session.linea_temporal ?? [];
  const contradictions = session.contradicciones ?? [];
  const diagnosticoProlog = session.diagnostico_prolog ?? null;
  const activeItems =
    activeTab === "linea_temporal" || activeTab === "grafo_clinico"
      ? []
      : allGroups[activeTab];

  return (
    <div className="w-full">
      {/* Cabecera oscura de sesión activa */}
      <section className="w-full bg-[#06181C] py-8 text-white sm:py-10">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-10">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-white/10 px-2.5 py-0.5 font-mono text-xs font-medium text-[#14D3B4]">
                {session.case_id}
              </span>
              <span className="rounded-lg bg-white/10 px-2.5 py-0.5 text-xs font-medium text-slate-200">
                Dificultad:{" "}
                {DIFFICULTY_LABELS[session.difficulty] ?? session.difficulty}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-medium ${
                  session.status === "open"
                    ? "bg-emerald-400/15 text-emerald-200"
                    : "bg-white/10 text-slate-200"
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

            <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {session.case_title}
            </h1>
            <p className="font-mono text-[11px] tabular-nums text-slate-300">
              Sesión: {session.id}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-start gap-3 lg:justify-end">
            <div className="min-w-[138px] rounded-2xl border border-white/10 bg-[#0B232B] px-5 py-3 text-right">
              <p className="text-[11px] font-medium text-slate-300">
                Tiempo de sesión
              </p>
              <p className="mt-0.5 flex items-center justify-end gap-1.5 text-lg font-bold tabular-nums text-white sm:text-xl">
                <Clock className="h-4 w-4 text-[#14D3B4]" strokeWidth={1.85} />
                <span data-testid="session-timer">
                  {formatDurationMMSS(elapsedSeconds)}
                </span>
              </p>
              <span
                data-testid="session-timer-status"
                className="mt-0.5 block text-[10px] font-medium text-[#14D3B4]/90"
              >
                {session.status === "closed" ? "Congelado" : "Activo"}
              </span>
            </div>

            <div className="min-w-[138px] rounded-2xl border border-white/10 bg-[#0B232B] px-5 py-3 text-right">
              <p className="text-[11px] font-medium text-slate-300">
                Hallazgos revelados
              </p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-white sm:text-xl">
                {revealedItemsCount} / {totalItems}
              </p>
              <span className="mt-0.5 block text-[10px] font-medium text-slate-400">
                Expediente
              </span>
            </div>

            {session.puntuacion && (
              <div
                className="min-w-[120px] rounded-2xl border border-[#14D3B4]/25 bg-[#0B232B] px-5 py-3 text-right"
                title={`Preguntas: ${session.puntuacion.preguntas} · Pruebas: ${session.puntuacion.pruebas} · Pistas: ${session.puntuacion.pistas}`}
              >
                <p className="text-[11px] font-medium text-slate-300">
                  Puntaje
                </p>
                <p className="mt-0.5 text-lg font-bold tabular-nums text-[#14D3B4] sm:text-xl">
                  {session.puntuacion.puntaje} pts
                </p>
                <span className="mt-0.5 block text-[10px] font-medium text-slate-400">
                  Desempeño
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pl-1">
              <Link
                href="/casos"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Cambiar de caso</span>
              </Link>

              {session.status === "open" ? (
                <button
                  type="button"
                  disabled={hasPendingAsyncAction || submittingFinish}
                  title={
                    hasPendingAsyncAction
                      ? "Espera a que finalice la consulta en curso"
                      : undefined
                  }
                  onClick={handleOpenFinishModal}
                  className="inline-flex items-center gap-2 rounded-full bg-[#0BB59B] px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-[#0BB59B]/20 transition-colors hover:bg-[#099B84] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <ClipboardCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>
                    {hasPendingAsyncAction
                      ? "Consulta en curso..."
                      : "Finalizar y emitir diagnóstico"}
                  </span>
                </button>
              ) : (
                <Link
                  href={`/consulta/${encodeURIComponent(session.id)}/informe`}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#071A21] transition-colors hover:bg-[#E8FAF7]"
                >
                  <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Ver resolución completa</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Área de trabajo progresiva sobre fondo_grafos.jpeg */}
      <section className="relative w-full overflow-hidden bg-[#F5FBFA] py-8 sm:py-10">
        <img
          src="/images/fondo_grafos.jpeg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50"
        />

        <div className="relative z-10 mx-auto max-w-[1440px] space-y-6 px-4 sm:px-6 lg:px-10">
      {session.status === "closed" && session.resumen_cierre && (
        <section
          className={`rounded-3xl p-6 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] ${
            (OUTCOME_META[session.resumen_cierre.outcome] ?? OUTCOME_META.parcial)
              .borderClass
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#071A21]">
                  <Lock className="h-3.5 w-3.5 text-[#0BB59B]" strokeWidth={1.75} />
                  <span>Sesión cerrada y resolución guardada</span>
                </span>
                <span
                  className={`rounded-full px-3 py-0.5 text-[11px] font-semibold ${
                    (
                      OUTCOME_META[session.resumen_cierre.outcome] ??
                      OUTCOME_META.parcial
                    ).badgeClass
                  }`}
                >
                  {
                    (
                      OUTCOME_META[session.resumen_cierre.outcome] ??
                      OUTCOME_META.parcial
                    ).label
                  }
                </span>
              </div>
              <p className="text-xs text-[#38535E]">
                Diagnóstico emitido:{" "}
                <strong className="text-[#071A21]">
                  {session.resumen_cierre.user_diagnosis_name}
                </strong>{" "}
                · Motor SWI-Prolog:{" "}
                <strong className="text-[#071A21]">
                  {session.resumen_cierre.engine_diagnosis_name}
                </strong>{" "}
                · Duración:{" "}
                <span className="font-semibold tabular-nums text-[#071A21]">
                  {formatDurationMMSS(session.duration_seconds ?? elapsedSeconds)}
                </span>{" "}
                · Acciones:{" "}
                <span className="font-semibold tabular-nums text-[#071A21]">
                  {session.actions_count ?? session.bitacora.length}
                </span>
              </p>
              {session.resumen_cierre.clinical_notes && (
                <p className="text-xs italic text-[#48636E]">
                  Nota clínica: &ldquo;{session.resumen_cierre.clinical_notes}&rdquo;
                </p>
              )}
            </div>

            <Link
              href={`/consulta/${encodeURIComponent(session.id)}/informe`}
              className="inline-flex items-center gap-2 rounded-full bg-[#0BB59B] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#099B84]"
            >
              <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Ver resolución completa</span>
            </Link>
          </div>
        </section>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FFF1F2] p-4 text-xs text-[#9F1239] shadow-sm"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
            <div>
              <p className="font-semibold">Error de comunicación al consultar</p>
              <p className="mt-0.5">{actionError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRetrySync}
            disabled={hasPendingAsyncAction || submittingFinish}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 font-semibold text-[#9F1239] shadow-sm transition-colors hover:bg-[#FFF5F6] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {retryingSync ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            <span>Reintentar</span>
          </button>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Columna izquierda: Fila 1 (Ficha inicial) + Fila 2 (Hipótesis con scroll) */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          <section className="rounded-3xl bg-white/95 p-6 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm sm:p-7">
            <div className="flex items-center gap-2 pb-3">
              <UserRound
                className="h-4 w-4 text-[#0BB59B]"
                strokeWidth={1.85}
              />
              <h2 className="font-display text-base font-bold text-[#071A21]">
                Ficha inicial del paciente
              </h2>
            </div>

            <dl className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl bg-[#F4FAF9] p-3.5">
                <dt className="text-[11px] text-[#48636E]">Edad</dt>
                <dd className="mt-0.5 text-sm font-bold tabular-nums text-[#071A21]">
                  {formatMetricNumber(session.paciente.edad_anios)} años
                </dd>
              </div>
              <div className="rounded-2xl bg-[#F4FAF9] p-3.5">
                <dt className="text-[11px] text-[#48636E]">Peso</dt>
                <dd className="mt-0.5 text-sm font-bold tabular-nums text-[#071A21]">
                  {formatMetricNumber(session.paciente.peso_kg)} kg
                </dd>
              </div>
              <div className="rounded-2xl bg-[#F4FAF9] p-3.5">
                <dt className="text-[11px] text-[#48636E]">Sexo</dt>
                <dd className="mt-0.5 text-sm font-bold capitalize text-[#071A21]">
                  {session.paciente.sexo}
                </dd>
              </div>
              <div className="rounded-2xl bg-[#F4FAF9] p-3.5">
                <dt className="text-[11px] text-[#48636E]">Gestación</dt>
                <dd className="mt-0.5 text-sm font-bold text-[#071A21]">
                  {session.paciente.embarazo.replace("_", " ")}
                </dd>
              </div>
            </dl>

            <div className="mt-4 rounded-2xl bg-[#ECFAF7] p-4">
              <p className="text-xs font-semibold text-[#0B6B5F]">
                Motivo de consulta
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#071A21]">
                {session.paciente.motivo_consulta}
              </p>
            </div>
          </section>

          <section className="rounded-3xl bg-white/95 p-6 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm">
            <div className="flex items-center justify-between gap-2 pb-3">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-[#0BB59B]" strokeWidth={1.85} />
                <h2 className="font-display text-base font-bold text-[#071A21]">
                  Hipótesis y Explicación (SWI-Prolog)
                </h2>
              </div>
              <span
                className={`rounded-full px-3 py-0.5 text-[11px] font-semibold ${
                  session.status === "open"
                    ? "bg-[#EFF7F6] text-[#0B6B5F]"
                    : "bg-[#F3F8F9] text-[#48636E]"
                }`}
              >
                {session.status === "open" ? "En vivo" : "Congelada"}
              </span>
            </div>

            {diagnosticoProlog && (() => {
              const diagMeta =
                GLOBAL_DIAG_META[diagnosticoProlog.estado_diagnostico] ??
                GLOBAL_DIAG_META.evidencia_insuficiente;
              const probLabel =
                PROBABILITY_LABELS[diagnosticoProlog.nivel_probabilidad] ??
                diagnosticoProlog.nivel_probabilidad;

              return (
                <div
                  className={`mt-1 rounded-2xl p-4 text-xs ${diagMeta.containerClass}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-3 py-0.5 text-[11px] font-semibold ${diagMeta.badgeClass}`}
                    >
                      {diagMeta.label}
                    </span>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#38535E]">
                      Probabilidad: {probLabel}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-bold text-[#071A21]">
                    {diagnosticoProlog.diagnostico_probable !== "ninguno"
                      ? diagnosticoProlog.diagnostico_probable_nombre ??
                        diagnosticoProlog.diagnostico_probable
                      : diagnosticoProlog.estado_diagnostico === "empate_clinico"
                        ? "Más de una candidata compatible con la evidencia actual."
                        : "Continúa revelando hallazgos para definir un diagnóstico probable."}
                  </p>
                  {diagnosticoProlog.reglas_activadas.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {diagnosticoProlog.reglas_activadas.map((rule) => (
                        <span
                          key={rule}
                          className="rounded-md bg-white px-2 py-0.5 font-mono text-[10px] text-[#38535E]"
                        >
                          {rule}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="mt-3 max-h-[470px] space-y-2.5 overflow-y-auto pr-1">
              {session.evaluacion_prolog.map((cand) => {
                const statusMeta =
                  CANDIDATE_STATUS_META[cand.estado] ??
                  CANDIDATE_STATUS_META.evidencia_insuficiente;
                const StatusIcon = statusMeta.icon;
                const pct = cand.puntaje_academico ?? 0;
                const isExpanded =
                  expandedHypotheses[cand.id] ??
                  cand.estado === "compatible";

                return (
                  <article
                    key={cand.id}
                    className={`rounded-2xl transition-all ${statusMeta.cardClass}`}
                  >
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedHypotheses((prev) => ({
                          ...prev,
                          [cand.id]: !isExpanded,
                        }))
                      }
                      className="flex w-full items-center justify-between gap-2.5 p-3.5 text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-bold text-[#071A21]">
                          {cand.nombre}
                        </h3>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold tabular-nums text-[#0B6B5F] shadow-sm">
                          {pct}%
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                        >
                          <StatusIcon className="h-3 w-3" strokeWidth={2} />
                          <span>{statusMeta.label}</span>
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 text-[#48636E] transition-transform duration-200 ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                          strokeWidth={1.85}
                        />
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-black/5 px-4 pb-4 pt-3">
                        <p className="font-mono text-[11px] text-[#48636E]">
                          {cand.id}
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#38535E]">
                          {cand.explicacion}
                        </p>

                        {cand.motivos_descarte &&
                          cand.motivos_descarte.length > 0 && (
                            <div className="mt-2.5">
                              <p className="text-[11px] font-semibold text-[#BE123C]">
                                Motivos de descarte
                              </p>
                              <div className="mt-1 flex flex-wrap gap-1">
                                {cand.motivos_descarte.map((mot) => (
                                  <span
                                    key={mot}
                                    className="rounded-md bg-white px-2 py-0.5 font-mono text-[10px] text-[#BE123C]"
                                  >
                                    {mot}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                        {cand.criterios_cumplidos.length > 0 && (
                          <div className="mt-2.5">
                            <p className="text-[11px] font-semibold text-[#0B6B5F]">
                              Criterios cumplidos
                            </p>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {cand.criterios_cumplidos.map((crit) => (
                                <span
                                  key={crit}
                                  className="rounded-md bg-white px-2 py-0.5 font-mono text-[10px] text-[#0B6B5F]"
                                >
                                  {crit}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {cand.evidencias_clave.length > 0 && (
                          <div className="mt-2.5">
                            <p className="text-[11px] font-semibold text-[#48636E]">
                              Evidencias clave reveladas
                            </p>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {cand.evidencias_clave.map((evidenceId) => (
                                <span
                                  key={evidenceId}
                                  className="rounded-md bg-white px-2 py-0.5 font-mono text-[10px] text-[#38535E]"
                                >
                                  {evidenceId}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {(cand.estado === "evidencia_insuficiente" ||
                          cand.tiene_criterios_ocultos_pendientes) && (
                          <p className="mt-2.5 text-[11px] font-medium text-[#48636E]">
                            Requiere más hallazgos clínicos del expediente.
                          </p>
                        )}

                        {cand.reglas_activadas.length > 0 && (
                          <div className="mt-2.5 pt-1.5">
                            <p className="text-[11px] font-semibold text-[#48636E]">
                              Reglas activadas
                            </p>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {cand.reglas_activadas.map((rule) => (
                                <span
                                  key={rule}
                                  className="rounded-md bg-[#071A21] px-2 py-0.5 font-mono text-[10px] text-white"
                                >
                                  {rule}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        </div>

        {/* Columna derecha: Alertas + Fila 1 (Investigación amplia vertical) + Fila 2 (Bitácora con scroll) */}
        <div className="flex flex-col gap-6 lg:col-span-7">
          {session.requiere_referencia && (
            <section
              role="status"
              aria-label="Referencia médica prioritaria"
              className="rounded-3xl bg-[#FFF1F2] p-5 text-xs text-[#9F1239] shadow-[0_14px_34px_-16px_rgba(190,18,60,0.2)]"
            >
              <p className="flex items-center gap-2 font-semibold">
                <ShieldAlert className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>Referencia médica prioritaria</span>
              </p>
              <ul className="mt-2 space-y-1">
                {(session.alarmas ?? []).map((alarma) => (
                  <li
                    key={`${alarma.evidencia_id}-${alarma.regla_id}`}
                    className="font-mono text-[11px]"
                  >
                    {alarma.evidencia_id} → {alarma.regla_id}
                  </li>
                ))}
              </ul>
              {(session.complicaciones ?? []).length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(session.complicaciones ?? []).map((comp) => (
                    <span
                      key={`${comp.regla_id}-${comp.complicacion_id}`}
                      className="rounded-md bg-white px-2 py-0.5 font-mono text-[10px]"
                    >
                      {comp.complicacion_id}
                    </span>
                  ))}
                </div>
              )}
            </section>
          )}

          {contradictions.length > 0 && (
            <section
              aria-label="Contradicciones clínicas"
              className="rounded-3xl bg-amber-50 p-5 text-xs text-amber-950 shadow-[0_14px_34px_-16px_rgba(180,83,9,0.16)]"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-2 font-semibold">
                  <AlertTriangle
                    className="h-4 w-4 shrink-0 text-amber-700"
                    strokeWidth={1.75}
                  />
                  <span>Contradicciones detectadas (SWI-Prolog)</span>
                </p>
                <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber-900">
                  {contradictions.length}
                </span>
              </div>
              <ul className="mt-2.5 space-y-2">
                {contradictions.map((item) => (
                  <li
                    key={`${item.regla_id}-${item.id_1}-${item.id_2}`}
                    className="rounded-2xl bg-white p-3 text-[11px]"
                  >
                    <p className="font-semibold text-amber-950">
                      {item.tipo === "declaracion_vs_evidencia"
                        ? "Declaración vs Evidencia"
                        : "Declaración vs Declaración"}
                      {" · "}
                      <span className="font-mono">{item.id_1}</span> /{" "}
                      <span className="font-mono">{item.id_2}</span>
                    </p>
                    <p className="mt-1 text-[#38535E]">
                      Motivo: <span className="font-mono">{item.motivo}</span> ·
                      Regla: <span className="font-mono">{item.regla_id}</span>
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="flex min-h-[540px] flex-col rounded-3xl bg-white/95 p-6 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#071A21]">
                  Investigación progresiva del expediente
                </h2>
                <p className="mt-0.5 text-xs text-[#48636E]">
                  Solicita hallazgos por categoría; solo lo revelado se envía a
                  SWI-Prolog.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {session.status === "closed" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F3F8F9] px-3 py-1 text-[11px] font-medium text-[#48636E]">
                    <Lock className="h-3 w-3" strokeWidth={1.75} />
                    <span>Solo lectura</span>
                  </span>
                )}
                <span
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F3FAF9] px-3 py-1 text-[11px] font-medium text-[#38535E]"
                  title="Consumo persistido de pistas según la dificultad seleccionada"
                >
                  <Lightbulb className="h-3.5 w-3.5 text-[#0BB59B]" strokeWidth={1.75} />
                  <span>
                    Pistas: {session.hints_used}/{session.hints_limit} usadas ·{" "}
                    {hintsRemaining} {hintsRemainingLabel}
                  </span>
                </span>
                {session.status === "open" && (
                  <button
                    type="button"
                    onClick={handleRequestHint}
                    disabled={
                      hasPendingAsyncAction ||
                      submittingFinish ||
                      (hintsExhausted && !hasPendingHintRetry) ||
                      hint?.estado_pista === "sin_acciones_pendientes"
                    }
                    className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3.5 py-1.5 text-[11px] font-semibold text-amber-950 transition-colors hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {requestingHint ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Lightbulb className="h-3.5 w-3.5" strokeWidth={1.8} />
                    )}
                    <span>{requestingHint ? "Buscando…" : "Pedir pista"}</span>
                  </button>
                )}
              </div>
            </div>

            {(hint || hintError || (hintsExhausted && session.status === "open")) && (
              <div
                className="mt-2 rounded-2xl bg-amber-50 p-4"
                role="status"
                aria-live="polite"
              >
                {hintError ? (
                  <p className="text-xs text-amber-950">{hintError}</p>
                ) : hint ? (
                  <>
                    <p className="text-[11px] font-semibold text-amber-900">
                      {hint.numero_pista !== null
                        ? hint.hints_remaining === 0
                          ? `Pista ${hint.numero_pista} · Cupo agotado · Quedan 0 pistas`
                          : `Pista ${hint.numero_pista} · ${hint.hints_remaining === 1 ? "Queda 1 pista" : `Quedan ${hint.hints_remaining} pistas`}`
                        : hint.estado_pista === "cupo_agotado"
                          ? "Cupo agotado · Quedan 0 pistas"
                          : `Sin acciones pendientes · Quedan ${hint.hints_remaining} ${hint.hints_remaining === 1 ? "pista" : "pistas"}`}
                    </p>
                    <p className="text-xs leading-relaxed text-amber-950">
                      {hint.mensaje}
                    </p>
                    {hint.accion_sugerida && (() => {
                      const located = findActionLocationInSession(
                        session,
                        hint.accion_sugerida.target_id
                      );
                      const alreadyRevealed = Boolean(located?.item.revelado);

                      return (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2">
                          <span className="text-xs font-semibold text-amber-950">
                            {hint.accion_sugerida.etiqueta_accion}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleExecuteHintAction()}
                            disabled={
                              alreadyRevealed ||
                              hasPendingAsyncAction ||
                              submittingFinish ||
                              session.status !== "open"
                            }
                            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[11px] font-semibold text-amber-950 shadow-sm transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {executingHintAction ? (
                              <>
                                <Loader2 className="h-3 w-3 animate-spin" strokeWidth={2} />
                                <span>Revelando…</span>
                              </>
                            ) : alreadyRevealed ? (
                              <span>Hallazgo ya revelado</span>
                            ) : (
                              <span>Solicitar esta acción</span>
                            )}
                          </button>
                        </div>
                      );
                    })()}
                  </>
                ) : (
                  <>
                    <p className="text-[11px] font-semibold text-amber-900">
                      Cupo agotado · Quedan 0 pistas
                    </p>
                    <p className="text-xs leading-relaxed text-amber-950">
                      Agotaste el cupo de pistas de esta sesión.
                    </p>
                  </>
                )}
              </div>
            )}

            <div
              role="tablist"
              aria-label="Categorías clínicas"
              className="mt-4 flex flex-wrap gap-1.5 rounded-2xl bg-[#ECF6F5] p-1.5"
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
                    className={`inline-flex shrink-0 grow items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition-colors sm:grow-0 ${
                      isActive
                        ? "bg-[#071A21] text-white shadow-sm"
                        : "text-[#38535E] hover:bg-white hover:text-[#071A21]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                        isActive
                          ? "bg-white/15 text-white"
                          : "bg-white text-[#48636E]"
                      }`}
                    >
                      {revealedInTab}/{groupItems.length}
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "linea_temporal"}
                onClick={() => setActiveTab("linea_temporal")}
                className={`inline-flex shrink-0 grow items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition-colors sm:grow-0 ${
                  activeTab === "linea_temporal"
                    ? "bg-[#071A21] text-white shadow-sm"
                    : "text-[#38535E] hover:bg-white hover:text-[#071A21]"
                }`}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                <span>Línea temporal</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                    activeTab === "linea_temporal"
                      ? "bg-white/15 text-white"
                      : "bg-white text-[#48636E]"
                  }`}
                >
                  {timelineEvents.length}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                data-testid="open-clinical-graph"
                aria-selected={activeTab === "grafo_clinico"}
                onClick={() => setActiveTab("grafo_clinico")}
                className={`inline-flex shrink-0 grow items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition-colors sm:grow-0 ${
                  activeTab === "grafo_clinico"
                    ? "bg-[#071A21] text-white shadow-sm"
                    : "text-[#38535E] hover:bg-white hover:text-[#071A21]"
                }`}
              >
                <Network className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                <span>Grafo clínico</span>
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {activeTab === "grafo_clinico" ? (
                <ClinicalGraphPanel
                  sessionId={session.id}
                  mode="workspace"
                  refreshToken={`${session.status}-${timelineEvents.length}`}
                />
              ) : activeTab === "linea_temporal" ? (
                timelineEvents.length === 0 ? (
                  <p className="rounded-2xl bg-[#F4FAF9] p-6 text-center text-xs text-[#48636E]">
                    La línea temporal se construye automáticamente conforme revelas síntomas, signos, pruebas y declaraciones.
                  </p>
                ) : (
                  <ol className="space-y-2.5" aria-label="Línea temporal clínica">
                    {timelineEvents.map((ev) => (
                      <li
                        key={`${ev.categoria}-${ev.id}`}
                        className={`rounded-2xl p-4 ${
                          ev.es_alarma
                            ? "border-l-4 border-l-[#BE123C] bg-[#FFF2F3]"
                            : "border-l-4 border-l-[#0BB59B] bg-[#F4FAF9]"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-[#071A21] px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                              {ev.etiqueta_temporal}
                            </span>
                            <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium capitalize text-[#38535E]">
                              {ev.categoria === "declaracion" && ev.fuente
                                ? `Declaración (${ev.fuente})`
                                : ev.categoria}
                            </span>
                            {ev.es_alarma && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#BE123C] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                                <ShieldAlert className="h-3 w-3" strokeWidth={2} />
                                <span>Alarma</span>
                              </span>
                            )}
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${formatResultBadge(
                              ev.resultado
                            )}`}
                          >
                            {ev.resultado}
                          </span>
                        </div>
                        <p className="mt-2 text-xs font-semibold text-[#071A21]">
                          {ev.titulo}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#38535E]">
                          {ev.detalle}
                        </p>
                      </li>
                    ))}
                  </ol>
                )
              ) : activeItems.length === 0 ? (
                <p className="rounded-2xl bg-[#F4FAF9] p-6 text-center text-xs text-[#48636E]">
                  No existen elementos registrados en esta categoría.
                </p>
              ) : (
                activeItems.map((item) => {
                  const isPending = pendingTargetId === item.id;

                  if (!item.revelado) {
                    return (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F4FAF9] p-4 transition-colors hover:bg-[#EAF6F4]"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                              {!("fuente" in item) && (
                                <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-[#48636E]">
                                  {item.id}
                                </span>
                              )}
                            {"fuente" in item && (
                              <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium capitalize text-[#38535E]">
                                Fuente: {item.fuente}
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-medium text-[#071A21]">
                            {item.etiqueta_accion}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={
                            hasPendingAsyncAction ||
                            submittingFinish ||
                            session.status !== "open"
                          }
                          onClick={() =>
                            void handleReveal(item.action_type, item.id)
                          }
                          className="inline-flex items-center gap-2 rounded-full bg-[#071A21] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0BB59B] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isPending ? (
                            <>
                              <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                strokeWidth={2}
                              />
                              <span>Consultando...</span>
                            </>
                          ) : session.status !== "open" ? (
                            <>
                              <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
                              <span>Bloqueado</span>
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
                        className={`rounded-2xl p-4 ${getRevealedAccentClass(
                          evItem.resultado,
                          evItem.es_alarma
                        )}`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-[#38535E]">
                                {evItem.id}
                              </span>
                              {evItem.dia_inicio !== null && (
                                <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium tabular-nums text-[#48636E]">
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
                            <p className="text-sm font-medium text-[#071A21]">
                              {evItem.descripcion}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {evItem.valor_medido && (
                              <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold tabular-nums text-[#071A21]">
                                {evItem.valor_medido}
                                {evItem.unidad && evItem.unidad !== "no_aplica"
                                  ? ` ${evItem.unidad}`
                                  : ""}
                              </span>
                            )}
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${formatResultBadge(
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
                        className={`rounded-2xl p-4 ${getRevealedAccentClass(
                          riskItem.valor
                        )}`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-[#38535E]">
                                {riskItem.id}
                              </span>
                              <span className="rounded-md bg-white px-2 py-0.5 text-[11px] capitalize text-[#48636E]">
                                {riskItem.subcategoria}
                              </span>
                            </div>
                            <p className="text-sm font-medium text-[#071A21]">
                              {riskItem.descripcion}
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${formatResultBadge(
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
                      className={`rounded-2xl p-4 ${getRevealedAccentClass(
                        stItem.valor_declarado
                      )}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-[#38535E]">
                              {stItem.id}
                            </span>
                            <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium capitalize text-[#38535E]">
                              Fuente: {stItem.fuente}
                            </span>
                            {stItem.momento_temporal && (
                              <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-[#48636E]">
                                {stItem.momento_temporal}
                              </span>
                            )}
                          </div>
                          <p className="text-sm italic leading-relaxed text-[#071A21]">
                            &ldquo;{stItem.texto}&rdquo;
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${formatResultBadge(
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

          <section className="rounded-3xl bg-white/95 p-6 shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm">
            <div className="flex items-center justify-between gap-2 pb-3">
              <div className="flex items-center gap-2">
                <History
                  className="h-4 w-4 text-[#0BB59B]"
                  strokeWidth={1.85}
                />
                <h2 className="font-display text-base font-bold text-[#071A21]">
                  Bitácora de hallazgos revelados
                </h2>
              </div>
              <span className="rounded-full bg-[#EFF7F6] px-3 py-0.5 text-xs font-semibold tabular-nums text-[#0B6B5F]">
                {session.actions_count ?? session.bitacora.length} registro(s)
              </span>
            </div>

            {session.bitacora.length === 0 ? (
              <div className="mt-2 flex items-center gap-2.5 rounded-2xl bg-[#F4FAF9] p-4 text-xs text-[#48636E]">
                <AlertTriangle
                  className="h-4 w-4 shrink-0 text-[#0BB59B]"
                  strokeWidth={1.75}
                />
                <span>
                  Aún no se han revelado hallazgos en esta sesión. Selecciona
                  cualquier acción del expediente para iniciar.
                </span>
              </div>
            ) : (
              <ol className="mt-2 max-h-[250px] space-y-2.5 overflow-y-auto pr-1">
                {session.bitacora.map((entry) => (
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
      </div>
        </div>
      </section>

      {showFinishModal && session.status === "open" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="finish-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#071A21]/55 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-3xl bg-white p-7 shadow-[0_28px_70px_-16px_rgba(7,26,33,0.3)] sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E8FAF7] text-[#0BB59B]">
                  <ClipboardCheck className="h-5 w-5" strokeWidth={1.85} />
                </div>
                <div>
                  <h2
                    id="finish-modal-title"
                    className="font-display text-lg font-bold text-[#071A21]"
                  >
                    Finalizar y emitir diagnóstico
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#5C747E]">
                    Al confirmar se congelarán la bitácora y el reloj, y SWI-Prolog
                    registrará el informe final inmutable.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={submittingFinish}
                onClick={() => setShowFinishModal(false)}
                aria-label="Cerrar modal"
                className="rounded-full p-1.5 text-[#5C747E] transition-colors hover:bg-[#F3F8F9] hover:text-[#071A21] disabled:opacity-50"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={(e) => void handleConfirmFinish(e)} className="mt-6 space-y-5">
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E5EFF1] bg-[#FAFCFC] px-4 py-3 text-xs">
                <div>
                  <span className="text-[#5C747E]">Acciones registradas</span>
                  <p className="mt-0.5 text-sm font-bold tabular-nums text-[#071A21]">
                    {session.actions_count ?? session.bitacora.length} hallazgo(s)
                  </p>
                </div>
                <div>
                  <span className="text-[#5C747E]">Tiempo transcurrido</span>
                  <p className="mt-0.5 text-sm font-bold tabular-nums text-[#071A21]">
                    {formatDurationMMSS(elapsedSeconds)}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-[#071A21]">
                  Diagnóstico principal propuesto
                </p>
                <div className="mt-2 grid gap-2">
                  {session.evaluacion_prolog.map((cand) => {
                    const checked = selectedDiagnosis === cand.id;
                    return (
                      <label
                        key={cand.id}
                        className={`flex cursor-pointer items-center justify-between rounded-2xl border px-4 py-3 text-xs transition-all ${
                          checked
                            ? "border-[#0BB59B] bg-[#F4FCFA] text-[#071A21] ring-2 ring-[#0BB59B]/20"
                            : "border-[#DCE8EB] bg-white text-[#38535E] hover:border-[#B6D0D6]"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name="user_diagnosis"
                            value={cand.id}
                            checked={checked}
                            disabled={submittingFinish}
                            onChange={() => setSelectedDiagnosis(cand.id)}
                            className="h-3.5 w-3.5 accent-[#0BB59B]"
                          />
                          <span className="font-semibold text-[#071A21]">
                            {cand.nombre}
                          </span>
                        </span>
                        <span className="font-mono text-[11px] text-[#5C747E]">
                          {cand.id}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="clinical-notes-input"
                  className="block text-xs font-semibold text-[#071A21]"
                >
                  Nota clínica breve (opcional)
                </label>
                <textarea
                  id="clinical-notes-input"
                  rows={3}
                  maxLength={2000}
                  disabled={submittingFinish}
                  value={clinicalNotes}
                  onChange={(e) => setClinicalNotes(e.target.value)}
                  placeholder="Resume brevemente los hallazgos que respaldan tu diagnóstico..."
                  className="mt-1.5 w-full rounded-2xl border border-[#DCE8EB] bg-white px-3.5 py-2.5 text-xs text-[#071A21] placeholder:text-[#8CA0AA] outline-none transition-all focus:border-[#0BB59B] focus:ring-2 focus:ring-[#0BB59B]/20"
                />
              </div>

              {finishError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-2xl bg-[#FFF1F2] p-3.5 text-xs text-[#9F1239]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span>{finishError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={submittingFinish}
                  onClick={() => setShowFinishModal(false)}
                  className="rounded-full border border-[#DCE8EB] bg-white px-5 py-2 text-xs font-semibold text-[#071A21] transition-colors hover:bg-[#F3F8F9] disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={
                    submittingFinish || hasPendingAsyncAction || !selectedDiagnosis
                  }
                  className="inline-flex items-center gap-2 rounded-full bg-[#0BB59B] px-5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#099B84] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submittingFinish ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
                      <span>Guardando resolución...</span>
                    </>
                  ) : (
                    <>
                      <ClipboardCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Confirmar cierre</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
