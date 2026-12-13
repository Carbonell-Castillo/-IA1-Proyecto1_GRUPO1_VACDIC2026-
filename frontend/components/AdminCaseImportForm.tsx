"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileCode2,
  Upload,
} from "lucide-react";
import {
  fetchAdminCasesFromClient,
  importAdminCaseFromClient,
  type AdminCaseDetail,
  type AdminCaseFieldIssue,
} from "@/lib/adminCases";
import { AdminAccessGate } from "@/components/AdminAccessGate";

const MAX_FILE_SIZE = 1_000_000;

export function AdminCaseImportForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewContent, setPreviewContent] = useState<string>("");
  const [localSyntaxWarning, setLocalSyntaxWarning] = useState<string | null>(
    null
  );
  const [importing, setImporting] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorIssues, setErrorIssues] = useState<AdminCaseFieldIssue[]>([]);
  const [imported, setImported] = useState<AdminCaseDetail["case"] | null>(
    null
  );

  useEffect(() => {
    let active = true;
    void fetchAdminCasesFromClient().then((result) => {
      if (!active) return;
      setAuthenticated(result.ok);
      setCheckingAccess(false);
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleFileSelect(selectedFile: File | null) {
    setFile(selectedFile);
    setError(null);
    setErrorIssues([]);
    setImported(null);
    setLocalSyntaxWarning(null);
    setPreviewContent("");

    if (!selectedFile) return;
    if (selectedFile.size > MAX_FILE_SIZE) {
      setLocalSyntaxWarning("El archivo supera el límite permitido de 1 MB.");
      return;
    }

    try {
      const text = await selectedFile.text();
      const ext = selectedFile.name.toLowerCase().split(".").pop();
      if (ext === "json") {
        try {
          const parsed = JSON.parse(text);
          setPreviewContent(JSON.stringify(parsed, null, 2));
        } catch (jsonErr) {
          setPreviewContent(text);
          setLocalSyntaxWarning(
            `Error de sintaxis JSON: ${
              jsonErr instanceof Error ? jsonErr.message : "formato inválido"
            }`
          );
        }
      } else {
        setPreviewContent(text);
      }
    } catch {
      setLocalSyntaxWarning("No fue posible leer la vista previa del archivo.");
    }
  }

  async function performImport() {
    if (!file) {
      setError("Selecciona un archivo JSON o CSV.");
      setErrorIssues([]);
      return;
    }

    const extension = file.name.toLowerCase().split(".").pop();
    if (extension !== "json" && extension !== "csv") {
      setError("El archivo debe tener extensión .json o .csv.");
      setErrorIssues([]);
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError("El archivo supera el límite de 1 MB.");
      setErrorIssues([]);
      return;
    }

    setImporting(true);
    setError(null);
    setErrorIssues([]);
    setImported(null);
    try {
      const text = previewContent || (await file.text());
      const result = await importAdminCaseFromClient({
        formato: extension,
        contenido: text,
        nombre_archivo: file.name,
      });
      if (!result.ok || !result.data) {
        setError(result.error ?? "No se pudo importar el caso.");
        setErrorIssues(result.errorsList ?? []);
        return;
      }
      setImported(result.data.case);
      setFile(null);
      formRef.current?.reset();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudo leer el archivo seleccionado."
      );
      setErrorIssues([]);
    } finally {
      setImporting(false);
    }
  }

  async function handleImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await performImport();
  }

  if (!checkingAccess && !authenticated) {
    return (
      <AdminAccessGate
        onAuthenticated={() => {
          setAuthenticated(true);
        }}
      />
    );
  }

  return (
    <div className="w-full">
      {/* SECCIÓN 1: HERO DE IMPORTACIÓN CON fondo_importar.jpeg COMPLETO Y AMPLIADO */}
      <section className="relative w-full overflow-hidden bg-white">
        <div className="mx-auto max-w-[1500px] px-4 py-10 sm:px-6 sm:py-12 lg:min-h-[580px] lg:px-10 lg:py-14">
          <div className="grid items-center gap-6 lg:grid-cols-12">
            {/* Columna izquierda: formulario alineado a la izquierda (Captura 2) */}
            <div className="max-w-lg space-y-6 lg:col-span-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-[#0B6B5F]">
                  <Upload className="h-5 w-5 text-[#0BB59B]" strokeWidth={1.85} />
                  <span className="text-xs font-semibold">
                    Importación de casos
                  </span>
                </div>
                <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-[#071A21] sm:text-4xl">
                  Importar un caso JSON o CSV
                </h1>
                <p className="text-sm leading-relaxed text-[#48636E]">
                  El caso completo se valida antes de guardarse. Al confirmar,
                  queda disponible en el catálogo y sincronizado con SWI-Prolog.
                </p>
              </div>

              {checkingAccess ? (
                <p role="status" className="text-sm text-[#48636E]">
                  Comprobando acceso administrativo…
                </p>
              ) : (
                <form ref={formRef} onSubmit={handleImport} className="space-y-5">
                  <div>
                    <label
                      htmlFor="admin-case-import-file"
                      className="block text-xs font-semibold text-[#071A21]"
                    >
                      Archivo JSON o CSV
                    </label>
                    <input
                      id="admin-case-import-file"
                      type="file"
                      accept=".json,.csv,application/json,text/csv"
                      onChange={(event) => {
                        void handleFileSelect(
                          event.currentTarget.files?.[0] ?? null
                        );
                      }}
                      className="mt-2 block w-full border-b-2 border-[#DCE8EB] bg-transparent py-2.5 text-xs text-[#071A21] transition-colors focus:border-[#0BB59B] file:mr-4 file:cursor-pointer file:rounded-full file:border-0 file:bg-[#071A21] file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-[#0BB59B]"
                    />
                    <p className="mt-1.5 text-[11px] text-[#5C747E]">
                      Máximo 1 MB · La extensión determina el formato del archivo.
                    </p>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="space-y-2 rounded-2xl bg-[#FFF1F2] px-4 py-3 text-xs text-[#9F1239]"
                    >
                      <p className="font-semibold">{error}</p>
                      {errorIssues.length > 0 && (
                        <ul className="list-disc space-y-1 pl-4 text-[11px]">
                          {errorIssues.map((issue, idx) => (
                            <li key={`hero-err-${issue.field}-${idx}`}>
                              <span className="font-mono font-semibold">
                                {issue.field}
                              </span>
                              : {issue.message}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {imported && (
                    <div
                      role="status"
                      className="rounded-2xl bg-[#EFFBF9] p-4 text-xs text-[#0B6B5F]"
                    >
                      <p className="flex items-center gap-2 font-bold text-[#071A21]">
                        <CheckCircle2 className="h-4 w-4 text-[#0BB59B]" />
                        <span>
                          Caso importado y sincronizado con SWI-Prolog.
                        </span>
                      </p>
                      <p className="mt-1">
                        {imported.titulo} ·{" "}
                        <code className="font-mono font-semibold text-[#071A21]">
                          {imported.id}
                        </code>
                      </p>
                      <Link
                        href="/casos"
                        className="mt-2 inline-flex font-semibold text-[#0BB59B] underline underline-offset-2"
                      >
                        Ver catálogo de casos
                      </Link>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={!file || importing}
                      className="inline-flex items-center gap-2 rounded-full bg-[#0BB59B] px-7 py-3 text-xs font-semibold text-white shadow-md shadow-[#0BB59B]/20 transition-colors hover:bg-[#099B84] disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      <Upload className="h-3.5 w-3.5" strokeWidth={2} />
                      <span>{importing ? "Importando…" : "Importar caso"}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Columna derecha: ilustración completa en vertical y mucho más amplia */}
            <div className="flex items-center justify-end lg:col-span-8">
              <img
                src="/images/fondo_importar.jpeg"
                alt="Equipo clínico preparando expedientes para importación"
                className="h-auto max-h-[600px] w-full object-contain object-right"
              />
            </div>
          </div>
        </div>
      </section>

      {/* SECCIÓN 2: VISTA PREVIA DEL ARCHIVO Y DIAGNÓSTICO DE ERRORES SOBRE fondo_grafos.jpeg */}
      <section className="relative w-full overflow-hidden bg-[#F5FBFA] py-10 sm:py-12">
        <img
          src="/images/fondo_grafos.jpeg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50"
        />

        <div className="relative z-10 mx-auto max-w-[1440px] space-y-5 px-4 sm:px-6 lg:px-10">
          <div className="rounded-3xl bg-white/95 p-6 shadow-[0_16px_42px_-16px_rgba(7,26,33,0.12)] backdrop-blur-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
              <div className="flex items-center gap-2.5">
                <FileCode2
                  className="h-5 w-5 text-[#0BB59B]"
                  strokeWidth={1.85}
                />
                <div>
                  <h2 className="font-display text-lg font-bold text-[#071A21]">
                    Vista previa y diagnóstico de estructura
                  </h2>
                  <p className="text-xs text-[#48636E]">
                    Inspecciona el contenido del expediente antes de confirmar o
                    revisa cada campo o fila señalada si falla la validación.
                  </p>
                </div>
              </div>

              {file && (
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#071A21]">
                  <span className="rounded-full bg-[#EFF7F6] px-3 py-1 font-semibold">
                    {file.name}
                  </span>
                  <span className="rounded-full bg-[#F4FAF9] px-3 py-1 text-[#48636E]">
                    {(file.size / 1024).toFixed(1)} KB
                  </span>
                </div>
              )}
            </div>

            {localSyntaxWarning && (
              <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-amber-50 p-4 text-xs text-amber-950">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <p className="font-bold">Advertencia previa de formato</p>
                  <p className="mt-0.5">{localSyntaxWarning}</p>
                </div>
              </div>
            )}

            {error && (
              <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-[#FFF1F2] p-5 text-xs text-[#9F1239]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#BE123C]" />
                <div className="space-y-2">
                  <p className="text-sm font-bold text-[#881337]">
                    Por qué falló la importación del expediente
                  </p>
                  <p className="font-semibold leading-relaxed">{error}</p>

                  {errorIssues.length > 0 && (
                    <div className="rounded-xl bg-white/90 p-3.5 text-[#881337]">
                      <p className="mb-1.5 font-semibold text-[#071A21]">
                        Detalle exacto de validación ({errorIssues.length}):
                      </p>
                      <ul className="space-y-1.5">
                        {errorIssues.map((issue, idx) => (
                          <li
                            key={`detail-err-${issue.field}-${idx}`}
                            className="flex flex-wrap items-baseline gap-1.5"
                          >
                            <span className="rounded bg-[#FFF1F2] px-2 py-0.5 font-mono text-[11px] font-bold text-[#BE123C]">
                              {issue.field}
                            </span>
                            <span>{issue.message}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <p className="text-[11px] text-[#881337]">
                    La operación es atómica: no se guardó ningún registro
                    parcial en PostgreSQL ni en SWI-Prolog. Corrige el campo o
                    fila señalada y vuelve a subir el archivo.
                  </p>
                </div>
              </div>
            )}

            {previewContent ? (
              <pre className="max-h-80 overflow-auto rounded-2xl bg-[#071A21] p-5 font-mono text-xs leading-relaxed text-[#E6FAF6]">
                {previewContent}
              </pre>
            ) : (
              <div className="rounded-2xl bg-[#F4FAF9] p-8 text-center text-xs text-[#48636E]">
                Selecciona un archivo <code>.json</code> o <code>.csv</code> en
                el formulario superior para visualizar aquí su contenido y
                verificar su estructura.
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#EDF3F5] pt-4">
              <p className="text-xs text-[#48636E]">
                La carga valida el expediente completo y no guarda casos
                parciales.
              </p>

              <button
                type="button"
                onClick={() => void performImport()}
                disabled={!file || importing}
                className="inline-flex items-center gap-2 rounded-full bg-[#071A21] px-6 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0BB59B] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Upload className="h-3.5 w-3.5" strokeWidth={1.9} />
                <span>{importing ? "Subiendo cambios…" : "Subir cambios"}</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
