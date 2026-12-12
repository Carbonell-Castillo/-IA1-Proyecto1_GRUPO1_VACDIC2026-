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
    <div className="space-y-6">
      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-[#BE123C]/30 bg-[#FFF1F2] px-4 py-3 text-sm text-[#9F1239]"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <section className="rounded-2xl border border-[#E2E8EC] bg-white p-10 text-center text-sm text-[#556C77]">
          Cargando rondas multicaso…
        </section>
      ) : !selected ? (
        <section className="rounded-2xl border border-[#E2E8EC] bg-white p-10 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EDF5F7] text-[#104B5A]">
            <Layers className="h-6 w-6" strokeWidth={1.75} />
          </span>
          <h2 className="mt-4 text-base font-semibold text-[#0E2630]">
            No hay una ronda multicaso abierta
          </h2>
          <p className="mx-auto mt-1.5 max-w-lg text-sm leading-relaxed text-[#556C77]">
            Una ronda agrupa varios casos clínicos, cada uno en su propia sesión,
            y resume aciertos, tiempo y puntaje de los casos que cierres.
          </p>
          <button
            type="button"
            onClick={handleCreateRound}
            disabled={busy !== null}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#104B5A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0B3945] disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{busy === "crear" ? "Abriendo ronda…" : "Iniciar ronda"}</span>
          </button>
        </section>
      ) : (
        <>
          <section
            className="rounded-2xl border border-[#E2E8EC] bg-white p-6"
            data-testid="multicaso-ronda"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#104B5A]">
                  Ronda {shortId(selected.id)}
                </p>
                <h2 className="mt-1 flex items-center gap-2 text-lg font-semibold text-[#0E2630]">
                  <span>Estadísticas de la ronda</span>
                  <span
                    data-testid="multicaso-estado"
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      isOpen
                        ? "border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E]"
                        : "border-[#DCE5E9] bg-[#F7FAFB] text-[#3B525E]"
                    }`}
                  >
                    {isOpen ? "Abierta" : "Cerrada"}
                  </span>
                </h2>
                <p className="mt-1 text-xs text-[#556C77]">
                  Creada {formatDateTimeGT(selected.created_at)}. Solo cuentan los
                  casos cerrados.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void load(selected.id)}
                  disabled={busy !== null}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] px-4 py-2 text-xs font-semibold text-[#0E2630] hover:bg-[#E7EEF1] disabled:opacity-60"
                >
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Actualizar</span>
                </button>
                {isOpen ? (
                  <button
                    type="button"
                    onClick={handleFinishRound}
                    disabled={busy !== null}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#BE123C]/30 bg-[#FFF1F2] px-4 py-2 text-xs font-semibold text-[#BE123C] hover:bg-[#FFE4E6] disabled:opacity-60"
                  >
                    <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>{busy === "cerrar" ? "Cerrando…" : "Cerrar ronda"}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleCreateRound}
                    disabled={busy !== null}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#104B5A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B3945] disabled:opacity-60"
                  >
                    <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Iniciar nueva ronda</span>
                  </button>
                )}
              </div>
            </div>

            {stats ? (
              <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                    className="rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-4"
                  >
                    <dt className="flex items-center gap-2 text-xs font-semibold text-[#556C77]">
                      <card.icon className="h-4 w-4 text-[#104B5A]" strokeWidth={1.75} />
                      <span>{card.label}</span>
                    </dt>
                    <dd
                      data-testid={`multicaso-stat-${card.id}`}
                      className="mt-1 text-xl font-semibold text-[#0E2630]"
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
                className="mt-3 text-xs text-[#556C77]"
              >
                Aciertos {stats.aciertos} · Parciales {stats.parciales} · Desaciertos{" "}
                {stats.desaciertos} · Evidencia insuficiente {stats.evidencia_insuficiente} ·
                Abiertos {stats.sesiones_abiertas} · Tiempo total{" "}
                {formatDurationMMSS(stats.duracion_total_segundos, "—")} · Puntaje total{" "}
                {formatNumber(stats.puntaje_total)}
              </p>
            ) : null}

            <div className="mt-5 overflow-x-auto">
              {selected.sesiones.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#DCE5E9] p-4 text-center text-sm text-[#556C77]">
                  Esta ronda todavía no tiene casos.
                  {isOpen ? " Inicia uno desde la lista de abajo." : ""}
                </p>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-wider text-[#556C77]">
                    <tr>
                      <th className="py-2 pr-3">Caso</th>
                      <th className="py-2 pr-3">Nivel</th>
                      <th className="py-2 pr-3">Resultado</th>
                      <th className="py-2 pr-3">Tiempo</th>
                      <th className="py-2 pr-3">Puntaje</th>
                      <th className="py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {selected.sesiones.map((session) => {
                      const badge = session.outcome ? OUTCOME_BADGE[session.outcome] : null;
                      const closed = session.status === "closed";
                      return (
                        <tr
                          key={session.id}
                          data-testid={`multicaso-sesion-${session.id}`}
                          className="border-t border-[#EEF2F4]"
                        >
                          <td className="py-2.5 pr-3 font-medium text-[#0E2630]">
                            {session.case_title}
                          </td>
                          <td className="py-2.5 pr-3 text-[#3B525E]">
                            {DIFFICULTY_LABELS[session.difficulty] ?? session.difficulty}
                          </td>
                          <td className="py-2.5 pr-3">
                            {badge ? (
                              <span
                                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.badgeClass}`}
                              >
                                {badge.label}
                              </span>
                            ) : (
                              <span className="text-xs text-[#556C77]">En curso</span>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 text-[#3B525E]">
                            {formatDurationMMSS(session.duration_seconds)}
                          </td>
                          <td className="py-2.5 pr-3 text-[#3B525E]">
                            {formatNumber(session.score)}
                          </td>
                          <td className="py-2.5 text-right">
                            <Link
                              href={
                                closed
                                  ? `/consulta/${session.id}/informe`
                                  : `/consulta/${session.id}`
                              }
                              className="text-xs font-semibold text-[#104B5A] hover:underline"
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
            <section className="rounded-2xl border border-[#E2E8EC] bg-white p-6">
              <h2 className="text-base font-semibold text-[#0E2630]">
                Agregar un caso a la ronda
              </h2>
              <p className="mt-1 text-xs text-[#556C77]">
                Cada caso abre una sesión independiente. Al cerrarla, vuelve a
                Multicaso para ver las estadísticas actualizadas.
              </p>
              <ul className="mt-4 grid gap-3 md:grid-cols-2">
                {cases.map((item) => (
                  <li
                    key={item.id}
                    data-testid={`multicaso-caso-${item.id}`}
                    className="flex flex-col gap-3 rounded-xl border border-[#E2E8EC] bg-[#F3F6F7] p-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#0E2630]">{item.titulo}</p>
                      <p className="mt-0.5 text-xs text-[#556C77]">{item.motivo_consulta}</p>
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
                        className="rounded-lg border border-[#DCE5E9] bg-white px-2 py-1.5 text-xs text-[#0E2630]"
                      >
                        <option value="facil">Fácil</option>
                        <option value="normal">Normal</option>
                        <option value="dificil">Difícil</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void handleStartCase(item.id)}
                        disabled={busy !== null}
                        className="ml-auto inline-flex items-center gap-2 rounded-xl bg-[#104B5A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B3945] disabled:opacity-60"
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
        <section className="rounded-2xl border border-[#E2E8EC] bg-white p-6">
          <h2 className="text-base font-semibold text-[#0E2630]">Rondas registradas</h2>
          <ul className="mt-3 divide-y divide-[#EEF2F4]">
            {rounds.map((round) => (
              <li key={round.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                <button
                  type="button"
                  onClick={() => selectRound(round)}
                  className={`font-semibold hover:underline ${
                    round.id === selected?.id ? "text-[#0E2630]" : "text-[#104B5A]"
                  }`}
                >
                  Ronda {shortId(round.id)}
                </button>
                <span className="text-xs text-[#556C77]">
                  {formatDateTimeGT(round.created_at)} ·{" "}
                  {round.status === "open" ? "Abierta" : "Cerrada"} ·{" "}
                  {round.estadisticas.casos_resueltos} de {round.estadisticas.sesiones_total}{" "}
                  resueltos · Precisión {formatNumber(round.estadisticas.precision_pct, " %")}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
