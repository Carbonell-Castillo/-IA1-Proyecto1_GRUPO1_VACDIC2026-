import { AdminCaseForm } from "@/components/AdminCaseForm";

export const dynamic = "force-dynamic";

interface EditCasePageProps {
  params: Promise<{ caseId: string }>;
  searchParams: Promise<{ saved?: string }>;
}

export default async function AdminEditCasePage({
  params,
  searchParams,
}: EditCasePageProps) {
  const { caseId } = await params;
  const query = await searchParams;
  const decodedCaseId = decodeURIComponent(caseId);

  return (
    <AdminCaseForm
      mode="edit"
      caseId={decodedCaseId}
      initialSavedBanner={query.saved === "1"}
    />
  );
}
