import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const source = (path) => readFile(new URL(path, root), "utf8");
const profile = await import("../lib/patient-profile.mjs");

const validProfile = {
  phoneNumber: "+254712345678",
  county: "Nairobi",
  dateOfBirth: "1992-02-29",
  gender: "Female",
};

test("Kenyan counties are the exact 47 unique names in alphabetical order", () => {
  assert.equal(profile.KENYA_COUNTIES.length, 47);
  assert.equal(new Set(profile.KENYA_COUNTIES).size, 47);
  assert.deepEqual(
    [...profile.KENYA_COUNTIES],
    [...profile.KENYA_COUNTIES].sort((a, b) => a.localeCompare(b)),
  );
  assert.equal(profile.normalizeCounty("  nairobi "), "Nairobi");
  assert.equal(profile.normalizeCounty("Murang'a"), "Murang'a");
  assert.equal(profile.normalizeCounty("Atlantis"), null);
  assert.equal(profile.normalizeCounty(42), null);
});

test("phone numbers default to Kenya and normalize to E.164", () => {
  assert.equal(profile.DEFAULT_PHONE_DIAL_CODE, "254");
  assert.equal(profile.PHONE_COUNTRIES[0].code, "KE");
  assert.equal(profile.PHONE_COUNTRIES[0].dialCode, "254");
  assert.equal(profile.normalizePhoneNumber("254", "0712 345 678"), "+254712345678");
  assert.equal(profile.normalizePhoneNumber("254", "712345678"), "+254712345678");
  assert.equal(profile.normalizePhoneNumber("254", "+254 712 345 678"), "+254712345678");
  assert.equal(profile.normalizePhoneNumber("254", "0112345678"), "+254112345678");
  assert.equal(profile.normalizePhoneNumber("44", "7700 900123"), "+447700900123");
  assert.equal(profile.normalizePhoneNumber("254", "123"), null);
  assert.equal(profile.normalizePhoneNumber("254", "+999712345678"), null);
  assert.equal(profile.normalizePhoneNumber("999", "712345678"), null);
  assert.equal(profile.normalizePhoneNumber("254", ""), null);
  assert.deepEqual(profile.splitPhoneNumber("+254712345678"), {
    dialCode: "254",
    nationalNumber: "712345678",
  });
  assert.deepEqual(profile.splitPhoneNumber("bad"), {
    dialCode: "254",
    nationalNumber: "",
  });
});

test("gender options and date of birth validation are exact and future-safe", () => {
  assert.deepEqual([...profile.GENDER_OPTIONS], ["Female", "Male", "Other", "Prefer not to say"]);
  assert.equal(profile.normalizeGender("female"), "Female");
  assert.equal(profile.normalizeGender(" Prefer not to say "), "Prefer not to say");
  assert.equal(profile.normalizeGender("Unknown"), null);

  const now = new Date(Date.UTC(2026, 11, 23));
  assert.equal(profile.validateDateOfBirth("1992-02-29", now), "");
  assert.equal(profile.validateDateOfBirth("2026-12-23", now), "");
  assert.match(profile.validateDateOfBirth("2026-12-24", now), /future/);
  assert.match(profile.validateDateOfBirth("2023-02-29", now), /valid date/);
  assert.match(profile.validateDateOfBirth("23-12-1992", now), /required/);
  assert.match(profile.validateDateOfBirth("1899-12-31", now), /valid date/);
});

test("profile completeness requires every valid field", () => {
  assert.equal(profile.isPatientProfileComplete(validProfile), true);
  for (const key of ["phoneNumber", "county", "dateOfBirth", "gender"]) {
    assert.equal(profile.isPatientProfileComplete({ ...validProfile, [key]: "" }), false);
  }
  assert.equal(profile.isPatientProfileComplete({ ...validProfile, county: "Unknown" }), false);
  assert.equal(profile.isPatientProfileComplete(null), false);
});

test("patient profile migration and schema preserve one profile per user with cascade cleanup", async () => {
  const schema = await source("db/schema.ts");
  const migration = await source("drizzle/0004_patient_profiles.sql");

  assert.match(schema, /export const patientProfiles = pgTable\("patient_profiles"/);
  assert.match(schema, /userId: text\("user_id"\)\.primaryKey\(\)\.references\(\(\) => user\.id, \{ onDelete: "cascade" \}\)/);
  for (const column of ["phone_number", "county", "date_of_birth", "gender", "created_at", "updated_at"]) {
    assert.match(migration, new RegExp(`"${column}"`));
  }
  assert.match(migration, /REFERENCES "public"\."user"\("id"\) ON DELETE cascade/);
});

test("profile save action is verified-patient-only, session-scoped, and idempotent", async () => {
  const actions = await source("lib/actions/profile.ts");
  const start = actions.indexOf("export async function savePatientProfile");
  const save = actions.slice(start);

  assert.ok(start > -1);
  assert.match(save, /auth\.api\.getSession/);
  assert.match(save, /currentUser\.role !== "patient"/);
  assert.match(save, /currentUser\.emailVerified/);
  assert.match(save, /userId: currentUser\.id/);
  assert.match(save, /onConflictDoUpdate\(\{/);
  assert.match(save, /target: patientProfiles\.userId/);
  assert.doesNotMatch(save, /userId: input\./);
});

test("completion workflow gates page, dashboard, login, verification, and registration", async () => {
  const page = await source("app/[locale]/(auth)/complete-profile/page.tsx");
  const layout = await source("app/[locale]/(authenticated)/dashboard/patient/layout.tsx");
  const login = await source("components/auth/LoginForm.tsx");
  const register = await source("components/auth/RegisterForm.tsx");
  const verify = await source("app/[locale]/(auth)/verify-email/page.tsx");
  const middleware = await source("middleware.ts");

  assert.match(page, /auth\.api\.getSession/);
  assert.match(page, /currentUser\.role !== "patient"/);
  assert.match(page, /!currentUser\.emailVerified/);
  assert.match(page, /isPatientProfileComplete\(profile\)/);
  assert.match(page, /\/complete-profile/);
  assert.match(layout, /isPatientProfileComplete\(rows\[0\]\)/);
  assert.match(layout, /\/complete-profile/);
  assert.match(login, /getPatientProfileStatus/);
  assert.match(login, /destinationPath = "\/complete-profile"/);
  assert.match(register, /role === "patient" \? "\/complete-profile"/);
  assert.match(verify, /getPatientProfileStatus/);
  assert.match(verify, /localizedPath\(locale, "\/complete-profile"\)/);
  assert.match(middleware, /patientRoutes = \['\/dashboard\/patient', '\/complete-profile'\]/);
});

test("protected patient actions and downloads require a completed patient profile", async () => {
  const guards = [
    "lib/actions/appointments.ts",
    "lib/actions/consultations.ts",
    "lib/actions/orders.ts",
    "lib/actions/payments.ts",
    "lib/actions/downloads.ts",
    "lib/actions/notifications.ts",
    "app/api/documents/consultation/[id]/[type]/route.ts",
    "app/api/download/[orderItemId]/route.ts",
  ];

  for (const path of guards) {
    const text = await source(path);
    assert.match(text, /hasCompletedPatientProfile/, `${path} lacks a patient profile guard`);
    assert.match(text, /role\s*[!=]==\s*"patient"/, `${path} does not limit the guard to patients`);
  }
});
