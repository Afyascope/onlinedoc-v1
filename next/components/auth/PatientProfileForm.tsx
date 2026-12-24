"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Link } from "next-view-transitions";
import { savePatientProfile } from "@/lib/actions/profile";
import { localizedPath } from "@/lib/locale-path.mjs";
import {
  GENDER_OPTIONS,
  PHONE_COUNTRIES,
  normalizeCounty,
  normalizeGender,
  normalizePhoneNumber,
  splitPhoneNumber,
  todayDateString,
  validateDateOfBirth,
} from "@/lib/patient-profile.mjs";
import { CountyCombobox } from "@/components/auth/CountyCombobox";

export interface InitialPatientProfile {
  phoneNumber: string;
  county: string;
  dateOfBirth: string;
  gender: string;
}

interface PatientProfileFormProps {
  email: string;
  locale: string;
  initialProfile: InitialPatientProfile | null;
}

type FieldName = "phoneNumber" | "county" | "dateOfBirth" | "gender";
type FieldErrors = Partial<Record<FieldName, string>>;

export function PatientProfileForm({ email, locale, initialProfile }: PatientProfileFormProps) {
  const router = useRouter();
  const initialPhone = splitPhoneNumber(initialProfile?.phoneNumber ?? "");
  const [dialCode, setDialCode] = useState(initialPhone.dialCode);
  const [phoneNumber, setPhoneNumber] = useState(initialPhone.nationalNumber);
  const [county, setCounty] = useState(normalizeCounty(initialProfile?.county) ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(initialProfile?.dateOfBirth ?? "");
  const [gender, setGender] = useState(normalizeGender(initialProfile?.gender) ?? "");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const today = todayDateString();

  function clearFieldError(field: FieldName) {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function validateFields() {
    const errors: FieldErrors = {};
    if (!normalizePhoneNumber(dialCode, phoneNumber)) {
      errors.phoneNumber = "Enter a valid phone number";
    }
    if (!normalizeCounty(county)) {
      errors.county = "Select your county";
    }
    const dobError = validateDateOfBirth(dateOfBirth);
    if (dobError) errors.dateOfBirth = dobError;
    if (!normalizeGender(gender)) {
      errors.gender = "Select an option";
    }
    return errors;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    setFormError("");
    const errors = validateFields();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setFormError("Please correct the highlighted fields.");
      return;
    }

    setIsSubmitting(true);
    const result = await savePatientProfile({
      phoneCountryCode: dialCode,
      phoneNumber,
      county,
      dateOfBirth,
      gender,
    });
    setIsSubmitting(false);

    if (result.error) {
      setFormError(result.error);
      if (result.fieldErrors) setFieldErrors(result.fieldErrors as FieldErrors);
      return;
    }

    setSuccess(true);
    router.refresh();
    setTimeout(() => {
      router.replace(localizedPath(locale, "/dashboard/patient"));
    }, 800);
  }

  if (success) {
    return (
      <div className="od-auth-card relative overflow-hidden rounded-2xl border border-[var(--od-border)] bg-[var(--od-surface)] p-6 text-center shadow-[0_1px_2px_rgba(15,42,67,0.04),0_16px_40px_-24px_rgba(15,42,67,0.22)] sm:p-8">
        <div
          role="status"
          aria-live="polite"
          className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--od-brand)]/50 bg-[var(--od-brand)]/10"
        >
          <svg aria-hidden="true" className="h-6 w-6 text-[var(--od-brand-hover)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h1 className="text-[32px] font-semibold leading-[44px] tracking-[-0.03em] text-[var(--od-primary)]">
          Profile complete
        </h1>
        <p className="mt-2 text-sm leading-[22px] text-[var(--od-muted)]">
          Your patient profile is ready. Taking you to your dashboard...
        </p>
        <Link
          href={localizedPath(locale, "/dashboard/patient")}
          className="mt-6 inline-flex min-h-12 items-center justify-center rounded-[10px] bg-[var(--od-primary)] px-6 text-sm font-semibold leading-[22px] text-white transition-colors hover:bg-[var(--od-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--od-brand-hover)] focus-visible:ring-offset-2"
        >
          Go to patient dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="od-auth-card relative overflow-hidden rounded-2xl border border-[var(--od-border)] bg-[var(--od-surface)] p-6 shadow-[0_1px_2px_rgba(15,42,67,0.04),0_16px_40px_-24px_rgba(15,42,67,0.22)] sm:p-8">
      <div className="mb-6">
        <div className="mb-5">
          <div className="flex items-center justify-between gap-2 text-[11px] leading-4 text-[var(--od-muted)]">
            <span>Account</span>
            <span>Email verified</span>
            <span className="font-semibold text-[var(--od-brand-hover)]">Profile</span>
          </div>
          <div
            role="progressbar"
            aria-label="Profile completion progress"
            aria-valuemin={1}
            aria-valuemax={3}
            aria-valuenow={3}
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--od-border)]"
          >
            <div className="h-full w-full rounded-full bg-[var(--od-brand)]" />
          </div>
        </div>

        <h1 className="text-[32px] font-semibold leading-[44px] tracking-[-0.03em] text-[var(--od-primary)]">
          Complete your profile
        </h1>
        <p className="mt-1 text-sm leading-[22px] text-[var(--od-muted)]">
          Add a few details so your care team can support you.
        </p>
      </div>

      <div
        role="status"
        className="mb-5 flex items-start gap-2.5 rounded-[10px] border border-[var(--od-brand)]/40 bg-[var(--od-brand)]/10 px-3.5 py-3"
      >
        <span aria-hidden="true" className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--od-brand-hover)] text-white">
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
            <path
              fillRule="evenodd"
              d="M16.704 5.29a1 1 0 010 1.42l-7.5 7.5a1 1 0 01-1.414 0l-3.5-3.5a1 1 0 111.414-1.42l2.793 2.794 6.793-6.794a1 1 0 011.414 0z"
              clipRule="evenodd"
            />
          </svg>
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold leading-[18px] text-[var(--od-primary)]">
            Email verified
          </p>
          <p className="break-all text-xs leading-[18px] text-[var(--od-muted)]">{email}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="phoneNumber"
            className="mb-1.5 block text-sm font-medium leading-[22px] text-[var(--od-text)]"
          >
            Phone number
          </label>
          <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-[128px_minmax(0,1fr)]">
            <div className="relative">
              <select
                aria-label="Country calling code"
                value={dialCode}
                onChange={(event) => {
                  setDialCode(event.target.value);
                  clearFieldError("phoneNumber");
                }}
                className="od-auth-input h-11 w-full appearance-none rounded-[10px] border border-[var(--od-border)] bg-[var(--od-surface)] pl-3 pr-8 text-sm leading-[22px] text-[var(--od-text)] outline-none transition-[border-color,box-shadow] focus:border-[var(--od-brand-hover)] focus:ring-2 focus:ring-[var(--od-brand)]/25"
              >
                {PHONE_COUNTRIES.map((country) => (
                  <option key={country.code} value={country.dialCode}>
                    {country.name} +{country.dialCode}
                  </option>
                ))}
              </select>
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--od-muted)]"
              >
                <path
                  fillRule="evenodd"
                  d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <input
              id="phoneNumber"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              value={phoneNumber}
              onChange={(event) => {
                setPhoneNumber(event.target.value);
                clearFieldError("phoneNumber");
              }}
              aria-invalid={fieldErrors.phoneNumber ? true : undefined}
              aria-describedby={fieldErrors.phoneNumber ? "phoneNumber-error" : undefined}
              placeholder="712 345 678"
              className={`od-auth-input h-11 w-full rounded-[10px] border bg-[var(--od-surface)] px-3.5 text-sm leading-[22px] text-[var(--od-text)] outline-none transition-[border-color,box-shadow] placeholder:text-[var(--od-muted)]/70 focus:ring-2 focus:ring-[var(--od-brand)]/25 ${
                fieldErrors.phoneNumber
                  ? "border-[var(--od-error)] focus:border-[var(--od-error)] focus:ring-[var(--od-error)]/15"
                  : "border-[var(--od-border)] focus:border-[var(--od-brand-hover)]"
              }`}
            />
          </div>
          {fieldErrors.phoneNumber && (
            <p id="phoneNumber-error" className="mt-1.5 text-xs leading-[18px] text-[var(--od-error-text)]">
              {fieldErrors.phoneNumber}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="county"
            className="mb-1.5 block text-sm font-medium leading-[22px] text-[var(--od-text)]"
          >
            County
          </label>
          <CountyCombobox
            id="county"
            value={county}
            onChange={(nextCounty) => {
              setCounty(nextCounty);
              clearFieldError("county");
            }}
            error={fieldErrors.county}
          />
        </div>

        <div>
          <label
            htmlFor="dateOfBirth"
            className="mb-1.5 block text-sm font-medium leading-[22px] text-[var(--od-text)]"
          >
            Date of birth
          </label>
          <input
            id="dateOfBirth"
            type="date"
            max={today}
            value={dateOfBirth}
            onChange={(event) => {
              setDateOfBirth(event.target.value);
              clearFieldError("dateOfBirth");
            }}
            aria-invalid={fieldErrors.dateOfBirth ? true : undefined}
            aria-describedby={fieldErrors.dateOfBirth ? "dateOfBirth-error" : undefined}
            className={`od-auth-input h-11 w-full rounded-[10px] border bg-[var(--od-surface)] px-3.5 text-sm leading-[22px] text-[var(--od-text)] outline-none transition-[border-color,box-shadow] focus:ring-2 focus:ring-[var(--od-brand)]/25 ${
              fieldErrors.dateOfBirth
                ? "border-[var(--od-error)] focus:border-[var(--od-error)] focus:ring-[var(--od-error)]/15"
                : "border-[var(--od-border)] focus:border-[var(--od-brand-hover)]"
            }`}
          />
          {fieldErrors.dateOfBirth && (
            <p id="dateOfBirth-error" className="mt-1.5 text-xs leading-[18px] text-[var(--od-error-text)]">
              {fieldErrors.dateOfBirth}
            </p>
          )}
        </div>

        <fieldset aria-describedby={fieldErrors.gender ? "gender-error" : undefined}>
          <legend
            id="gender-label"
            className="mb-1.5 text-sm font-medium leading-[22px] text-[var(--od-text)]"
          >
            Gender
          </legend>
          <div
            role="radiogroup"
            aria-labelledby="gender-label"
            className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2"
          >
            {GENDER_OPTIONS.map((option) => {
              const selected = gender === option;
              return (
                <label
                  key={option}
                  className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[10px] border px-3 py-2.5 text-sm leading-[22px] transition-colors focus-within:ring-2 focus-within:ring-[var(--od-brand-hover)] focus-within:ring-offset-2 ${
                    selected
                      ? "border-[var(--od-brand-hover)] bg-[var(--od-brand)]/10 font-medium text-[var(--od-primary)]"
                      : "border-[var(--od-border)] bg-[var(--od-surface)] text-[var(--od-text)] hover:border-[var(--od-muted)]/40 hover:bg-[var(--od-bg)]"
                  }`}
                >
                  <input
                    type="radio"
                    name="gender"
                    value={option}
                    checked={selected}
                    onChange={() => {
                      setGender(option);
                      clearFieldError("gender");
                    }}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      selected
                        ? "border-[var(--od-brand-hover)]"
                        : "border-[var(--od-border)]"
                    }`}
                  >
                    {selected && <span className="h-2 w-2 rounded-full bg-[var(--od-brand-hover)]" />}
                  </span>
                  <span className="min-w-0 break-words">{option}</span>
                </label>
              );
            })}
          </div>
          {fieldErrors.gender && (
            <p id="gender-error" className="mt-1.5 text-xs leading-[18px] text-[var(--od-error-text)]">
              {fieldErrors.gender}
            </p>
          )}
        </fieldset>

        {formError && (
          <div
            role="alert"
            className="rounded-[10px] border border-[var(--od-error)]/30 bg-[#FEF2F2] px-3.5 py-3"
          >
            <p className="break-words text-sm leading-[22px] text-[var(--od-error-text)]">{formError}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-[var(--od-primary)] px-5 text-sm font-semibold leading-[22px] text-white transition-colors hover:bg-[var(--od-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--od-brand-hover)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
              />
              Saving profile...
            </>
          ) : (
            "Complete Profile"
          )}
        </button>
      </form>
    </div>
  );
}
