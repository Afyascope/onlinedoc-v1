export const CONTACT_LIMITS = {
  name: 100,
  email: 254,
  phone: 30,
  message: 5000,
  messageMin: 10,
} as const;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^[0-9+()\-.\s]+$/;

export type ContactValue = {
  name: string;
  email: string;
  phone?: string;
  message: string;
};

export type ContactValidationResult =
  | { ok: true; value: ContactValue }
  | { ok: false; errors: Record<string, string> };

function boundedString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function validateContactInput(input: unknown): ContactValidationResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, errors: { form: "invalid_payload" } };
  }

  const raw = input as Record<string, unknown>;
  const name = boundedString(raw.name);
  const email = boundedString(raw.email).toLowerCase();
  const phone = boundedString(raw.phone);
  const message = boundedString(raw.message);
  const errors: Record<string, string> = {};

  if (!name) errors.name = "name_required";
  else if (name.length > CONTACT_LIMITS.name) errors.name = "name_too_long";

  if (!email) errors.email = "email_required";
  else if (email.length > CONTACT_LIMITS.email) errors.email = "email_too_long";
  else if (!emailPattern.test(email)) errors.email = "email_invalid";

  if (phone) {
    if (phone.length > CONTACT_LIMITS.phone) errors.phone = "phone_too_long";
    else if (!phonePattern.test(phone)) errors.phone = "phone_invalid";
  }

  if (!message) errors.message = "message_required";
  else if (message.length < CONTACT_LIMITS.messageMin) errors.message = "message_too_short";
  else if (message.length > CONTACT_LIMITS.message) errors.message = "message_too_long";

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      name,
      email,
      message,
      ...(phone ? { phone } : {}),
    },
  };
}
