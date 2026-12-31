import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { pickLanguage, translate } from "../src/translations.js";

const read = (lang) =>
  JSON.parse(readFileSync(new URL(`../src/translations/${lang}.json`, import.meta.url), "utf8"));

const en = read("en");
const es = read("es");
const ca = read("ca");
const TRANSLATIONS = { en, es, ca };
const LANGUAGES = Object.keys(TRANSLATIONS);

test("all languages define exactly the same keys", () => {
  const english = Object.keys(en).sort();
  assert.deepEqual(Object.keys(es).sort(), english);
  assert.deepEqual(Object.keys(ca).sort(), english);
  for (const key of english) {
    for (const [lang, map] of Object.entries(TRANSLATIONS)) {
      assert.equal(typeof map[key], "string", `${lang}.${key}`);
      assert.ok(map[key].trim().length > 0, `${lang}.${key} must not be blank`);
    }
  }
});

test("translations keep the same placeholders across languages", () => {
  const placeholders = (text) => (text.match(/\{[a-z_]+\}/g) || []).sort();
  for (const key of Object.keys(en)) {
    assert.deepEqual(placeholders(es[key]), placeholders(en[key]), `es.${key}`);
    assert.deepEqual(placeholders(ca[key]), placeholders(en[key]), `ca.${key}`);
  }
});

test("pickLanguage follows Home Assistant unless overridden", () => {
  assert.equal(pickLanguage(LANGUAGES, { language: "es-ES" }, undefined), "es");
  assert.equal(pickLanguage(LANGUAGES, { language: "ca" }, "auto"), "ca");
  assert.equal(pickLanguage(LANGUAGES, { language: "en-GB" }, "es"), "es");
  assert.equal(pickLanguage(LANGUAGES, { language: "fr" }, undefined), "en");
  assert.equal(pickLanguage(LANGUAGES, { locale: { language: "ca-ES" } }, undefined), "ca");
  assert.equal(pickLanguage(LANGUAGES, null, "es"), "es");
  assert.equal(pickLanguage(LANGUAGES, {}, undefined), "en");
});

test("translate interpolates placeholders and falls back to English", () => {
  assert.equal(translate(TRANSLATIONS, "es", "days_left_short", { days: 42 }), "Quedan 42 d");
  assert.equal(translate(TRANSLATIONS, "en", "metric_salt_days_sub", { date: "12 mar 2026" }), "Until 12 mar 2026");
  assert.equal(translate(TRANSLATIONS, "ca", "alerts_count", { enabled: 4, total: 4 }), "4 de 4 actives");
  assert.equal(translate(TRANSLATIONS, "fr", "dismiss"), en.dismiss);
  assert.equal(translate(TRANSLATIONS, "es", "missing_key"), "missing_key");
  assert.equal(translate(TRANSLATIONS, "es", "action_failed", { error: "boom" }), "No se pudo completar la acción: boom");
  assert.equal(translate({}, "es", "dismiss"), "dismiss");
});
