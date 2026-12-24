import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  AGE_UNAVAILABLE,
  calculateAge,
  dateOnlyFromTimestamp,
  formatAge,
  parseDateOnly,
} from "../lib/patient-age.mjs";

const root = new URL("../", import.meta.url);
const source = (path) => readFile(new URL(path, root), "utf8");

test("date-only parsing rejects malformed and impossible dates", () => {
  assert.deepEqual(parseDateOnly("1990-05-15"), { year: 1990, month: 5, day: 15 });
  assert.deepEqual(parseDateOnly("2024-02-29"), { year: 2024, month: 2, day: 29 });
  assert.equal(parseDateOnly("2023-02-29"), null);
  assert.equal(parseDateOnly("1990-13-01"), null);
  assert.equal(parseDateOnly("1990-00-10"), null);
  assert.equal(parseDateOnly("15-05-1990"), null);
  assert.equal(parseDateOnly(""), null);
  assert.equal(parseDateOnly(null), null);
});

test("timestamp values become UTC date-only references", () => {
  assert.equal(
    dateOnlyFromTimestamp(new Date("2026-01-01T23:30:00.000Z")),
    "2026-01-01",
  );
  assert.equal(
    dateOnlyFromTimestamp("2026-01-01T00:30:00.000+03:00"),
    "2025-12-31",
  );
  assert.equal(dateOnlyFromTimestamp("2026-01-01"), "2026-01-01");
  assert.equal(dateOnlyFromTimestamp("2026-02-30"), null);
  assert.equal(dateOnlyFromTimestamp("not-a-date"), null);
  assert.equal(dateOnlyFromTimestamp(new Date("invalid")), null);
});

test("under a month uses days and under a year uses months and days", () => {
  assert.equal(formatAge("2026-01-01", "2026-01-01"), "0 days");
  assert.equal(formatAge("2026-01-01", "2026-01-02"), "1 day");
  assert.equal(formatAge("2026-01-01", "2026-01-10"), "9 days");
  assert.equal(formatAge("2026-01-01", "2026-01-31"), "30 days");
  assert.equal(formatAge("2025-01-15", "2025-02-15"), "1 month");
  assert.equal(formatAge("2025-07-01", "2026-01-15"), "6 months, 14 days");
  assert.equal(formatAge("2025-07-01", "2026-06-30"), "11 months, 29 days");
  assert.equal(formatAge("2025-07-01", "2026-07-01"), "1 year");
});

test("one to four years show years and months, and five plus uses completed years", () => {
  assert.equal(formatAge("2024-01-01", "2025-01-01"), "1 year");
  assert.equal(formatAge("2022-05-20", "2026-01-15"), "3 years, 7 months");
  assert.equal(formatAge("2021-01-01", "2025-01-01"), "4 years");
  assert.equal(formatAge("2020-01-01", "2025-01-01"), "5 years");
  assert.equal(formatAge("1990-05-15", "2026-05-14"), "35 years");
  assert.equal(formatAge("1990-05-15", "2026-05-15"), "36 years");
  assert.deepEqual(calculateAge("1990-05-15", "2026-05-14"), {
    years: 35,
    months: 11,
    days: 29,
    totalMonths: 431,
    totalDays: 13148,
  });
});

test("month-end and leap-year boundaries are calculated from date-only values", () => {
  assert.equal(formatAge("2025-01-31", "2025-02-28"), "1 month");
  assert.equal(formatAge("2025-01-31", "2025-03-01"), "1 month, 1 day");
  assert.equal(formatAge("2024-02-29", "2024-03-29"), "1 month");
  assert.equal(formatAge("2024-02-29", "2024-03-28"), "28 days");
  assert.equal(formatAge("2024-02-29", "2025-02-28"), "1 year");
  assert.equal(formatAge("2024-02-29", "2028-02-29"), "4 years");
  assert.equal(formatAge("2024-02-29", "2029-03-01"), "5 years");
});

test("missing, invalid, or future references return Age unavailable", () => {
  assert.equal(formatAge("", "2026-01-01"), AGE_UNAVAILABLE);
  assert.equal(formatAge(null, "2026-01-01"), AGE_UNAVAILABLE);
  assert.equal(formatAge("1990-05-15", null), AGE_UNAVAILABLE);
  assert.equal(formatAge("2023-02-29", "2026-01-01"), AGE_UNAVAILABLE);
  assert.equal(formatAge("2027-01-01", "2026-01-01"), AGE_UNAVAILABLE);
  assert.equal(calculateAge("2027-01-01", "2026-01-01"), null);
});

test("patient age snapshot schema and forward migration are present", async () => {
  const schema = await source("db/schema.ts");
  const migration = await source("drizzle/0005_patient_dob_snapshot.sql");
  const journal = await source("drizzle/meta/_journal.json");

  assert.match(schema, /patientDateOfBirthSnapshot: date\("patient_date_of_birth_snapshot"\)/);
  assert.match(migration, /ALTER TABLE "consultations" ADD COLUMN "patient_date_of_birth_snapshot" date;/);
  assert.match(journal, /"tag": "0005_patient_dob_snapshot"/);
  assert.doesNotMatch(migration, /age/i);
});

test("consultation completion snapshots DOB and reopening clears it", async () => {
  const actions = await source("lib/actions/consultations.ts");
  const completeStart = actions.indexOf("export async function completeConsultation");
  const complete = actions.slice(completeStart, actions.indexOf("export async function getCommunicationLink"));
  const statusStart = actions.indexOf("export async function updateConsultationStatus");
  const status = actions.slice(statusStart, completeStart);

  assert.match(complete, /patientProfiles\.dateOfBirth/);
  assert.match(complete, /eq\(patientProfiles\.userId, consultation\.patientId\)/);
  assert.match(complete, /status: "completed", completedAt: now, patientDateOfBirthSnapshot/);
  assert.match(status, /if \(newStatus === "in_consultation"\) updates\.patientDateOfBirthSnapshot = null;/);
});

test("profile page and save action are session-scoped and return DOB-derived age", async () => {
  const page = await source("app/[locale]/(authenticated)/dashboard/patient/profile/page.tsx");
  const actions = await source("lib/actions/profile.ts");
  const saveStart = actions.indexOf("export async function savePatientProfile");
  const save = actions.slice(saveStart);

  assert.match(page, /auth\.api\.getSession/);
  assert.match(page, /user\?\.role === "patient"/);
  assert.match(page, /eq\(patientProfiles\.userId, user\.id\)/);
  assert.match(page, /formatAge\(patientProfile\.dateOfBirth, today\)/);
  assert.doesNotMatch(page, /input\.userId|searchParams/);
  assert.match(save, /userId: currentUser\.id/);
  assert.match(save, /ageLabel: formatAge\(dateOfBirth, todayDateString\(now\)\)/);
  assert.match(save, /profile: \{/);
});

test("profile UI displays and edits onboarding fields with Edit Profile flow", async () => {
  const client = await source("app/[locale]/(authenticated)/dashboard/patient/profile/client.tsx");

  assert.match(client, /Edit Profile/);
  assert.match(client, /Personal Information/);
  assert.match(client, /Contact Information/);
  assert.match(client, /Date of birth/);
  assert.match(client, /Age/);
  assert.match(client, /Gender/);
  assert.match(client, /Phone number/);
  assert.match(client, /CountyCombobox/);
  assert.match(client, /GENDER_OPTIONS/);
  assert.match(client, /PHONE_COUNTRIES/);
  assert.match(client, /formatAge|initialAgeLabel/);
  assert.match(client, /formatDateOfBirth/);
  assert.match(client, /formatPhoneNumber/);
  assert.match(client, /savePatientProfile/);
  assert.match(client, /Saving changes/);
  assert.match(client, /validateDateOfBirth/);
  assert.match(client, /normalizePhoneNumber/);
  assert.match(client, /normalizeCounty/);
  assert.match(client, /normalizeGender/);
});
