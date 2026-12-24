"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { KENYA_COUNTIES } from "@/lib/patient-profile.mjs";

interface CountyComboboxProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

export function CountyCombobox({ id, value, onChange, error }: CountyComboboxProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = `${id}-listbox`;

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return KENYA_COUNTIES;
    return KENYA_COUNTIES.filter((county) => county.toLowerCase().includes(term));
  }, [search]);

  const resolvedActiveIndex = open && filtered.length > 0
    ? Math.min(Math.max(activeIndex, 0), filtered.length - 1)
    : -1;

  useEffect(() => {
    if (!open) return;
    function handleOutsidePointer(event: PointerEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setSearch("");
        setActiveIndex(-1);
      }
    }
    document.addEventListener("pointerdown", handleOutsidePointer);
    return () => document.removeEventListener("pointerdown", handleOutsidePointer);
  }, [open]);

  function openList() {
    if (open) return;
    setOpen(true);
    setSearch("");
    setActiveIndex(0);
  }

  function closeList() {
    setOpen(false);
    setSearch("");
    setActiveIndex(-1);
  }

  function selectCounty(county: string) {
    onChange(county);
    closeList();
    inputRef.current?.focus();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        openList();
        return;
      }
      if (filtered.length > 0) {
        setActiveIndex((resolvedActiveIndex + 1) % filtered.length);
      }
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openList();
        return;
      }
      if (filtered.length > 0) {
        setActiveIndex(
          resolvedActiveIndex <= 0 ? filtered.length - 1 : resolvedActiveIndex - 1,
        );
      }
      return;
    }

    if (event.key === "Enter" && open) {
      if (filtered.length > 0 && resolvedActiveIndex >= 0) {
        event.preventDefault();
        selectCounty(filtered[resolvedActiveIndex]);
      }
      return;
    }

    if (event.key === "Escape" && open) {
      event.preventDefault();
      closeList();
      return;
    }

    if (event.key === "Home" && open && filtered.length > 0) {
      event.preventDefault();
      setActiveIndex(0);
      return;
    }

    if (event.key === "End" && open && filtered.length > 0) {
      event.preventDefault();
      setActiveIndex(filtered.length - 1);
    }
  }

  const activeId = resolvedActiveIndex >= 0
    ? `${id}-option-${resolvedActiveIndex}`
    : undefined;

  return (
    <div
      ref={wrapperRef}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          closeList();
        }
      }}
    >
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-haspopup="listbox"
        aria-activedescendant={activeId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        value={open ? search : value}
        placeholder={open ? "Search counties..." : "Select your county"}
        onFocus={openList}
        onClick={openList}
        onChange={(event) => {
          if (!open) setOpen(true);
          setSearch(event.target.value);
          setActiveIndex(0);
        }}
        onKeyDown={handleKeyDown}
        className={`od-auth-input h-11 w-full rounded-[10px] border bg-[var(--od-surface)] pl-3.5 pr-10 text-sm leading-[22px] text-[var(--od-text)] outline-none transition-[border-color,box-shadow] placeholder:text-[var(--od-muted)]/70 focus:ring-2 focus:ring-[var(--od-brand)]/25 ${
          error
            ? "border-[var(--od-error)] focus:border-[var(--od-error)] focus:ring-[var(--od-error)]/15"
            : "border-[var(--od-border)] focus:border-[var(--od-brand-hover)]"
        }`}
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="currentColor"
        className={`pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--od-muted)] transition-transform ${open ? "rotate-180" : ""}`}
      >
        <path
          fillRule="evenodd"
          d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
          clipRule="evenodd"
        />
      </svg>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Kenyan counties"
          className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-[10px] border border-[var(--od-border)] bg-[var(--od-surface)] p-1 shadow-[0_12px_24px_-12px_rgba(15,42,67,0.28)]"
        >
          {filtered.length === 0 ? (
            <li role="presentation" className="px-3 py-3 text-sm leading-[22px] text-[var(--od-muted)]">
              No counties match your search.
            </li>
          ) : (
            filtered.map((county, index) => {
              const active = index === resolvedActiveIndex;
              const selected = county === value;
              return (
                <li
                  key={county}
                  id={`${id}-option-${index}`}
                  role="option"
                  aria-selected={selected}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => selectCounty(county)}
                  className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-[8px] px-3 py-2 text-sm leading-[22px] ${
                    active
                      ? "bg-[var(--od-brand)]/10 text-[var(--od-primary)]"
                      : "text-[var(--od-text)]"
                  } ${selected ? "font-semibold" : "font-normal"}`}
                >
                  <span>{county}</span>
                  {selected && (
                    <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 shrink-0 text-[var(--od-brand-hover)]">
                      <path
                        fillRule="evenodd"
                        d="M16.704 5.29a1 1 0 010 1.42l-7.5 7.5a1 1 0 01-1.414 0l-3.5-3.5a1 1 0 111.414-1.42l2.793 2.794 6.793-6.794a1 1 0 011.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                  )}
                </li>
              );
            })
          )}
        </ul>
      )}

      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-xs leading-[18px] text-[var(--od-error-text)]">
          {error}
        </p>
      )}
    </div>
  );
}
