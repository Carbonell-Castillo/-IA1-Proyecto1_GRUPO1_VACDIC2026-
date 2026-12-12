"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Upload } from "lucide-react";
import {
  fetchAdminCasesFromClient,
  importAdminCaseFromClient,
  type AdminCaseDetail,
} from "@/lib/adminCases";
import { AdminAccessGate } from "@/components/AdminAccessGate";
import { endAdminSessionFromClient } from "@/lib/backend";
import { useEffect } from "react";

const MAX_FILE_SIZE = 1_000_000;

export function AdminCaseImportForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imported, setImported] = useState<AdminCaseDetail["case"] | null>(null);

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

  async function handleImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      setError("Selecciona un archivo JSON o CSV.");
      return;
    }

    const extension = file.name.toLowerCase().split(".").pop();
    if (extension !== "json" && extension !== "csv") {
      setError("El archivo debe tener extensión .json o .csv.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError("El archivo supera el límite de 1 MB.");
      return;
    }

    setImporting(true);
    setError(null);
    setImported(null);
    try {
      const result = await importAdminCaseFromClient({
        formato: extension,
        contenido: await file.text(),
        nombre_archivo: file.name,
      });
      if (!result.ok || !result.data) {
        setError(result.error ?? "No se pudo importar el caso.");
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
    } finally {
      setImporting(false);
    }
  }

  async function handleSignOut() {
    await endAdminSessionFromClient();
    setAuthenticated(false);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#DCE5E9] bg-white p-6">
        <Link
          href="/admin/casos"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526B77] hover:text-[#104B5A]"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Casos clínicos</span>
        </Link>
        <div className="mt-3 flex items-center gap-2 text-[#104B5A]">
          <Upload className="h-5 w-5" strokeWidth={1.75} />
          <span className="text-xs font-semibold uppercase tracking-wide">
            Importación de casos
          </span>
        </div>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#0E2630]">
          Importar un caso JSON o CSV
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#556C77]">
          El caso completo se valida antes de guardarse. Al terminar, queda
          disponible en el catálogo y sincronizado con SWI-Prolog.
        </p>
      </section>

      {checkingAccess ? (
        <p role="status" className="rounded-2xl border border-[#DCE5E9] bg-white p-6 text-center text-sm text-[#556C77]">
          Comprobando acceso administrativo…
        </p>
      ) : !authenticated ? (
        <AdminAccessGate
          onAuthenticated={() => {
            setAuthenticated(true);
          }}
        />
      ) : (
        <>
          <section className="rounded-2xl border border-[#DCE5E9] bg-white p-6">
            <form ref={formRef} onSubmit={handleImport} className="space-y-4">
              <label
                htmlFor="admin-case-import-file"
                className="block text-xs font-semibold text-[#29434F]"
              >
                Archivo JSON o CSV
              </label>
              <input
                id="admin-case-import-file"
                type="file"
                accept=".json,.csv,application/json,text/csv"
                onChange={(event) => {
                  setFile(event.currentTarget.files?.[0] ?? null);
                  setError(null);
                  setImported(null);
                }}
                className="block w-full rounded-xl border border-[#C8D7DD] bg-white p-3 text-xs text-[#29434F] file:mr-3 file:rounded-lg file:border-0 file:bg-[#EDF5F7] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#104B5A]"
              />
              <p className="text-xs text-[#647985]">
                Máximo 1 MB. La extensión determina el formato del archivo.
              </p>
              {error && (
                <p role="alert" className="rounded-lg bg-[#FFF1F2] p-3 text-xs text-[#9F1239]">
                  {error}
                </p>
              )}
              {imported && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900"
                >
                  <p className="font-semibold">Caso importado y sincronizado con SWI-Prolog.</p>
                  <p className="mt-1">
                    {imported.titulo} · <code>{imported.id}</code>
                  </p>
                  <Link
                    href="/casos"
                    className="mt-2 inline-flex font-semibold underline underline-offset-2"
                  >
                    Ver catálogo de casos
                  </Link>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={!file || importing}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#104B5A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0B3945] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>{importing ? "Importando…" : "Importar caso"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="rounded-xl border border-[#C8D7DD] bg-white px-4 py-2.5 text-xs font-semibold text-[#526B77] hover:bg-[#F3F8F9]"
                >
                  Cerrar acceso
                </button>
              </div>
            </form>
          </section>
          <p className="text-right text-xs text-[#647985]">
            La carga valida el expediente completo y no guarda casos parciales.
          </p>
        </>
      )}
    </div>
  );
}
