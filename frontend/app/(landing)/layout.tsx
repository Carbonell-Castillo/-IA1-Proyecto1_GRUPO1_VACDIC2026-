import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { fetchBackendHealth, fetchCases } from "@/lib/backend";

export const dynamic = "force-dynamic";

export default async function LandingLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const [casesResult, healthResult] = await Promise.all([
    fetchCases(),
    fetchBackendHealth(),
  ]);

  const activeSessionId =
    casesResult.data?.items.find((item) => item.active_session_id)
      ?.active_session_id ?? null;

  return (
    <AppShell
      activeSessionId={activeSessionId}
      initialHealth={healthResult}
      fullWidthMain
    >
      {children}
    </AppShell>
  );
}
