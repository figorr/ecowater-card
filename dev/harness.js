/* Dev preview harness: mocks the pieces of Home Assistant the card touches. */

import { INTEGRATION_ENTITIES, resolveEntities } from "../src/entities.js";

const params = new URLSearchParams(location.search);
const scenarioName = params.get("scenario") || "normal";
const lang = params.get("lang") || "es";
const theme = params.get("theme") || "light";
const view = params.get("view") || "card";
const failCalls = params.get("fail") === "1";
const previewWidth = params.get("w");
const historyMode = params.get("history") || "ok";
// Device discovery simulation: number of Ecowater devices, area-prefixed entity IDs and selected device.
const deviceCount = Math.max(0, Number.parseInt(params.get("devices") ?? "1", 10) || 0);
const areaPrefix = params.get("area_prefix") === "1";
const selectedDevice = params.get("device") || "";
// Simulates the Home Assistant view path (used for per-view remembered state).
const viewPath = params.get("view_path");
const collapsed = (params.get("collapsed") || "")
  .split(",")
  .filter((key) => ["evolution", "equipment", "power", "alerts"].includes(key));
if (previewWidth) document.documentElement.style.setProperty("--preview-width", `${previewWidth}px`);
document.body.className = `theme-${theme}`;

// --- ha-icon stub (MDI SVG paths from dev/icons.json) ----------------------

const MDI = await (await fetch("./icons.json")).json();

class MockHaIcon extends HTMLElement {
  static get observedAttributes() {
    return ["icon"];
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  connectedCallback() {
    this._render();
  }

  attributeChangedCallback() {
    if (this.isConnected) this._render();
  }

  _render() {
    const icon = this.getAttribute("icon") || "";
    const name = icon.startsWith("mdi:") ? icon.slice(4) : icon;
    const path = MDI[name];
    const style = `<style>:host{display:inline-flex;flex:none;align-items:center;justify-content:center;width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px)}svg{display:block;width:100%;height:100%;fill:currentColor}</style>`;
    this.shadowRoot.innerHTML = path
      ? `${style}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"></path></svg>`
      : style;
  }
}
customElements.define("ha-icon", MockHaIcon);

// --- ha-form stub (just enough to sanity check the visual editor) ----------

class MockHaForm extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._schema = [];
    this._data = {};
    this._hass = null;
  }

  get hass() {
    return this._hass;
  }

  set hass(v) {
    this._hass = v;
  }

  get schema() {
    return this._schema;
  }

  set schema(v) {
    this._schema = v || [];
    this._render();
  }

  get data() {
    return this._data;
  }

  set data(v) {
    const next = { ...(v || {}) };
    if (JSON.stringify(next) === JSON.stringify(this._data)) return;
    this._data = next;
    this._render();
  }

  _safe(text) {
    return String(text ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  _field(item) {
    const name = item.name;
    const value = this._data[name];
    const sel = item.selector || {};
    const label = this.computeLabel ? this.computeLabel(item) : name;
    const helper = this.computeHelper ? this.computeHelper(item) : "";
    const helperHtml = helper ? `<small>${this._safe(helper)}</small>` : "";

    if (sel.boolean !== undefined) {
      return `<label class="row check"><input type="checkbox" data-name="${this._safe(name)}" ${value ? "checked" : ""}><span>${this._safe(label)}</span></label>`;
    }
    if (sel.select) {
      const options = (sel.select.options || [])
        .map(
          (o) =>
            `<option value="${this._safe(o.value)}" ${String(o.value) === String(value) ? "selected" : ""}>${this._safe(o.label)}</option>`,
        )
        .join("");
      return `<label class="row"><span class="lbl">${this._safe(label)}</span><select data-name="${this._safe(name)}">${options}</select></label>`;
    }
    const placeholder = sel.entity ? "—" : "";
    return `<label class="row"><span class="lbl">${this._safe(label)}</span><input type="text" data-name="${this._safe(name)}" value="${this._safe(value)}" placeholder="${placeholder}">${helperHtml}</label>`;
  }

  _render() {
    const style = `<style>
      :host{display:block;color:var(--primary-text-color, #212121)}
      .group{margin-top:10px;border:1px solid var(--divider-color, rgba(0,0,0,.08));border-radius:10px;padding:0 12px}
      summary{cursor:pointer;padding:11px 0;font-size:13px;font-weight:600;color:var(--primary-text-color, #212121)}
      .row{display:flex;flex-direction:column;gap:4px;margin:8px 0;font-size:12px;color:var(--secondary-text-color, #727272)}
      .row.check{flex-direction:row;align-items:center;gap:8px;color:var(--primary-text-color, #212121);font-size:13px}
      input[type=text],select{height:36px;border:1px solid var(--divider-color, rgba(0,0,0,.12));border-radius:8px;background:var(--card-background-color, #fff);color:var(--primary-text-color, #212121);padding:0 10px;font:inherit;font-size:13px}
      small{font-size:11px;line-height:1.4}
      .check input{width:16px;height:16px}
    </style>`;
    const body = this._schema
      .map((item) => {
        if (item.type === "expandable") {
          return `<details class="group" ${item.expanded ? "open" : ""}><summary>${this._safe(item.title || "")}</summary>${(item.schema || []).map((ch) => this._field(ch)).join("")}</details>`;
        }
        return this._field(item);
      })
      .join("");
    this.shadowRoot.innerHTML = style + body;
    for (const el of this.shadowRoot.querySelectorAll("[data-name]")) {
      const evt = el.tagName === "SELECT" || el.type === "checkbox" ? "change" : "input";
      el.addEventListener(evt, () => {
        const name = el.dataset.name;
        const v = el.type === "checkbox" ? el.checked : el.value;
        this._data = { ...this._data, [name]: v };
        this.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { ...this._data } } }));
      });
    }
  }
}
customElements.define("ha-form", MockHaForm);

// --- Mock Home Assistant data ----------------------------------------------

const FRIENDLY = {
  estado: "Estado",
  ultima_actualizacion: "Última actualización",
  estado_recarga: "Estado de la recarga",
  hora_recarga: "Hora de recarga",
  proxima_recarga: "Próxima recarga",
  dias_proxima_recarga: "Días hasta la próxima recarga",
  max_dias: "Máximo de días entre recargas",
  valvula: "Posición de válvula",
  recarga_fin: "Recarga fin estimado",
  recarga_restante: "Recarga tiempo restante",
  nivel_sal: "Porcentaje nivel de sal",
  dias_sal: "Días para agotar sal",
  fecha_sal: "Fecha para agotar sal",
  dias_recarga: "Días desde la recarga",
  ultima_recarga: "Última recarga",
  consumo_hoy: "Agua consumida hoy",
  media_diaria: "Agua consumida media diaria",
  agua_disponible: "Agua disponible",
  capacidad_restante: "Capacidad restante",
  flujo: "Flujo de agua",
  evolucion: "Agua Diaria",
  agua_semanal: "Agua Semanal",
  agua_mensual: "Agua mensual m3",
  agua_anual: "Agua anual m3",
  enchufe: "Descalcificador",
  potencia: "Descalcificador Power",
  energia: "Descalcificador Energy",
  aviso_error: "Aviso de código de error",
  aviso_sal_baja: "Aviso de sal baja",
  aviso_agotamiento: "Aviso de agotamiento",
  aviso_consumo: "Aviso de consumo excesivo",
  aviso_flujo: "Aviso del monitor de flujo",
  aviso_mantenimiento: "Recordatorio de mantenimiento",
};

const UNITS = {
  recarga_restante: "s",
  nivel_sal: "%",
  dias_sal: "d",
  dias_recarga: "d",
  dias_proxima_recarga: "d",
  max_dias: "d",
  consumo_hoy: "L",
  media_diaria: "L",
  agua_disponible: "L",
  capacidad_restante: "%",
  flujo: "L/min",
  evolucion: "L",
  agua_semanal: "L",
  agua_mensual: "m3",
  agua_anual: "m3",
  potencia: "W",
  energia: "kWh",
};

// Mirrors the helpers of the reference Home Assistant installation:
// consumo 0–1000 L step 1 (unit "litros"), sal nivel 0–50 % step 1, sal días 0–90 d step 1.
const NUMBER_ATTRS = {
  alerta_1_umbral: { min: 0, max: 1000, step: 1, unit_of_measurement: "litros" },
  alerta_2_umbral: { min: 0, max: 1000, step: 1, unit_of_measurement: "litros" },
  sal_nivel_umbral: { min: 0, max: 50, step: 1 },
  sal_dias_umbral: { min: 0, max: 90, step: 1 },
};

function pad(n) {
  return String(n).padStart(2, "0");
}
function isoDate(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function isoTime(offsetMinutes = 0) {
  return new Date(Date.now() + offsetMinutes * 60000).toISOString();
}
function isoDayTime(offsetDays, hours, minutes) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

function baseValues() {
  return {
    estado: "online",
    ultima_actualizacion: isoTime(-3),
    estado_recarga: "None",
    hora_recarga: "02:00",
    proxima_recarga: isoDayTime(14, 2, 0),
    dias_proxima_recarga: "14",
    max_dias: "14",
    valvula: "service",
    recarga_fin: isoTime(0),
    recarga_restante: "0",
    nivel_sal: "65",
    dias_sal: "42",
    fecha_sal: isoDate(42),
    dias_recarga: "3",
    ultima_recarga: isoDate(-3),
    consumo_hoy: "180",
    media_diaria: "160",
    agua_disponible: "820",
    capacidad_restante: "72",
    flujo: "0.0",
    evolucion: "180",
    agua_semanal: "443",
    agua_mensual: "4.95",
    agua_anual: "58.55",
    enchufe: "on",
    potencia: "3.2",
    energia: "12.34",
    aviso_error: "off",
    aviso_sal_baja: "off",
    aviso_agotamiento: "off",
    aviso_consumo: "off",
    aviso_flujo: "off",
    aviso_mantenimiento: "off",
    alerta_1_umbral: "250",
    alerta_2_umbral: "500",
    sal_nivel_umbral: "20",
    sal_dias_umbral: "10",
    alerta_1: "on",
    alerta_2: "on",
    sal_nivel_alerta: "on",
    sal_dias_alerta: "on",
    alerta_online: "on",
    alerta_offline: "on",
  };
}

function scenarioValues(name) {
  const values = baseValues();
  switch (name) {
    case "high_use":
      Object.assign(values, {
        consumo_hoy: "560",
        agua_disponible: "640",
        capacidad_restante: "54",
        agua_semanal: "735",
        agua_mensual: "8.15",
        agua_anual: "61.2",
      });
      break;
    case "low_salt":
      Object.assign(values, {
        nivel_sal: "15",
        dias_sal: "6",
        fecha_sal: isoDate(6),
        aviso_sal_baja: "on",
        aviso_agotamiento: "on",
        estado_recarga: "Scheduled",
      });
      break;
    case "recharging":
      Object.assign(values, {
        estado_recarga: "Recharging",
        valvula: "backwash",
        recarga_fin: isoTime(27),
        recarga_restante: "1620",
        flujo: "0.0",
        potencia: "5.8",
        alerta_1: "off",
        sal_nivel_alerta: "off",
      });
      break;
    case "offline":
      Object.assign(values, {
        estado: "offline",
        ultima_actualizacion: isoTime(-125),
        flujo: "unknown",
      });
      break;
    case "plug_off":
      Object.assign(values, {
        enchufe: "off",
        potencia: "0",
        ultima_actualizacion: isoTime(-95),
      });
      break;
    case "alarms":
      Object.assign(values, {
        aviso_error: "on",
        aviso_sal_baja: "on",
        aviso_consumo: "on",
        aviso_mantenimiento: "on",
      });
      break;
    case "maintenance":
      Object.assign(values, {
        alerta_1: "off",
        alerta_2: "off",
        sal_nivel_alerta: "off",
        sal_dias_alerta: "off",
        alerta_offline: "off",
        aviso_flujo: "on",
      });
      break;
    case "unavailable":
      for (const key of Object.keys(values)) values[key] = "unavailable";
      break;
    case "empty":
      return {};
    default:
      break;
  }
  // sensor.agua_diaria (utility_meter) mirrors the integration's daily consumption.
  if (typeof values.consumo_hoy === "string") values.evolucion = values.consumo_hoy;
  return values;
}

// --- Mock device/entity registries (Ecowater Softener integration) ----------

const DEMO_AREAS = [
  { area_id: "garaje", name: "Garaje" },
  { area_id: "bodega", name: "Bodega" },
];
const DEMO_DEVICE_DEFS = [
  { id: "ew-demo-1", serial: "AC000WDEMO0001", model: "eVOLUTION 500", area_id: "garaje" },
  {
    id: "ew-demo-2",
    serial: "AC000WDEMO0002",
    model: "eVOLUTION 500 POWER",
    area_id: "bodega",
    name_by_user: "Descalcificador bodega",
  },
].slice(0, deviceCount);

function buildMockRegistry() {
  const devices = DEMO_DEVICE_DEFS.map((definition) => ({
    id: definition.id,
    name: `Ecowater ${definition.serial}`,
    name_by_user: definition.name_by_user || null,
    manufacturer: "Ecowater",
    model: definition.model,
    serial_number: definition.serial,
    identifiers: [["ecowater_softener", definition.serial]],
    area_id: definition.area_id,
  }));
  const entities = [];
  for (const definition of DEMO_DEVICE_DEFS) {
    for (const meta of Object.values(INTEGRATION_ENTITIES)) {
      const objectId = areaPrefix
        ? `${definition.area_id}_${meta.translationKey}`
        : `ecowater_${definition.serial.toLowerCase()}_${meta.translationKey}`;
      entities.push({
        entity_id: `${meta.domain}.${objectId}`,
        device_id: definition.id,
        platform: "ecowater_softener",
        unique_id: `ecowater_${definition.serial.toLowerCase()}_${meta.uniqueKey}`,
        translation_key: meta.translationKey,
        disabled_by: null,
        hidden_by: null,
      });
    }
  }
  return { status: "ready", devices, entities, areas: DEMO_AREAS };
}

const registry = buildMockRegistry();
window.__registry = registry;
const DEMO_SERIALS = DEMO_DEVICE_DEFS.map((definition) => definition.serial);
const IDS_BY_DEVICE = DEMO_SERIALS.map((serial) => resolveEntities({ device: serial }, registry));
let activeDeviceIndex = Math.max(0, DEMO_SERIALS.findIndex((serial) => serial.toLowerCase() === selectedDevice.toLowerCase()));
const IDS = IDS_BY_DEVICE[activeDeviceIndex] || resolveEntities({}, registry);

function buildStates(vals, ids) {
  const out = {};
  for (const [key, state] of Object.entries(vals)) {
    const entityId = ids[key];
    if (!entityId) continue;
    const attributes = { friendly_name: FRIENDLY[key] || key };
    if (UNITS[key]) attributes.unit_of_measurement = UNITS[key];
    if (NUMBER_ATTRS[key]) Object.assign(attributes, NUMBER_ATTRS[key]);
    out[entityId] = {
      entity_id: entityId,
      state,
      attributes,
      last_changed: new Date().toISOString(),
      last_updated: new Date().toISOString(),
    };
  }
  return out;
}

const values = scenarioValues(scenarioName);
let states = {};
for (const ids of IDS_BY_DEVICE.length ? IDS_BY_DEVICE : [IDS]) {
  Object.assign(states, buildStates(values, ids));
}

const calls = [];
window.__calls = calls;
const wsCalls = [];
window.__wsCalls = wsCalls;
const registryCalls = [];
window.__registryCalls = registryCalls;
const userDataCalls = [];
window.__userDataCalls = userDataCalls;
const DEV_USER_DATA_KEY = "__ew_dev_user_data";

/** Mock of Home Assistant per-user frontend data (persisted in sessionStorage across reloads). */
function readDevUserData() {
  try {
    return JSON.parse(sessionStorage.getItem(DEV_USER_DATA_KEY) || "{}");
  } catch {
    return {};
  }
}
function writeDevUserData(data) {
  try {
    sessionStorage.setItem(DEV_USER_DATA_KEY, JSON.stringify(data));
  } catch {
    /* ignore */
  }
}

/** Deterministic history for the evolution chart: cumulative curve ending at the live state. */
function mockHistory(entityIds) {
  if (historyMode === "error") return Promise.reject(new Error("Recorder no disponible (simulado)"));
  const result = {};
  if (historyMode === "empty") {
    for (const id of entityIds) result[id] = [];
    return Promise.resolve(result);
  }
  const now = Date.now();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const dayStart = start.getTime();
  const span = Math.max(now - dayStart, 60000);
  for (const id of entityIds) {
    const st = states[id];
    const total = st ? Number.parseFloat(st.state) : NaN;
    if (!st || !Number.isFinite(total) || total <= 0) {
      result[id] = [];
      continue;
    }
    const points = [{ s: "0", lu: dayStart / 1000 }];
    const steps = 12;
    for (let i = 1; i <= steps; i += 1) {
      const frac = i / steps;
      const shaped = Math.round(total * Math.pow(frac, 1.25) * 10) / 10;
      const value = i === steps ? total : Math.min(shaped, total * 0.94);
      points.push({ s: String(value), lu: (dayStart + span * frac) / 1000 });
    }
    result[id] = points;
  }
  return Promise.resolve(result);
}

const hass = {
  language: lang,
  locale: { language: { es: "es-ES", en: "en-GB", ca: "ca-ES" }[lang] || "en-GB" },
  states,
  user: { is_admin: true, name: "Dev" },
  callService: async (domain, service, data = {}) => {
    calls.push({ domain, service, data: { ...data } });
    await new Promise((resolve) => setTimeout(resolve, 280));
    if (failCalls) throw new Error("Servicio no disponible (simulado)");
    applyService(domain, service, data);
    pushHass();
  },
  callWS: async (message = {}) => {
    if (message.type === "config/device_registry/list") {
      registryCalls.push(message.type);
      return registry.devices;
    }
    if (message.type === "config/entity_registry/list") {
      registryCalls.push(message.type);
      return registry.entities;
    }
    if (message.type === "config/area_registry/list") {
      registryCalls.push(message.type);
      return registry.areas;
    }
    if (message.type === "history/history_during_period") {
      wsCalls.push(JSON.parse(JSON.stringify(message)));
      return mockHistory(message.entity_ids || []);
    }
    if (message.type === "frontend/get_user_data") {
      userDataCalls.push({ type: message.type, key: message.key });
      const data = readDevUserData();
      return { value: data[message.key] ?? null };
    }
    if (message.type === "frontend/set_user_data") {
      userDataCalls.push({ type: message.type, key: message.key, value: message.value });
      const data = readDevUserData();
      if (message.value === null || message.value === undefined) delete data[message.key];
      else data[message.key] = message.value;
      writeDevUserData(data);
      return null;
    }
    return {};
  },
  connection: { subscribeEvents: async () => () => {}, subscribeMessage: async () => () => {} },
};

window.__hass = hass;

function setState(key, state, deviceIndex = activeDeviceIndex) {
  const ids = IDS_BY_DEVICE[deviceIndex] || IDS;
  const id = ids[key];
  const prev = states[id];
  if (!prev) return;
  states = { ...states, [id]: { ...prev, state: String(state), last_updated: new Date().toISOString() } };
}

function applyService(domain, service, data) {
  const id = data.entity_id;
  let key = null;
  let deviceIndex = activeDeviceIndex;
  const deviceMaps = IDS_BY_DEVICE.length ? IDS_BY_DEVICE : [IDS];
  for (let i = 0; i < deviceMaps.length && !key; i += 1) {
    const found = Object.keys(deviceMaps[i]).find((k) => deviceMaps[i][k] === id);
    if (found) {
      key = found;
      deviceIndex = i;
    }
  }
  if (!key) return;
  const ids = deviceMaps[deviceIndex];

  if (domain === "input_number" && service === "set_value") {
    setState(key, Number(data.value), deviceIndex);
    return;
  }
  if ((domain === "switch" || domain === "input_boolean") && (service === "turn_on" || service === "turn_off")) {
    const on = service === "turn_on";
    setState(key, on ? "on" : "off", deviceIndex);
    if (key === "enchufe") {
      setState("potencia", on ? "3.2" : "0", deviceIndex);
      setState("estado", on ? "online" : "offline", deviceIndex);
      setState("ultima_actualizacion", on ? isoTime(0) : states[ids.ultima_actualizacion].state, deviceIndex);
    }
  }
}

function pushHass() {
  hass.states = states;
  window.__hass = hass;
  if (card) card.hass = hass;
  if (editor) editor.hass = hass;
}

// --- Bootstrap -------------------------------------------------------------

// Applied after the icons fetch and before the card is created, like landing on
// a dashboard view in Home Assistant (e.g. /lovelace/descalcificador).
if (viewPath) {
  try {
    history.replaceState(null, "", viewPath);
  } catch {
    /* ignore invalid paths */
  }
}

await import("../dist/ecowater-card.js");

let card = null;
let editor = null;

if (view === "editor") {
  const host = document.getElementById("editor-host");
  host.hidden = false;
  editor = document.createElement("ecowater-card-editor");
  editor.hass = hass;
  editor.setConfig({});
  editor.addEventListener("config-changed", (e) => {
    window.__editorConfig = e.detail.config;
    // Mimic Home Assistant echoing the new config back to the editor.
    editor.setConfig(e.detail.config);
  });
  host.append(editor);
  window.__editor = editor;
} else {
  card = document.createElement("ecowater-card");
  const cardConfig = Object.fromEntries(collapsed.map((key) => [`${key}_collapsed`, true]));
  if (selectedDevice) cardConfig.device = selectedDevice;
  card.setConfig(cardConfig);
  card.hass = hass;
  document.getElementById("root").append(card);
  window.__card = card;
}

window.__ready = true;
