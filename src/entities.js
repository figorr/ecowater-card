import { deviceEntityLookup, readyRegistry, resolveSelectedDevice } from "./discovery.js";

/**
 * Entities provided by the figorr/homeassistant-ecowater-softener integration.
 * They are discovered on the selected Ecowater device (see discovery.js) and
 * matched by `translationKey`, falling back to the `unique_id` suffix
 * (`ecowater_<serial>_<uniqueKey>`). No serial number or entity_id is hardcoded.
 */
export const INTEGRATION_ENTITIES = {
  // Status / regeneration
  estado: { domain: "sensor", translationKey: "status", uniqueKey: "status" },
  ultima_actualizacion: {
    domain: "sensor",
    translationKey: "last_api_call_successful",
    uniqueKey: "last_api_call_successful",
  },
  estado_recarga: { domain: "sensor", translationKey: "recharge_status", uniqueKey: "recharge_status" },
  hora_recarga: { domain: "sensor", translationKey: "recharge_time", uniqueKey: "recharge_time" },
  proxima_recarga: { domain: "sensor", translationKey: "next_recharge", uniqueKey: "next_recharge" },
  dias_proxima_recarga: {
    domain: "sensor",
    translationKey: "days_until_next_recharge",
    uniqueKey: "days_until_next_recharge",
  },
  max_dias: {
    domain: "sensor",
    translationKey: "max_days_between_recharges",
    uniqueKey: "max_days_between_recharges",
  },
  valvula: { domain: "sensor", translationKey: "valve_position", uniqueKey: "valve_position" },
  recarga_fin: { domain: "sensor", translationKey: "recharge_end", uniqueKey: "recharge_end" },
  recarga_restante: {
    domain: "sensor",
    translationKey: "recharge_time_remaining",
    uniqueKey: "recharge_time_remaining",
  },

  // Salt
  nivel_sal: { domain: "sensor", translationKey: "salt_level_percentage", uniqueKey: "salt_level_percentage" },
  dias_sal: { domain: "sensor", translationKey: "days_until_out_of_salt", uniqueKey: "out_of_salt_days" },
  fecha_sal: { domain: "sensor", translationKey: "out_of_salt_on", uniqueKey: "out_of_salt_date" },
  dias_recarga: { domain: "sensor", translationKey: "days_since_recharge", uniqueKey: "last_recharge_days" },
  ultima_recarga: { domain: "sensor", translationKey: "last_recharge_date", uniqueKey: "last_recharge_date" },

  // Water
  consumo_hoy: { domain: "sensor", translationKey: "water_usage_today", uniqueKey: "water_use_today" },
  media_diaria: {
    domain: "sensor",
    translationKey: "water_usage_daily_average",
    uniqueKey: "water_use_avg_daily",
  },
  agua_disponible: { domain: "sensor", translationKey: "water_available", uniqueKey: "water_available" },
  capacidad_restante: {
    domain: "sensor",
    translationKey: "capacity_remaining",
    uniqueKey: "capacity_remaining_percentage",
  },
  flujo: { domain: "sensor", translationKey: "current_water_flow", uniqueKey: "current_water_flow" },

  // Integration binary alerts
  aviso_error: { domain: "binary_sensor", translationKey: "error_code_alert", uniqueKey: "error_code_alert" },
  aviso_sal_baja: { domain: "binary_sensor", translationKey: "low_salt_alert", uniqueKey: "low_salt_alert" },
  aviso_agotamiento: { domain: "binary_sensor", translationKey: "depletion_alert", uniqueKey: "depletion_alert" },
  aviso_consumo: {
    domain: "binary_sensor",
    translationKey: "excessive_water_use_alert",
    uniqueKey: "excessive_water_use_alert",
  },
  aviso_flujo: { domain: "binary_sensor", translationKey: "flow_monitor_alert", uniqueKey: "flow_monitor_alert" },
  aviso_mantenimiento: {
    domain: "binary_sensor",
    translationKey: "service_reminder_alert",
    uniqueKey: "service_reminder_alert",
  },
};

/**
 * Every entity the card uses. Integration entities have no static default:
 * they resolve from the selected Ecowater device (or from `entities:` overrides).
 * The rest are generic defaults (smart plug, water meters and Node-RED helpers)
 * and can also be overridden under `entities:`.
 */
export const DEFAULT_ENTITIES = {
  // Integration (discovered per device)
  estado: "",
  ultima_actualizacion: "",
  estado_recarga: "",
  hora_recarga: "",
  proxima_recarga: "",
  dias_proxima_recarga: "",
  max_dias: "",
  valvula: "",
  recarga_fin: "",
  recarga_restante: "",
  nivel_sal: "",
  dias_sal: "",
  fecha_sal: "",
  dias_recarga: "",
  ultima_recarga: "",
  consumo_hoy: "",
  media_diaria: "",
  agua_disponible: "",
  capacidad_restante: "",
  flujo: "",
  aviso_error: "",
  aviso_sal_baja: "",
  aviso_agotamiento: "",
  aviso_consumo: "",
  aviso_flujo: "",
  aviso_mantenimiento: "",

  // Daily-reset cumulative sensor used by the evolution chart (utility_meter).
  evolucion: "sensor.agua_diaria",
  // Current-period totals shown under the evolution chart.
  agua_semanal: "sensor.agua_semanal",
  agua_mensual: "sensor.agua_mensual_m3",
  agua_anual: "sensor.agua_anual_m3",

  // Smart plug (switch, power and energy)
  enchufe: "switch.descalcificador",
  potencia: "sensor.descalcificador_power",
  energia: "sensor.descalcificador_energy",

  // Node-RED alert thresholds (input_number)
  alerta_1_umbral: "input_number.ecowater_alerta_1",
  alerta_2_umbral: "input_number.ecowater_alerta_2",
  sal_nivel_umbral: "input_number.alerta_sal_nivel",
  sal_dias_umbral: "input_number.alerta_sal_dias",

  // Node-RED alert switches (input_boolean)
  alerta_1: "input_boolean.alerta_1",
  alerta_2: "input_boolean.alerta_2",
  sal_nivel_alerta: "input_boolean.alerta_sal_nivel",
  sal_dias_alerta: "input_boolean.alerta_sal_dias",
  alerta_online: "input_boolean.alerta_ecowater_online",
  alerta_offline: "input_boolean.alerta_ecowater_offline",
};

/** Integration alerts (binary_sensor) shown as banners, grouped by severity. */
export const INTEGRATION_ALERTS = [
  { key: "aviso_error", labelKey: "alarm_error", icon: "mdi:alert-circle-outline", severity: "error" },
  { key: "aviso_sal_baja", labelKey: "alarm_low_salt", icon: "mdi:shaker-outline", severity: "warning" },
  { key: "aviso_agotamiento", labelKey: "alarm_depletion", icon: "mdi:water-alert", severity: "warning" },
  { key: "aviso_consumo", labelKey: "alarm_excessive_use", icon: "mdi:water-alert", severity: "warning" },
  { key: "aviso_flujo", labelKey: "alarm_flow", icon: "mdi:water-pump", severity: "warning" },
  { key: "aviso_mantenimiento", labelKey: "alarm_service", icon: "mdi:wrench-outline", severity: "warning" },
];

/**
 * Threshold alerts driven by Node-RED: each one pairs an input_number
 * threshold with an input_boolean switch.
 * `mode: "above"` triggers when the sensor is above the threshold;
 * `mode: "below"` triggers when the sensor is below the threshold.
 */
export const ALERT_DEFS = [
  {
    key: "alerta_1",
    labelKey: "alert_consumption_1",
    descKey: "alert_consumption_1_desc",
    icon: "mdi:water-alert",
    tone: "blue",
    triggeredTone: "amber",
    thresholdKey: "alerta_1_umbral",
    enabledKey: "alerta_1",
    sensorKey: "consumo_hoy",
    mode: "above",
    currentKey: "alert_current_consumption",
    fallbackUnit: "L",
    fallback: { min: 0, max: 1000, step: 1 },
  },
  {
    key: "alerta_2",
    labelKey: "alert_consumption_2",
    descKey: "alert_consumption_2_desc",
    icon: "mdi:water-alert",
    tone: "red",
    triggeredTone: "red",
    thresholdKey: "alerta_2_umbral",
    enabledKey: "alerta_2",
    sensorKey: "consumo_hoy",
    mode: "above",
    currentKey: "alert_current_consumption",
    fallbackUnit: "L",
    fallback: { min: 0, max: 1000, step: 1 },
  },
  {
    key: "sal_nivel",
    labelKey: "alert_salt_level",
    descKey: "alert_salt_level_desc",
    icon: "mdi:shaker-outline",
    tone: "amber",
    triggeredTone: "red",
    thresholdKey: "sal_nivel_umbral",
    enabledKey: "sal_nivel_alerta",
    sensorKey: "nivel_sal",
    mode: "below",
    currentKey: "alert_current_salt_level",
    fallbackUnit: "%",
    fallback: { min: 0, max: 50, step: 1 },
  },
  {
    key: "sal_dias",
    labelKey: "alert_salt_days",
    descKey: "alert_salt_days_desc",
    icon: "mdi:calendar-alert",
    tone: "amber",
    triggeredTone: "red",
    thresholdKey: "sal_dias_umbral",
    enabledKey: "sal_dias_alerta",
    sensorKey: "dias_sal",
    mode: "below",
    currentKey: "alert_current_salt_days",
    fallbackUnit: "d",
    fallback: { min: 0, max: 90, step: 1 },
  },
];

/** Connectivity notification switches (input_boolean, no threshold). */
export const CONNECTIVITY_ALERTS = [
  {
    key: "online",
    enabledKey: "alerta_online",
    labelKey: "alert_online",
    descKey: "alert_online_desc",
    icon: "mdi:cloud-check-outline",
    tone: "green",
  },
  {
    key: "offline",
    enabledKey: "alerta_offline",
    labelKey: "alert_offline",
    descKey: "alert_offline_desc",
    icon: "mdi:cloud-off-outline",
    tone: "red",
  },
];

/** Entity pickers shown in the visual editor, grouped in collapsible sections. */
export const ENTITY_GROUPS = [
  {
    key: "status",
    labelKey: "editor_group_status",
    icon: "mdi:information-outline",
    entities: [
      "estado",
      "ultima_actualizacion",
      "estado_recarga",
      "hora_recarga",
      "proxima_recarga",
      "dias_proxima_recarga",
      "max_dias",
      "valvula",
      "recarga_fin",
      "recarga_restante",
    ],
  },
  {
    key: "salt",
    labelKey: "editor_group_salt",
    icon: "mdi:shaker-outline",
    entities: ["nivel_sal", "dias_sal", "fecha_sal", "dias_recarga", "ultima_recarga"],
  },
  {
    key: "water",
    labelKey: "editor_group_water",
    icon: "mdi:water-outline",
    entities: [
      "consumo_hoy",
      "media_diaria",
      "agua_disponible",
      "capacidad_restante",
      "flujo",
      "evolucion",
      "agua_semanal",
      "agua_mensual",
      "agua_anual",
    ],
  },
  {
    key: "power",
    labelKey: "editor_group_power",
    icon: "mdi:power-plug",
    entities: ["enchufe", "potencia", "energia"],
  },
  {
    key: "alarms",
    labelKey: "editor_group_alarms",
    icon: "mdi:alert-circle-outline",
    entities: INTEGRATION_ALERTS.map((def) => def.key),
  },
  {
    key: "alert_settings",
    labelKey: "editor_group_alert_settings",
    icon: "mdi:bell-ring-outline",
    entities: [
      ...ALERT_DEFS.flatMap((def) => [def.enabledKey, def.thresholdKey]),
      ...CONNECTIVITY_ALERTS.map((def) => def.enabledKey),
    ],
  },
];

/** True when `key` is an entity discovered from the Ecowater integration device. */
export function isIntegrationEntity(key) {
  return Object.prototype.hasOwnProperty.call(INTEGRATION_ENTITIES, key);
}

/** Static default entity ID for `key` ("" for integration entities and unknown keys). */
export function defaultEntity(key) {
  return Object.prototype.hasOwnProperty.call(DEFAULT_ENTITIES, key) ? DEFAULT_ENTITIES[key] : "";
}

/** Domain expected for `key` (sensor, binary_sensor, switch, input_number, ...). */
export function defaultDomain(key) {
  if (isIntegrationEntity(key)) return INTEGRATION_ENTITIES[key].domain;
  return defaultEntity(key).split(".")[0] || "";
}

/**
 * Effective entity map.
 * Priority: non-empty `entities:` override → entity discovered on the selected
 * Ecowater device (by translation_key, then unique_id suffix) → static default.
 * Unknown keys are ignored.
 */
export function resolveEntities(config, registry = null) {
  const overrides =
    config && typeof config.entities === "object" && config.entities !== null
      ? config.entities
      : {};
  const ready = readyRegistry(registry);
  const { device } = ready ? resolveSelectedDevice(config, registry) : { device: null };
  const lookup = device ? deviceEntityLookup(device, ready.entities) : null;
  const resolved = {};
  for (const key of Object.keys(DEFAULT_ENTITIES)) {
    const override = overrides[key];
    const cleanOverride = typeof override === "string" ? override.trim() : "";
    if (cleanOverride) {
      resolved[key] = cleanOverride;
      continue;
    }
    const meta = INTEGRATION_ENTITIES[key];
    if (meta) {
      let found = "";
      if (lookup) {
        found = lookup.byTranslationKey[meta.translationKey] || lookup.byUniqueKey[meta.uniqueKey] || "";
      }
      resolved[key] = found;
    } else {
      resolved[key] = DEFAULT_ENTITIES[key];
    }
  }
  return resolved;
}

/** How many of the effective entities currently exist in `hass.states`. */
export function countDetectedEntities(hass, config, registry = null) {
  const states = hass?.states || {};
  const ids = resolveEntities(config, registry);
  let found = 0;
  for (const id of Object.values(ids)) {
    if (id && states[id]) found += 1;
  }
  return { found, total: Object.keys(ids).length };
}
