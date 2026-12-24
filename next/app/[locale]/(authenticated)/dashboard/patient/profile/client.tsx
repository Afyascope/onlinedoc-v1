"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { DashboardHeader } from "@/components/dashboard/Header";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { ActivityCard } from "@/components/dashboard/ActivityCard";
import { CountyCombobox } from "@/components/auth/CountyCombobox";
import {
  IconAlertCircle,
  IconCalendarEvent,
  IconCake,
  IconCheck,
  IconChevronDown,
  IconLock,
  IconMail,
  IconMapPin,
  IconPencil,
  IconPhone,
  IconShield,
  IconUser,
  IconX,
} from "@tabler/icons-react";
import {
  savePatientProfile,
  updateProfileName,
  changePassword,
} from "@/lib/actions/profile";
import {
  GENDER_OPTIONS,
  PHONE_COUNTRIES,
  formatDateOfBirth,
  formatPhoneNumber,
  normalizeCounty,
  normalizeGender,
  normalizePhoneNumber,
  splitPhoneNumber,
  validateDateOfBirth,
} from "@/lib/patient-profile.mjs";

interface ProfileUser {
  id: string;
  name: string;
  email: string;
  role: string;
  emailVerified: boolean;
}

interface PatientProfileData {
  phoneNumber: string;
  county: string;
  dateOfBirth: string;
  gender: string;
}

type ProfileField = "phoneNumber" | "county" | "dateOfBirth" | "gender";
type ProfileFieldErrors = Partial<Record<ProfileField, string>>;

interface PatientProfileClientProps {
  user: ProfileUser | null;
  initialProfile: PatientProfileData | null;
  initialAgeLabel: string;
  today: string;
}

function fieldClass(hasError = false) {
  return `h-11 w-full rounded-xl border bg-white px-3 text-sm text-primary outline-none transition-all focus:ring-2 ${
    hasError
      ? "border-red-400 focus:border-red-500 focus:ring-red-500/15"
      : "border-border focus:border-brand focus:ring-brand/20"
  }`;
}

function ProfileInfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  const missing = !value || value === "Not provided" || value === "Age unavailable";
  return (
    <div className="flex items-start gap-3 rounded-xl bg-neutral-50 p-4">
      <span
        aria-hidden="true"
        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand shadow-sm"
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">
          {label}
        </p>
        <p
          className={`mt-0.5 break-words text-sm font-medium ${
            missing ? "text-neutral-400" : "text-primary"
          }`}
        >
          {value || "Not provided"}
        </p>
      </div>
    </div>
  );
}

export function PatientProfileClient({
  user,
  initialProfile,
  initialAgeLabel,
  today,
}: PatientProfileClientProps) {
  const router = useRouter();
  const initialPhone = splitPhoneNumber(initialProfile?.phoneNumber ?? "");

  const [profile, setProfile] = useState<PatientProfileData | null>(initialProfile);
  const [ageLabel, setAgeLabel] = useState(initialAgeLabel);
  const [editingProfile, setEditingProfile] = useState(false);
  const [dialCode, setDialCode] = useState(initialPhone.dialCode);
  const [phoneNumber, setPhoneNumber] = useState(initialPhone.nationalNumber);
  const [county, setCounty] = useState(normalizeCounty(initialProfile?.county) ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(initialProfile?.dateOfBirth ?? "");
  const [gender, setGender] = useState(normalizeGender(initialProfile?.gender) ?? "");
  const [profileErrors, setProfileErrors] = useState<ProfileFieldErrors>({});
  const [profileError, setProfileError] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState("");

  const [name, setName] = useState(user?.name || "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");

  const [showPwForm, setShowPwForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [changingPw, setChangingPw] = useState(false);
  const [pwError, setPwError] = useState("");
  const [pwSuccess, setPwSuccess] = useState(false);

  if (!user) {
    return (
      <AuthGuard allowedRoles={["patient"]}>
        <DashboardHeader title="Profile" />
        <p className="text-neutral-500">Unable to load profile.</p>
      </AuthGuard>
    );
  }

  const initials =
    (user.name || "Patient")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "P";

  function clearProfileError(field: ProfileField) {
    setProfileErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function loadEditFields() {
    const phone = splitPhoneNumber(profile?.phoneNumber ?? "");
    setDialCode(phone.dialCode);
    setPhoneNumber(phone.nationalNumber);
    setCounty(normalizeCounty(profile?.county) ?? "");
    setDateOfBirth(profile?.dateOfBirth ?? "");
    setGender(normalizeGender(profile?.gender) ?? "");
    setProfileErrors({});
    setProfileError("");
  }

  function beginEdit() {
    loadEditFields();
    setProfileNotice("");
    setEditingProfile(true);
  }

  function cancelEdit() {
    loadEditFields();
    setEditingProfile(false);
  }

  function validateProfileFields() {
    const errors: ProfileFieldErrors = {};
    if (!normalizePhoneNumber(dialCode, phoneNumber)) {
      errors.phoneNumber = "Enter a valid phone number";
    }
    if (!normalizeCounty(county)) {
      errors.county = "Select your county";
    }
    const referenceDate = new Date(`${today}T00:00:00.000Z`);
    const dobError = validateDateOfBirth(dateOfBirth, referenceDate);
    if (dobError) errors.dateOfBirth = dobError;
    if (!normalizeGender(gender)) {
      errors.gender = "Select an option";
    }
    return errors;
  }

  async function handleSaveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (profileSaving) return;

    setProfileError("");
    const errors = validateProfileFields();
    setProfileErrors(errors);
    if (Object.keys(errors).length > 0) {
      setProfileError("Please correct the highlighted fields.");
      return;
    }

    setProfileSaving(true);
    const result = await savePatientProfile({
      phoneCountryCode: dialCode,
      phoneNumber,
      county,
      dateOfBirth,
      gender,
    });
    setProfileSaving(false);

    if (result.error) {
      setProfileError(result.error);
      if (result.fieldErrors) {
        setProfileErrors(result.fieldErrors as ProfileFieldErrors);
      }
      return;
    }

    if (result.profile) {
      setProfile(result.profile);
      setAgeLabel(result.ageLabel);
    }
    setEditingProfile(false);
    setProfileNotice("Profile updated successfully.");
    router.refresh();
  }

  const handleSave = async () => {
    if (name === user.name) return;
    setSaving(true);
    setSaveError("");
    const result = await updateProfileName(name);
    if (result.error) {
      setSaveError(result.error);
    } else {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
    setSaving(false);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangingPw(true);
    setPwError("");
    setPwSuccess(false);
    const result = await changePassword(currentPassword, newPassword);
    if (result.error) {
      setPwError(result.error);
    } else {
      setPwSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setTimeout(() => setShowPwForm(false), 1500);
    }
    setChangingPw(false);
  };

  return (
    <AuthGuard allowedRoles={["patient"]}>
      <DashboardHeader
        title="Profile"
        description="Manage your personal and contact information"
      />

      <DashboardShell>
        {profileNotice && (
          <div
            role="status"
            className="mb-6 flex items-start gap-2.5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
          >
            <IconCheck size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{profileNotice}</span>
          </div>
        )}

        <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-border bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex min-w-0 items-center gap-3.5">
            <div
              aria-hidden="true"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand/10 text-sm font-semibold text-brand"
            >
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-primary">
                {user.name || "Patient"}
              </p>
              <p className="truncate text-sm text-neutral-500">{user.email}</p>
            </div>
          </div>
          {!editingProfile && (
            <button
              type="button"
              onClick={beginEdit}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-hover sm:w-auto"
            >
              <IconPencil size={16} aria-hidden="true" />
              Edit Profile
            </button>
          )}
        </div>

        {editingProfile ? (
          <form onSubmit={handleSaveProfile} noValidate className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <ActivityCard title="Personal Information">
                <div className="space-y-5">
                  <div>
                    <label
                      htmlFor="profile-date-of-birth"
                      className="text-xs font-medium uppercase tracking-wide text-neutral-500"
                    >
                      Date of birth
                    </label>
                    <input
                      id="profile-date-of-birth"
                      type="date"
                      max={today}
                      value={dateOfBirth}
                      onChange={(event) => {
                        setDateOfBirth(event.target.value);
                        clearProfileError("dateOfBirth");
                      }}
                      aria-invalid={profileErrors.dateOfBirth ? true : undefined}
                      aria-describedby={
                        profileErrors.dateOfBirth
                          ? "profile-date-of-birth-error profile-date-of-birth-help"
                          : "profile-date-of-birth-help"
                      }
                      className={`mt-1.5 ${fieldClass(Boolean(profileErrors.dateOfBirth))}`}
                    />
                    <p
                      id="profile-date-of-birth-help"
                      className="mt-1.5 text-xs text-neutral-500"
                    >
                      Used to calculate your age on clinical documents.
                    </p>
                    {profileErrors.dateOfBirth && (
                      <p
                        id="profile-date-of-birth-error"
                        className="mt-1.5 text-xs text-red-600"
                      >
                        {profileErrors.dateOfBirth}
                      </p>
                    )}
                  </div>

                  <fieldset
                    aria-describedby={profileErrors.gender ? "profile-gender-error" : undefined}
                  >
                    <legend className="text-xs font-medium uppercase tracking-wide text-neutral-500">
                      Gender
                    </legend>
                    <div
                      role="radiogroup"
                      aria-label="Gender"
                      className="mt-1.5 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2"
                    >
                      {GENDER_OPTIONS.map((option) => {
                        const selected = gender === option;
                        return (
                          <label
                            key={option}
                            className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm transition-colors focus-within:ring-2 focus-within:ring-brand/25 focus-within:ring-offset-2 ${
                              selected
                                ? "border-brand bg-brand/5 font-medium text-primary"
                                : "border-border bg-white text-neutral-600 hover:border-neutral-300"
                            }`}
                          >
                            <input
                              type="radio"
                              name="profile-gender"
                              value={option}
                              checked={selected}
                              onChange={() => {
                                setGender(option);
                                clearProfileError("gender");
                              }}
                              className="sr-only"
                            />
                            <span
                              aria-hidden="true"
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                selected ? "border-brand" : "border-neutral-300"
                              }`}
                            >
                              {selected && (
                                <span className="h-2 w-2 rounded-full bg-brand" />
                              )}
                            </span>
                            <span className="min-w-0 break-words">{option}</span>
                          </label>
                        );
                      })}
                    </div>
                    {profileErrors.gender && (
                      <p
                        id="profile-gender-error"
                        className="mt-1.5 text-xs text-red-600"
                      >
                        {profileErrors.gender}
                      </p>
                    )}
                  </fieldset>
                </div>
              </ActivityCard>

              <ActivityCard title="Contact Information">
                <div className="space-y-5">
                  <div>
                    <label
                      htmlFor="profile-phone-number"
                      className="text-xs font-medium uppercase tracking-wide text-neutral-500"
                    >
                      Phone number
                    </label>
                    <div className="mt-1.5 grid grid-cols-1 gap-2 min-[360px]:grid-cols-[128px_minmax(0,1fr)]">
                      <div className="relative">
                        <select
                          aria-label="Country calling code"
                          value={dialCode}
                          onChange={(event) => {
                            setDialCode(event.target.value);
                            clearProfileError("phoneNumber");
                          }}
                          className={`${fieldClass(Boolean(profileErrors.phoneNumber))} appearance-none pr-8`}
                        >
                          {PHONE_COUNTRIES.map((country) => (
                            <option key={country.code} value={country.dialCode}>
                              {country.name} +{country.dialCode}
                            </option>
                          ))}
                        </select>
                        <IconChevronDown
                          size={16}
                          aria-hidden="true"
                          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400"
                        />
                      </div>
                      <input
                        id="profile-phone-number"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel-national"
                        value={phoneNumber}
                        onChange={(event) => {
                          setPhoneNumber(event.target.value);
                          clearProfileError("phoneNumber");
                        }}
                        aria-invalid={profileErrors.phoneNumber ? true : undefined}
                        aria-describedby={
                          profileErrors.phoneNumber ? "profile-phone-number-error" : undefined
                        }
                        placeholder="712 345 678"
                        className={fieldClass(Boolean(profileErrors.phoneNumber))}
                      />
                    </div>
                    {profileErrors.phoneNumber && (
                      <p
                        id="profile-phone-number-error"
                        className="mt-1.5 text-xs text-red-600"
                      >
                        {profileErrors.phoneNumber}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="profile-county"
                      className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-neutral-500"
                    >
                      County
                    </label>
                    <CountyCombobox
                      id="profile-county"
                      value={county}
                      onChange={(nextCounty) => {
                        setCounty(nextCounty);
                        clearProfileError("county");
                      }}
                      error={profileErrors.county}
                    />
                    {profileErrors.county && (
                      <p
                        id="profile-county-error"
                        className="mt-1.5 text-xs text-red-600"
                      >
                        {profileErrors.county}
                      </p>
                    )}
                  </div>
                </div>
              </ActivityCard>
            </div>

            <div className="rounded-2xl border border-border bg-white p-4 shadow-sm sm:p-5">
              {profileError && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
                >
                  <IconAlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{profileError}</span>
                </div>
              )}
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={cancelEdit}
                  disabled={profileSaving}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-white px-5 py-2.5 text-sm font-medium text-neutral-600 transition-colors hover:bg-neutral-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={profileSaving}
                  aria-busy={profileSaving}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-hover disabled:opacity-50"
                >
                  {profileSaving && (
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                    />
                  )}
                  {profileSaving ? "Saving changes..." : "Save Profile"}
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ActivityCard title="Personal Information">
              <div className="space-y-3">
                <ProfileInfoRow
                  icon={<IconCalendarEvent size={18} />}
                  label="Date of birth"
                  value={
                    profile?.dateOfBirth
                      ? formatDateOfBirth(profile.dateOfBirth)
                      : "Not provided"
                  }
                />
                <ProfileInfoRow
                  icon={<IconCake size={18} />}
                  label="Age"
                  value={ageLabel}
                />
                <ProfileInfoRow
                  icon={<IconUser size={18} />}
                  label="Gender"
                  value={profile?.gender || "Not provided"}
                />
              </div>
            </ActivityCard>

            <ActivityCard title="Contact Information">
              <div className="space-y-3">
                <ProfileInfoRow
                  icon={<IconPhone size={18} />}
                  label="Phone number"
                  value={
                    profile?.phoneNumber
                      ? formatPhoneNumber(profile.phoneNumber)
                      : "Not provided"
                  }
                />
                <ProfileInfoRow
                  icon={<IconMapPin size={18} />}
                  label="County"
                  value={profile?.county || "Not provided"}
                />
              </div>
            </ActivityCard>
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <ActivityCard title="Account Information">
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="account-name"
                  className="text-xs font-medium uppercase tracking-wide text-neutral-500"
                >
                  Name
                </label>
                <input
                  id="account-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`mt-1.5 ${fieldClass()}`}
                />
              </div>
              <div>
                <label
                  htmlFor="account-email"
                  className="text-xs font-medium uppercase tracking-wide text-neutral-500"
                >
                  Email
                </label>
                <input
                  id="account-email"
                  type="email"
                  value={user.email}
                  disabled
                  className="mt-1.5 h-11 w-full cursor-not-allowed rounded-xl border border-border bg-neutral-50 px-3 text-sm text-neutral-400"
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                {user.emailVerified ? (
                  <span className="flex items-center gap-1.5 text-xs font-medium text-green-600">
                    <IconCheck size={14} aria-hidden="true" />
                    Email verified
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-xs font-medium text-amber-600">
                    <IconX size={14} aria-hidden="true" />
                    Email not verified
                  </span>
                )}
              </div>
              {saveError && <p className="text-xs text-red-500">{saveError}</p>}
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || name === user.name}
                className="min-h-11 w-full rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-hover disabled:opacity-50"
              >
                {saving ? "Saving..." : saved ? "Saved!" : "Save Changes"}
              </button>
            </div>
          </ActivityCard>

          <ActivityCard title="Account Details">
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-xl bg-neutral-50 p-3">
                <IconUser size={18} className="shrink-0 text-neutral-400" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs text-neutral-500">Role</p>
                  <p className="text-sm font-medium capitalize text-primary">{user.role}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl bg-neutral-50 p-3">
                <IconMail size={18} className="shrink-0 text-neutral-400" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs text-neutral-500">Email</p>
                  <p className="break-all text-sm font-medium text-primary">{user.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl bg-neutral-50 p-3">
                <IconShield size={18} className="shrink-0 text-neutral-400" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs text-neutral-500">Account ID</p>
                  <p className="break-all font-mono text-xs font-medium text-primary">
                    {user.id.slice(0, 12)}...
                  </p>
                </div>
              </div>

              {showPwForm ? (
                <form
                  onSubmit={handleChangePassword}
                  className="space-y-3 border-t border-border pt-4"
                >
                  <p className="text-sm font-semibold text-primary">Change Password</p>
                  <div>
                    <label htmlFor="current-password" className="text-xs text-neutral-500">
                      Current Password
                    </label>
                    <input
                      id="current-password"
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      required
                      className={`mt-1 ${fieldClass()}`}
                    />
                  </div>
                  <div>
                    <label htmlFor="new-password" className="text-xs text-neutral-500">
                      New Password
                    </label>
                    <input
                      id="new-password"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      minLength={6}
                      className={`mt-1 ${fieldClass()}`}
                    />
                  </div>
                  {pwError && <p className="text-xs text-red-500">{pwError}</p>}
                  {pwSuccess && (
                    <p className="text-xs text-green-600">Password changed successfully</p>
                  )}
                  <div className="flex flex-col gap-2 min-[360px]:flex-row">
                    <button
                      type="submit"
                      disabled={changingPw}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-hover disabled:opacity-50"
                    >
                      {changingPw ? "Changing..." : "Update Password"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowPwForm(false);
                        setPwError("");
                      }}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 text-sm font-medium text-neutral-600 transition-colors hover:bg-neutral-50"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowPwForm(true)}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-medium text-neutral-600 transition-colors hover:bg-neutral-50"
                >
                  <IconLock size={16} aria-hidden="true" />
                  Change Password
                </button>
              )}
            </div>
          </ActivityCard>
        </div>
      </DashboardShell>
    </AuthGuard>
  );
}
