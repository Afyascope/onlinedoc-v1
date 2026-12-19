"use client";

import { ActivityCard } from "@/components/dashboard/ActivityCard";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { ConsultationStatusBadge } from "@/components/consultations/ConsultationStatusBadge";
import { IconStethoscope } from "@tabler/icons-react";

interface Consultation {
  id: string;
  title: string;
  status: string;
  updatedAt: Date;
}

export function ClinicianConsultationsList({ consultations }: { consultations: Consultation[] }) {
  return (
    <ActivityCard title="Recent Consultations" action={<a href="/dashboard/clinician/consultations" className="text-sm text-brand hover:text-brand-hover">View all</a>}>
      {consultations.length === 0 ? (
        <EmptyState
          icon={<IconStethoscope size={24} />}
          title="No consultations yet"
          description="Consultations from patients will appear here."
        />
      ) : (
        <div className="divide-y divide-border">
          {consultations.map((c) => (
            <a
              key={c.id}
              href={`/dashboard/clinician/consultations/${c.id}`}
              className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-neutral-50 transition-colors"
            >
              <div className="min-w-0">
                <p className="break-words text-sm font-medium text-primary">{c.title}</p>
                <p className="text-xs text-neutral-500">{new Date(c.updatedAt).toLocaleDateString()}</p>
              </div>
              <ConsultationStatusBadge status={c.status as any} />
            </a>
          ))}
        </div>
      )}
    </ActivityCard>
  );
}
