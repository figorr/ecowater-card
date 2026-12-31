import test from "node:test";
import assert from "node:assert/strict";

import {
  ALERT_DEFS,
  CONNECTIVITY_ALERTS,
  DEFAULT_ENTITIES,
  ENTITY_GROUPS,
  INTEGRATION_ALERTS,
  INTEGRATION_ENTITIES,
  countDetectedEntities,
  defaultDomain,
  defaultEntity,
  isIntegrationEntity,
  resolveEntities,
} from "../src/entities.js";

test("generic defaults are valid HA entity ids and integration entities have no hardcoded entity id", () => {
  for (const [key, id] of Object.entries(DEFAULT_ENTITIES)) {
    if (isIntegrationEntity(key)) {
      assert.equal(id, "", `${key} must be discovered, not hardcoded`);
    } else {
      assert.match(id, /^[a-z_]+\.[a-z0-9_]+$/, key);
    }
  }
  assert.equal(defaultEntity("enchufe"), "switch.descalcificador");
  assert.equal(defaultEntity("potencia"), "sensor.descalcificador_power");
  assert.equal(defaultEntity("energia"), "sensor.descalcificador_energy");
  assert.equal(defaultEntity("evolucion"), "sensor.agua_diaria");
  assert.equal(defaultEntity("agua_semanal"), "sensor.agua_semanal");
  assert.equal(defaultEntity("agua_mensual"), "sensor.agua_mensual_m3");
  assert.equal(defaultEntity("agua_anual"), "sensor.agua_anual_m3");
  assert.equal(defaultEntity("alerta_1_umbral"), "input_number.ecowater_alerta_1");
  assert.equal(defaultEntity("alerta_online"), "input_boolean.alerta_ecowater_online");
  // Integration entities resolve from the selected device.
  assert.equal(defaultEntity("estado"), "");
  assert.equal(defaultEntity("proxima_recarga"), "");
  assert.equal(defaultEntity("hora_recarga"), "");
  assert.equal(defaultEntity("unknown_key"), "");
});

test("integration entity metadata is complete and covers 26 entities", () => {
  const keys = Object.keys(INTEGRATION_ENTITIES);
  assert.equal(keys.length, 26);
  for (const [key, meta] of Object.entries(INTEGRATION_ENTITIES)) {
    assert.ok(Object.hasOwn(DEFAULT_ENTITIES, key), `${key} must exist in DEFAULT_ENTITIES`);
    assert.ok(["sensor", "binary_sensor"].includes(meta.domain), `${key} domain`);
    assert.ok(meta.translationKey, `${key} translationKey`);
    assert.ok(meta.uniqueKey, `${key} uniqueKey`);
  }
  assert.equal(INTEGRATION_ENTITIES.estado.translationKey, "status");
  assert.equal(INTEGRATION_ENTITIES.consumo_hoy.translationKey, "water_usage_today");
  assert.equal(INTEGRATION_ENTITIES.consumo_hoy.uniqueKey, "water_use_today");
  assert.equal(INTEGRATION_ENTITIES.fecha_sal.translationKey, "out_of_salt_on");
  assert.equal(INTEGRATION_ENTITIES.fecha_sal.uniqueKey, "out_of_salt_date");
  assert.equal(INTEGRATION_ENTITIES.aviso_error.domain, "binary_sensor");
});

test("defaultDomain knows the domain of integration and generic entities", () => {
  assert.equal(defaultDomain("estado"), "sensor");
  assert.equal(defaultDomain("consumo_hoy"), "sensor");
  assert.equal(defaultDomain("aviso_error"), "binary_sensor");
  assert.equal(defaultDomain("aviso_mantenimiento"), "binary_sensor");
  assert.equal(defaultDomain("enchufe"), "switch");
  assert.equal(defaultDomain("alerta_1_umbral"), "input_number");
  assert.equal(defaultDomain("alerta_1"), "input_boolean");
  assert.equal(defaultDomain("missing"), "");
});

test("entity groups cover every known entity exactly once", () => {
  const listed = ENTITY_GROUPS.flatMap((group) => group.entities);
  assert.equal(listed.length, Object.keys(DEFAULT_ENTITIES).length);
  assert.deepEqual([...listed].sort(), Object.keys(DEFAULT_ENTITIES).sort());
  for (const def of INTEGRATION_ALERTS) {
    assert.ok(listed.includes(def.key), `${def.key} must be in the editor`);
    assert.ok(Object.hasOwn(DEFAULT_ENTITIES, def.key), `${def.key} must exist in DEFAULT_ENTITIES`);
  }
  for (const def of ALERT_DEFS) {
    for (const key of [def.enabledKey, def.thresholdKey, def.sensorKey]) {
      assert.ok(listed.includes(key), `${def.key}: ${key} must be in the editor`);
      assert.ok(Object.hasOwn(DEFAULT_ENTITIES, key), `${def.key}: ${key} must exist`);
    }
  }
  for (const conn of CONNECTIVITY_ALERTS) {
    assert.ok(listed.includes(conn.enabledKey), `${conn.enabledKey} must be in the editor`);
    assert.ok(Object.hasOwn(DEFAULT_ENTITIES, conn.enabledKey), `${conn.enabledKey} must exist`);
  }
});

test("threshold alert definitions are internally complete", () => {
  assert.deepEqual(
    ALERT_DEFS.map((def) => def.key),
    ["alerta_1", "alerta_2", "sal_nivel", "sal_dias"],
  );
  for (const def of ALERT_DEFS) {
    assert.ok(DEFAULT_ENTITIES[def.thresholdKey], `${def.key}: threshold entity`);
    assert.ok(DEFAULT_ENTITIES[def.enabledKey], `${def.key}: enabled entity`);
    assert.ok(isIntegrationEntity(def.sensorKey), `${def.key}: sensor is an integration entity`);
    assert.match(DEFAULT_ENTITIES[def.thresholdKey], /^input_number\./);
    assert.match(DEFAULT_ENTITIES[def.enabledKey], /^input_boolean\./);
    assert.ok(def.fallback.max > def.fallback.min);
    assert.ok(["above", "below"].includes(def.mode));
  }
  assert.equal(ALERT_DEFS[0].mode, "above");
  assert.equal(ALERT_DEFS[1].mode, "above");
  assert.equal(ALERT_DEFS[2].mode, "below");
  assert.equal(ALERT_DEFS[3].mode, "below");
});

test("connectivity alerts use input_boolean switches", () => {
  assert.deepEqual(
    CONNECTIVITY_ALERTS.map((def) => defaultEntity(def.enabledKey)),
    ["input_boolean.alerta_ecowater_online", "input_boolean.alerta_ecowater_offline"],
  );
});

test("resolveEntities applies trimmed overrides and ignores blank or unknown keys", () => {
  const ids = resolveEntities({
    entities: {
      nivel_sal: "  sensor.sal_piscina  ",
      enchufe: "",
      potencia: "   ",
      not_a_real_key: "sensor.nope",
      energia: 42,
    },
  });
  assert.equal(ids.nivel_sal, "sensor.sal_piscina");
  assert.equal(ids.enchufe, DEFAULT_ENTITIES.enchufe);
  assert.equal(ids.potencia, DEFAULT_ENTITIES.potencia);
  assert.equal(ids.energia, DEFAULT_ENTITIES.energia);
  // Without a registry, non-overridden integration entities stay empty.
  assert.equal(ids.estado, "");
  assert.equal(ids.consumo_hoy, "");
  assert.equal(Object.hasOwn(ids, "not_a_real_key"), false);
  assert.deepEqual(Object.keys(ids).sort(), Object.keys(DEFAULT_ENTITIES).sort());
});

test("resolveEntities tolerates missing or malformed config", () => {
  assert.deepEqual(resolveEntities(undefined), { ...DEFAULT_ENTITIES });
  assert.deepEqual(resolveEntities({}), { ...DEFAULT_ENTITIES });
  assert.deepEqual(resolveEntities({ entities: null }), { ...DEFAULT_ENTITIES });
  assert.deepEqual(resolveEntities({ entities: "nope" }), { ...DEFAULT_ENTITIES });
});

test("countDetectedEntities counts effective entities present in hass.states", () => {
  const states = {
    [DEFAULT_ENTITIES.enchufe]: { state: "on" },
    [DEFAULT_ENTITIES.evolucion]: { state: "12" },
    "sensor.otro_estado": { state: "online" },
  };
  const total = Object.keys(DEFAULT_ENTITIES).length;
  assert.deepEqual(countDetectedEntities({ states }, {}), { found: 2, total });

  const overridden = countDetectedEntities({ states }, { entities: { estado: "sensor.otro_estado" } });
  assert.deepEqual(overridden, { found: 3, total });

  assert.deepEqual(countDetectedEntities(null, {}), { found: 0, total });
  assert.deepEqual(countDetectedEntities({}, {}), { found: 0, total });
});
