const labels: Record<string, string> = {
  scheduled: "Scheduled",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No-show",
};

const colors: Record<string, string> = {
  scheduled: "bg-blue-50 text-blue-700",
  confirmed: "bg-green-50 text-green-700",
  completed: "bg-neutral-100 text-neutral-600",
  cancelled: "bg-red-50 text-red-600",
  no_show: "bg-amber-50 text-amber-700",
};

export function AppointmentStatusBadge({ status }: { status: string }) {
  return (
    <span className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium ${colors[status] ?? "bg-neutral-100 text-neutral-600"}`}>
      {labels[status] ?? status}
    </span>
  );
}
