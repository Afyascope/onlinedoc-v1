const DAY_MS = 86_400_000;

export const AGE_UNAVAILABLE = "Age unavailable";

export function parseDateOnly(value) {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1) return null;
  if (day > daysInMonth(year, month)) return null;

  return { year, month, day };
}

export function dateOnlyFromTimestamp(value) {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    const year = String(value.getUTCFullYear()).padStart(4, "0");
    const month = String(value.getUTCMonth() + 1).padStart(2, "0");
    const day = String(value.getUTCDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return parseDateOnly(trimmed) ? trimmed : null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return dateOnlyFromTimestamp(parsed);
}

export function calculateAge(dateOfBirth, referenceDate) {
  const dob = parseDateOnly(dateOfBirth);
  const reference = parseDateOnly(referenceDate);
  if (!dob || !reference) return null;

  const totalDays = Math.floor((utcTime(reference) - utcTime(dob)) / DAY_MS);
  if (totalDays < 0) return null;

  let totalMonths =
    (reference.year - dob.year) * 12 + (reference.month - dob.month);
  let anniversary = addMonths(dob, totalMonths);
  if (utcTime(anniversary) > utcTime(reference)) {
    totalMonths -= 1;
    anniversary = addMonths(dob, totalMonths);
  }

  const days = Math.max(
    0,
    Math.floor((utcTime(reference) - utcTime(anniversary)) / DAY_MS),
  );

  return {
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
    days,
    totalMonths,
    totalDays,
  };
}

export function formatAge(dateOfBirth, referenceDate) {
  const age = calculateAge(dateOfBirth, referenceDate);
  if (!age) return AGE_UNAVAILABLE;

  if (age.years >= 5) return plural(age.years, "year");

  if (age.years >= 1) {
    return age.months > 0
      ? `${plural(age.years, "year")}, ${plural(age.months, "month")}`
      : plural(age.years, "year");
  }

  if (age.totalMonths >= 1) {
    return age.days > 0
      ? `${plural(age.months, "month")}, ${plural(age.days, "day")}`
      : plural(age.months, "month");
  }

  return plural(age.totalDays, "day");
}

function daysInMonth(year, month) {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month, 0);
  return date.getUTCDate();
}

function addMonths(parts, months) {
  const total = parts.year * 12 + (parts.month - 1) + months;
  const year = Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12 + 1;
  const day = Math.min(parts.day, daysInMonth(year, month));
  return { year, month, day };
}

function utcTime(parts) {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(parts.year, parts.month - 1, parts.day);
  return date.getTime();
}

function plural(count, unit) {
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}
