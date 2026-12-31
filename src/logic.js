import { CAPACITY_OK, CAPACITY_WARN, SALT_OK, SALT_WARN } from "./constants.js";

// "None" is a valid state for the recharge status enum, so it is not treated as unavailable.
const UNAVAILABLE_STATES = new Set(["unknown", "unavailable", ""]);

/** True when a state object holds a usable value. */
export function isAvailable(stateObj) {
  if (!stateObj) return false;
  const state = String(stateObj.state ?? "").trim().toLowerCase();
  return !UNAVAILABLE_STATES.has(state);
}

/** True when a binary/switch entity is on. */
export function isOn(stateObj) {
  return isAvailable(stateObj) && String(stateObj.state).trim().toLowerCase() === "on";
}

/** Parse a numeric value (accepts decimal comma). Returns null when not numeric. */
export function toNumber(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (value === null || value === undefined) return null;
  const text = String(value).trim().replace(",", ".");
  if (!text || !/^[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?$/.test(text)) return null;
  const num = Number(text);
  return Number.isFinite(num) ? num : null;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** Lowercase, strip diacritics and collapse separators. */
export function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_");
}

/** Number of decimals implied by a step (e.g. 0.1 -> 1, 5 -> 0). */
export function precisionFromStep(step) {
  const value = toNumber(step);
  if (value === null || value <= 0) return 0;
  const text = String(value);
  if (text.includes("e-")) return Number(text.split("e-")[1]);
  const dot = text.indexOf(".");
  return dot === -1 ? 0 : Math.min(4, text.length - dot - 1);
}

/** Short display unit: normalises long Spanish units and falls back when empty. */
export function displayUnit(unit, fallback = "") {
  const raw = typeof unit === "string" ? unit.trim() : "";
  if (!raw) return fallback;
  const key = normalizeText(raw);
  if (["litros", "litro", "l", "gal", "galon", "galones"].includes(key)) return "L";
  if (["m3", "m³", "metros_cubicos", "metro_cubico", "cubic_meters", "cubic_meter"].includes(key)) return "m³";
  if (["dias", "dia", "d", "day", "days"].includes(key)) return "d";
  if (["minutos", "minuto", "min"].includes(key)) return "min";
  if (["segundos", "segundo", "s", "sec"].includes(key)) return "s";
  if (["porcentaje", "%"].includes(key)) return "%";
  return raw;
}

/**
 * Decimals for a volume summary tile: litres lose decimals from 100 L up,
 * cubic metres keep 2 decimals (3 below 1 m³), other units adapt to magnitude.
 */
export function volumeDigits(unit, value) {
  const amount = Math.abs(typeof value === "number" && Number.isFinite(value) ? value : 0);
  const key = normalizeText(unit);
  if (key === "m3" || key === "m³") return amount >= 1 ? 2 : 3;
  if (key === "l") return amount >= 100 || amount === 0 ? 0 : 1;
  return amount >= 100 ? 0 : amount >= 10 ? 1 : 2;
}

/** Header status derived from `estado`, recharge status and valve position. */
export function statusInfo({ estado, estadoRecarga, valvula } = {}) {
  if (!isAvailable(estado)) {
    return { status: "unknown", tone: "grey", labelKey: "status_unknown" };
  }
  const status = normalizeText(estado.state);
  const recharge = normalizeText(estadoRecarga?.state);
  const valve = normalizeText(valvula?.state);
  const recharging =
    ["recharging", "regenerating", "regenerando"].includes(recharge) ||
    ["fill", "brine_slow_rinse", "backwash", "fast_rinse"].includes(valve);
  if (status === "offline") {
    return { status: "offline", tone: "red", labelKey: "status_offline" };
  }
  if (recharging) {
    return { status: "recharging", tone: "cyan", labelKey: "status_recharging" };
  }
  if (status === "online") {
    return { status: "online", tone: "green", labelKey: "status_online" };
  }
  return { status: "unknown", tone: "grey", labelKey: "status_unknown" };
}

/** Tone for the salt gauge based on the level percentage. */
export function saltTone(level) {
  if (level === null || level === undefined) return "grey";
  if (level >= SALT_OK) return "green";
  if (level >= SALT_WARN) return "amber";
  return "red";
}

/** Tone for the remaining softening capacity percentage. */
export function capacityTone(percent) {
  if (percent === null || percent === undefined) return "grey";
  if (percent >= CAPACITY_OK) return "green";
  if (percent >= CAPACITY_WARN) return "amber";
  return "red";
}

/** Translate the recharge status enum. */
export function rechargeInfo(stateObj) {
  if (!isAvailable(stateObj)) return { labelKey: "recharge_unknown", tone: "grey" };
  const value = normalizeText(stateObj.state);
  if (["none", "ninguna", "no", "idle"].includes(value)) {
    return { labelKey: "recharge_none", tone: "grey" };
  }
  if (["scheduled", "programada"].includes(value)) {
    return { labelKey: "recharge_scheduled", tone: "blue" };
  }
  if (["recharging", "regenerating", "regenerando"].includes(value)) {
    return { labelKey: "recharge_recharging", tone: "cyan" };
  }
  return { labelKey: "recharge_unknown", tone: "grey" };
}

/**
 * Recharge chip of the collapsed Device section (next to the valve chip).
 * Shows "Regenerating" while running, the next recharge date otherwise, and
 * "Scheduled" only when the device reports that state without a next date.
 * The empty "None" state is hidden.
 */
export function equipmentRechargeChip({
  recharge,
  status,
  nextWhen,
  nextTone = "blue",
} = {}) {
  if (status?.status === "recharging") {
    return {
      tone: status.tone || "cyan",
      icon: "mdi:refresh",
      labelKey: "status_recharging",
      vars: {},
    };
  }
  if (nextWhen) {
    return {
      tone: nextTone,
      icon: "mdi:refresh",
      labelKey: "equipment_summary_next",
      vars: { when: nextWhen },
    };
  }
  if (recharge?.labelKey === "recharge_scheduled") {
    return {
      tone: recharge.tone || "blue",
      icon: "mdi:refresh",
      labelKey: "recharge_scheduled",
      vars: {},
    };
  }
  return null;
}

/** Translate the valve position enum. */
export function valveInfo(stateObj) {
  if (!isAvailable(stateObj)) return { labelKey: "valve_unknown", tone: "grey" };
  const value = normalizeText(stateObj.state);
  if (value === "service") return { labelKey: "valve_service", tone: "green" };
  if (value === "fill") return { labelKey: "valve_fill", tone: "cyan" };
  if (value === "brine_slow_rinse") return { labelKey: "valve_brine_slow_rinse", tone: "blue" };
  if (value === "backwash") return { labelKey: "valve_backwash", tone: "amber" };
  if (value === "fast_rinse") return { labelKey: "valve_fast_rinse", tone: "cyan" };
  return { labelKey: "valve_unknown", tone: "grey" };
}

/**
 * State of a configured threshold alert.
 * Returns "paused" | "unknown" | "triggered" | "armed".
 */
export function alertState({ enabled, threshold, current, mode }) {
  if (!enabled) return "paused";
  if (threshold === null || threshold === undefined || current === null || current === undefined) {
    return "unknown";
  }
  const triggered = mode === "below" ? current < threshold : current > threshold;
  return triggered ? "triggered" : "armed";
}

/** Percentage difference of today's consumption vs the daily average. */
export function consumptionDelta(today, average) {
  if (today === null || today === undefined || average === null || average === undefined) return null;
  if (average <= 0) return null;
  const ratio = (today - average) / average;
  const pct = Math.round(Math.abs(ratio) * 100);
  if (pct === 0) return { pct: 0, direction: "equal" };
  return { pct, direction: ratio > 0 ? "above" : "below" };
}

/**
 * Geometry for the "today vs average" bar, including the enabled alert
 * thresholds as markers. Values are clamped to the bar width.
 */
export function consumptionScale({ today, average, thresholds = [] }) {
  const values = [today, average, ...thresholds.map((item) => item.value)].filter(
    (value) => typeof value === "number" && Number.isFinite(value) && value >= 0,
  );
  if (today === null || today === undefined || average === null || average === undefined) return null;
  const peak = Math.max(...values, 1);
  const max = peak * 1.12;
  const pct = (value) => clamp((value / max) * 100, 0, 100);
  return {
    max,
    todayPct: pct(today),
    avgPct: pct(average),
    markers: thresholds
      .filter((item) => typeof item.value === "number" && Number.isFinite(item.value))
      .map((item) => ({ key: item.key, label: item.label, tone: item.tone, pct: pct(item.value) })),
  };
}

/** Local midnight (ms) of the day containing `now`. */
export function dayStartOf(now = Date.now()) {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** Local midnight (ms) right after the day containing `now` (DST-safe). */
export function nextDayStartOf(now = Date.now()) {
  const date = new Date(dayStartOf(now));
  date.setDate(date.getDate() + 1);
  return date.getTime();
}

/** Local calendar days between `value` and `now` (negative when in the past). */
export function calendarDayOffset(value, now = Date.now()) {
  const date = value instanceof Date ? value : new Date(value);
  const reference = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(date.getTime()) || Number.isNaN(reference.getTime())) return null;
  const dayNumber = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((dayNumber(date) - dayNumber(reference)) / 86400000);
}

/** Local calendar day key (YYYY-MM-DD) of `now`. */
export function dayKeyOf(now = Date.now()) {
  const date = new Date(now);
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Convert a history/history_during_period response into sorted numeric points
 * `{ t, v }` (ms timestamp, non-negative value). Accepts minimal responses
 * (`{ s, lu }`) as well as full state objects (`{ state, last_updated }`).
 */
export function historySeries(result, entityId) {
  if (!result) return [];
  let raw = null;
  if (Array.isArray(result)) {
    raw = Array.isArray(result[0]) ? result[0] : result;
  } else if (typeof result === "object") {
    raw = result[entityId] ?? null;
  }
  if (!Array.isArray(raw)) return [];
  const points = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const value = toNumber(item.s ?? item.state);
    const stamp = item.lu ?? item.lc ?? item.last_updated ?? item.last_changed;
    let t = null;
    // HA minimal responses use seconds (float); accept milliseconds too.
    if (typeof stamp === "number") t = stamp > 1e11 ? stamp : stamp * 1000;
    else if (typeof stamp === "string") t = Date.parse(stamp);
    if (value === null || t === null || !Number.isFinite(t)) continue;
    points.push({ t, v: Math.max(0, value) });
  }
  points.sort((a, b) => a.t - b.t);
  return points;
}

/**
 * Today's cumulative series for the evolution chart. Drops samples left over
 * from yesterday when a daily sensor resets after midnight, appends the live
 * value up to `now` and anchors the curve at `dayStart`.
 * Returns `{ points, total, start, end }` or null when there is no history today.
 */
export function buildTodaySeries(points, { now = Date.now(), live = null, dayStart = dayStartOf(now) } = {}) {
  const end = Math.max(now, dayStart);
  const today = [];
  for (const point of points || []) {
    if (!point || !Number.isFinite(point.t) || !Number.isFinite(point.v)) continue;
    if (point.t < dayStart || point.t > end) continue;
    today.push({ t: point.t, v: Math.max(0, point.v) });
  }
  today.sort((a, b) => a.t - b.t);

  // Keep only the latest segment: a drop means the daily sensor reset.
  let startIndex = 0;
  for (let i = 1; i < today.length; i += 1) {
    if (today[i].v < today[i - 1].v - 1e-9) startIndex = i;
  }
  let segment = today.slice(startIndex);
  if (!segment.length) return null;

  if (typeof live === "number" && Number.isFinite(live)) {
    const liveValue = Math.max(0, live);
    const lastValue = segment[segment.length - 1].v;
    // Live below the history (mid-day reset) starts a fresh segment at `now`.
    if (liveValue < lastValue - 1e-9) segment = [];
    const last = segment[segment.length - 1];
    if (last && last.t >= end) last.v = Math.max(last.v, liveValue);
    else segment.push({ t: end, v: liveValue });
  }

  const first = segment[0];
  if (first.t > dayStart) segment.unshift({ t: dayStart, v: first.v });
  const last = segment[segment.length - 1];
  if (last.t < end) segment.push({ t: end, v: last.v });
  return { points: segment, total: segment[segment.length - 1].v, start: dayStart, end };
}

/** Y-axis scale with three ticks (0, step, 2 * step) covering `maxValue`. */
export function niceScale(maxValue) {
  const value = typeof maxValue === "number" && Number.isFinite(maxValue) && maxValue > 0 ? maxValue : 1;
  const rough = value / 2;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rough)));
  const normalized = Math.round((rough / magnitude) * 1e6) / 1e6;
  const multiplier =
    normalized <= 1
      ? 1
      : normalized <= 2
        ? 2
        : normalized <= 2.5
          ? 2.5
          : normalized <= 3
            ? 3
            : normalized <= 4
              ? 4
              : normalized <= 5
                ? 5
                : normalized <= 6
                  ? 6
                  : normalized <= 8
                    ? 8
                    : 10;
  const step = multiplier * magnitude;
  const max = step * 2;
  return { max, step, ticks: [0, step, max] };
}

/** Value of a sorted step series at `time` (last point at or before it). */
export function valueAtTime(points, time) {
  if (!Array.isArray(points) || points.length === 0) return null;
  let value = points[0].v;
  for (const point of points) {
    if (point.t <= time) value = point.v;
    else break;
  }
  return value;
}

/** Split active integration binary alerts into errors and warnings. */
export function integrationAlerts(statesByKey, defs) {
  const errors = [];
  const warnings = [];
  for (const def of defs) {
    if (!isOn(statesByKey[def.key])) continue;
    if (def.severity === "error") errors.push(def);
    else warnings.push(def);
  }
  return { errors, warnings };
}
