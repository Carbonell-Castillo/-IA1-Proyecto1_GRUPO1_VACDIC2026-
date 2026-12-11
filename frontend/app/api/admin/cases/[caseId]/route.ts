import { NextRequest } from "next/server";
import { forwardAdminRequest } from "@/lib/adminProxy";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ caseId: string }> }
) {
  const { caseId } = await context.params;
  return forwardAdminRequest(
    request,
    `/admin/cases/${encodeURIComponent(caseId)}`,
    { method: "GET" }
  );
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ caseId: string }> }
) {
  const { caseId } = await context.params;
  const body = await request.text();
  return forwardAdminRequest(
    request,
    `/admin/cases/${encodeURIComponent(caseId)}`,
    { method: "PUT", body }
  );
}
