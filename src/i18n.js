import en from "./translations/en.json";
import es from "./translations/es.json";
import ca from "./translations/ca.json";
import { pickLanguage, translate } from "./translations.js";

const TRANSLATIONS = { en, es, ca };
const LANGUAGES = Object.keys(TRANSLATIONS);

/**
 * Resolve the language to use for the card.
 * `override` comes from the card config ("auto" follows Home Assistant).
 */
export function resolveLanguage(hass, override) {
  return pickLanguage(LANGUAGES, hass, override);
}

/** Translate `key` into `lang`, interpolating `{placeholders}` from `vars`. */
export function t(lang, key, vars) {
  return translate(TRANSLATIONS, lang, key, vars);
}
