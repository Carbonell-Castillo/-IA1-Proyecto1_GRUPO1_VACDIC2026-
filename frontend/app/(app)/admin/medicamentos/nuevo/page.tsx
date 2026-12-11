import { AdminMedicationForm } from "@/components/AdminMedicationForm";

export const dynamic = "force-dynamic";

export default function AdminNewMedicationPage() {
  return <AdminMedicationForm mode="create" />;
}
