"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import cytoscape, { type Core, type ElementDefinition } from "cytoscape";
import {
  AlertCircle,
  Maximize2,
  Network,
  RefreshCw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  fetchSessionGraphFromClient,
  type ClinicalGraphEdge,
  type ClinicalGraphNode,
  type ClinicalGraphNodeType,
  type SessionGraphResponse,
} from "@/lib/clinicalGraph";

interface ClinicalGraphPanelProps {
  sessionId: string;
  mode?: "workspace" | "report";
  title?: string;
  refreshToken?: string;
}

type GraphSelection =
  | { kind: "node"; node: ClinicalGraphNode }
  | { kind: "edge"; edge: ClinicalGraphEdge }
  | null;

const NODE_TYPE_LABELS: Record<ClinicalGraphNodeType, string> = {
  sintoma: "Síntoma o hallazgo",
  enfermedad: "Enfermedad candidata",
  medicamento: "Medicamento",
};

const RELATION_COLORS: Record<string, string> = {
  apoya_diagnostico: "#0F766E",
  descarta_diagnostico: "#BE123C",
  alarma_clinica: "#C2410C",
  tratamiento_recomendado: "#047857",
  tratamiento_descartado: "#BE123C",
  alternativa_terapeutica: "#104B5A",
  indicado_para: "#475569",
};

function formatShortNodeLabel(label: string, maxLength = 28): string {
  const clean = label.trim().replace(/\s+/g, " ");
  if (clean.length <= maxLength) {
    return clean;
  }
  return `${clean.slice(0, maxLength - 1).trimEnd()}…`;
}

function computeNodeStyleMeta(node: ClinicalGraphNode): {
  bg: string;
  border: string;
  borderStyle: "solid" | "dashed";
  shape: string;
} {
  if (node.type === "enfermedad") {
    if (node.subtype === "descartada") {
      return {
        bg: "#0F3D4C",
        border: "#64748B",
        borderStyle: "dashed",
        shape: "round-rectangle",
      };
    }
    return {
      bg: "#0F3D4C",
      border: "#0E2630",
      borderStyle: "solid",
      shape: "round-rectangle",
    };
  }
  if (node.type === "medicamento") {
    if (node.subtype === "descartado") {
      return {
        bg: "#BE123C",
        border: "#9F1239",
        borderStyle: "solid",
        shape: "diamond",
      };
    }
    return {
      bg: "#047857",
      border: "#065F46",
      borderStyle: "solid",
      shape: "diamond",
    };
  }
  if (node.subtype === "alarma") {
    return {
      bg: "#C2410C",
      border: "#9A3412",
      borderStyle: "solid",
      shape: "ellipse",
    };
  }
  return {
    bg: "#0284C7",
    border: "#0369A1",
    borderStyle: "solid",
    shape: "ellipse",
  };
}

function buildLayeredPositions(
  nodes: ClinicalGraphNode[]
): Record<string, { x: number; y: number }> {
  const columns: Record<ClinicalGraphNodeType, ClinicalGraphNode[]> = {
    sintoma: [],
    enfermedad: [],
    medicamento: [],
  };
  for (const node of nodes) {
    columns[node.type].push(node);
  }

  const columnOrder: ClinicalGraphNodeType[] = [
    "sintoma",
    "enfermedad",
    "medicamento",
  ].filter((t) => columns[t as ClinicalGraphNodeType].length > 0) as ClinicalGraphNodeType[];

  const maxRows = Math.max(
    1,
    ...columnOrder.map((t) => columns[t].length)
  );
  const rowGap = 132;
  const colGap = columnOrder.length === 3 ? 350 : 380;
  const totalHeight = Math.max(260, (maxRows - 1) * rowGap);
  const positions: Record<string, { x: number; y: number }> = {};

  columnOrder.forEach((colType, colIdx) => {
    const colNodes = columns[colType];
    const colHeight = (colNodes.length - 1) * rowGap;
    const startY = (totalHeight - colHeight) / 2;
    const x = 150 + colIdx * colGap;
    colNodes.forEach((node, rowIdx) => {
      positions[node.id] = {
        x,
        y: startY + rowIdx * rowGap,
      };
    });
  });

  return positions;
}

function formatMetadataValue(value: unknown): string {
  if (value === null || value === undefined || value === "") {
    return "Sin dato";
  }
  if (typeof value === "boolean") {
    return value ? "Sí" : "No";
  }
  if (Array.isArray(value)) {
    return value.length > 0 ? value.map(String).join(", ") : "Ninguno";
  }
  return String(value);
}

const METADATA_LABELS: Record<string, string> = {
  estado_legible: "Estado clínico",
  estado_candidata: "Estado de hipótesis",
  categoria_evidencia: "Categoría",
  descripcion: "Descripción",
  resultado: "Resultado",
  es_alarma: "Signo de alarma",
  dia_inicio: "Día de inicio",
  rol_farmacia: "Rol terapéutico",
  principio_activo: "Principio activo",
  grupo_terapeutico: "Grupo terapéutico",
  via: "Vía",
  presentacion: "Presentación",
  descarte_categoria: "Motivo de descarte",
  descarte_dato: "Dato del paciente",
};

export function ClinicalGraphPanel({
  sessionId,
  mode = "workspace",
  title = "Grafo clínico interactivo (Enfermedad · Síntoma · Medicamento)",
  refreshToken = "",
}: ClinicalGraphPanelProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cyRef = useRef<Core | null>(null);

  const [graph, setGraph] = useState<SessionGraphResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [selection, setSelection] = useState<GraphSelection>(null);

  const loadGraph = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      const res = await fetchSessionGraphFromClient(sessionId, signal);
      if (!res.ok) {
        if (res.aborted) return;
        setError(res.error);
        setLoading(false);
        return;
      }
      setGraph(res.data);
      setLoading(false);
      setSelection((prev) => {
        if (!prev) return null;
        if (prev.kind === "node") {
          const updated = res.data.nodes.find((n) => n.id === prev.node.id);
          return updated ? { kind: "node", node: updated } : null;
        }
        const updatedEdge = res.data.edges.find((e) => e.id === prev.edge.id);
        return updatedEdge ? { kind: "edge", edge: updatedEdge } : null;
      });
    },
    [sessionId]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadGraph(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadGraph, refreshToken, reloadNonce]);

  const nodeById = useMemo(() => {
    const map = new Map<string, ClinicalGraphNode>();
    for (const node of graph?.nodes ?? []) {
      map.set(node.id, node);
    }
    return map;
  }, [graph]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !graph || graph.nodes.length === 0) {
      if (cyRef.current) {
        cyRef.current.destroy();
        cyRef.current = null;
      }
      return;
    }

    const positions = buildLayeredPositions(graph.nodes);
    const elements: ElementDefinition[] = [
      ...graph.nodes.map((node) => {
        const meta = computeNodeStyleMeta(node);
        return {
          data: {
            id: node.id,
            label: formatShortNodeLabel(node.label),
            nodeType: node.type,
            subtype: node.subtype,
            bgColor: meta.bg,
            borderColor: meta.border,
            borderStyle: meta.borderStyle,
            shape: meta.shape,
          },
          position: positions[node.id],
        };
      }),
      ...graph.edges.map((edge) => {
        const isNegative =
          edge.relation_type === "descarta_diagnostico" ||
          edge.relation_type === "tratamiento_descartado";
        return {
          data: {
            id: edge.id,
            source: edge.source,
            target: edge.target,
            label: edge.relation_label,
            relationType: edge.relation_type,
            lineColor: RELATION_COLORS[edge.relation_type] ?? "#475569",
            lineStyle: isNegative ? "dashed" : "solid",
          },
        };
      }),
    ];

    const cy = cytoscape({
      container,
      elements,
      layout: {
        name: "preset",
        fit: true,
        padding: 32,
      },
      minZoom: 0.4,
      maxZoom: 2.2,
      wheelSensitivity: 0.25,
      style: [
        {
          selector: "node",
          style: {
            label: "data(label)",
            "background-color": "data(bgColor)",
            "border-color": "data(borderColor)",
            "border-width": 2.5,
            "border-style": "data(borderStyle)" as unknown as cytoscape.Css.LineStyle,
            shape: "data(shape)" as unknown as cytoscape.Css.NodeShape,
            color: "#0F172A",
            "font-size": 11,
            "font-weight": 600,
            "text-valign": "bottom",
            "text-halign": "center",
            "text-margin-y": 6,
            "text-wrap": "wrap",
            "text-max-width": "125px",
            "text-background-color": "#FFFFFF",
            "text-background-opacity": 0.96,
            "text-background-padding": "4px",
            "text-background-shape": "roundrectangle",
            "text-border-width": 1,
            "text-border-color": "#CBD5E1",
            "text-border-opacity": 1,
            width: 34,
            height: 34,
          },
        },
        {
          selector: "node[nodeType = 'enfermedad']",
          style: {
            width: 44,
            height: 36,
          },
        },
        {
          selector: "node:selected",
          style: {
            "border-color": "#0EA5E9",
            "border-width": 4,
            "border-style": "solid",
          },
        },
        {
          selector: "edge",
          style: {
            width: 2,
            "line-color": "data(lineColor)",
            "target-arrow-color": "data(lineColor)",
            "target-arrow-shape": "triangle",
            "curve-style": "bezier",
            "control-point-step-size": 46,
            "line-style": "data(lineStyle)" as unknown as cytoscape.Css.LineStyle,
            label: "data(label)",
            "font-size": 10,
            color: "#1E293B",
            "text-rotation": "autorotate",
            "text-background-color": "#FFFFFF",
            "text-background-opacity": 0.92,
            "text-background-padding": "2px",
          },
        },
        {
          selector: "edge:selected",
          style: {
            width: 3.5,
            "line-color": "#0EA5E9",
            "target-arrow-color": "#0EA5E9",
          },
        },
      ],
    });

    cy.on("tap", "node", (event) => {
      const id = event.target.id();
      const found = graph.nodes.find((item) => item.id === id);
      if (found) {
        setSelection({ kind: "node", node: found });
      }
    });

    cy.on("tap", "edge", (event) => {
      const id = event.target.id();
      const found = graph.edges.find((item) => item.id === id);
      if (found) {
        setSelection({ kind: "edge", edge: found });
      }
    });

    cy.on("tap", (event) => {
      if (event.target === cy) {
        setSelection(null);
      }
    });

    cyRef.current = cy;

    return () => {
      cy.destroy();
      if (cyRef.current === cy) {
        cyRef.current = null;
      }
    };
  }, [graph]);

  const handleFit = () => {
    cyRef.current?.fit(undefined, 32);
  };

  const handleZoomIn = () => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.zoom({
      level: Math.min(2.2, cy.zoom() * 1.2),
      renderedPosition: {
        x: cy.width() / 2,
        y: cy.height() / 2,
      },
    });
  };

  const handleZoomOut = () => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.zoom({
      level: Math.max(0.4, cy.zoom() / 1.2),
      renderedPosition: {
        x: cy.width() / 2,
        y: cy.height() / 2,
      },
    });
  };

  const handleSelectNode = (node: ClinicalGraphNode) => {
    setSelection({ kind: "node", node });
    const cy = cyRef.current;
    if (cy) {
      cy.elements().unselect();
      cy.getElementById(node.id).select();
    }
  };

  const handleSelectEdge = (edge: ClinicalGraphEdge) => {
    setSelection({ kind: "edge", edge });
    const cy = cyRef.current;
    if (cy) {
      cy.elements().unselect();
      cy.getElementById(edge.id).select();
    }
  };

  const symptomCount = graph?.meta.node_counts?.sintoma ?? 0;
  const diseaseCount = graph?.meta.node_counts?.enfermedad ?? 0;
  const medicationCount = graph?.meta.node_counts?.medicamento ?? 0;
  const edgeCount = graph?.meta.edge_count ?? 0;

  return (
    <section
      data-testid="clinical-graph-panel"
      className="rounded-2xl border border-[#DCE5E9] bg-white p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EEF3F5] pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Network className="h-4 w-4 text-[#104B5A]" strokeWidth={1.75} />
            <h3 className="text-sm font-semibold text-[#0E2630]">{title}</h3>
            {graph && (
              <span className="rounded-full border border-[#DCE5E9] bg-[#F7FAFB] px-2.5 py-0.5 font-mono text-[11px] text-[#3B525E]">
                {graph.meta.status === "closed"
                  ? "Resolución completa"
                  : "Sesión progresiva"}
              </span>
            )}
          </div>
          <p className="text-xs text-[#556C77]">
            Relaciones lógicas generadas por SWI-Prolog exclusivamente con base en la
            evidencia revelada y el estado terapéutico de esta sesión.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleFit}
            disabled={!graph || graph.nodes.length === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-[#DCE5E9] bg-white px-2.5 py-1.5 text-xs font-medium text-[#3B525E] hover:border-[#104B5A]/40 hover:text-[#0E2630] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Ajustar</span>
          </button>
          <button
            type="button"
            aria-label="Acercar grafo"
            onClick={handleZoomIn}
            disabled={!graph || graph.nodes.length === 0}
            className="inline-flex items-center rounded-lg border border-[#DCE5E9] bg-white p-1.5 text-[#3B525E] hover:border-[#104B5A]/40 hover:text-[#0E2630] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ZoomIn className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            aria-label="Alejar grafo"
            onClick={handleZoomOut}
            disabled={!graph || graph.nodes.length === 0}
            className="inline-flex items-center rounded-lg border border-[#DCE5E9] bg-white p-1.5 text-[#3B525E] hover:border-[#104B5A]/40 hover:text-[#0E2630] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ZoomOut className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border border-[#DCE5E9] bg-[#F7FAFB] px-2.5 py-1.5 text-xs font-medium text-[#0E2630] hover:border-[#104B5A]/40 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              strokeWidth={1.75}
            />
            <span>Recargar</span>
          </button>
        </div>
      </div>

      {graph && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-[#DCE5E9] bg-[#F7FAFB] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#334155]">
              Síntomas: {symptomCount}
            </span>
            <span className="rounded-md border border-[#DCE5E9] bg-[#F7FAFB] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#0E2630]">
              Enfermedades: {diseaseCount}
            </span>
            <span className="rounded-md border border-[#DCE5E9] bg-[#F7FAFB] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#047857]">
              Medicamentos: {medicationCount}
            </span>
            <span className="rounded-md border border-[#DCE5E9] bg-[#F7FAFB] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#556C77]">
              Relaciones: {edgeCount}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#334155]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full border border-[#0369A1] bg-[#0284C7]" />
              Síntoma
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full border border-[#9A3412] bg-[#C2410C]" />
              Alarma clínica
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-4 rounded-[3px] border border-[#0E2630] bg-[#0F3D4C]" />
              Enfermedad
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rotate-45 border border-[#065F46] bg-[#047857]" />
              Medicamento seguro
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rotate-45 border border-[#9F1239] bg-[#BE123C]" />
              Medicamento descartado
            </span>
          </div>
        </div>
      )}

      {loading && !graph && (
        <div
          data-testid="clinical-graph-loading"
          className="mt-4 flex h-[340px] flex-col items-center justify-center rounded-xl border border-dashed border-[#DCE5E9] bg-[#F7FAFB] p-6 text-center"
        >
          <RefreshCw className="h-5 w-5 animate-spin text-[#104B5A]" />
          <p className="mt-2 text-xs font-medium text-[#3B525E]">
            Consultando nodos y reglas lógicas en SWI-Prolog...
          </p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          data-testid="clinical-graph-error"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            <div>
              <p className="font-semibold">No se pudo cargar el grafo clínico</p>
              <p className="mt-0.5 text-rose-800">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-semibold text-rose-800 hover:bg-rose-100"
          >
            Reintentar
          </button>
        </div>
      )}

      {!loading && !error && graph && graph.nodes.length === 0 && (
        <div
          data-testid="clinical-graph-empty"
          className="mt-4 rounded-xl border border-dashed border-[#DCE5E9] bg-[#F7FAFB] p-8 text-center"
        >
          <p className="text-sm font-semibold text-[#0E2630]">
            Sin relaciones clínicas visibles todavía
          </p>
          <p className="mx-auto mt-1 max-w-xl text-xs leading-relaxed text-[#556C77]">
            {graph.meta.empty_reason ||
              (mode === "workspace"
                ? "Revela síntomas, signos o pruebas en el expediente para construir el grafo lógico sin adelantar pistas ocultas."
                : "La sesión se cerró sin hallazgos ni tratamientos registrados para graficar.")}
          </p>
        </div>
      )}

      {graph && graph.nodes.length > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.7fr)_320px]">
          <div className="relative overflow-hidden rounded-xl border border-[#DCE5E9] bg-[#FAFDFE]">
            <div
              ref={containerRef}
              data-testid="clinical-graph-canvas"
              className="h-[460px] min-h-[440px] w-full"
            />
          </div>

          <aside
            data-testid="clinical-graph-inspector"
            className="flex flex-col gap-3 rounded-xl border border-[#DCE5E9] bg-[#F7FAFB] p-4"
          >
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#556C77]">
                Detalle de inspección
              </p>
              {!selection ? (
                <p className="mt-1.5 text-xs leading-relaxed text-[#3B525E]">
                  Selecciona cualquier nodo o enlace en el grafo o en las listas
                  inferiores para revisar su tipo, estado y regla de inferencia.
                </p>
              ) : selection.kind === "node" ? (
                <div className="mt-2 space-y-2 rounded-lg border border-[#DCE5E9] bg-white p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="rounded-md bg-[#0E2630] px-2 py-0.5 text-[10px] font-semibold uppercase text-white">
                      {NODE_TYPE_LABELS[selection.node.type]}
                    </span>
                    <span className="font-mono text-[11px] text-[#556C77]">
                      {selection.node.raw_id}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#0E2630]">
                    {selection.node.label}
                  </p>
                  <dl className="space-y-1 border-t border-[#EEF3F5] pt-2 text-[11px]">
                    {Object.entries(selection.node.metadata).map(([key, val]) => (
                      <div key={key} className="flex justify-between gap-2">
                        <dt className="text-[#556C77]">
                          {METADATA_LABELS[key] ?? key}
                        </dt>
                        <dd className="text-right font-medium text-[#0E2630]">
                          {formatMetadataValue(val)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ) : (
                <div className="mt-2 space-y-2 rounded-lg border border-[#DCE5E9] bg-white p-3 text-xs">
                  <span className="inline-block rounded-md bg-[#104B5A] px-2 py-0.5 text-[10px] font-semibold uppercase text-white">
                    {selection.edge.relation_label}
                  </span>
                  <p className="text-xs font-semibold text-[#0E2630]">
                    {nodeById.get(selection.edge.source)?.label ??
                      selection.edge.source}{" "}
                    -&gt;{" "}
                    {nodeById.get(selection.edge.target)?.label ??
                      selection.edge.target}
                  </p>
                  <div className="space-y-1 border-t border-[#EEF3F5] pt-2 text-[11px] text-[#556C77]">
                    <p>
                      Tipo:{" "}
                      <span className="font-mono text-[#0E2630]">
                        {selection.edge.relation_type}
                      </span>
                    </p>
                    <p>
                      Regla Prolog:{" "}
                      <span className="font-mono text-[#0E2630]">
                        {selection.edge.rule_id}
                      </span>
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2 border-t border-[#E2E8EC] pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#556C77]">
                Nodos ({graph.nodes.length})
              </p>
              <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                {graph.nodes.map((node) => {
                  const isActive =
                    selection?.kind === "node" && selection.node.id === node.id;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      data-testid="graph-node-item"
                      onClick={() => handleSelectNode(node)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                        isActive
                          ? "border-[#104B5A] bg-white font-semibold text-[#0E2630]"
                          : "border-transparent bg-white/70 text-[#3B525E] hover:border-[#DCE5E9] hover:bg-white"
                      }`}
                    >
                      <span className="truncate">{node.label}</span>
                      <span className="shrink-0 font-mono text-[10px] text-[#556C77]">
                        {node.type}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 border-t border-[#E2E8EC] pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#556C77]">
                Enlaces ({graph.edges.length})
              </p>
              <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                {graph.edges.map((edge) => {
                  const isActive =
                    selection?.kind === "edge" && selection.edge.id === edge.id;
                  return (
                    <button
                      key={edge.id}
                      type="button"
                      data-testid="graph-edge-item"
                      onClick={() => handleSelectEdge(edge)}
                      className={`flex w-full flex-col gap-0.5 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                        isActive
                          ? "border-[#104B5A] bg-white font-semibold text-[#0E2630]"
                          : "border-transparent bg-white/70 text-[#3B525E] hover:border-[#DCE5E9] hover:bg-white"
                      }`}
                    >
                      <span className="truncate">
                        {nodeById.get(edge.source)?.label ?? edge.source} -&gt;{" "}
                        {nodeById.get(edge.target)?.label ?? edge.target}
                      </span>
                      <span className="font-mono text-[10px] text-[#556C77]">
                        {edge.relation_label} ({edge.rule_id})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
