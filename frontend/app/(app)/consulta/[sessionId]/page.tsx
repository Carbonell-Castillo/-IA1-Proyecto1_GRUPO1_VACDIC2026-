import Link from "next/link";
import { AlertCircle, ArrowLeft, FileSearch } from "lucide-react";
import { ConsultationWorkspace } from "@/components/ConsultationWorkspace";
import { RetryPageButton } from "@/components/RetryPageButton";
import { fetchSessionDetail } from "@/lib/backend";

export const dynamic = "force-dynamic";

interface ConsultaSessionPageProps {
  params: Promise<{ sessionId: string }>;
}

export default async function ConsultaSessionPage({
  params,
}: ConsultaSessionPageProps) {
  const { sessionId } = await params;
  const sessionResult = await fetchSessionDetail(sessionId);

  if (!sessionResult.ok || !sessionResult.data) {
    const isNotFound =
      sessionResult.status === 404 || sessionResult.status === 422;

    return (
      <div className="space-y-6">
        <section className="rounded-2xl border border-[#BE123C]/30 bg-white p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#BE123C]">
                {isNotFound ? (
                  <FileSearch className="h-5 w-5" strokeWidth={1.75} />
                ) : (
                  <AlertCircle className="h-5 w-5" strokeWidth={1.75} />
                )}
              </span>
              <div>
                <h1 className="text-lg font-semibold text-[#0E2630]">
                  {isNotFound
                    ? "Sesión de consulta no encontrada"
                    : "No se pudo cargar la consulta clínica"}
                </h1>
                <p className="mt-1 text-sm text-[#556C77]">
                  {sessionResult.error ??
                    "No fue posible recuperar los datos de esta sesión."}
                </p>
                <p className="mt-2 font-mono text-xs text-[#556C77]">
                  ID consultado: {sessionId}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!isNotFound && <RetryPageButton />}
              <Link
                href="/casos"
                className="inline-flex items-center gap-2 rounded-xl bg-[#104B5A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B3945]"
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Volver a Casos</span>
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return <ConsultationWorkspace initialSession={sessionResult.data} />;
}
