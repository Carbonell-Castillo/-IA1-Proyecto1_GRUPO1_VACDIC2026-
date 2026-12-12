import { forwardRounds } from "@/lib/roundsProxy";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ roundId: string }> }
) {
  const { roundId } = await context.params;
  return forwardRounds(
    `/${encodeURIComponent(roundId)}`,
    "GET",
    "Servicio backend no disponible al consultar la ronda."
  );
}
