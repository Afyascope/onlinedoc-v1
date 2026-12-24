export const KENYA_COUNTIES = Object.freeze([
  "Baringo",
  "Bomet",
  "Bungoma",
  "Busia",
  "Elgeyo-Marakwet",
  "Embu",
  "Garissa",
  "Homa Bay",
  "Isiolo",
  "Kajiado",
  "Kakamega",
  "Kericho",
  "Kiambu",
  "Kilifi",
  "Kirinyaga",
  "Kisii",
  "Kisumu",
  "Kitui",
  "Kwale",
  "Laikipia",
  "Lamu",
  "Machakos",
  "Makueni",
  "Mandera",
  "Marsabit",
  "Meru",
  "Migori",
  "Mombasa",
  "Murang'a",
  "Nairobi",
  "Nakuru",
  "Nandi",
  "Narok",
  "Nyamira",
  "Nyandarua",
  "Nyeri",
  "Samburu",
  "Siaya",
  "Taita-Taveta",
  "Tana River",
  "Tharaka-Nithi",
  "Trans Nzoia",
  "Turkana",
  "Uasin Gishu",
  "Vihiga",
  "Wajir",
  "West Pokot",
]);

export const PHONE_COUNTRIES = Object.freeze([
  { code: "KE", name: "Kenya", dialCode: "254" },
  { code: "UG", name: "Uganda", dialCode: "256" },
  { code: "TZ", name: "Tanzania", dialCode: "255" },
  { code: "RW", name: "Rwanda", dialCode: "250" },
  { code: "BI", name: "Burundi", dialCode: "257" },
  { code: "SS", name: "South Sudan", dialCode: "211" },
  { code: "ET", name: "Ethiopia", dialCode: "251" },
  { code: "SO", name: "Somalia", dialCode: "252" },
  { code: "NG", name: "Nigeria", dialCode: "234" },
  { code: "ZA", name: "South Africa", dialCode: "27" },
  { code: "GH", name: "Ghana", dialCode: "233" },
  { code: "EG", name: "Egypt", dialCode: "20" },
  { code: "AE", name: "United Arab Emirates", dialCode: "971" },
  { code: "GB", name: "United Kingdom", dialCode: "44" },
  { code: "US", name: "United States / Canada", dialCode: "1" },
  { code: "IN", name: "India", dialCode: "91" },
  { code: "DE", name: "Germany", dialCode: "49" },
  { code: "FR", name: "France", dialCode: "33" },
  { code: "NL", name: "Netherlands", dialCode: "31" },
  { code: "AU", name: "Australia", dialCode: "61" },
  { code: "CN", name: "China", dialCode: "86" },
]);

export const DEFAULT_PHONE_DIAL_CODE = "254";

export const GENDER_OPTIONS = Object.freeze([
  "Female",
  "Male",
  "Other",
  "Prefer not to say",
]);

const countyByLowerCase = new Map(KENYA_COUNTIES.map((county) => [county.toLowerCase(), county]));
const genderByLowerCase = new Map(GENDER_OPTIONS.map((gender) => [gender.toLowerCase(), gender]));
const dialCodes = PHONE_COUNTRIES.map((country) => country.dialCode).sort((a, b) => b.length - a.length);

export function normalizeCounty(value) {
  if (typeof value !== "string") return null;
  return countyByLowerCase.get(value.trim().toLowerCase()) ?? null;
}

export function normalizeGender(value) {
  if (typeof value !== "string") return null;
  return genderByLowerCase.get(value.trim().toLowerCase()) ?? null;
}

function digitsOnly(value) {
  return String(value ?? "").replace(/\D/g, "");
}

export function normalizePhoneNumber(countryDialCode, rawValue) {
  const selectedCode = digitsOnly(countryDialCode);
  if (!dialCodes.includes(selectedCode) || typeof rawValue !== "string") return null;

  const trimmed = rawValue.trim();
  if (!trimmed) return null;

  const isInternational = trimmed.startsWith("+") || trimmed.startsWith("00");
  let digits = digitsOnly(trimmed);
  if (!digits) return null;
  if (trimmed.startsWith("00")) digits = digits.slice(2);

  let dialCode = selectedCode;
  if (isInternational) {
    const matched = dialCodes.find((candidate) => digits.startsWith(candidate));
    if (!matched) return null;
    dialCode = matched;
    digits = digits.slice(matched.length);
  }

  if (dialCode === "254") {
    if (digits.startsWith("254")) digits = digits.slice(3);
    if (digits.startsWith("0")) digits = digits.slice(1);
    if (!/^[17]\d{8}$/.test(digits)) return null;
  } else {
    if (digits.startsWith("0")) digits = digits.slice(1);
    if (!/^\d{6,15}$/.test(digits)) return null;
  }

  const normalized = `+${dialCode}${digits}`;
  return normalized.length <= 16 ? normalized : null;
}

export function splitPhoneNumber(storedValue) {
  const digits = digitsOnly(storedValue);
  if (digits) {
    const matched = dialCodes.find((candidate) => digits.startsWith(candidate));
    if (matched) {
      return {
        dialCode: matched,
        nationalNumber: digits.slice(matched.length),
      };
    }
  }
  return { dialCode: DEFAULT_PHONE_DIAL_CODE, nationalNumber: "" };
}

export function validateDateOfBirth(value, now = new Date()) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return "Date of birth is required";
  }

  const [year, month, day] = value.trim().split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return "Enter a valid date of birth";
  }

  if (year < 1900) return "Enter a valid date of birth";

  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  if (parsed.getTime() > today) return "Date of birth cannot be in the future";

  return "";
}

export function formatPhoneNumber(storedValue) {
  const text = String(storedValue ?? "").trim();
  if (!text) return "";
  const { dialCode, nationalNumber } = splitPhoneNumber(text);
  if (!nationalNumber) return text;
  const grouped = nationalNumber.replace(/(\d{3})(?=\d)/g, "$1 ").trim();
  return `+${dialCode} ${grouped}`;
}

export function formatDateOfBirth(value) {
  if (typeof value !== "string") return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return "";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) return "";
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return "";
  }
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  return `${day} ${months[month - 1]} ${year}`;
}

export function todayDateString(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

export function isPatientProfileComplete(profile) {
  if (!profile) return false;
  return Boolean(
    normalizeCounty(profile.county) &&
    normalizeGender(profile.gender) &&
    normalizePhoneNumber(splitPhoneNumber(profile.phoneNumber).dialCode, profile.phoneNumber) &&
    !validateDateOfBirth(profile.dateOfBirth)
  );
}
