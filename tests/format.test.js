import test from "node:test";
import assert from "node:assert/strict";

import {
  formatDate,
  formatDateTime,
  formatDayMonth,
  formatNumber,
  formatRelativeTime,
  formatTime,
  formatWithStep,
  localeTagFor,
  parseDate,
} from "../src/format.js";

test("localeTagFor follows HA locale unless language is overridden", () => {
  assert.equal(localeTagFor("es", "es-ES", undefined), "es-ES");
  assert.equal(localeTagFor("es", "en-GB", "auto"), "en-GB");
  assert.equal(localeTagFor("es", "en-GB", "es"), "es-ES");
  assert.equal(localeTagFor("ca", undefined, undefined), "ca-ES");
  assert.equal(localeTagFor("en", "fr-FR", "en"), "en-GB");
  assert.equal(localeTagFor("fr", null, null), "en-GB");
});

test("formatNumber uses the locale separators and renders a dash for missing values", () => {
  assert.equal(formatNumber(1234.5, "es-ES", 1), "1234,5");
  assert.equal(formatNumber(1234.5, "en-GB", 1), "1,234.5");
  assert.equal(formatNumber("180", "es-ES", 0), "180");
  assert.equal(formatNumber(null, "es-ES", 0), "—");
  assert.equal(formatNumber("unknown", "es-ES", 0), "—");
  assert.equal(formatNumber(0, "es-ES", 0), "0");
});

test("formatWithStep derives decimals from the step", () => {
  assert.equal(formatWithStep(7.25, "en-GB", 0.25), "7.25");
  assert.equal(formatWithStep(250, "es-ES", "1"), "250");
  assert.equal(formatWithStep(1.5, "en-GB", undefined, 2), "1.50");
  assert.equal(formatWithStep(null, "en-GB", 1), "—");
});

test("parseDate handles date-only strings as local dates and rejects junk", () => {
  const local = parseDate("2026-03-12");
  assert.ok(local);
  assert.equal(local.getFullYear(), 2026);
  assert.equal(local.getMonth(), 2);
  assert.equal(local.getDate(), 12);

  const stamp = parseDate("2026-03-12T10:30:00Z");
  assert.ok(stamp);
  assert.equal(stamp.toISOString(), "2026-03-12T10:30:00.000Z");

  assert.equal(parseDate("unknown"), null);
  assert.equal(parseDate("unavailable"), null);
  assert.equal(parseDate(""), null);
  assert.equal(parseDate(null), null);
  assert.equal(parseDate("not a date"), null);
  const now = new Date();
  assert.equal(parseDate(now), now);
});

test("formatDate, formatTime and formatDateTime format timestamps", () => {
  const date = parseDate("2026-03-12");
  const text = formatDate("2026-03-12", "es-ES");
  assert.match(text, /2026/);
  assert.match(text, /12/);
  assert.ok(formatDate("2026-03-12", "en-GB").includes("Mar"));
  assert.equal(formatDate("unknown", "es-ES"), "");
  const shortDate = formatDayMonth("2026-03-12", "es-ES");
  assert.match(shortDate, /12/);
  assert.doesNotMatch(shortDate, /2026/);
  assert.equal(formatDayMonth("unknown", "es-ES"), "");

  const iso = new Date(2026, 2, 12, 9, 5, 0).toISOString();
  assert.match(formatTime(iso, "es-ES"), /09:05|9:05/);
  const dt = formatDateTime(iso, "es-ES");
  assert.match(dt, /12/);
  assert.match(dt, /09:05|9:05/);
  assert.equal(formatDateTime("unknown", "es-ES"), "");
  assert.ok(date);
});

test("formatRelativeTime returns past and future relative times", () => {
  const now = new Date(2026, 2, 12, 12, 0, 0).getTime();
  const past = formatRelativeTime(new Date(now - 3 * 60000).toISOString(), "es-ES", now);
  const future = formatRelativeTime(new Date(now + 2 * 3600000).toISOString(), "en-GB", now);
  assert.match(past, /3/);
  assert.match(future, /2/);
  assert.equal(formatRelativeTime("unknown", "es-ES", now), "");
});
