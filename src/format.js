import { precisionFromStep, toNumber } from "./logic.js";

const LOCALE_BY_LANG = { es: "es-ES", en: "en-GB", ca: "ca-ES" };

/** BCP-47 locale used for numbers and dates. */
export function localeTagFor(lang, hassLocale, override) {
  if ((!override || override === "auto") && typeof hassLocale === "string" && hassLocale) {
    return hassLocale;
  }
  return LOCALE_BY_LANG[lang] || "en-GB";
}

/** Format a number with a fixed number of decimals. */
export function formatNumber(value, localeTag, digits = 0) {
  const num = toNumber(value);
  if (num === null) return "—";
  const min = Math.max(0, digits);
  const max = Math.max(min, digits);
  try {
    return new Intl.NumberFormat(localeTag, {
      minimumFractionDigits: min,
      maximumFractionDigits: max,
    }).format(num);
  } catch {
    const factor = 10 ** max;
    return String(Math.round(num * factor) / factor);
  }
}

/** Format a numeric value with decimals derived from a step. */
export function formatWithStep(value, localeTag, step, fallbackDigits = 0) {
  const num = toNumber(value);
  if (num === null) return "—";
  const stepNum = toNumber(step);
  const digits = stepNum !== null && stepNum > 0 ? precisionFromStep(stepNum) : fallbackDigits;
  return formatNumber(num, localeTag, digits);
}

/**
 * Parse a Home Assistant date (`YYYY-MM-DD`) or timestamp into a Date.
 * Date-only strings are parsed as local dates to avoid timezone shifts.
 */
export function parseDate(value) {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text || ["unknown", "unavailable", "none"].includes(text.toLowerCase())) return null;
  const dateOnly = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnly) {
    const date = new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Format a date as "12 mar 2026". */
export function formatDate(value, localeTag) {
  const date = parseDate(value);
  if (!date) return "";
  try {
    return new Intl.DateTimeFormat(localeTag, {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/** Format a date without the year as "12 mar". */
export function formatDayMonth(value, localeTag) {
  const date = parseDate(value);
  if (!date) return "";
  try {
    return new Intl.DateTimeFormat(localeTag, {
      day: "numeric",
      month: "short",
    }).format(date);
  } catch {
    return formatDate(value, localeTag);
  }
}

/** Format a timestamp as "12:45". */
export function formatTime(value, localeTag) {
  const date = parseDate(value);
  if (!date) return "";
  try {
    return new Intl.DateTimeFormat(localeTag, {
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  }
}

/** Format a timestamp as "12 mar · 12:45". */
export function formatDateTime(value, localeTag) {
  const date = parseDate(value);
  if (!date) return "";
  try {
    return new Intl.DateTimeFormat(localeTag, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return `${formatDate(value, localeTag)} ${formatTime(value, localeTag)}`.trim();
  }
}

/** Relative time such as "hace 3 min" / "in 5 min" using Intl (short style by default). */
export function formatRelativeTime(value, localeTag, now = Date.now(), style = "short") {
  const date = parseDate(value);
  if (!date) return "";
  const diffSeconds = Math.round((date.getTime() - now) / 1000);
  const abs = Math.abs(diffSeconds);
  let unit = "second";
  let amount = diffSeconds;
  if (abs >= 86400) {
    unit = "day";
    amount = Math.round(diffSeconds / 86400);
  } else if (abs >= 3600) {
    unit = "hour";
    amount = Math.round(diffSeconds / 3600);
  } else if (abs >= 60) {
    unit = "minute";
    amount = Math.round(diffSeconds / 60);
  }
  try {
    const rtf = new Intl.RelativeTimeFormat(localeTag, { numeric: "auto", style });
    return rtf.format(amount, unit);
  } catch {
    const prefix = diffSeconds < 0 ? "hace " : "en ";
    return `${prefix}${abs} ${unit}`;
  }
}
