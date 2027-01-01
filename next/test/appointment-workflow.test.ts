import assert from "node:assert/strict";
import test from "node:test";
import {
  appointmentTransitionError,
  canClinicianManageAppointment,
  classifyClinicianAppointments,
  classifyPatientAppointments,
  compareAppointmentDates,
  getAvailableAppointmentActions,
  isAppointmentPast,
  isValidAppointmentDate,
  isValidAppointmentTime,
  nairobiDateKey,
} from "../lib/appointment-workflow";

test("date-only appointments compare by calendar date and use Nairobi's date", () => {
  assert.equal(nairobiDateKey(new Date("2026-10-03T22:30:00.000Z")), "2026-10-04");
  assert.equal(compareAppointmentDates("2026-10-03", "2026-10-04"), -1);
  assert.equal(isValidAppointmentDate("2028-02-29"), true);
  assert.equal(isValidAppointmentDate("2027-02-29"), false);
  assert.equal(isValidAppointmentTime("23:59"), true);
  assert.equal(isValidAppointmentTime("24:00"), false);
});

test("past appointment dates and times are evaluated in East Africa Time", () => {
  const now = new Date("2026-10-03T08:00:00.000Z");
  assert.equal(isAppointmentPast("2026-10-03", "10:59", now), true);
  assert.equal(isAppointmentPast("2026-10-03", "11:01", now), false);
  assert.equal(isAppointmentPast("2026-10-02", null, now), true);
  assert.equal(isAppointmentPast("2026-10-03", null, now), false);
  assert.equal(isAppointmentPast("2026-10-03", "14:59", new Date("2026-10-03T12:00:00.000Z")), true);
  assert.equal(isAppointmentPast("2026-10-03", "15:01", new Date("2026-10-03T12:00:00.000Z")), false);
});

test("completion action is available only after a confirmed appointment starts", () => {
  assert.deepEqual(getAvailableAppointmentActions("confirmed", "clinician", false), ["cancelled"]);
  assert.deepEqual(getAvailableAppointmentActions("confirmed", "clinician", true), ["completed", "no_show"]);
  assert.deepEqual(getAvailableAppointmentActions("scheduled", "clinician", false), ["confirmed", "cancelled"]);
  assert.deepEqual(getAvailableAppointmentActions("scheduled", "clinician", true), ["no_show"]);
  assert.deepEqual(getAvailableAppointmentActions("confirmed", "patient", false), ["cancelled"]);
  assert.deepEqual(getAvailableAppointmentActions("confirmed", "patient", true), []);
});

test("an unassigned clinician cannot manage another clinician's appointment", () => {
  assert.equal(canClinicianManageAppointment("clinician-1", "clinician-1"), true);
  assert.equal(canClinicianManageAppointment("clinician-2", "clinician-1"), false);
  assert.equal(canClinicianManageAppointment(null, "clinician-1"), false);
});

test("status transitions are role-gated, reasoned, and reject terminal-state changes", () => {
  const now = new Date("2026-10-03T12:00:00.000Z");
  const nextDay = "2026-10-04";
  const today = "2026-10-03";
  assert.equal(appointmentTransitionError("scheduled", "confirmed", "clinician", undefined, nextDay, null, now), null);
  assert.equal(appointmentTransitionError("scheduled", "confirmed", "clinician", undefined, "2026-10-02", null, now), "Past appointments cannot be confirmed");
  assert.equal(appointmentTransitionError("scheduled", "completed", "clinician", undefined, nextDay, null, now), "Cannot change an appointment from scheduled to completed");
  assert.equal(appointmentTransitionError("confirmed", "completed", "patient", undefined, nextDay, null, now), "Clinician access required");
  assert.equal(appointmentTransitionError("cancelled", "completed", "clinician", undefined, nextDay, null, now), "Cannot change an appointment from cancelled to completed");
  assert.equal(appointmentTransitionError("confirmed", "cancelled", "patient", "   ", nextDay, null, now), "Provide a cancellation reason of no more than 500 characters");
  assert.equal(appointmentTransitionError("confirmed", "cancelled", "patient", "Patient request", "2026-10-02", null, now), "Past appointments cannot be cancelled; record the appointment outcome instead");
  assert.equal(appointmentTransitionError("scheduled", "no_show", "clinician", "Patient absent", nextDay, null, now), "The appointment time has not passed");
  assert.equal(appointmentTransitionError("scheduled", "no_show", "clinician", "Patient absent", "2026-10-02", null, now), null);
  assert.equal(appointmentTransitionError("cancelled", "no_show", "clinician", "Patient absent", "2026-10-02", null, now), "Only scheduled or confirmed appointments can be marked as no-show");
  assert.equal(appointmentTransitionError("confirmed", "completed", "clinician", undefined, nextDay, null, now), "The appointment time has not passed");
  assert.equal(appointmentTransitionError("confirmed", "completed", "clinician", undefined, "2026-10-02", null, now), null);
  assert.equal(appointmentTransitionError("confirmed", "completed", "clinician", undefined, today, "15:01", now), "The appointment time has not passed");
  assert.equal(appointmentTransitionError("confirmed", "completed", "clinician", undefined, today, "14:59", now), null);
});

test("patient and clinician date sections preserve past and terminal appointment history", () => {
  const appointments = [
    { id: "past-scheduled", date: "2026-10-02", status: "scheduled" },
    { id: "future-confirmed", date: "2026-10-04", status: "confirmed" },
    { id: "future-scheduled", date: "2026-10-04", status: "scheduled" },
    { id: "completed", date: "2026-10-04", status: "completed" },
    { id: "cancelled", date: "2026-10-02", status: "cancelled" },
    { id: "no-show", date: "2026-10-02", status: "no_show" },
  ];
  const patientSections = classifyPatientAppointments(appointments, "2026-10-03");
  assert.deepEqual(patientSections.upcoming.map(({ id }) => id), ["future-confirmed"]);
  assert.deepEqual(patientSections.awaitingConfirmation.map(({ id }) => id), ["future-scheduled"]);
  assert.deepEqual(patientSections.past.map(({ id }) => id), ["past-scheduled", "completed", "no-show"]);
  assert.deepEqual(patientSections.cancelled.map(({ id }) => id), ["cancelled"]);

  const clinicianSections = classifyClinicianAppointments(appointments, "2026-10-03");
  assert.deepEqual(clinicianSections.upcoming.map(({ id }) => id), ["future-confirmed"]);
  assert.deepEqual(clinicianSections.pastPending.map(({ id }) => id), ["past-scheduled"]);
  assert.deepEqual(clinicianSections.completed.map(({ id }) => id), ["completed"]);
  assert.deepEqual(clinicianSections.cancelled.map(({ id }) => id), ["cancelled"]);
  assert.deepEqual(clinicianSections.noShows.map(({ id }) => id), ["no-show"]);
});
