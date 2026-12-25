import { normalizePhoneNumber } from "./patient-profile.mjs";

export function normalizeWhatsAppPhoneNumber(value) {
  if (typeof value !== "string") return null;
  return normalizePhoneNumber("254", value);
}

export function createWhatsAppUrl(phoneNumber, message) {
  const normalizedPhoneNumber = normalizeWhatsAppPhoneNumber(phoneNumber);
  if (!normalizedPhoneNumber || typeof message !== "string" || !message.trim()) return null;

  return `https://wa.me/${normalizedPhoneNumber.slice(1)}?text=${encodeURIComponent(message)}`;
}

export function patientConsultationMessage(reference) {
  return `Hello OnlineDoc Healthcare, I would like to continue my consultation. Consultation reference: ${reference}.`;
}

export function clinicianConsultationMessage(reference) {
  return `Hello, this is your clinician contacting you through OnlineDoc Healthcare regarding consultation reference ${reference}. Please reply at your convenience.`;
}
