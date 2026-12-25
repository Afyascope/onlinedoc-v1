import assert from "node:assert/strict";
import test from "node:test";
import {
  clinicianConsultationMessage,
  createWhatsAppUrl,
  normalizeWhatsAppPhoneNumber,
  patientConsultationMessage,
} from "../lib/whatsapp.mjs";

test("valid Kenyan numbers normalize to E.164 and invalid or missing numbers are rejected", () => {
  assert.equal(normalizeWhatsAppPhoneNumber("0712 345 678"), "+254712345678");
  assert.equal(normalizeWhatsAppPhoneNumber("+254 712 345 678"), "+254712345678");
  assert.equal(normalizeWhatsAppPhoneNumber("not a phone"), null);
  assert.equal(normalizeWhatsAppPhoneNumber(""), null);
  assert.equal(normalizeWhatsAppPhoneNumber(undefined), null);
});

test("patient WhatsApp URL targets the configured business number and encodes reference-only text", () => {
  const message = patientConsultationMessage("consultation-123");
  const url = createWhatsAppUrl("254186456438", message);
  const parsed = new URL(url);

  assert.equal(parsed.origin, "https://wa.me");
  assert.equal(parsed.pathname, "/254186456438");
  assert.equal(parsed.searchParams.get("text"), message);
  assert.match(message, /OnlineDoc Healthcare/);
  assert.match(message, /consultation-123/);
  assert.doesNotMatch(message, /symptom|diagnos|prescri|complaint/i);
});

test("clinician WhatsApp URL uses the patient's registered number and a professional reference-only message", () => {
  const message = clinicianConsultationMessage("consultation-456");
  const url = createWhatsAppUrl("+254 722 123 456", message);
  const parsed = new URL(url);

  assert.equal(parsed.pathname, "/254722123456");
  assert.equal(parsed.searchParams.get("text"), message);
  assert.match(message, /OnlineDoc Healthcare/);
  assert.match(message, /consultation-456/);
  assert.doesNotMatch(message, /symptom|diagnos|prescri|complaint/i);
});

test("WhatsApp URL generation fails for invalid numbers or empty messages", () => {
  assert.equal(createWhatsAppUrl("email@example.com", "Hello"), null);
  assert.equal(createWhatsAppUrl(null, "Hello"), null);
  assert.equal(createWhatsAppUrl("0712345678", ""), null);
});
