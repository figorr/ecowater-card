import { resolveLanguage, t } from "./i18n.js";
import {
  DEFAULT_ENTITIES,
  ENTITY_GROUPS,
  INTEGRATION_ENTITIES,
  countDetectedEntities,
  defaultDomain,
  defaultEntity,
  resolveEntities,
} from "./entities.js";
import { fetchRegistry, listEcowaterDevices } from "./discovery.js";

const LANGUAGES = [
  { value: "auto", labelKey: "editor_language_auto" },
  { value: "es", label: "Español" },
  { value: "en", label: "English" },
  { value: "ca", label: "Català" },
];

/** Boolean options that default to `true` (saved only when set to false). */
const SHOW_KEYS = [
  "show_alerts",
  "show_consumption",
  "show_evolution",
  "show_equipment",
  "show_power",
  "show_alert_settings",
];
const BOOLEAN_KEYS = ["show_subtitle", ...SHOW_KEYS];

/** Section collapse options that default to `false` (saved only when set to true). */
const COLLAPSE_KEYS = [
  "evolution_collapsed",
  "equipment_collapsed",
  "power_collapsed",
  "alerts_collapsed",
];

/** Helper keys for the boolean options with a custom helper text. */
const BOOLEAN_HELPER_KEYS = {
  show_subtitle: "editor_show_subtitle_helper",
  show_alerts: "editor_show_alerts_helper",
  show_consumption: "editor_show_consumption_helper",
  show_evolution: "editor_show_evolution_helper",
  show_equipment: "editor_show_equipment_helper",
  show_power: "editor_show_power_helper",
  show_alert_settings: "editor_show_alert_settings_helper",
  evolution_collapsed: "editor_evolution_collapsed_helper",
  equipment_collapsed: "editor_equipment_collapsed_helper",
  power_collapsed: "editor_power_collapsed_helper",
  alerts_collapsed: "editor_alerts_collapsed_helper",
};

class EcowaterCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._hass = null;
    this._form = null;
    this._note = null;
    this._data = {};
    this._registry = { status: "idle", devices: [], entities: [], areas: [] };
    this._registryToken = 0;
  }

  setConfig(config) {
    const next = JSON.parse(JSON.stringify(config || {}));
    // Home Assistant echoes back our own changes; rebuilding would reset the field being typed.
    const echo = JSON.stringify(next) === JSON.stringify(this._config);
    this._config = next;
    if (this._hass && !(echo && this._form)) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._ensureRegistry();
    if (this._form) {
      this._form.hass = hass;
      this._renderNote();
    } else {
      this._render();
    }
  }

  /** Load devices/entities once so the device dropdown and detected entities can be shown. */
  _ensureRegistry() {
    if (!this._hass || this._registry.status === "loading" || this._registry.status === "ready") return;
    if (this._registry.status === "error") return;
    this._registry = { status: "loading", devices: [], entities: [], areas: [] };
    const token = ++this._registryToken;
    fetchRegistry(this._hass).then((registry) => {
      if (this._registryToken !== token) return;
      this._registry = registry;
      if (this._hass) this._render();
    });
  }

  _lang() {
    return resolveLanguage(this._hass, this._config.language);
  }

  _dispatch() {
    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config: JSON.parse(JSON.stringify(this._config)) },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _formData() {
    const c = this._config;
    const entities = c.entities && typeof c.entities === "object" ? c.entities : {};
    const data = {
      language: c.language || "auto",
      device: typeof c.device === "string" ? c.device : "",
      title: c.title || "",
      subtitle: c.subtitle || "",
      storage_key: c.storage_key || "",
    };
    for (const key of BOOLEAN_KEYS) {
      data[key] = c[key] !== false;
    }
    for (const key of COLLAPSE_KEYS) {
      data[key] = c[key] === true;
    }
    for (const key of Object.keys(DEFAULT_ENTITIES)) {
      data[`ent_${key}`] = typeof entities[key] === "string" ? entities[key] : "";
    }
    return data;
  }

  _label(item) {
    const name = item?.name || "";
    if (!name) return "";
    const key = name.startsWith("ent_") ? name : `editor_${name}`;
    return t(this._lang(), key);
  }

  _helper(item) {
    const name = item?.name || "";
    if (name === "device") return t(this._lang(), "editor_device_helper");
    if (name === "title") return t(this._lang(), "editor_title_helper");
    if (name === "subtitle") return t(this._lang(), "editor_subtitle_helper");
    if (name === "storage_key") return t(this._lang(), "editor_storage_key_helper");
    if (BOOLEAN_HELPER_KEYS[name]) return t(this._lang(), BOOLEAN_HELPER_KEYS[name]);
    if (name.startsWith("ent_")) {
      const key = name.slice(4);
      if (INTEGRATION_ENTITIES[key]) {
        if (this._registry.status !== "ready") return t(this._lang(), "editor_device_searching");
        // Entity detected on the selected device (ignoring manual overrides).
        const detected = resolveEntities({ device: this._config.device, entities: {} }, this._registry)[key];
        return detected
          ? t(this._lang(), "editor_entity_detected", { entity: detected })
          : t(this._lang(), "editor_entity_not_detected");
      }
      const entity = defaultEntity(key);
      return entity ? t(this._lang(), "editor_entity_helper", { entity }) : undefined;
    }
    return undefined;
  }

  /** Options for the Ecowater device dropdown. */
  _deviceOptions() {
    const L = (key, vars) => t(this._lang(), key, vars);
    if (this._registry.status === "loading" || this._registry.status === "idle") {
      return [{ value: "", label: L("editor_device_searching") }];
    }
    const devices = listEcowaterDevices(this._registry);
    if (!devices.length) return [{ value: "", label: L("editor_device_none_option") }];
    const options = [{ value: "", label: L("editor_device_auto") }];
    for (const device of devices) options.push({ value: device.serial, label: device.label });
    const current = typeof this._config.device === "string" ? this._config.device.trim() : "";
    if (current && !devices.some((device) => device.serial.toLowerCase() === current.toLowerCase())) {
      options.push({ value: current, label: L("editor_device_missing_option", { device: current }) });
    }
    return options;
  }

  _schema() {
    const L = (key) => t(this._lang(), key);
    const general = [
      {
        name: "language",
        selector: {
          select: {
            mode: "dropdown",
            options: LANGUAGES.map(({ value, label, labelKey }) => ({
              value,
              label: label || L(labelKey),
            })),
          },
        },
      },
      {
        name: "device",
        selector: { select: { mode: "dropdown", options: this._deviceOptions() } },
      },
      { name: "title", selector: { text: {} } },
      { name: "subtitle", selector: { text: {} } },
      { name: "show_subtitle", selector: { boolean: {} } },
      { name: "storage_key", selector: { text: {} } },
    ];
    // Visibility toggles, each followed by the option to start that section collapsed.
    const appearance = [
      { name: "show_alerts", selector: { boolean: {} } },
      { name: "show_consumption", selector: { boolean: {} } },
      { name: "show_evolution", selector: { boolean: {} } },
      { name: "evolution_collapsed", selector: { boolean: {} } },
      { name: "show_equipment", selector: { boolean: {} } },
      { name: "equipment_collapsed", selector: { boolean: {} } },
      { name: "show_power", selector: { boolean: {} } },
      { name: "power_collapsed", selector: { boolean: {} } },
      { name: "show_alert_settings", selector: { boolean: {} } },
      { name: "alerts_collapsed", selector: { boolean: {} } },
    ];
    const groups = ENTITY_GROUPS.map((group, index) => ({
      type: "expandable",
      name: "",
      flatten: true,
      title: L(group.labelKey),
      icon: group.icon,
      expanded: index === 0,
      schema: group.entities.map((key) => ({
        name: `ent_${key}`,
        selector: { entity: { domain: defaultDomain(key) } },
      })),
    }));

    return [
      {
        type: "expandable",
        name: "",
        flatten: true,
        title: L("editor_general"),
        icon: "mdi:cog-outline",
        expanded: true,
        schema: general,
      },
      {
        type: "expandable",
        name: "",
        flatten: true,
        title: L("editor_appearance"),
        icon: "mdi:palette",
        expanded: true,
        schema: appearance,
      },
      ...groups,
    ];
  }

  _render() {
    if (!this._hass) return;
    this._ensureRegistry();
    if (!this._form) {
      const style = document.createElement("style");
      style.textContent = `
        .note {
          display: flex;
          flex-direction: column;
          gap: 4px;
          margin-top: 12px;
          font-size: 12px;
          line-height: 1.5;
          color: var(--secondary-text-color, #727272);
        }
      `;
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (item) => this._label(item);
      this._form.computeHelper = (item) => this._helper(item);
      this._form.addEventListener("value-changed", (e) => this._valueChanged(e));
      this._note = document.createElement("div");
      this._note.className = "note";
      this.shadowRoot.append(style, this._form, this._note);
    }
    this._data = this._formData();
    this._form.hass = this._hass;
    this._form.schema = this._schema();
    this._form.data = this._data;
    this._renderNote();
  }

  _renderNote() {
    if (!this._note || !this._hass) return;
    const L = (key, vars) => t(this._lang(), key, vars);
    const { found, total } = countDetectedEntities(
      this._hass,
      this._config,
      this._registry.status === "ready" ? this._registry : null,
    );
    const lines = [L("editor_note_detected", { found, total }), L("editor_note_hint")];
    this._note.replaceChildren(
      ...lines.map((line) => {
        const div = document.createElement("div");
        div.textContent = line;
        return div;
      }),
    );
  }

  _valueChanged(e) {
    e.stopPropagation();
    const value = { ...(e.detail?.value || {}) };
    const changed = Object.keys(value).filter(
      (key) => JSON.stringify(value[key]) !== JSON.stringify(this._data[key]),
    );
    if (!changed.length) return;
    this._data = value;

    let typing = false;
    for (const key of changed) {
      const raw = value[key];
      const text = typeof raw === "string" ? raw.trim() : raw;

      if (key === "language") {
        if (raw && raw !== "auto") this._config.language = raw;
        else delete this._config.language;
      } else if (key === "device") {
        if (text) this._config.device = text;
        else delete this._config.device;
      } else if (key === "title" || key === "subtitle" || key === "storage_key") {
        typing = true;
        if (text) this._config[key] = text;
        else delete this._config[key];
      } else if (COLLAPSE_KEYS.includes(key)) {
        if (raw === true) this._config[key] = true;
        else delete this._config[key];
      } else if (BOOLEAN_KEYS.includes(key)) {
        // Booleans default to true, so leave the default out of the saved config.
        if (raw === true) delete this._config[key];
        else this._config[key] = raw;
      } else if (key.startsWith("ent_")) {
        // Text/picker fields: keep the form mounted so typing does not lose focus.
        typing = true;
        const entityKey = key.slice(4);
        const entities = { ...(this._config.entities || {}) };
        if (!text || text === DEFAULT_ENTITIES[entityKey]) delete entities[entityKey];
        else entities[entityKey] = text;
        if (Object.keys(entities).length) this._config.entities = entities;
        else delete this._config.entities;
      }
    }

    this._dispatch();
    if (typing) {
      this._form.data = this._data;
      this._renderNote();
    } else {
      // Home Assistant echoes the config back, but rebuild right away so the UI
      // never depends on that round trip.
      this._render();
    }
  }
}

customElements.define("ecowater-card-editor", EcowaterCardEditor);
