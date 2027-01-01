"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { getLocaleFromPathname, localizedPath } from "@/lib/locale-path.mjs";
import type { MedicalHistorySection } from "@/lib/patient-medical-history";

const sectionLabels: Record<MedicalHistorySection, string> = {
  conditions: "medical conditions",
  allergies: "allergies",
  medications: "current medications",
  surgeries: "surgical history",
  hospitalisations: "hospitalisations",
  familyHistory: "family history",
  lifestyle: "lifestyle",
  reproductiveHealth: "reproductive health",
  additionalInformation: "additional information",
};

export function MedicalHistoryGateNotice({
  missingSections,
}: {
  missingSections: MedicalHistorySection[];
}) {
  const pathname = usePathname();
  const locale = getLocaleFromPathname(pathname);

  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" role="alert">
      <p className="font-semibold">Complete the essential medical history first</p>
      <p className="mt-1">
        Please answer: {missingSections.map((section) => sectionLabels[section]).join(", ")}.
        Your existing form details will stay here while you update your history in a new tab.
      </p>
      <Link
        href={localizedPath(locale, "/dashboard/patient/medical-history")}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-2 inline-flex font-semibold text-brand underline underline-offset-2"
      >
        Review medical history
      </Link>
    </div>
  );
}
