/**
 * Pure i18n helpers (no JSON imports so they can be unit tested directly).
 * `src/i18n.js` wires them to the bundled language files.
 */

/** Pick a supported language code, following Home Assistant unless overridden. */
export function pickLanguage(available, hass, override) {
  const raw =
    override && override !== "auto"
      ? override
      : hass?.language || hass?.locale?.language || "en";
  const base = String(raw).toLowerCase().split(/[-_]/)[0];
  return available.includes(base) ? base : "en";
}

/** Translate `key` into `lang` using `translations`, interpolating `{placeholders}` from `vars`. */
export function translate(translations, lang, key, vars) {
  const map = translations[lang] || translations.en || {};
  const en = translations.en || {};
  let text = map[key] ?? en[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}
