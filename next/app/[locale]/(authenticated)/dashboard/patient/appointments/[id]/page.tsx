import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getAppointmentDetails } from "@/lib/actions/appointments";
import { AppointmentDetails } from "@/components/appointments/AppointmentDetails";

export default async function PatientAppointmentDetailsPage({ params }: { params: { id: string } }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (session?.user?.role !== "patient") notFound();
  const result = await getAppointmentDetails(params.id);
  if ("error" in result) notFound();
  return <AppointmentDetails appointment={result.appointment} history={result.history} role="patient" />;
}
