import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { AdminAccessGate } from "@/components/AdminAccessGate";
import { AdminLogoutButton } from "@/components/AdminLogoutButton";
import { ADMIN_SESSION_COOKIE, hasValidAdminSession } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const cookieStore = await cookies();
  const session = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;

  if (!hasValidAdminSession(session)) {
    return (
      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <AdminAccessGate />
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-xl border border-[#DCE5E9] bg-white px-4 py-3">
        <p className="text-xs font-medium text-[#526B77]">Sesión administrativa activa</p>
        <AdminLogoutButton />
      </div>
      {children}
    </div>
  );
}
