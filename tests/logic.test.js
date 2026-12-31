import test from "node:test";
import assert from "node:assert/strict";

import {
  alertState,
  buildTodaySeries,
  calendarDayOffset,
  capacityTone,
  clamp,
  consumptionDelta,
  consumptionScale,
  dayKeyOf,
  dayStartOf,
  displayUnit,
  equipmentRechargeChip,
  historySeries,
  integrationAlerts,
  isAvailable,
  isOn,
  nextDayStartOf,
  niceScale,
  normalizeText,
  precisionFromStep,
  rechargeInfo,
  saltTone,
  statusInfo,
  toNumber,
  valueAtTime,
  valveInfo,
  volumeDigits,
} from "../src/logic.js";
import { INTEGRATION_ALERTS } from "../src/entities.js";

test("normalizeText lowercases, trims and strips accents", () => {
  assert.equal(normalizeText("  Recharging "), "recharging");
  assert.equal(normalizeText("Regeneración"), "regeneracion");
  assert.equal(normalizeText("Brine slow rinse"), "brine_slow_rinse");
  assert.equal(normalizeText("Brine-Slow-Rinse"), "brine_slow_rinse");
  assert.equal(normalizeText(null), "");
  assert.equal(normalizeText(undefined), "");
});

test("toNumber parses numbers and decimal commas, rejects junk", () => {
  assert.equal(toNumber(180), 180);
  assert.equal(toNumber("180"), 180);
  assert.equal(toNumber(" 12,5 "), 12.5);
  assert.equal(toNumber("0"), 0);
  assert.equal(toNumber("-3.25"), -3.25);
  assert.equal(toNumber(""), null);
  assert.equal(toNumber("   "), null);
  assert.equal(toNumber(true), null);
  assert.equal(toNumber(false), null);
  assert.equal(toNumber(null), null);
  assert.equal(toNumber(undefined), null);
  assert.equal(toNumber("unknown"), null);
  assert.equal(toNumber("unavailable"), null);
  assert.equal(toNumber("12 L"), null);
  assert.equal(toNumber(Infinity), null);
  assert.equal(toNumber(NaN), null);
});

test("clamp keeps values inside the range", () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-3, 0, 10), 0);
  assert.equal(clamp(120, 0, 100), 100);
});

test("precisionFromStep derives the number of decimals", () => {
  assert.equal(precisionFromStep(1), 0);
  assert.equal(precisionFromStep(10), 0);
  assert.equal(precisionFromStep(0.1), 1);
  assert.equal(precisionFromStep(0.01), 2);
  assert.equal(precisionFromStep("0.5"), 1);
  assert.equal(precisionFromStep(0), 0);
  assert.equal(precisionFromStep(-1), 0);
  assert.equal(precisionFromStep(undefined), 0);
  assert.equal(precisionFromStep("nope"), 0);
});

test("displayUnit normalises long units and falls back when empty", () => {
  assert.equal(displayUnit("litros"), "L");
  assert.equal(displayUnit("L"), "L");
  assert.equal(displayUnit("galones"), "L");
  assert.equal(displayUnit("días"), "d");
  assert.equal(displayUnit("d"), "d");
  assert.equal(displayUnit("minutos"), "min");
  assert.equal(displayUnit("segundos"), "s");
  assert.equal(displayUnit("Porcentaje"), "%");
  assert.equal(displayUnit("W"), "W");
  assert.equal(displayUnit("kWh"), "kWh");
  assert.equal(displayUnit("m3"), "m³");
  assert.equal(displayUnit("m³"), "m³");
  assert.equal(displayUnit("metros cúbicos"), "m³");
  assert.equal(displayUnit("", "L"), "L");
  assert.equal(displayUnit(undefined, "d"), "d");
  assert.equal(displayUnit("  ", "%"), "%");
});

test("volumeDigits picks readable decimals for litres and cubic metres", () => {
  assert.equal(volumeDigits("L", 443), 0);
  assert.equal(volumeDigits("L", 136.27), 0);
  assert.equal(volumeDigits("L", 100), 0);
  assert.equal(volumeDigits("L", 99.4), 1);
  assert.equal(volumeDigits("L", 0), 0);
  assert.equal(volumeDigits("m3", 4.948), 2);
  assert.equal(volumeDigits("m³", 58.549), 2);
  assert.equal(volumeDigits("m³", 0.342), 3);
  assert.equal(volumeDigits("m³", 1), 2);
  assert.equal(volumeDigits("gal", 9.5), 2);
  assert.equal(volumeDigits("gal", 42), 1);
  assert.equal(volumeDigits("gal", 120), 0);
  assert.equal(volumeDigits(undefined, 7), 2);
  assert.equal(volumeDigits("L", null), 0);
});

test("isAvailable and isOn behave as expected", () => {
  assert.equal(isAvailable({ state: "on" }), true);
  assert.equal(isAvailable({ state: "0" }), true);
  assert.equal(isAvailable({ state: "unavailable" }), false);
  assert.equal(isAvailable({ state: "Unavailable" }), false);
  assert.equal(isAvailable({ state: "unknown" }), false);
  assert.equal(isAvailable({ state: "None" }), true);
  assert.equal(isAvailable({ state: "" }), false);
  assert.equal(isAvailable(null), false);
  assert.equal(isOn({ state: "on" }), true);
  assert.equal(isOn({ state: "ON" }), true);
  assert.equal(isOn({ state: "off" }), false);
  assert.equal(isOn({ state: "unavailable" }), false);
  assert.equal(isOn(undefined), false);
});

test("statusInfo maps Ecowater states and regeneration to status + tone", () => {
  assert.deepEqual(statusInfo({ estado: { state: "online" } }), {
    status: "online",
    tone: "green",
    labelKey: "status_online",
  });
  assert.deepEqual(statusInfo({ estado: { state: "offline" } }), {
    status: "offline",
    tone: "red",
    labelKey: "status_offline",
  });
  assert.equal(statusInfo({ estado: { state: "online" }, estadoRecarga: { state: "Recharging" } }).status, "recharging");
  assert.equal(statusInfo({ estado: { state: "online" }, estadoRecarga: { state: "recharging" } }).tone, "cyan");
  for (const valve of ["fill", "brine_slow_rinse", "backwash", "fast_rinse"]) {
    assert.equal(statusInfo({ estado: { state: "online" }, valvula: { state: valve } }).status, "recharging", valve);
  }
  assert.equal(statusInfo({ estado: { state: "online" }, valvula: { state: "service" } }).status, "online");
  assert.equal(statusInfo({ estado: { state: "online" }, estadoRecarga: { state: "Scheduled" } }).status, "online");
  assert.equal(statusInfo({ estado: { state: "unavailable" } }).status, "unknown");
  assert.equal(statusInfo({ estado: { state: "weird" } }).status, "unknown");
  assert.equal(statusInfo().status, "unknown");
  assert.equal(statusInfo().tone, "grey");
});

test("saltTone and capacityTone follow the thresholds", () => {
  assert.equal(saltTone(65), "green");
  assert.equal(saltTone(40), "green");
  assert.equal(saltTone(39), "amber");
  assert.equal(saltTone(20), "amber");
  assert.equal(saltTone(19), "red");
  assert.equal(saltTone(0), "red");
  assert.equal(saltTone(null), "grey");

  assert.equal(capacityTone(100), "green");
  assert.equal(capacityTone(40), "green");
  assert.equal(capacityTone(20), "amber");
  assert.equal(capacityTone(5), "red");
  assert.equal(capacityTone(undefined), "grey");
});

test("rechargeInfo translates the integration enum", () => {
  assert.deepEqual(rechargeInfo({ state: "None" }), { labelKey: "recharge_none", tone: "grey" });
  assert.deepEqual(rechargeInfo({ state: "Scheduled" }), { labelKey: "recharge_scheduled", tone: "blue" });
  assert.deepEqual(rechargeInfo({ state: "Recharging" }), { labelKey: "recharge_recharging", tone: "cyan" });
  assert.deepEqual(rechargeInfo({ state: "unavailable" }), { labelKey: "recharge_unknown", tone: "grey" });
  assert.deepEqual(rechargeInfo({ state: "whatever" }), { labelKey: "recharge_unknown", tone: "grey" });
});

test("equipmentRechargeChip shows next recharge, regenerating or scheduled only", () => {
  const none = rechargeInfo({ state: "None" });
  const online = { status: "online", tone: "green" };
  assert.deepEqual(
    equipmentRechargeChip({
      recharge: none,
      status: online,
      nextWhen: "14 ene",
      nextTone: "blue",
    }),
    {
      tone: "blue",
      icon: "mdi:refresh",
      labelKey: "equipment_summary_next",
      vars: { when: "14 ene" },
    },
  );
  // "None" without a next date is hidden.
  assert.equal(equipmentRechargeChip({ recharge: none, status: online }), null);
  // Imminent next recharge uses the amber tone.
  assert.equal(
    equipmentRechargeChip({
      recharge: none,
      status: online,
      nextWhen: "Hoy",
      nextTone: "amber",
    }).tone,
    "amber",
  );
  const scheduled = rechargeInfo({ state: "Scheduled" });
  assert.deepEqual(equipmentRechargeChip({ recharge: scheduled, status: online }), {
    tone: "blue",
    icon: "mdi:refresh",
    labelKey: "recharge_scheduled",
    vars: {},
  });
  // While recharging the chip shows Regenerating even if the enum is still None.
  assert.deepEqual(
    equipmentRechargeChip({
      recharge: none,
      status: { status: "recharging", tone: "cyan" },
      nextWhen: "28 ene",
    }),
    {
      tone: "cyan",
      icon: "mdi:refresh",
      labelKey: "status_recharging",
      vars: {},
    },
  );
  assert.equal(equipmentRechargeChip({ status: online }), null);
});

test("valveInfo translates every valve position", () => {
  const cases = [
    ["service", "valve_service", "green"],
    ["fill", "valve_fill", "cyan"],
    ["brine_slow_rinse", "valve_brine_slow_rinse", "blue"],
    ["backwash", "valve_backwash", "amber"],
    ["fast_rinse", "valve_fast_rinse", "cyan"],
  ];
  for (const [state, labelKey, tone] of cases) {
    assert.deepEqual(valveInfo({ state }), { labelKey, tone });
  }
  assert.equal(valveInfo({ state: "unavailable" }).labelKey, "valve_unknown");
  assert.equal(valveInfo({ state: "extra" }).labelKey, "valve_unknown");
});

test("alertState covers paused, unknown, triggered and armed", () => {
  assert.equal(alertState({ enabled: false, threshold: 250, current: 900, mode: "above" }), "paused");
  assert.equal(alertState({ enabled: true, threshold: null, current: 100, mode: "above" }), "unknown");
  assert.equal(alertState({ enabled: true, threshold: 250, current: null, mode: "above" }), "unknown");
  assert.equal(alertState({ enabled: true, threshold: 250, current: 250, mode: "above" }), "armed");
  assert.equal(alertState({ enabled: true, threshold: 250, current: 251, mode: "above" }), "triggered");
  assert.equal(alertState({ enabled: true, threshold: 20, current: 20, mode: "below" }), "armed");
  assert.equal(alertState({ enabled: true, threshold: 20, current: 19, mode: "below" }), "triggered");
});

test("consumptionDelta computes direction and percentage over the average", () => {
  assert.deepEqual(consumptionDelta(160, 160), { pct: 0, direction: "equal" });
  assert.deepEqual(consumptionDelta(200, 160), { pct: 25, direction: "above" });
  assert.deepEqual(consumptionDelta(120, 160), { pct: 25, direction: "below" });
  assert.equal(consumptionDelta(120, 0), null);
  assert.equal(consumptionDelta(null, 160), null);
  assert.equal(consumptionDelta(120, null), null);
});

test("consumptionScale positions today, average and thresholds on the bar", () => {
  assert.equal(consumptionScale({ today: null, average: 100 }), null);
  const scale = consumptionScale({
    today: 180,
    average: 160,
    thresholds: [
      { key: "a", value: 250, tone: "amber" },
      { key: "b", value: 500, tone: "red" },
    ],
  });
  assert.ok(scale.max > 500);
  assert.ok(scale.todayPct > scale.avgPct && scale.avgPct > 0);
  assert.equal(scale.markers.length, 2);
  assert.ok(scale.markers[0].pct < scale.markers[1].pct);
  assert.equal(scale.markers[0].tone, "amber");

  // Thresholds far above the current usage still fit inside the bar.
  const clamped = consumptionScale({ today: 10, average: 10, thresholds: [{ key: "a", value: 5000, tone: "red" }] });
  assert.equal(clamped.markers[0].pct, (5000 / clamped.max) * 100);
  assert.ok(clamped.todayPct < 1);
});

test("day helpers use local midnight", () => {
  const noon = new Date(2026, 11, 30, 12, 30, 15).getTime();
  const start = dayStartOf(noon);
  const startDate = new Date(start);
  assert.equal(startDate.getHours(), 0);
  assert.equal(startDate.getMinutes(), 0);
  assert.equal(startDate.getSeconds(), 0);
  assert.equal(startDate.getDate(), 30);
  assert.equal(dayKeyOf(noon), "2026-12-30");
  const next = new Date(nextDayStartOf(noon));
  assert.equal(next.getDate(), 31);
  assert.equal(next.getHours(), 0);
  assert.ok(next.getTime() - start > 23 * 3600 * 1000);
});

test("calendarDayOffset compares local calendar days", () => {
  const now = new Date(2026, 11, 31, 14, 0, 0);
  assert.equal(calendarDayOffset(new Date(2026, 11, 31, 2, 0, 0), now), 0);
  assert.equal(calendarDayOffset(new Date(2027, 0, 1, 2, 0, 0), now), 1);
  assert.equal(calendarDayOffset(new Date(2027, 0, 14, 2, 0, 0), now), 14);
  assert.equal(calendarDayOffset(new Date(2026, 11, 30, 23, 59, 0), now), -1);
  assert.equal(calendarDayOffset("invalid", now), null);
  assert.equal(calendarDayOffset(now, "invalid"), null);
});

test("historySeries parses minimal and full history responses", () => {
  const minimal = {
    "sensor.agua_diaria": [
      { s: "0", lu: 1000 },
      { s: "12.5", lu: 1000.5 },
      { s: "unavailable", lu: 1001 },
      { s: "-3", lu: 1002 },
      { state: "20", last_updated: "1970-01-01T00:16:50.000Z" },
    ],
  };
  assert.deepEqual(historySeries(minimal, "sensor.agua_diaria"), [
    { t: 1000000, v: 0 },
    { t: 1000500, v: 12.5 },
    { t: 1002000, v: 0 },
    { t: 1010000, v: 20 },
  ]);
  // Array shapes and missing entities.
  assert.deepEqual(historySeries([{ s: "5", lu: 2 }], "x"), [{ t: 2000, v: 5 }]);
  assert.deepEqual(historySeries([[{ s: "5", lu: 2 }]], "x"), [{ t: 2000, v: 5 }]);
  assert.deepEqual(historySeries({ x: [{ s: "7", lu: 1700000000000 }] }, "x"), [{ t: 1700000000000, v: 7 }]);
  assert.deepEqual(historySeries({}, "missing"), []);
  assert.deepEqual(historySeries(null, "x"), []);
  assert.deepEqual(historySeries({ x: "nope" }, "x"), []);
});

test("buildTodaySeries keeps today's segment, handles resets, live tail and midnight anchor", () => {
  const dayStart = new Date(2026, 11, 30, 0, 0, 0).getTime();
  const hour = 3600000;
  const now = dayStart + 10 * hour;

  // Plain day: anchored at midnight and extended to now with the live value.
  const points = [
    { t: dayStart - hour, v: 999 }, // yesterday, ignored
    { t: dayStart, v: 0 },
    { t: dayStart + 4 * hour, v: 40 },
    { t: dayStart + 8 * hour, v: 90 },
  ];
  const series = buildTodaySeries(points, { now, live: 100, dayStart });
  assert.deepEqual(series.points, [
    { t: dayStart, v: 0 },
    { t: dayStart + 4 * hour, v: 40 },
    { t: dayStart + 8 * hour, v: 90 },
    { t: now, v: 100 },
  ]);
  assert.equal(series.total, 100);

  // Sensor that resets after midnight: stale samples are dropped and the curve starts at the reset.
  const lateReset = [
    { t: dayStart + 2 * 60000, v: 150 },
    { t: dayStart + 6 * 60000, v: 0 },
    { t: dayStart + 2 * hour, v: 20 },
  ];
  const resetSeries = buildTodaySeries(lateReset, { now, live: 20, dayStart });
  assert.equal(resetSeries.points[0].t, dayStart);
  assert.equal(resetSeries.points[0].v, 0);
  assert.ok(resetSeries.points.every((p) => p.v <= 20));
  assert.equal(resetSeries.total, 20);

  // Without live the last sample is held flat until now.
  const held = buildTodaySeries([{ t: dayStart + hour, v: 10 }], { now, live: null, dayStart });
  assert.deepEqual(held.points, [
    { t: dayStart, v: 10 },
    { t: dayStart + hour, v: 10 },
    { t: now, v: 10 },
  ]);

  // Live below the stored history (mid-day manual reset) starts a fresh flat segment at now.
  const midReset = buildTodaySeries(
    [
      { t: dayStart, v: 0 },
      { t: dayStart + 5 * hour, v: 80 },
    ],
    { now, live: 3, dayStart },
  );
  assert.deepEqual(midReset.points, [
    { t: dayStart, v: 3 },
    { t: now, v: 3 },
  ]);

  // No history today -> null (the section shows the empty state).
  assert.equal(buildTodaySeries([], { now, live: 50, dayStart }), null);
  assert.equal(buildTodaySeries([{ t: dayStart - hour, v: 80 }], { now, live: 50, dayStart }), null);
  assert.equal(buildTodaySeries(null, { now, live: 50, dayStart }), null);
});

test("niceScale returns three readable ticks covering the value", () => {
  assert.deepEqual(niceScale(180), { max: 200, step: 100, ticks: [0, 100, 200] });
  assert.deepEqual(niceScale(560), { max: 600, step: 300, ticks: [0, 300, 600] });
  assert.deepEqual(niceScale(30), { max: 40, step: 20, ticks: [0, 20, 40] });
  assert.deepEqual(niceScale(0.8), { max: 0.8, step: 0.4, ticks: [0, 0.4, 0.8] });
  for (const value of [0.8, 1, 3, 7, 12, 99, 128.7, 250, 999, 5000]) {
    const scale = niceScale(value);
    assert.ok(scale.max >= value, `max >= ${value}`);
    assert.equal(scale.ticks.length, 3);
    assert.equal(scale.ticks[2], scale.max);
  }
  assert.equal(niceScale(0).max, 1);
  assert.equal(niceScale(null).max, 1);
});

test("valueAtTime returns the last step value at or before a timestamp", () => {
  const points = [
    { t: 0, v: 0 },
    { t: 10, v: 5 },
    { t: 20, v: 9 },
  ];
  assert.equal(valueAtTime(points, -5), 0);
  assert.equal(valueAtTime(points, 0), 0);
  assert.equal(valueAtTime(points, 9), 0);
  assert.equal(valueAtTime(points, 10), 5);
  assert.equal(valueAtTime(points, 19.9), 5);
  assert.equal(valueAtTime(points, 25), 9);
  assert.equal(valueAtTime([], 10), null);
  assert.equal(valueAtTime(null, 10), null);
});

test("integrationAlerts splits active alerts into errors and warnings", () => {
  const state = (value) => ({ state: value });
  const states = {
    aviso_error: state("off"),
    aviso_sal_baja: state("on"),
    aviso_agotamiento: state("on"),
    aviso_consumo: state("off"),
    aviso_flujo: state("unavailable"),
    aviso_mantenimiento: state("on"),
  };
  const summary = integrationAlerts(states, INTEGRATION_ALERTS);
  assert.deepEqual(summary.errors, []);
  assert.deepEqual(summary.warnings.map((def) => def.key), ["aviso_sal_baja", "aviso_agotamiento", "aviso_mantenimiento"]);

  const withError = integrationAlerts({ ...states, aviso_error: state("on") }, INTEGRATION_ALERTS);
  assert.deepEqual(withError.errors.map((def) => def.key), ["aviso_error"]);
});
