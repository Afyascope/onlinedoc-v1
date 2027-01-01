import { notFound } from "next/navigation";
import { requireApprovedClinician } from "@/lib/clinician-access";
import { getAppointmentDetails } from "@/lib/actions/appointments";
import { AppointmentDetails } from "@/components/appointments/AppointmentDetails";

export default async function ClinicianAppointmentDetailsPage({ params }: { params: { id: string } }) {
  await requireApprovedClinician();
  const result = await getAppointmentDetails(params.id);
  if ("error" in result) notFound();
  return <AppointmentDetails appointment={result.appointment} history={result.history} role="clinician" />;
}
