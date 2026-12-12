import { forwardRounds } from "@/lib/roundsProxy";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ roundId: string }> }
) {
  const { roundId } = await context.params;
  return forwardRounds(
    `/${encodeURIComponent(roundId)}/finish`,
    "POST",
    "Servicio backend no disponible al cerrar la ronda."
  );
}
