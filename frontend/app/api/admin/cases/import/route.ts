import { NextRequest } from "next/server";
import { forwardAdminRequest } from "@/lib/adminProxy";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const body = await request.text();
  return forwardAdminRequest(request, "/admin/cases/import", {
    method: "POST",
    body,
  });
}
