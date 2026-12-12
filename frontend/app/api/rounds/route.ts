import { forwardRounds } from "@/lib/roundsProxy";

export const dynamic = "force-dynamic";

export async function GET() {
  return forwardRounds("", "GET", "Servicio backend no disponible al consultar las rondas.");
}

export async function POST() {
  return forwardRounds("", "POST", "Servicio backend no disponible al abrir la ronda.");
}
