import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { AdminAccessGate } from "@/components/AdminAccessGate";
import { ADMIN_SESSION_COOKIE, hasValidAdminSession } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const cookieStore = await cookies();
  const session = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;

  if (!hasValidAdminSession(session)) {
    return <AdminAccessGate />;
  }

  return <div className="space-y-6">{children}</div>;
}
