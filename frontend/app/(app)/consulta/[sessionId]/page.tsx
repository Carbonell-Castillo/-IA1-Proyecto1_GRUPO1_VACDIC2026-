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
                {isNotFound ? (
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
                    {isNotFound
                      ? "Sesión de consulta no encontrada"
                      : "No se pudo cargar la consulta clínica"}
                  </h1>
                  <p className="mt-1 text-sm text-[#48636E]">
                    {sessionResult.error ??
                      "No fue posible recuperar los datos de esta sesión."}
                  </p>
                  <p className="mt-2 font-mono text-xs text-[#48636E]">
                    ID consultado: {sessionId}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {!isNotFound && <RetryPageButton />}
                <Link
                  href="/casos"
                  className="inline-flex items-center gap-2 rounded-full bg-[#0BB59B] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#099B84]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Volver a Casos</span>
                </Link>
              </div>
            </div>
          </section>
        </div>
      </section>
    );
  }

  return <ConsultationWorkspace initialSession={sessionResult.data} />;
}
