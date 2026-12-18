"use client";

import { useId, useState } from "react";
import { CONTACT_LIMITS, validateContactInput } from "@/lib/contact/validation";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";
import { cn } from "@/lib/utils";

type FieldErrors = Partial<Record<"name" | "email" | "phone" | "message" | "form", string>>;

export function ContactForm({ locale }: { locale: string }) {
  const copy = getPublicUiCopy(locale).contact;
  const idPrefix = useId();
  const [values, setValues] = useState({ name: "", email: "", phone: "", message: "", website: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [formError, setFormError] = useState("");

  const fieldId = (field: string) => `${idPrefix}-${field}`;
  const errorId = (field: string) => `${idPrefix}-${field}-error`;
  const translateError = (code: string | undefined) =>
    code ? copy.errors[code] || copy.errors.invalid_payload : "";

  const updateField = (field: keyof typeof values) => (value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field as keyof FieldErrors]) return current;
      const next = { ...current };
      delete next[field as keyof FieldErrors];
      return next;
    });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    setStatus("idle");

    const validation = validateContactInput({
      name: values.name,
      email: values.email,
      phone: values.phone,
      message: values.message,
    });

    if (!validation.ok) {
      setErrors(validation.errors as FieldErrors);
      return;
    }

    setErrors({});
    setStatus("submitting");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: validation.value.name,
          email: validation.value.email,
          phone: validation.value.phone || "",
          message: validation.value.message,
          website: values.website,
        }),
      });
      const result = await response.json().catch(() => ({}));

      if (response.ok) {
        setValues({ name: "", email: "", phone: "", message: "", website: "" });
        setStatus("success");
        return;
      }

      if (response.status === 429) {
        setFormError(copy.errors.rateLimited);
      } else if (result?.errors && typeof result.errors === "object") {
        setErrors(result.errors as FieldErrors);
        setFormError(translateError("invalid_payload"));
      } else {
        setFormError(translateError("submit"));
      }
      setStatus("error");
    } catch {
      setFormError(translateError("submit"));
      setStatus("error");
    }
  };

  const inputClass = (field: keyof FieldErrors) =>
    cn(
      "w-full rounded-xl border bg-white px-4 py-3 text-sm text-primary placeholder:text-neutral-400 transition-colors",
      "focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30",
      errors[field] ? "border-error" : "border-border",
    );

  const renderError = (field: keyof FieldErrors) => {
    const message = translateError(errors[field]);
    if (!message) return null;
    return (
      <p id={errorId(field)} role="alert" className="mt-1.5 text-xs font-medium text-error">
        {message}
      </p>
    );
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="rounded-2xl border border-border bg-white p-6 shadow-sm sm:p-8" aria-labelledby={fieldId("form-heading")}>
      <h2 id={fieldId("form-heading")} className="text-xl font-bold text-primary sm:text-2xl">
        {copy.formHeading}
      </h2>

      <div className="mt-6 grid gap-5">
        <div>
          <label htmlFor={fieldId("name")} className="mb-1.5 block text-sm font-semibold text-primary">
            {copy.name}
          </label>
          <input
            id={fieldId("name")}
            name="name"
            type="text"
            autoComplete="name"
            required
            maxLength={CONTACT_LIMITS.name}
            value={values.name}
            onChange={(event) => updateField("name")(event.target.value)}
            placeholder={copy.namePlaceholder}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? errorId("name") : undefined}
            className={inputClass("name")}
          />
          {renderError("name")}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor={fieldId("email")} className="mb-1.5 block text-sm font-semibold text-primary">
              {copy.email}
            </label>
            <input
              id={fieldId("email")}
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              maxLength={CONTACT_LIMITS.email}
              value={values.email}
              onChange={(event) => updateField("email")(event.target.value)}
              placeholder={copy.emailPlaceholder}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? errorId("email") : undefined}
              className={inputClass("email")}
            />
            {renderError("email")}
          </div>

          <div>
            <label htmlFor={fieldId("phone")} className="mb-1.5 block text-sm font-semibold text-primary">
              {copy.phone} <span className="font-normal text-neutral-500">({copy.phoneOptional})</span>
            </label>
            <input
              id={fieldId("phone")}
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              maxLength={CONTACT_LIMITS.phone}
              value={values.phone}
              onChange={(event) => updateField("phone")(event.target.value)}
              placeholder={copy.phonePlaceholder}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? errorId("phone") : undefined}
              className={inputClass("phone")}
            />
            {renderError("phone")}
          </div>
        </div>

        <div>
          <label htmlFor={fieldId("message")} className="mb-1.5 block text-sm font-semibold text-primary">
            {copy.message}
          </label>
          <textarea
            id={fieldId("message")}
            name="message"
            rows={6}
            required
            minLength={CONTACT_LIMITS.messageMin}
            maxLength={CONTACT_LIMITS.message}
            value={values.message}
            onChange={(event) => updateField("message")(event.target.value)}
            placeholder={copy.messagePlaceholder}
            aria-invalid={Boolean(errors.message)}
            aria-describedby={errors.message ? errorId("message") : undefined}
            className={cn(inputClass("message"), "resize-y")}
          />
          {renderError("message")}
        </div>

        <div className="hidden" aria-hidden="true">
          <label htmlFor={fieldId("website")}>Website</label>
          <input
            id={fieldId("website")}
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={values.website}
            onChange={(event) => updateField("website")(event.target.value)}
          />
        </div>

        <div aria-live="polite" role="status" className="min-h-0">
          {status === "success" ? (
            <p className="rounded-xl border border-brand/20 bg-brand/5 px-4 py-3 text-sm font-medium text-primary">
              {copy.success}
            </p>
          ) : null}
        </div>

        {status === "error" && formError ? (
          <p role="alert" className="rounded-xl border border-error/20 bg-red-50 px-4 py-3 text-sm font-medium text-error">
            {formError}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={status === "submitting"}
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-brand px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {status === "submitting" ? copy.submitting : copy.submit}
        </button>
      </div>
    </form>
  );
}
