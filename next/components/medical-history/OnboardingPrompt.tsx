"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getLocaleFromPathname, localizedPath } from "@/lib/locale-path.mjs";
import { shouldShowMedicalHistoryOnboarding } from "@/lib/patient-medical-history";

export function MedicalHistoryOnboardingPrompt({
  patientId,
  complete,
}: {
  patientId: string;
  complete: boolean;
}) {
  const pathname = usePathname();
  const locale = getLocaleFromPathname(pathname);
  const [visible, setVisible] = useState(false);
  const storageKey = `onlinedoc-medical-history-prompt-dismissed:${patientId}`;

  useEffect(() => {
    try {
      const dismissed = window.localStorage.getItem(storageKey) === "yes";
      setVisible(shouldShowMedicalHistoryOnboarding(complete, dismissed));
    } catch {
      setVisible(shouldShowMedicalHistoryOnboarding(complete, false));
    }
  }, [complete, storageKey]);

  if (!visible || complete) return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(storageKey, "yes");
    } catch {
      setVisible(false);
      return;
    }
    setVisible(false);
  };

  return (
    <aside className="mb-6 rounded-2xl border border-brand/20 bg-white p-4 shadow-sm sm:p-5" aria-label="Medical history reminder">
      <p className="font-semibold text-primary">Help your care team understand your health</p>
      <p className="mt-1 text-sm text-neutral-600">
        A current medical history helps clinicians consider your conditions, allergies, and medicines.
        It is patient-reported, can be updated at any time, and is not required to access your dashboard.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Link
          href={localizedPath(locale, "/dashboard/patient/medical-history")}
          onClick={dismiss}
          className="inline-flex min-h-10 items-center rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
        >
          Complete medical history
        </Link>
        <button type="button" onClick={dismiss} className="min-h-10 rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-50">
          Not now
        </button>
      </div>
    </aside>
  );
}
