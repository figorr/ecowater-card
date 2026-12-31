import test from "node:test";
import assert from "node:assert/strict";

import {
  ECOWATER_DOMAIN,
  deviceEntityLookup,
  fetchRegistry,
  listEcowaterDevices,
  normalizeDisplayEntities,
  registryFromHass,
  resolveSelectedDevice,
} from "../src/discovery.js";
import {
  DEFAULT_ENTITIES,
  INTEGRATION_ENTITIES,
  countDetectedEntities,
  resolveEntities,
} from "../src/entities.js";

const AREAS = [
  { area_id: "garaje", name: "Garaje" },
  { area_id: "bodega", name: "Bodega" },
];

const DEVICES = [
  {
    id: "dev-1",
    name: "Ecowater AC000WDEMO0001",
    name_by_user: null,
    manufacturer: "Ecowater",
    model: "eVOLUTION 500",
    serial_number: "AC000WDEMO0001",
    identifiers: [[ECOWATER_DOMAIN, "AC000WDEMO0001"]],
    area_id: "garaje",
  },
  {
    id: "dev-2",
    name: "Ecowater AC000WDEMO0002",
    name_by_user: "Descalcificador bodega",
    manufacturer: "Ecowater",
    model: "eVOLUTION 500 POWER",
    serial_number: "AC000WDEMO0002",
    identifiers: [[ECOWATER_DOMAIN, "AC000WDEMO0002"]],
    area_id: "bodega",
  },
];

/** Build a fake registry for the first `deviceCount` demo devices. */
function makeRegistry({ deviceCount = 1, areaPrefix = false, rawUnique = false } = {}) {
  const devices = DEVICES.slice(0, deviceCount);
  const entities = [];
  for (const device of devices) {
    const serial = device.serial_number.toLowerCase();
    for (const [key, meta] of Object.entries(INTEGRATION_ENTITIES)) {
      const objectId = areaPrefix
        ? `${device.area_id}_${meta.translationKey}`
        : `ecowater_${serial}_${meta.translationKey}`;
      entities.push({
        entity_id: `${meta.domain}.${objectId}`,
        device_id: device.id,
        platform: ECOWATER_DOMAIN,
        unique_id: `ecowater_${serial}_${meta.uniqueKey}`,
        translation_key: rawUnique ? undefined : meta.translationKey,
        disabled_by: null,
      });
    }
  }
  return { status: "ready", devices, entities, areas: AREAS };
}

const entityIdFor = (registry, deviceIndex, key, { areaPrefix = false } = {}) => {
  const device = DEVICES[deviceIndex];
  const meta = INTEGRATION_ENTITIES[key];
  const objectId = areaPrefix
    ? `${device.area_id}_${meta.translationKey}`
    : `ecowater_${device.serial_number.toLowerCase()}_${meta.translationKey}`;
  return `${meta.domain}.${objectId}`;
};

test("listEcowaterDevices finds integration devices and builds readable labels", () => {
  const registry = makeRegistry({ deviceCount: 2 });
  registry.devices.push(
    { id: "other-1", name: "Otra cosa", identifiers: [["other_domain", "x"]], area_id: "garaje" },
    { id: "other-2", name: "Sin integración" },
  );
  const devices = listEcowaterDevices(registry);
  assert.equal(devices.length, 2);
  // Sorted by display name: the user-renamed "Descalcificador bodega" comes first.
  assert.deepEqual(devices.map((d) => d.serial), ["AC000WDEMO0002", "AC000WDEMO0001"]);
  const first = devices.find((d) => d.id === "dev-1");
  const second = devices.find((d) => d.id === "dev-2");
  assert.equal(first.label, "Ecowater AC000WDEMO0001 · eVOLUTION 500 · Garaje");
  assert.equal(first.areaName, "Garaje");
  assert.equal(second.name, "Descalcificador bodega");
  assert.equal(second.label, "Descalcificador bodega · eVOLUTION 500 POWER · Bodega");

  // Devices without identifiers (display fallback) are found through their platform entities.
  const display = {
    status: "ready",
    devices: [{ id: "dev-x", name: "Ecowater AC000WDEMO0009" }],
    entities: [{ entity_id: "sensor.x", platform: ECOWATER_DOMAIN, device_id: "dev-x", translation_key: "status" }],
    areas: [],
  };
  const fromDisplay = listEcowaterDevices(display);
  assert.equal(fromDisplay.length, 1);
  assert.equal(fromDisplay[0].serial, "AC000WDEMO0009");

  assert.deepEqual(listEcowaterDevices(null), []);
  assert.deepEqual(listEcowaterDevices({ status: "loading", devices: [], entities: [], areas: [] }), []);
  assert.deepEqual(listEcowaterDevices({ status: "ready", devices: [], entities: [], areas: [] }), []);
});

test("resolveSelectedDevice auto-detects a single device, requires a choice with several and honours explicit serials", () => {
  const single = makeRegistry();
  assert.equal(resolveSelectedDevice({}, single).reason, "auto");
  assert.equal(resolveSelectedDevice({}, single).device.serial, "AC000WDEMO0001");

  const multi = makeRegistry({ deviceCount: 2 });
  assert.equal(resolveSelectedDevice({}, multi).reason, "ambiguous");
  assert.equal(resolveSelectedDevice({}, multi).device, null);
  assert.equal(resolveSelectedDevice({}, multi).devices.length, 2);

  const explicit = resolveSelectedDevice({ device: "  ac000wdemo0002  " }, multi);
  assert.equal(explicit.reason, "explicit");
  assert.equal(explicit.device.id, "dev-2");
  assert.equal(explicit.device.serial, "AC000WDEMO0002");

  const missing = resolveSelectedDevice({ device: "AC000WNOPE" }, multi);
  assert.equal(missing.reason, "missing");
  assert.equal(missing.device, null);
  assert.equal(missing.wanted, "AC000WNOPE");

  const none = makeRegistry({ deviceCount: 0 });
  assert.equal(resolveSelectedDevice({}, none).reason, "none");
  assert.equal(resolveSelectedDevice({ device: "AC000WDEMO0001" }, none).reason, "missing");

  assert.equal(resolveSelectedDevice({}, null).reason, "no-registry");
  assert.equal(resolveSelectedDevice({}, { status: "loading" }).reason, "no-registry");
});

test("deviceEntityLookup maps entities by translation_key with unique_id suffix fallback", () => {
  const registry = makeRegistry({ deviceCount: 2 });
  const device = listEcowaterDevices(registry).find((item) => item.id === "dev-1");
  const lookup = deviceEntityLookup(device, registry.entities);
  assert.equal(lookup.byTranslationKey.status, "sensor.ecowater_ac000wdemo0001_status");
  assert.equal(lookup.byTranslationKey.water_usage_today, "sensor.ecowater_ac000wdemo0001_water_usage_today");
  assert.equal(lookup.byUniqueKey.water_use_today, "sensor.ecowater_ac000wdemo0001_water_usage_today");
  assert.equal(lookup.byUniqueKey.out_of_salt_date, "sensor.ecowater_ac000wdemo0001_out_of_salt_on");
  // Other device entities are never mixed in.
  assert.equal(Object.values(lookup.byTranslationKey).some((id) => id.includes("demo0002")), false);

  // Fallback: entities without translation_key are still found through unique_id.
  const raw = makeRegistry({ rawUnique: true });
  const rawLookup = deviceEntityLookup(listEcowaterDevices(raw)[0], raw.entities);
  assert.deepEqual(rawLookup.byTranslationKey, {});
  assert.equal(rawLookup.byUniqueKey.status, "sensor.ecowater_ac000wdemo0001_status");
  assert.equal(rawLookup.byUniqueKey.water_use_today, "sensor.ecowater_ac000wdemo0001_water_usage_today");
  assert.equal(rawLookup.byUniqueKey.out_of_salt_date, "sensor.ecowater_ac000wdemo0001_out_of_salt_on");

  // Enabled entities win over disabled duplicates; foreign platforms are ignored.
  const withDisabled = {
    ...registry,
    entities: [
      ...registry.entities,
      { entity_id: "sensor.duplicate_disabled", device_id: "dev-1", platform: ECOWATER_DOMAIN, unique_id: "ecowater_ac000wdemo0001_status", translation_key: "status", disabled_by: "integration" },
      { entity_id: "sensor.foreign", device_id: "dev-1", platform: "otra_integracion", unique_id: "ecowater_ac000wdemo0001_x", translation_key: "status" },
    ],
  };
  const dupLookup = deviceEntityLookup(device, withDisabled.entities);
  assert.equal(dupLookup.byTranslationKey.status, "sensor.ecowater_ac000wdemo0001_status");
  assert.equal(deviceEntityLookup(null, registry.entities).byTranslationKey.status, undefined);
});

test("resolveEntities discovers integration entities on the selected device", () => {
  const single = makeRegistry();
  const ids = resolveEntities({}, single);
  assert.equal(ids.estado, "sensor.ecowater_ac000wdemo0001_status");
  assert.equal(ids.consumo_hoy, "sensor.ecowater_ac000wdemo0001_water_usage_today");
  assert.equal(ids.media_diaria, "sensor.ecowater_ac000wdemo0001_water_usage_daily_average");
  assert.equal(ids.fecha_sal, "sensor.ecowater_ac000wdemo0001_out_of_salt_on");
  assert.equal(ids.dias_sal, "sensor.ecowater_ac000wdemo0001_days_until_out_of_salt");
  assert.equal(ids.max_dias, "sensor.ecowater_ac000wdemo0001_max_days_between_recharges");
  assert.equal(ids.proxima_recarga, "sensor.ecowater_ac000wdemo0001_next_recharge");
  assert.equal(ids.aviso_error, "binary_sensor.ecowater_ac000wdemo0001_error_code_alert");
  assert.equal(ids.aviso_mantenimiento, "binary_sensor.ecowater_ac000wdemo0001_service_reminder_alert");
  // Non-integration entities keep their generic defaults.
  assert.equal(ids.enchufe, "switch.descalcificador");
  assert.equal(ids.evolucion, "sensor.agua_diaria");
  assert.equal(ids.alerta_1, "input_boolean.alerta_1");
  // Every integration entity is resolved when the device exposes it.
  for (const key of Object.keys(INTEGRATION_ENTITIES)) assert.ok(ids[key], `${key} must resolve`);
});

test("area-prefixed entity IDs do not matter: matching uses the entity registry", () => {
  const prefixed = makeRegistry({ areaPrefix: true });
  const ids = resolveEntities({}, prefixed);
  assert.equal(ids.estado, "sensor.garaje_status");
  assert.equal(ids.consumo_hoy, "sensor.garaje_water_usage_today");
  assert.equal(ids.nivel_sal, "sensor.garaje_salt_level_percentage");
  assert.equal(ids.fecha_sal, "sensor.garaje_out_of_salt_on");
  assert.equal(ids.aviso_error, "binary_sensor.garaje_error_code_alert");
  // None of these entity_ids contain the serial number or the device name.
  assert.equal(Object.values(ids).some((id) => /demo0001/.test(id)), false);

  // Raw unique_id fallback also works with area-prefixed entity IDs.
  const rawPrefixed = makeRegistry({ areaPrefix: true, rawUnique: true });
  assert.equal(resolveEntities({}, rawPrefixed).consumo_hoy, "sensor.garaje_water_usage_today");
});

test("explicit device selection, overrides and missing devices", () => {
  const multi = makeRegistry({ deviceCount: 2 });
  // Two devices and no selection: integration entities stay empty, generic defaults remain.
  const ambiguous = resolveEntities({}, multi);
  assert.equal(ambiguous.estado, "");
  assert.equal(ambiguous.consumo_hoy, "");
  assert.equal(ambiguous.aviso_error, "");
  assert.equal(ambiguous.enchufe, "switch.descalcificador");
  assert.equal(ambiguous.evolucion, "sensor.agua_diaria");

  // Explicit selection picks that device.
  const second = resolveEntities({ device: "AC000WDEMO0002" }, multi);
  assert.equal(second.estado, "sensor.ecowater_ac000wdemo0002_status");
  assert.equal(second.consumo_hoy, "sensor.ecowater_ac000wdemo0002_water_usage_today");

  // Unknown serial: nothing discovered.
  const missing = resolveEntities({ device: "NOPE" }, multi);
  assert.equal(missing.estado, "");

  // Overrides always win, including for integration entities, and blank overrides fall back.
  const overridden = resolveEntities(
    {
      device: "AC000WDEMO0001",
      entities: {
        estado: "  sensor.mi_estado  ",
        consumo_hoy: "   ",
        enchufe: "switch.otro_enchufe",
        nivel_sal: "sensor.sal_custom",
      },
    },
    multi,
  );
  assert.equal(overridden.estado, "sensor.mi_estado");
  assert.equal(overridden.consumo_hoy, "sensor.ecowater_ac000wdemo0001_water_usage_today");
  assert.equal(overridden.nivel_sal, "sensor.sal_custom");
  assert.equal(overridden.enchufe, "switch.otro_enchufe");
  assert.equal(overridden.potencia, "sensor.descalcificador_power");

  // Without a ready registry, only overrides and generic defaults are available.
  const withoutRegistry = resolveEntities({ entities: { estado: "sensor.x", enchufe: "switch.y" } }, null);
  assert.equal(withoutRegistry.estado, "sensor.x");
  assert.equal(withoutRegistry.consumo_hoy, "");
  assert.equal(withoutRegistry.enchufe, "switch.y");
  assert.equal(withoutRegistry.evolucion, "sensor.agua_diaria");
});

test("legacy YAML overrides keep working without any Ecowater device", () => {
  const none = makeRegistry({ deviceCount: 0 });
  const ids = resolveEntities(
    {
      entities: {
        estado: "sensor.ecowater_legacy_estado",
        consumo_hoy: "sensor.ecowater_legacy_agua_consumida_hoy",
        aviso_error: "binary_sensor.ecowater_legacy_error",
      },
    },
    none,
  );
  assert.equal(ids.estado, "sensor.ecowater_legacy_estado");
  assert.equal(ids.consumo_hoy, "sensor.ecowater_legacy_agua_consumida_hoy");
  assert.equal(ids.aviso_error, "binary_sensor.ecowater_legacy_error");
  assert.equal(ids.media_diaria, "");
  assert.equal(ids.enchufe, "switch.descalcificador");
});

test("countDetectedEntities counts discovered and overridden entities", () => {
  const single = makeRegistry();
  const ids = resolveEntities({}, single);
  const states = {
    [ids.estado]: { state: "online" },
    [ids.consumo_hoy]: { state: "10" },
    "switch.descalcificador": { state: "on" },
  };
  const total = Object.keys(DEFAULT_ENTITIES).length;
  assert.deepEqual(countDetectedEntities({ states }, {}, single), { found: 3, total });
  assert.deepEqual(
    countDetectedEntities({ states }, { entities: { estado: "sensor.otro_estado" } }, single),
    { found: 2, total },
  );
  // Without registry only the generic entities count.
  assert.deepEqual(countDetectedEntities({ states }, {}, null), { found: 1, total });
  assert.deepEqual(countDetectedEntities(null, {}, single), { found: 0, total });
  assert.deepEqual(countDetectedEntities({}, {}), { found: 0, total });
});

test("display registry and hass fallback normalization", () => {
  assert.deepEqual(
    normalizeDisplayEntities([
      { ei: "sensor.a", pl: ECOWATER_DOMAIN, di: "dev-1", tk: "status", en: "Estado" },
      { ei: "sensor.b", pl: "other" },
      { pl: "missing-id" },
    ]),
    [
      { entity_id: "sensor.a", platform: ECOWATER_DOMAIN, device_id: "dev-1", translation_key: "status", unique_id: null, disabled_by: null },
      { entity_id: "sensor.b", platform: "other", device_id: null, translation_key: null, unique_id: null, disabled_by: null },
    ],
  );

  const fallback = registryFromHass(
    {
      devices: { "dev-1": { name: "Ecowater AC000WDEMO0001", serial_number: "AC000WDEMO0001", identifiers: [[ECOWATER_DOMAIN, "AC000WDEMO0001"]], area_id: "garaje" } },
      areas: { garaje: { name: "Garaje" } },
    },
    [{ ei: "sensor.a", pl: ECOWATER_DOMAIN, di: "dev-1", tk: "status" }],
  );
  assert.equal(fallback.status, "ready");
  assert.equal(fallback.devices[0].id, "dev-1");
  assert.deepEqual(fallback.areas, [{ area_id: "garaje", name: "Garaje" }]);
  assert.equal(fallback.entities[0].translation_key, "status");
  assert.equal(resolveEntities({}, fallback).estado, "sensor.a");

  // hass.entities map fallback when no display list is passed.
  const fromMap = registryFromHass({
    devices: { "dev-1": { name: "Ecowater AC000WDEMO0001" } },
    entities: { "sensor.b": { platform: ECOWATER_DOMAIN, device_id: "dev-1", translation_key: "status" } },
  });
  assert.equal(fromMap.entities[0].entity_id, "sensor.b");
  assert.equal(resolveEntities({}, fromMap).estado, "sensor.b");
});

test("fetchRegistry uses full registries first and falls back to the display registry", async () => {
  const devices = DEVICES.slice(0, 1);
  const entities = makeRegistry().entities;
  const areas = AREAS;
  const calls = [];
  const fullHass = {
    callWS: async (message) => {
      calls.push(message.type);
      if (message.type === "config/device_registry/list") return devices;
      if (message.type === "config/entity_registry/list") return entities;
      if (message.type === "config/area_registry/list") return areas;
      throw new Error(`unexpected ${message.type}`);
    },
  };
  const full = await fetchRegistry(fullHass);
  assert.equal(full.status, "ready");
  assert.equal(full.devices.length, 1);
  assert.equal(full.entities.length, Object.keys(INTEGRATION_ENTITIES).length);
  assert.deepEqual(calls, ["config/device_registry/list", "config/entity_registry/list", "config/area_registry/list"]);
  assert.equal(resolveEntities({}, full).estado, "sensor.ecowater_ac000wdemo0001_status");

  // Area registry failure is not fatal.
  const noAreas = await fetchRegistry({
    callWS: async (message) => {
      if (message.type === "config/device_registry/list") return devices;
      if (message.type === "config/entity_registry/list") return entities;
      throw new Error("forbidden");
    },
  });
  assert.equal(noAreas.status, "ready");
  assert.deepEqual(noAreas.areas, []);

  // Admin registries rejected -> compact display registry + hass.devices/hass.areas.
  const fallbackHass = {
    devices: { "dev-1": { ...devices[0] } },
    areas: { garaje: { name: "Garaje" } },
    callWS: async (message) => {
      if (message.type === "config/entity_registry/list_for_display") {
        return {
          entities: entities.map((e) => ({ ei: e.entity_id, pl: e.platform, di: e.device_id, tk: e.translation_key })),
        };
      }
      throw new Error("unauthorized");
    },
  };
  const fallback = await fetchRegistry(fallbackHass);
  assert.equal(fallback.status, "ready");
  assert.equal(listEcowaterDevices(fallback).length, 1);
  assert.equal(resolveEntities({}, fallback).estado, "sensor.ecowater_ac000wdemo0001_status");

  // No callWS at all -> error status, not a crash.
  const broken = await fetchRegistry({});
  assert.equal(broken.status, "error");
  const bothFail = await fetchRegistry({ callWS: async () => { throw new Error("nope"); } });
  assert.equal(bothFail.status, "error");
});
