import { NextResponse } from "next/server";
import {
  EvaluarRequest,
  evaluatePrologCase,
  fetchBackendHealth,
} from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function GET() {
  const [health, sinEvidencias, conEvidencias] = await Promise.all([
    fetchBackendHealth(),
    evaluatePrologCase({
      caso_id: "caso_demo",
      sesion_id: "sesion_1",
      candidata_id: "enf_demo_a",
      evidencias_reveladas: [],
    }),
    evaluatePrologCase({
      caso_id: "caso_demo",
      sesion_id: "sesion_2",
      candidata_id: "enf_demo_a",
      evidencias_reveladas: [
        { id: "ev_fiebre", valor: "positivo" },
        { id: "ev_dolor_retroocular", valor: "positivo" },
      ],
    }),
  ]);

  const ok = health.ok && sinEvidencias.ok && conEvidencias.ok;
  return NextResponse.json(
    {
      ok,
      health,
      sinEvidencias,
      conEvidencias,
    },
    { status: ok ? 200 : 502 }
  );
}

export async function POST(request: Request) {
  let payload: EvaluarRequest;
  try {
    payload = (await request.json()) as EvaluarRequest;
  } catch {
    return NextResponse.json(
      { ok: false, error: "JSON de solicitud inválido" },
      { status: 400 }
    );
  }

  const result = await evaluatePrologCase(payload);
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
