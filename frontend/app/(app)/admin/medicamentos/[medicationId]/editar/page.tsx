import { AdminMedicationForm } from "@/components/AdminMedicationForm";

export const dynamic = "force-dynamic";

interface EditMedicationPageProps {
  params: Promise<{ medicationId: string }>;
  searchParams: Promise<{ saved?: string }>;
}

export default async function AdminEditMedicationPage({
  params,
  searchParams,
}: EditMedicationPageProps) {
  const { medicationId } = await params;
  const query = await searchParams;
  const decodedId = decodeURIComponent(medicationId);

  return (
    <AdminMedicationForm
      mode="edit"
      medicationId={decodedId}
      initialSavedBanner={query.saved === "1"}
    />
  );
}
