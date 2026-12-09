import { AppShell } from "@/components/AppShell";
import { CaseSelectorClient } from "@/components/CaseSelectorClient";
import { fetchBackendHealth, fetchCases } from "@/lib/backend";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [casesResult, healthResult] = await Promise.all([
    fetchCases(),
    fetchBackendHealth(),
  ]);

  const activeSessionId =
    casesResult.data?.items.find((item) => item.active_session_id)
      ?.active_session_id ?? null;

  return (
    <AppShell activeSessionId={activeSessionId}>
      <CaseSelectorClient
        initialCases={casesResult}
        initialHealth={healthResult}
      />
    </AppShell>
  );
}
