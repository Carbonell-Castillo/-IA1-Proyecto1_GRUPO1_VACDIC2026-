import { CaseSelectorClient } from "@/components/CaseSelectorClient";
import { fetchCases } from "@/lib/backend";

export const dynamic = "force-dynamic";

export default async function CasosPage() {
  const casesResult = await fetchCases();

  return <CaseSelectorClient initialCases={casesResult} />;
}
