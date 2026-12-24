import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, before, test } from "node:test";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { applyMigrations, applyTestDatabaseEnvironment, resetTestSchema } from "./support.mjs";

const databaseUrl = applyTestDatabaseEnvironment("LOCAL_AUTH_TEST_DATABASE_URL");

process.env.NODE_ENV = "test";
process.env.BETTER_AUTH_URL = "http://localhost:3000";
process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
process.env.BETTER_AUTH_SECRET = crypto.randomBytes(32).toString("hex");
process.env.EMAIL_PROVIDER = "mock";
process.env.EMAIL_FROM_ADDRESS = "no-reply@example.test";
process.env.EMAIL_REPLY_TO = "support@example.test";

const baseUrl = "http://localhost:3000";

let sql;
let auth;
let db;
let schema;
let fixture;

function authRequest(path, init) {
  return auth.handler(new Request(`${baseUrl}/api/auth${path}`, init));
}

function signIn(email, password) {
  return authRequest("/sign-in/email", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: baseUrl,
    },
    body: JSON.stringify({ email, password }),
  });
}

function signUp(body) {
  return authRequest("/sign-up/email", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: baseUrl,
    },
    body: JSON.stringify({
      name: "Registration Test",
      password: "Registration!2026",
      ...body,
    }),
  });
}

function responseCookie(response) {
  const values = typeof response.headers.getSetCookie === "function"
    ? response.headers.getSetCookie()
    : [response.headers.get("set-cookie")].filter(Boolean);
  return values.map((value) => value.split(";")[0]).join("; ");
}

before(async () => {
  sql = postgres(databaseUrl, { ssl: "require", max: 1, connect_timeout: 10 });
  await resetTestSchema(sql);
  await applyMigrations(sql);

  auth = (await import("../lib/auth.ts")).auth;
  db = (await import("../db/index.ts")).db;
  schema = await import("../db/schema.ts");
  fixture = await import("./fixtures/local-auth-users.mjs");
  await fixture.provisionLocalAuthUsers(db);
});

after(async () => {
  if (db?.$client) await db.$client.end({ timeout: 1 }).catch(() => undefined);
  if (sql) await sql.end({ timeout: 1 }).catch(() => undefined);
});

test("the dedicated test database is local and never comes from DATABASE_URL", () => {
  const target = new URL(process.env.DATABASE_URL);
  assert.equal(target.hostname, "127.0.0.1");
  assert.match(target.pathname, /test/i);
});

test("clinician@example.test authenticates and establishes a clinician session", async () => {
  const response = await signIn("clinician@example.test", fixture.LOCAL_AUTH_TEST_PASSWORD);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.user.email, "clinician@example.test");
  assert.equal(body.user.role, "clinician");
  assert.equal(body.user.emailVerified, true);

  const cookies = responseCookie(response);
  assert.match(cookies, /session_token=/);
  const sessionResponse = await authRequest("/get-session", { headers: { cookie: cookies } });
  assert.equal(sessionResponse.status, 200);
  const session = await sessionResponse.json();
  assert.equal(session.user.email, "clinician@example.test");
  assert.equal(session.user.role, "clinician");
});

test("incorrect credentials and unknown users are still rejected", async () => {
  const wrongPassword = await signIn("clinician@example.test", "DefinitelyWrong!2026");
  assert.equal(wrongPassword.status, 401);
  assert.equal(responseCookie(wrongPassword), "");

  const unknownUser = await signIn("nobody@example.test", fixture.LOCAL_AUTH_TEST_PASSWORD);
  assert.equal(unknownUser.status, 401);
  assert.equal(responseCookie(unknownUser), "");
});

test("normal credential users outside the fixture still authenticate normally", async () => {
  const { hashPassword } = await import("better-auth/crypto");
  const password = "RegularUser!2026";
  const userId = crypto.randomUUID();
  const now = new Date();
  await db.insert(schema.user).values({
    id: userId,
    name: "Regular Test User",
    email: "regular-user@example.test",
    emailVerified: true,
    role: "patient",
    clinicianApproved: false,
    clinicianStatus: "PENDING",
    banned: false,
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.account).values({
    id: crypto.randomUUID(),
    userId,
    accountId: userId,
    providerId: "credential",
    password: await hashPassword(password),
    createdAt: now,
    updatedAt: now,
  });

  const response = await signIn("regular-user@example.test", password);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.user.role, "patient");
  assert.equal(body.user.email, "regular-user@example.test");
});

test("the stored credential uses Better Auth hashing and verifies the fixture password", async () => {
  const { verifyPassword } = await import("better-auth/crypto");
  const [clinician] = await db
    .select({ id: schema.user.id, role: schema.user.role })
    .from(schema.user)
    .where(eq(schema.user.email, "clinician@example.test"))
    .limit(1);
  assert.ok(clinician);
  assert.equal(clinician.role, "clinician");

  const [credential] = await db
    .select({ password: schema.account.password })
    .from(schema.account)
    .where(eq(schema.account.userId, clinician.id))
    .limit(1);
  assert.ok(credential?.password);
  assert.notEqual(credential.password, fixture.LOCAL_AUTH_TEST_PASSWORD);
  assert.equal(await verifyPassword({ hash: credential.password, password: fixture.LOCAL_AUTH_TEST_PASSWORD }), true);
});

test("registration accepts the served origin on a non-default port and rejects cross-origin requests", async () => {
  const suffix = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const servedOrigin = "http://localhost:3457";
  const signUpAtServedOrigin = (origin, email) => auth.handler(new Request(`${servedOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
    },
    body: JSON.stringify({
      name: "Origin Test",
      email,
      password: "Registration!2026",
      role: "patient",
    }),
  }));

  const accepted = await signUpAtServedOrigin(servedOrigin, `served-origin-${suffix}@example.test`);
  assert.equal(accepted.status, 200);
  assert.equal((await accepted.json()).user.role, "patient");

  const rejected = await signUpAtServedOrigin("https://evil.example", `cross-origin-${suffix}@example.test`);
  assert.equal(rejected.status, 403);
  assert.equal((await rejected.json()).code, "INVALID_ORIGIN");
});

test("public registration persists only validated patient and clinician roles", async () => {
  const suffix = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const emails = {
    omitted: `signup-omitted-${suffix}@example.test`,
    patient: `signup-patient-${suffix}@example.test`,
    clinician: `signup-clinician-${suffix}@example.test`,
    admin: `signup-admin-${suffix}@example.test`,
    invalid: `signup-invalid-${suffix}@example.test`,
    empty: `signup-empty-${suffix}@example.test`,
    nullRole: `signup-null-${suffix}@example.test`,
  };

  const omitted = await signUp({ email: emails.omitted });
  assert.equal(omitted.status, 200);
  assert.equal((await omitted.json()).user.role, "patient");

  const patient = await signUp({ email: emails.patient, role: "patient" });
  assert.equal(patient.status, 200);
  assert.equal((await patient.json()).user.role, "patient");

  const clinician = await signUp({
    email: emails.clinician,
    role: "clinician",
    clinicianApproved: true,
    clinicianStatus: "APPROVED",
  });
  assert.equal(clinician.status, 200);
  const clinicianBody = await clinician.json();
  assert.equal(clinicianBody.user.role, "clinician");
  assert.equal(clinicianBody.user.clinicianApproved, false);
  assert.equal(clinicianBody.user.clinicianStatus, "PENDING");

  for (const [key, role] of [["admin", "admin"], ["invalid", "doctor"], ["empty", ""], ["nullRole", null]]) {
    const response = await signUp({ email: emails[key], role });
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.equal(body.code, "INVALID_REGISTRATION_ROLE");
  }

  const rows = await db
    .select({
      email: schema.user.email,
      role: schema.user.role,
      clinicianApproved: schema.user.clinicianApproved,
      clinicianStatus: schema.user.clinicianStatus,
    })
    .from(schema.user);
  const byEmail = new Map(rows.map((row) => [row.email, row]));

  assert.equal(byEmail.get(emails.omitted)?.role, "patient");
  assert.equal(byEmail.get(emails.patient)?.role, "patient");
  assert.equal(byEmail.get(emails.clinician)?.role, "clinician");
  assert.equal(byEmail.get(emails.clinician)?.clinicianApproved, false);
  assert.equal(byEmail.get(emails.clinician)?.clinicianStatus, "PENDING");
  for (const key of ["admin", "invalid", "empty", "nullRole"]) {
    assert.equal(byEmail.has(emails[key]), false);
  }
});

test("duplicate unverified registration does not create another user row", async () => {
  const suffix = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const email = `signup-duplicate-${suffix}@example.test`;

  const first = await signUp({ email, role: "patient" });
  assert.equal(first.status, 200);

  const duplicate = await signUp({ email, role: "patient" });
  assert.equal(duplicate.status, 200);

  const rows = await db
    .select({ id: schema.user.id, role: schema.user.role })
    .from(schema.user)
    .where(eq(schema.user.email, email));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].role, "patient");
});

test("patient registration dispatches the verification email and keeps the profile locked until verified and complete", async () => {
  const suffix = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const email = `signup-verify-${suffix}@example.test`;
  const logged = [];
  const originalInfo = console.info;
  console.info = (...args) => {
    logged.push(args.map((value) => String(value)).join(" "));
    return originalInfo.apply(console, args);
  };

  let response;
  try {
    response = await signUp({ email, role: "patient", callbackURL: "/complete-profile" });
  } finally {
    console.info = originalInfo;
  }

  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.user.emailVerified, false);
  assert.equal(body.user.role, "patient");
  assert.ok(logged.some((line) => line.includes("[email:mock]") && line.includes("Verify your OnlineDoc account")));
  assert.ok(logged.some((line) => {
    if (!line.startsWith("{")) return false;
    const entry = JSON.parse(line);
    return entry.event === "sendEmail.result"
      && entry.template === "verify-email"
      && entry.success === true
      && entry.error === undefined;
  }));

  const [createdUser] = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.email, email));
  assert.ok(createdUser);

  const { hasCompletedPatientProfile } = await import("../lib/patient-profile-server.ts");
  const verifiedUser = { id: createdUser.id, role: "patient", emailVerified: true };
  const unverifiedUser = { id: createdUser.id, role: "patient", emailVerified: false };
  assert.equal(await hasCompletedPatientProfile(unverifiedUser), false);
  assert.equal(await hasCompletedPatientProfile(verifiedUser), false);

  await db.insert(schema.patientProfiles).values({
    userId: createdUser.id,
    phoneNumber: "+254712345678",
    county: "Nairobi",
    dateOfBirth: "1992-02-29",
    gender: "Female",
  });
  assert.equal(await hasCompletedPatientProfile(verifiedUser), true);
  assert.equal(await hasCompletedPatientProfile(unverifiedUser), false);
  assert.equal(await hasCompletedPatientProfile({ id: createdUser.id, role: "clinician", emailVerified: false }), true);
});

test("transactional email templates render under the server runtime", async () => {
  const { renderEmail } = await import("../lib/email/renderer.ts");
  const templates = [
    ["verify-email", { name: "Test User", verificationUrl: "http://localhost:3000/verify-email?token=test" }],
    ["welcome", { name: "Test User", dashboardUrl: "http://localhost:3000/dashboard" }],
    ["reset-password", { resetUrl: "http://localhost:3000/reset-password?token=test" }],
    ["password-changed", { name: "Test User" }],
    ["consultation-booked", { recipientName: "Test User", title: "Consultation", consultationUrl: "http://localhost:3000/consultation" }],
    ["consultation-reminder", { name: "Test User", title: "Consultation", date: "Tomorrow", url: "http://localhost:3000/consultation" }],
    ["clinician-approved", { name: "Test User", dashboardUrl: "http://localhost:3000/dashboard" }],
    ["marketplace-receipt", { name: "Test User", orderId: "order-1", items: [{ name: "Product", quantity: 1, price: "100" }], total: "100", currency: "KES", libraryUrl: "http://localhost:3000/library" }],
    ["product-download", { name: "Test User", productName: "Product", downloadUrl: "http://localhost:3000/download" }],
    ["order-status", { name: "Test User", orderId: "order-1", status: "paid", url: "http://localhost:3000/order" }],
    ["contact-message", { name: "Test User", email: "test@example.test", message: "Help" }],
  ];

  for (const [template, props] of templates) {
    const html = renderEmail(template, props);
    assert.match(html, /^<!doctype html>/);
    assert.match(html, /Online<span[^>]*>Doc<\/span>/);
  }
});
