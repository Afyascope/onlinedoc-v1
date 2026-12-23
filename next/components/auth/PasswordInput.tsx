"use client";

import { useState } from "react";
import type { InputHTMLAttributes } from "react";
import { IconEye, IconEyeOff } from "@tabler/icons-react";

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  id: string;
};

export function PasswordInput({ id, className, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        {...props}
        id={id}
        type={visible ? "text" : "password"}
        className={`od-auth-input h-11 w-full rounded-[10px] border border-[var(--od-border)] bg-[var(--od-surface)] pl-3.5 pr-12 text-sm leading-[22px] text-[var(--od-text)] outline-none transition-[border-color,box-shadow] placeholder:text-[var(--od-muted)]/70 focus:border-[var(--od-brand-hover)] focus:ring-2 focus:ring-[var(--od-brand)]/25 ${className ?? ""}`}
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        aria-controls={id}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-[10px] text-[var(--od-muted)] transition-colors hover:text-[var(--od-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--od-brand-hover)]"
      >
        {visible ? (
          <IconEyeOff size={18} stroke={1.75} aria-hidden="true" />
        ) : (
          <IconEye size={18} stroke={1.75} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
