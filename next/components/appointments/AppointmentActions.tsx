"use client";

import { useId, useState } from "react";
import { updateAppointmentStatus } from "@/lib/actions/appointments";
import { getAvailableAppointmentActions, isAppointmentPast } from "@/lib/appointment-workflow";

type ActionStatus = "confirmed" | "completed" | "cancelled" | "no_show";

const actionLabels: Record<ActionStatus, string> = {
  confirmed: "Confirm",
  completed: "Mark complete",
  cancelled: "Cancel appointment",
  no_show: "Mark no-show",
};

export function AppointmentActions({
  appointmentId,
  status,
  role,
  date,
  time,
  onUpdated,
}: {
  appointmentId: string;
  status: string;
  role: "patient" | "clinician";
  date: string;
  time: string | null;
  onUpdated?: (status: string, reason?: string) => void;
}) {
  const titleId = useId();
  const [activeAction, setActiveAction] = useState<ActionStatus | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState("");
  const requiresReason = activeAction === "cancelled" || activeAction === "no_show";
  const past = isAppointmentPast(date, time);
  const actions: ActionStatus[] = getAvailableAppointmentActions(status, role, past);

  const submit = async () => {
    if (!activeAction) return;
    setSaving(true);
    setError("");
    try {
      const result = await updateAppointmentStatus(appointmentId, activeAction, reason);
      if (result.error) {
        setError(result.error);
        return;
      }
      onUpdated?.(activeAction, reason.trim() || undefined);
      setSuccess(`Appointment ${activeAction === "no_show" ? "marked no-show" : activeAction}.`);
      setActiveAction(null);
      setReason("");
    } catch {
      setError("Could not update the appointment. Please retry.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {actions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {actions.map((action) => (
            <button
              key={action}
              type="button"
              onClick={() => {
                setActiveAction(action);
                setReason("");
                setError("");
              }}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                action === "cancelled" || action === "no_show"
                  ? "border-red-200 text-red-700 hover:bg-red-50"
                  : "border-brand/20 text-brand hover:bg-brand/5"
              }`}
            >
              {actionLabels[action]}
            </button>
          ))}
        </div>
      )}
      {success && <p role="status" className="mt-2 text-xs text-green-700">{success}</p>}
      {activeAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="w-full max-w-md rounded-2xl border border-border bg-white p-5 shadow-xl"
          >
            <h2 id={titleId} className="text-lg font-semibold text-primary">
              {actionLabels[activeAction]}?
            </h2>
            <p className="mt-2 text-sm text-neutral-600">
              {activeAction === "confirmed" && "Confirm that you will provide this appointment."}
              {activeAction === "completed" && "Record that this appointment took place. This does not create a diagnosis or medical record."}
              {activeAction === "cancelled" && "This will cancel the appointment and notify the other party."}
              {activeAction === "no_show" && "Record that the patient did not attend. This action is available after the appointment time."}
            </p>
            {requiresReason && (
              <label className="mt-4 block text-sm font-medium text-primary">
                {activeAction === "no_show" ? "No-show reason *" : "Cancellation reason *"}
                <textarea
                  value={reason}
                  maxLength={500}
                  onChange={(event) => setReason(event.target.value)}
                  required
                  rows={3}
                  className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm"
                />
              </label>
            )}
            {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setActiveAction(null)}
                disabled={saving}
                className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-primary disabled:opacity-50"
              >
                Keep appointment
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={saving || (requiresReason && !reason.trim())}
                className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50"
              >
                {saving ? "Saving..." : actionLabels[activeAction]}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
