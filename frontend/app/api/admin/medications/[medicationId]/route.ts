import { NextRequest } from "next/server";
import { forwardAdminRequest } from "@/lib/adminProxy";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ medicationId: string }> }
) {
  const { medicationId } = await context.params;
  return forwardAdminRequest(
    request,
    `/admin/medications/${encodeURIComponent(medicationId)}`,
    { method: "GET" }
  );
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ medicationId: string }> }
) {
  const { medicationId } = await context.params;
  const body = await request.text();
  return forwardAdminRequest(
    request,
    `/admin/medications/${encodeURIComponent(medicationId)}`,
    { method: "PUT", body }
  );
}
