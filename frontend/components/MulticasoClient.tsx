"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  Layers,
  Lock,
  Play,
  RefreshCw,
  Timer,
} from "lucide-react";
import {
  fetchCasesFromClient,
  type CaseDifficulty,
  type CaseListItem,
} from "@/lib/backend";
import {
  createRoundFromClient,
  createRoundSessionFromClient,
  fetchRoundFromClient,
  fetchRoundsFromClient,
  finishRoundFromClient,
  type RoundResponse,
} from "@/lib/rounds";
import { formatDateTimeGT, formatDurationMMSS } from "@/lib/formatters";

const DIFFICULTY_LABELS: Record<string, string> = {
  facil: "Fácil",
  normal: "Normal",
  dificil: "Difícil",
};

const OUTCOME_BADGE: Record<string, { label: string; badgeClass: string }> = {
  acierto: {
    label: "Acierto",
    badgeClass: "border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E]",
  },
  parcial: {
    label: "Parcial",
    badgeClass: "border-amber-300 bg-amber-50 text-amber-800",
  },
  desacierto: {
    label: "Desacierto",
    badgeClass: "border-[#BE123C]/30 bg-[#FFF1F2] text-[#BE123C]",
  },
  evidencia_insuficiente: {
    label: "Evidencia insuficiente",
    badgeClass: "border-[#DCE5E9] bg-[#F7FAFB] text-[#3B525E]",
  },
};

function formatNumber(value: number | null, suffix = ""): string {
  if (value === null || value === undefined) return "—";
  // Hasta dos decimales, como redondea el backend.
  return `${Number(value.toFixed(2))}${suffix}`;
}

function shortId(id: string): string {
  return id.slice(0, 8);
}

export default function MulticasoClient({
  initialRoundId,
}: {
  initialRoundId: string | null;
}) {
  const router = useRouter();
  const [rounds, setRounds] = useState<RoundResponse[]>([]);
  const [selected, setSelected] = useState<RoundResponse | null>(null);
  const [cases, setCases] = useState<CaseListItem[]>([]);
  const [difficulties, setDifficulties] = useState<Record<string, CaseDifficulty>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const selectedIdRef = useRef<string | null>(null);

  const showRound = useCallback((round: RoundResponse | null) => {
    selectedIdRef.current = round?.id ?? null;
    setSelected(round);
  }, []);

  const selectRound = useCallback(
    (round: RoundResponse | null) => {
      showRound(round);
      router.replace(round ? `/multicaso?ronda=${round.id}` : "/multicaso", {
        scroll: false,
      });
    },
    [router, showRound]
  );

  const load = useCallback(
    async (preferredId: string | null, isCancelled: () => boolean = () => false) => {
      setLoading(true);
      setError(null);
      const [roundsResult, casesResult] = await Promise.all([
        fetchRoundsFromClient(),
        fetchCasesFromClient(),
      ]);
      if (isCancelled()) return;
      if (!roundsResult.ok || !roundsResult.data) {
        setError(roundsResult.error ?? "No fue posible obtener las rondas.");
        setLoading(false);
        return;
      }
      const items = roundsResult.data.items;
      setRounds(items);
      if (casesResult.ok && casesResult.data) {
        setCases(casesResult.data.items.filter((item) => item.activo));
      } else {
        setError(casesResult.error ?? "No fue posible obtener los casos.");
      }

      let current: RoundResponse | null = null;
      if (preferredId) {
        current = items.find((round) => round.id === preferredId) ?? null;
        if (!current) {
          const single = await fetchRoundFromClient(preferredId);
          if (isCancelled()) return;
          current = single.ok && single.data ? single.data : null;
        }
        if (!current) {
          setError("No se encontró la ronda indicada; se muestra la ronda abierta más reciente.");
        }
      }
      // Sin ronda indicada (o inexistente), se retoma la ronda abierta más reciente.
      const fallback = !current;
      current ??= items.find((round) => round.status === "open") ?? null;
      if (fallback && preferredId) {
        router.replace(current ? `/multicaso?ronda=${current.id}` : "/multicaso", {
          scroll: false,
        });
      }
      showRound(current);
      setLoading(false);
    },
    [router, showRound]
  );

  useEffect(() => {
    // La URL ya apunta a la ronda mostrada: no hace falta recargar.
    if (initialRoundId && initialRoundId === selectedIdRef.current) return;
    let cancelled = false;
    void load(initialRoundId, () => cancelled);
    return () => {
      cancelled = true;
    };
  }, [initialRoundId, load]);

  async function handleCreateRound() {
    setBusy("crear");
    setError(null);
    const result = await createRoundFromClient();
    setBusy(null);
    if (!result.ok || !result.data) {
      setError(result.error ?? "No se pudo abrir la ronda.");
      return;
    }
    const created = result.data;
    setRounds((previous) => [created, ...previous]);
    selectRound(created);
  }

  async function handleStartCase(caseId: string) {
    if (!selected) return;
    setBusy(`caso:${caseId}`);
    setError(null);
    const result = await createRoundSessionFromClient({
      round_id: selected.id,
      case_id: caseId,
      difficulty: difficulties[caseId] ?? "normal",
    });
    if (!result.ok || !result.data) {
      setBusy(null);
      setError(result.error ?? "No se pudo iniciar el caso en la ronda.");
      if (result.status === 409) void load(selected.id);
      return;
    }
    router.push(`/consulta/${result.data.id}`);
  }

  async function handleFinishRound() {
    if (!selected) return;
    setBusy("cerrar");
    setError(null);
    const result = await finishRoundFromClient(selected.id);
    setBusy(null);
    if (!result.ok || !result.data) {
      setError(result.error ?? "No se pudo cerrar la ronda.");
      return;
    }
    const finished = result.data;
    showRound(finished);
    setRounds((previous) =>
      previous.map((round) => (round.id === finished.id ? finished : round))
    );
  }

  const stats = selected?.estadisticas;
  const isOpen = selected?.status === "open";

  return (
    <div className="space-y-8">
      {error ? (
        <div
          role="alert"
          className="rounded-2xl bg-[#FFF1F2] px-5 py-4 text-sm text-[#9F1239] shadow-sm"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <section className="rounded-3xl bg-white/95 p-10 text-center text-sm text-[#48636E] shadow-[0_14px_38px_-16px_rgba(7,26,33,0.1)]">
          Cargando rondas multicaso…
        </section>
      ) : !selected ? (
        <section className="rounded-3xl bg-white/95 p-12 text-center shadow-[0_16px_42px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm">
          <Layers
            className="mx-auto h-10 w-10 text-[#0BB59B]"
            strokeWidth={1.65}
          />
          <h2 className="mt-4 font-display text-xl font-bold text-[#071A21]">
            No hay una ronda multicaso abierta
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#48636E]">
            Una ronda agrupa varios casos clínicos, cada uno en su propia sesión,
            y resume aciertos, tiempo y puntaje de los casos que cierres.
          </p>
          <button
            type="button"
            onClick={handleCreateRound}
            disabled={busy !== null}
            className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#0BB59B] px-6 py-3 text-xs font-semibold text-white shadow-md shadow-[#0BB59B]/20 transition-colors hover:bg-[#099B84] disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{busy === "crear" ? "Abriendo ronda…" : "Iniciar ronda"}</span>
          </button>
        </section>
      ) : (
        <>
          <section
            className="rounded-3xl bg-white/95 p-7 shadow-[0_16px_42px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm sm:p-8"
            data-testid="multicaso-ronda"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#0B6B5F]">
                  Ronda {shortId(selected.id)}
                </p>
                <h2 className="mt-1 flex items-center gap-2.5 font-display text-xl font-bold text-[#071A21]">
                  <span>Estadísticas de la ronda</span>
                  <span
                    data-testid="multicaso-estado"
                    className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                      isOpen
                        ? "bg-[#E6F9F6] text-[#0B6B5F]"
                        : "bg-[#EFF5F6] text-[#38535E]"
                    }`}
                  >
                    {isOpen ? "Abierta" : "Cerrada"}
                  </span>
                </h2>
                <p className="mt-1 text-xs text-[#48636E]">
                  Creada {formatDateTimeGT(selected.created_at)}. Solo cuentan los
                  casos cerrados.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => void load(selected.id)}
                  disabled={busy !== null}
                  className="inline-flex items-center gap-2 rounded-full bg-[#EFF7F6] px-4 py-2 text-xs font-semibold text-[#071A21] transition-colors hover:bg-[#DFF3F0] disabled:opacity-60"
                >
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Actualizar</span>
                </button>
                {isOpen ? (
                  <button
                    type="button"
                    onClick={handleFinishRound}
                    disabled={busy !== null}
                    className="inline-flex items-center gap-2 rounded-full bg-[#FFF1F2] px-4 py-2 text-xs font-semibold text-[#BE123C] transition-colors hover:bg-[#FFE4E6] disabled:opacity-60"
                  >
                    <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>{busy === "cerrar" ? "Cerrando…" : "Cerrar ronda"}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleCreateRound}
                    disabled={busy !== null}
                    className="inline-flex items-center gap-2 rounded-full bg-[#0BB59B] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#099B84] disabled:opacity-60"
                  >
                    <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Iniciar nueva ronda</span>
                  </button>
                )}
              </div>
            </div>

            {stats ? (
              <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    id: "resueltos",
                    label: "Casos resueltos",
                    value: `${stats.casos_resueltos} de ${stats.sesiones_total}`,
                    icon: CheckCircle2,
                  },
                  {
                    id: "precision",
                    label: "Precisión diagnóstica",
                    value: formatNumber(stats.precision_pct, " %"),
                    icon: BarChart3,
                  },
                  {
                    id: "duracion",
                    label: "Tiempo promedio",
                    value: formatDurationMMSS(stats.duracion_promedio_segundos, "—"),
                    icon: Timer,
                  },
                  {
                    id: "puntaje",
                    label: "Puntaje promedio",
                    value: formatNumber(stats.puntaje_promedio),
                    icon: Layers,
                  },
                ].map((card) => (
                  <div
                    key={card.id}
                    className="rounded-2xl bg-[#F2FAF9] p-5"
                  >
                    <dt className="flex items-center gap-2 text-xs font-semibold text-[#48636E]">
                      <card.icon className="h-4 w-4 text-[#0BB59B]" strokeWidth={1.85} />
                      <span>{card.label}</span>
                    </dt>
                    <dd
                      data-testid={`multicaso-stat-${card.id}`}
                      className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#071A21]"
                    >
                      {card.value}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}

            {stats ? (
              <p
                data-testid="multicaso-desglose"
                className="mt-4 text-xs text-[#48636E]"
              >
                Aciertos {stats.aciertos} · Parciales {stats.parciales} · Desaciertos{" "}
                {stats.desaciertos} · Evidencia insuficiente {stats.evidencia_insuficiente} ·
                Abiertos {stats.sesiones_abiertas} · Tiempo total{" "}
                {formatDurationMMSS(stats.duracion_total_segundos, "—")} · Puntaje total{" "}
                {formatNumber(stats.puntaje_total)}
              </p>
            ) : null}

            <div className="mt-6 overflow-x-auto">
              {selected.sesiones.length === 0 ? (
                <p className="rounded-2xl bg-[#F4FAF9] p-5 text-center text-sm text-[#48636E]">
                  Esta ronda todavía no tiene casos.
                  {isOpen ? " Inicia uno desde la lista de abajo." : ""}
                </p>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="text-xs font-semibold text-[#48636E]">
                    <tr>
                      <th className="py-2.5 pr-3">Caso</th>
                      <th className="py-2.5 pr-3">Nivel</th>
                      <th className="py-2.5 pr-3">Resultado</th>
                      <th className="py-2.5 pr-3">Tiempo</th>
                      <th className="py-2.5 pr-3">Puntaje</th>
                      <th className="py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF5F5]">
                    {selected.sesiones.map((session) => {
                      const badge = session.outcome ? OUTCOME_BADGE[session.outcome] : null;
                      const closed = session.status === "closed";
                      return (
                        <tr
                          key={session.id}
                          data-testid={`multicaso-sesion-${session.id}`}
                        >
                          <td className="py-3 pr-3 font-semibold text-[#071A21]">
                            {session.case_title}
                          </td>
                          <td className="py-3 pr-3 text-[#38535E]">
                            {DIFFICULTY_LABELS[session.difficulty] ?? session.difficulty}
                          </td>
                          <td className="py-3 pr-3">
                            {badge ? (
                              <span
                                className={`rounded-full px-3 py-0.5 text-xs font-semibold ${badge.badgeClass.replace(/border-[^\s]+/g, "")}`}
                              >
                                {badge.label}
                              </span>
                            ) : (
                              <span className="text-xs text-[#48636E]">En curso</span>
                            )}
                          </td>
                          <td className="py-3 pr-3 tabular-nums text-[#38535E]">
                            {formatDurationMMSS(session.duration_seconds)}
                          </td>
                          <td className="py-3 pr-3 tabular-nums text-[#38535E]">
                            {formatNumber(session.score)}
                          </td>
                          <td className="py-3 text-right">
                            <Link
                              href={
                                closed
                                  ? `/consulta/${session.id}/informe`
                                  : `/consulta/${session.id}`
                              }
                              className="text-xs font-semibold text-[#0BB59B] hover:text-[#087E6D]"
                            >
                              {closed ? "Ver informe" : "Continuar"}
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </section>

          {isOpen ? (
            <section className="rounded-3xl bg-white/95 p-7 shadow-[0_16px_42px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm sm:p-8">
              <h2 className="font-display text-lg font-bold text-[#071A21]">
                Agregar un caso a la ronda
              </h2>
              <p className="mt-1 text-xs text-[#48636E]">
                Cada caso abre una sesión independiente. Al cerrarla, vuelve a
                Multicaso para ver las estadísticas actualizadas.
              </p>
              <ul className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {cases.map((item) => (
                  <li
                    key={item.id}
                    data-testid={`multicaso-caso-${item.id}`}
                    className="flex flex-col justify-between gap-4 rounded-2xl bg-[#F4FAF9] p-5 transition-colors hover:bg-[#EAF6F4]"
                  >
                    <div>
                      <p className="font-display text-base font-bold text-[#071A21]">
                        {item.titulo}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#48636E]">
                        {item.motivo_consulta}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="sr-only" htmlFor={`nivel-${item.id}`}>
                        Nivel para {item.titulo}
                      </label>
                      <select
                        id={`nivel-${item.id}`}
                        value={difficulties[item.id] ?? "normal"}
                        onChange={(event) =>
                          setDifficulties((previous) => ({
                            ...previous,
                            [item.id]: event.target.value as CaseDifficulty,
                          }))
                        }
                        className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-[#071A21] shadow-sm outline-none focus:ring-2 focus:ring-[#0BB59B]"
                      >
                        <option value="facil">Fácil</option>
                        <option value="normal">Normal</option>
                        <option value="dificil">Difícil</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void handleStartCase(item.id)}
                        disabled={busy !== null}
                        className="ml-auto inline-flex items-center gap-2 rounded-full bg-[#071A21] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0BB59B] disabled:opacity-60"
                      >
                        <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>
                          {busy === `caso:${item.id}` ? "Iniciando…" : "Iniciar en la ronda"}
                        </span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}

      {!loading && rounds.length > 0 ? (
        <section className="rounded-3xl bg-white/95 p-7 shadow-[0_16px_42px_-16px_rgba(7,26,33,0.1)] backdrop-blur-sm sm:p-8">
          <h2 className="font-display text-lg font-bold text-[#071A21]">
            Rondas registradas
          </h2>
          <ul className="mt-4 divide-y divide-[#EEF5F5]">
            {rounds.map((round) => (
              <li
                key={round.id}
                className="flex flex-wrap items-center gap-3 py-3 text-sm"
              >
                <button
                  type="button"
                  onClick={() => selectRound(round)}
                  className={`font-semibold transition-colors ${
                    round.id === selected?.id
                      ? "text-[#0BB59B]"
                      : "text-[#071A21] hover:text-[#0BB59B]"
                  }`}
                >
                  Ronda {shortId(round.id)}
                </button>
                <span className="text-xs text-[#48636E]">
                  {formatDateTimeGT(round.created_at)} ·{" "}
                  {round.status === "open" ? "Abierta" : "Cerrada"} ·{" "}
                  {round.estadisticas.casos_resueltos} de{" "}
                  {round.estadisticas.sesiones_total} resueltos · Precisión{" "}
                  {formatNumber(round.estadisticas.precision_pct, " %")}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
