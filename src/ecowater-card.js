import "./ecowater-card-editor.js";
import { resolveLanguage, t } from "./i18n.js";
import {
  ALERT_DEFS,
  CONNECTIVITY_ALERTS,
  INTEGRATION_ALERTS,
  INTEGRATION_ENTITIES,
  resolveEntities,
} from "./entities.js";
import { fetchRegistry, resolveSelectedDevice } from "./discovery.js";
import {
  alertState,
  buildTodaySeries,
  calendarDayOffset,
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
  precisionFromStep,
  rechargeInfo,
  saltTone,
  statusInfo,
  toNumber,
  valueAtTime,
  valveInfo,
  volumeDigits,
} from "./logic.js";
import {
  formatDate,
  formatDateTime,
  formatDayMonth,
  formatNumber,
  formatRelativeTime,
  formatTime,
  localeTagFor,
  parseDate,
} from "./format.js";
import { CARD_CSS } from "./styles.js";
import {
  CARD_DESCRIPTION,
  CARD_NAME,
  CARD_TAG,
  CARD_VERSION,
  DOCUMENTATION_URL,
  EDITOR_TAG,
  ERROR_TIMEOUT_MS,
  GAUGE_CIRCUMFERENCE,
  GAUGE_RADIUS,
  HISTORY_REFRESH_MS,
  PENDING_TIMEOUT_MS,
  SECTION_KEYS,
  SECTIONS_STORAGE_PREFIX,
  TICK_MS,
} from "./constants.js";

/** Inner SVG height (px) of the evolution chart; the width follows the card. */
const CHART_HEIGHT = 178;
const CHART_PAD = { left: 44, right: 10, top: 18, bottom: 24 };

/** Runtime overrides for the collapsible sections (null = use stored/config value). */
function emptySectionState() {
  return Object.fromEntries(SECTION_KEYS.map((key) => [key, null]));
}

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Patch `next` into `current` keeping existing DOM nodes (and focus/drag state) when possible. */
function patchChildren(current, next) {
  const nextNodes = Array.from(next.childNodes);
  nextNodes.forEach((node, i) => {
    const old = current.childNodes[i];
    if (!old) {
      current.appendChild(node);
    } else if (old.nodeType !== node.nodeType || old.nodeName !== node.nodeName) {
      current.replaceChild(node, old);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      for (const { name } of Array.from(old.attributes)) {
        if (!node.hasAttribute(name)) old.removeAttribute(name);
      }
      for (const { name, value } of Array.from(node.attributes)) {
        if (old.getAttribute(name) !== value) old.setAttribute(name, value);
      }
      patchChildren(old, node);
    } else if (old.nodeValue !== node.nodeValue) {
      old.nodeValue = node.nodeValue;
    }
  });
  while (current.childNodes.length > nextNodes.length) {
    current.removeChild(current.lastChild);
  }
}

class EcowaterCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._hass = null;
    this._renderedSignature = null;
    this._renderedSliders = {};
    this._dragging = null;
    this._busy = null;
    this._error = null;
    this._errorTimer = null;
    this._pending = {};
    this._configured = false;
    this._sectionOpen = emptySectionState();
    this._sectionPrefs = null;
    this._prefsKey = null;
    this._prefsLoaded = false;
    this._prefsLoading = false;
    this._prefsToken = 0;
    this._prefsCleared = {};
    this._onLocationChanged = () => this._handleLocationChange();
    this._registry = { status: "idle", devices: [], entities: [], areas: [] };
    this._registryToken = 0;
    this._history = {
      entityId: null,
      dayKey: null,
      status: "idle",
      points: [],
      fetchedAt: 0,
      error: null,
      token: 0,
    };
    this._chartWidth = 0;
    this._renderedEvolution = null;
    this._resizeObserver = null;
    this._resizeFrame = null;
    this._ticker = null;
    this._nowBucket = 0;
    this.shadowRoot.addEventListener("click", (e) => this._handleClick(e));
    this.shadowRoot.addEventListener("input", (e) => this._handleInput(e));
    this.shadowRoot.addEventListener("change", (e) => this._handleChange(e));
    this.shadowRoot.addEventListener("pointermove", (e) => this._handleEvolutionPointer(e));
    this.shadowRoot.addEventListener("pointerdown", (e) => this._handleEvolutionPointer(e));
    this.shadowRoot.addEventListener("pointerout", (e) => {
      const target = e.target instanceof Element ? e.target : null;
      const related = e.relatedTarget instanceof Element ? e.relatedTarget : null;
      if (target?.closest(".evo-chart-wrap") && !related?.closest(".evo-chart-wrap")) {
        this._hideEvolutionTip();
      }
    });
    this.shadowRoot.addEventListener("pointercancel", () => {
      this._hideEvolutionTip();
      if (!this._dragging) return;
      this._dragging = null;
      this._renderIfChanged();
    });
  }

  connectedCallback() {
    if (!this._ticker) {
      this._ticker = setInterval(() => {
        this._nowBucket = Math.floor(Date.now() / TICK_MS);
        this._renderIfChanged();
      }, TICK_MS);
    }
    if (!this._resizeObserver && typeof ResizeObserver !== "undefined") {
      this._resizeObserver = new ResizeObserver(() => {
        if (this._resizeFrame) cancelAnimationFrame(this._resizeFrame);
        this._resizeFrame = requestAnimationFrame(() => {
          this._resizeFrame = null;
          this._syncChartWidth();
        });
      });
      this._resizeObserver.observe(this);
    }
    window.addEventListener("location-changed", this._onLocationChanged);
    // If the same element is reused in another view, its remembered key changes.
    if (this._hass && this._prefsKey !== this._storageKey()) {
      this._sectionOpen = emptySectionState();
      this._initSectionPrefs();
      this._renderedSignature = null;
    }
    this._renderIfChanged();
  }

  disconnectedCallback() {
    window.removeEventListener("location-changed", this._onLocationChanged);
    if (this._ticker) {
      clearInterval(this._ticker);
      this._ticker = null;
    }
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
    if (this._resizeFrame) {
      cancelAnimationFrame(this._resizeFrame);
      this._resizeFrame = null;
    }
    if (this._errorTimer) {
      clearTimeout(this._errorTimer);
      this._errorTimer = null;
    }
    this._clearAllPending();
    this._dragging = null;
    this._busy = null;
  }

  static async getConfigElement() {
    await customElements.whenDefined(EDITOR_TAG);
    return document.createElement(EDITOR_TAG);
  }

  static getStubConfig() {
    return {};
  }

  setConfig(config) {
    if (!config || typeof config !== "object" || Array.isArray(config)) {
      throw new Error("Invalid configuration");
    }
    const previous = this._config || {};
    const next = JSON.parse(JSON.stringify(config));
    const cleared = [];
    if (this._configured) {
      for (const key of SECTION_KEYS) {
        const flag = `${key}_collapsed`;
        if ((previous[flag] === true) !== (next[flag] === true)) cleared.push(key);
      }
    }
    this._config = next;
    this._configured = true;
    this._sectionOpen = emptySectionState();
    this._renderedSignature = null;
    this._initSectionPrefs(cleared);
    this._render();
  }

  getConfig() {
    return this._config;
  }

  set hass(hass) {
    this._hass = hass;
    this._reconcilePending();
    if (this._dragging) return;
    this._renderIfChanged();
    this._ensureSectionPrefs();
  }

  get hass() {
    return this._hass;
  }

  getCardSize() {
    let size = 10;
    if (this._config.show_evolution !== false) {
      size += this._isSectionOpen("evolution") ? 6 : 1;
    }
    if (this._config.show_equipment !== false) {
      size += this._isSectionOpen("equipment") ? 4 : 1;
    }
    if (this._config.show_power !== false) {
      size += this._isSectionOpen("power") ? 3 : 1;
    }
    if (this._config.show_alert_settings !== false) {
      size += this._isSectionOpen("alerts") ? 10 : 1;
    }
    return size;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  // ---------------------------------------------------------------------------
  // Data helpers
  // ---------------------------------------------------------------------------

  _lang() {
    return resolveLanguage(this._hass, this._config.language);
  }

  _l(key, vars) {
    return t(this._lang(), key, vars);
  }

  _localeTag() {
    return localeTagFor(this._lang(), this._hass?.locale?.language, this._config.language);
  }

  _entities() {
    return resolveEntities(this._config, this._registry);
  }

  /**
   * Load the Home Assistant device/entity/area registries once so integration
   * entities can be discovered on the selected Ecowater device. Called after
   * each render; renders again when the registry arrives.
   */
  _ensureRegistry() {
    if (!this._hass || this._registry.status === "loading" || this._registry.status === "ready") return;
    if (this._registry.status === "error") return;
    this._registry = { status: "loading", devices: [], entities: [], areas: [] };
    const token = ++this._registryToken;
    fetchRegistry(this._hass).then((registry) => {
      if (this._registryToken !== token) return;
      this._registry = registry;
      this._renderedSignature = null;
      this._renderIfChanged();
    });
  }

  _state(entityId) {
    return entityId ? this._hass?.states?.[entityId] || null : null;
  }

  _num(entityId) {
    const st = this._state(entityId);
    return isAvailable(st) ? toNumber(st.state) : null;
  }

  _fmt(value, digits = 0) {
    return formatNumber(value, this._localeTag(), digits);
  }

  _unit(entityId, fallback) {
    const unit = this._state(entityId)?.attributes?.unit_of_measurement;
    return displayUnit(unit, fallback);
  }

  /**
   * Whether a collapsible section is open: runtime toggle first, then the
   * remembered user preference, then `<section>_collapsed` from the config.
   */
  _isSectionOpen(key) {
    const override = this._sectionOpen[key];
    if (override !== null && override !== undefined) return override;
    const stored = this._sectionPrefs?.[key];
    if (typeof stored === "boolean") return stored;
    return this._config[`${key}_collapsed`] !== true;
  }

  // ---------------------------------------------------------------------------
  // Remembered section state (HA per-user frontend data + localStorage cache)
  // ---------------------------------------------------------------------------

  /** Current view path (dashboard/view), without trailing slashes. */
  _viewKey() {
    try {
      const path = window.location?.pathname || "";
      return path.replace(/\/+$/, "") || "/";
    } catch {
      return "";
    }
  }

  /**
   * HA user-data / localStorage key for this card.
   * - Explicit `storage_key`: `${prefix}:${storage_key}`; cards/views using the
   *   same key share their collapsed state.
   * - Empty (default): derived from the card's status entity and the current
   *   view path, so the same card on two views remembers independent states.
   */
  _storageKey() {
    const raw = typeof this._config.storage_key === "string" ? this._config.storage_key.trim() : "";
    if (raw) return `${SECTIONS_STORAGE_PREFIX}:${raw}`;
    const ids = this._entities();
    const title = typeof this._config.title === "string" ? this._config.title.trim() : "";
    const anchor = (ids.estado || title || "default").replace(/[^a-zA-Z0-9_.-]+/g, "_");
    const view = this._viewKey();
    return `${SECTIONS_STORAGE_PREFIX}:${anchor}${view ? `:${view}` : ""}`;
  }

  /** Home Assistant navigated to another view without reloading the page. */
  _handleLocationChange() {
    if (!this._hass) return;
    if (this._prefsKey === this._storageKey()) return;
    this._sectionOpen = emptySectionState();
    this._initSectionPrefs();
    this._renderedSignature = null;
    this._renderIfChanged();
  }

  /** Keep only known sections with boolean values; unwraps `{ value }` responses. */
  _normalizeSectionPrefs(raw) {
    let source = raw;
    if (source && typeof source === "object" && !Array.isArray(source) && "value" in source) {
      source = source.value;
    }
    if (!source || typeof source !== "object" || Array.isArray(source)) return null;
    const out = {};
    let count = 0;
    for (const key of SECTION_KEYS) {
      if (typeof source[key] === "boolean") {
        out[key] = source[key];
        count += 1;
      }
    }
    return count ? out : null;
  }

  _readLocalPrefs(key) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? this._normalizeSectionPrefs(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  }

  _writeLocalPrefs(key, prefs) {
    try {
      if (prefs) window.localStorage.setItem(key, JSON.stringify(prefs));
      else window.localStorage.removeItem(key);
    } catch {
      /* storage unavailable (private mode, embedded webviews, ...) */
    }
  }

  /** Store prefs locally right away and mirror them to the HA user profile. */
  _pushUserData(key, prefs) {
    this._writeLocalPrefs(key, prefs);
    const hass = this._hass;
    if (!hass || typeof hass.callWS !== "function") return;
    Promise.resolve()
      .then(() => hass.callWS({ type: "frontend/set_user_data", key, value: prefs }))
      .catch((err) => {
        console.warn("Ecowater Card: could not save section state", err);
      });
  }

  /**
   * Sync the remembered state key with the current config. When a section's
   * `<section>_collapsed` flag is edited, its remembered value is dropped so the
   * new config default applies immediately.
   */
  _initSectionPrefs(cleared = []) {
    const key = this._storageKey();
    if (this._prefsKey !== key) {
      this._prefsKey = key;
      this._prefsLoaded = false;
      this._prefsLoading = false;
      this._prefsToken += 1;
      this._prefsCleared = {};
      this._sectionPrefs = this._readLocalPrefs(key);
    }
    let changed = false;
    for (const section of cleared) {
      this._prefsCleared[section] = true;
      if (this._sectionPrefs && section in this._sectionPrefs) {
        delete this._sectionPrefs[section];
        changed = true;
      }
    }
    if (changed) {
      if (!Object.keys(this._sectionPrefs).length) this._sectionPrefs = null;
      this._pushUserData(key, this._sectionPrefs);
    }
  }

  /**
   * Load the remembered state once per storage key: synchronously from the
   * localStorage cache (already applied in setConfig) and then from Home
   * Assistant's per-user frontend data so it follows the user across devices.
   */
  _ensureSectionPrefs() {
    const hass = this._hass;
    if (!hass) return;
    // The automatic storage key uses the discovered status entity.
    if (this._registry.status !== "ready") return;
    const key = this._storageKey();
    if (this._prefsKey !== key) this._initSectionPrefs();
    if (this._prefsLoaded || this._prefsLoading) return;
    if (typeof hass.callWS !== "function") {
      this._prefsLoaded = true;
      return;
    }
    this._prefsLoading = true;
    const token = ++this._prefsToken;
    Promise.resolve()
      .then(() => hass.callWS({ type: "frontend/get_user_data", key }))
      .then((response) => {
        if (this._prefsKey !== key || this._prefsToken !== token) return;
        this._prefsLoading = false;
        this._prefsLoaded = true;
        const serverPrefs = this._normalizeSectionPrefs(response);
        if (serverPrefs) {
          const rawJson = JSON.stringify(serverPrefs);
          for (const section of Object.keys(this._prefsCleared)) delete serverPrefs[section];
          const normalized = Object.keys(serverPrefs).length ? serverPrefs : null;
          if (JSON.stringify(normalized) !== JSON.stringify(this._sectionPrefs)) {
            this._sectionPrefs = normalized;
            this._writeLocalPrefs(key, normalized);
          }
          // Config edits dropped some remembered section: keep the profile in sync.
          if (normalized === null || JSON.stringify(normalized) !== rawJson) {
            this._pushUserData(key, normalized);
          }
        } else if (this._sectionPrefs) {
          // First run on this profile: seed the user profile with the local cache.
          this._pushUserData(key, this._sectionPrefs);
        }
        // Re-render even when the prefs did not change: the evolution chart waits
        // for this first profile read before fetching history.
        this._renderIfChanged();
      })
      .catch((err) => {
        if (this._prefsKey !== key || this._prefsToken !== token) return;
        this._prefsLoading = false;
        this._prefsLoaded = true;
        console.warn("Ecowater Card: could not load section state", err);
        this._renderIfChanged();
      });
  }

  /** Effective open/closed map for every section, ready to persist. */
  _effectiveSectionPrefs() {
    const out = {};
    for (const key of SECTION_KEYS) out[key] = this._isSectionOpen(key);
    return out;
  }

  // ---------------------------------------------------------------------------
  // Optimistic pending values and error banner
  // ---------------------------------------------------------------------------

  _reconcilePending() {
    for (const key of Object.keys(this._pending)) {
      const pending = this._pending[key];
      const st = this._state(pending.entityId);
      if (!st) continue;
      let matches;
      if (typeof pending.value === "boolean") {
        matches = (st.state === "on") === pending.value;
      } else if (typeof pending.value === "number") {
        const current = toNumber(st.state);
        matches = current !== null && Math.abs(current - pending.value) < 1e-6;
      } else {
        matches = st.state === pending.value;
      }
      if (matches) {
        clearTimeout(pending.timer);
        delete this._pending[key];
      }
    }
  }

  _setPending(key, entityId, value) {
    if (this._pending[key]) clearTimeout(this._pending[key].timer);
    const timer = setTimeout(() => {
      if (!this._pending[key]) return;
      delete this._pending[key];
      this._renderIfChanged();
    }, PENDING_TIMEOUT_MS);
    this._pending[key] = { entityId, value, timer };
  }

  _clearPending(key) {
    if (!this._pending[key]) return;
    clearTimeout(this._pending[key].timer);
    delete this._pending[key];
  }

  _clearAllPending() {
    for (const key of Object.keys(this._pending)) {
      clearTimeout(this._pending[key].timer);
      delete this._pending[key];
    }
  }

  _showError(err) {
    this._error = err?.message || String(err || "Error");
    if (this._errorTimer) clearTimeout(this._errorTimer);
    this._errorTimer = setTimeout(() => {
      this._errorTimer = null;
      this._error = null;
      this._renderIfChanged();
    }, ERROR_TIMEOUT_MS);
  }

  _clearError() {
    if (this._errorTimer) {
      clearTimeout(this._errorTimer);
      this._errorTimer = null;
    }
    this._error = null;
  }

  async _run(key, fn) {
    this._busy = key;
    this._clearError();
    this._render();
    try {
      await fn();
    } catch (err) {
      console.error("Ecowater Card: action failed", key, err);
      this._clearPending(key);
      this._showError(err);
    } finally {
      this._busy = null;
      this._render();
    }
  }

  // ---------------------------------------------------------------------------
  // Render scheduling
  // ---------------------------------------------------------------------------

  _entitySignature(ids) {
    const out = [];
    for (const key of Object.keys(ids)) {
      const st = this._state(ids[key]);
      if (!st) {
        out.push([key, 0]);
        continue;
      }
      const attrs = st.attributes || {};
      out.push([key, st.state, attrs.min, attrs.max, attrs.step, attrs.unit_of_measurement]);
    }
    return out;
  }

  _signature() {
    const hass = this._hass;
    if (!hass) return "";
    const ids = this._entities();
    const pending = Object.keys(this._pending)
      .sort()
      .map((key) => [key, this._pending[key].value]);
    return JSON.stringify([
      hass.language,
      hass.locale?.language,
      this._config,
      this._busy,
      this._error,
      this._sectionOpen,
      this._sectionPrefs,
      this._prefsKey,
      this._prefsLoaded,
      this._registry.status,
      this._registry.devices.length,
      this._registry.entities.length,
      this._nowBucket,
      this._chartWidth,
      this._history.entityId,
      this._history.dayKey,
      this._history.status,
      this._history.fetchedAt,
      this._history.points.length,
      pending,
      this._entitySignature(ids),
    ]);
  }

  _renderIfChanged() {
    if (!this._hass || this._dragging) return;
    if (this._signature() !== this._renderedSignature) this._render();
  }

  _render() {
    const hass = this._hass;
    this._renderedSignature = hass ? this._signature() : null;
    this._renderedSliders = {};
    this._renderedEvolution = null;
    const body = hass ? this._cardHTML() : "";
    const template = document.createElement("template");
    template.innerHTML = `<style>${CARD_CSS}</style>${body}`;
    patchChildren(this.shadowRoot, template.content);
    this._syncRangeInputs();
    this._syncChartWidth();
    this._ensureEvolution();
    this._ensureRegistry();
    this._ensureSectionPrefs();
  }

  /** Attribute-patched range inputs keep their dirty value; sync the property from our rendered state. */
  _syncRangeInputs() {
    for (const input of this.shadowRoot.querySelectorAll('input[type="range"][data-key]')) {
      const key = input.dataset.key;
      const meta = this._renderedSliders[key];
      if (!meta || this._dragging === key) continue;
      input.value = meta.value.toFixed(meta.digits);
      input.style.setProperty("--pct", `${meta.pct.toFixed(2)}%`);
    }
  }

  // ---------------------------------------------------------------------------
  // HTML builders
  // ---------------------------------------------------------------------------

  _cardHTML() {
    const hass = this._hass;
    const ids = this._entities();
    const anyEntity = Object.values(ids).some((id) => Boolean(id && hass.states?.[id]));
    let messageKey = null;
    let messageVars;
    if (this._registry.status !== "ready") {
      // Wait for the device registry before judging the configuration.
      if (!anyEntity) messageKey = "loading_device";
    } else {
      const resolution = resolveSelectedDevice(this._config, this._registry);
      const integrationResolved = Object.keys(INTEGRATION_ENTITIES).some((key) => Boolean(ids[key]));
      if (!integrationResolved && resolution.reason === "none") {
        messageKey = "no_device";
      } else if (!integrationResolved && resolution.reason === "ambiguous") {
        messageKey = "choose_device";
      } else if (!integrationResolved && resolution.reason === "missing") {
        messageKey = "device_not_found";
        messageVars = { device: resolution.wanted };
      } else if (!anyEntity) {
        messageKey = "no_entities";
      }
    }
    if (messageKey) {
      return `<div class="card">
        <div class="empty">
          <div class="logo"><ha-icon icon="mdi:water-opacity"></ha-icon></div>
          <div class="empty-text">${esc(this._l(messageKey, messageVars))}</div>
        </div>
      </div>`;
    }

    const showAlerts = this._config.show_alerts !== false;
    const showConsumption = this._config.show_consumption !== false;
    const showEvolution = this._config.show_evolution !== false;
    const showEquipment = this._config.show_equipment !== false;
    const showPower = this._config.show_power !== false;
    const showAlertSettings = this._config.show_alert_settings !== false;

    return `<div class="card">
      ${this._headerHTML(ids)}
      ${this._errorHTML()}
      ${showAlerts ? this._bannersHTML(ids) : ""}
      ${this._heroHTML(ids, showConsumption)}
      ${showEvolution ? this._evolutionHTML(ids, showConsumption) : ""}
      ${showEquipment ? this._equipmentHTML(ids) : ""}
      ${showPower ? this._powerHTML(ids) : ""}
      ${showAlertSettings ? this._alertsHTML(ids) : ""}
    </div>`;
  }

  _status(ids) {
    return statusInfo({
      estado: this._state(ids.estado),
      estadoRecarga: this._state(ids.estado_recarga),
      valvula: this._state(ids.valvula),
    });
  }

  _headerHTML(ids) {
    const status = this._status(ids);
    const live = status.status === "online" || status.status === "recharging";
    const title =
      typeof this._config.title === "string" && this._config.title.trim()
        ? this._config.title.trim()
        : "Ecowater";
    let subtitle = "";
    if (this._config.show_subtitle !== false) {
      subtitle =
        typeof this._config.subtitle === "string" && this._config.subtitle.trim()
          ? this._config.subtitle.trim()
          : this._l("subtitle");
    }
    return `<header class="head">
      <div class="brand">
        <div class="logo ${live ? "live" : ""}"><ha-icon icon="mdi:water-opacity"></ha-icon></div>
        <div class="titles">
          <div class="title">${esc(title)}</div>
          ${subtitle ? `<div class="subtitle">${esc(subtitle)}</div>` : ""}
        </div>
      </div>
      <span class="status tone-${status.tone} ${status.status}">
        <span class="status-dot"></span><span>${esc(this._l(status.labelKey))}</span>
      </span>
    </header>`;
  }

  _errorHTML() {
    if (!this._error) return "";
    return `<div class="alert tone-red" role="alert">
      <div class="alert-head">
        <ha-icon icon="mdi:alert-circle-outline"></ha-icon>
        <span class="grow">${esc(this._l("action_failed", { error: this._error }))}</span>
        <button type="button" class="icon-btn" data-action="dismiss-error" aria-label="${esc(this._l("dismiss"))}">
          <ha-icon icon="mdi:close"></ha-icon>
        </button>
      </div>
    </div>`;
  }

  _bannersHTML(ids) {
    const blocks = [];
    const status = this._status(ids);
    if (status.status === "offline") {
      const last = this._state(ids.ultima_actualizacion);
      const lastText = isAvailable(last)
        ? formatDateTime(last.state, this._localeTag()) || "—"
        : "—";
      blocks.push(`<div class="alert tone-red" role="alert">
        <div class="alert-head"><ha-icon icon="mdi:cloud-off-outline"></ha-icon><span class="grow">${esc(this._l("alert_offline_title"))}</span></div>
        <div class="alert-text">${esc(this._l("alert_offline_text", { time: lastText }))}</div>
      </div>`);
    }

    const statesByKey = {};
    for (const def of INTEGRATION_ALERTS) statesByKey[def.key] = this._state(ids[def.key]);
    const summary = integrationAlerts(statesByKey, INTEGRATION_ALERTS);
    if (summary.errors.length) {
      blocks.push(
        this._alertBlock(
          "red",
          "mdi:alert-circle-outline",
          this._l("alert_error_title"),
          summary.errors,
          ids,
        ),
      );
    }
    if (summary.warnings.length) {
      blocks.push(
        this._alertBlock(
          "amber",
          "mdi:alert-outline",
          this._l("alert_warning_title"),
          summary.warnings,
          ids,
        ),
      );
    }
    return blocks.join("");
  }

  _alertBlock(tone, icon, title, defs, ids) {
    const chips = defs
      .map(
        (def) =>
          `<button type="button" class="chip tone-${tone}" ${this._moreInfoAttrs(ids[def.key])}><ha-icon icon="${def.icon}"></ha-icon>${esc(this._l(def.labelKey))}</button>`,
      )
      .join("");
    return `<div class="alert tone-${tone}" role="alert">
      <div class="alert-head"><ha-icon icon="${icon}"></ha-icon><span>${esc(title)}</span></div>
      <div class="chips">${chips}</div>
    </div>`;
  }

  _nextRechargeInfo(ids) {
    const nextState = this._state(ids.proxima_recarga);
    if (!isAvailable(nextState)) return null;
    const date = parseDate(nextState.state);
    if (!date) return null;
    const now = Date.now();
    const locale = this._localeTag();
    const dayOffset = calendarDayOffset(date, now);
    const time = formatTime(date, locale);
    const dayLong =
      dayOffset === 0
        ? this._l("next_recharge_today")
        : dayOffset === 1
          ? this._l("next_recharge_tomorrow")
          : formatDate(date, locale);
    const dayShort =
      dayOffset === 0
        ? this._l("next_recharge_today")
        : dayOffset === 1
          ? this._l("next_recharge_tomorrow")
          : formatDayMonth(date, locale);
    const whenLong = time ? `${dayLong} · ${time}` : dayLong;
    const whenShort = time ? `${dayShort} · ${time}` : dayShort;
    const daysFromState = this._num(ids.dias_proxima_recarga);
    const daysFromAttr = toNumber(nextState.attributes?.days_until);
    const days = daysFromState ?? daysFromAttr;
    let relative = "";
    if (dayOffset !== 0) {
      if (days !== null) {
        const rounded = Math.max(0, Math.round(days));
        if (rounded > 0) {
          relative = this._l(rounded === 1 ? "next_recharge_in_one" : "next_recharge_in_days", {
            days: rounded,
          });
        }
      } else if (dayOffset !== null && dayOffset > 0) {
        relative = formatRelativeTime(date, locale, now);
      }
    }
    return {
      date,
      dayOffset,
      dayShort,
      whenLong,
      whenShort,
      relative,
      maxDays: toNumber(nextState.attributes?.max_days_between_recharges),
    };
  }

  _heroHTML(ids, showConsumption) {
    const locale = this._localeTag();
    const salt = this._num(ids.nivel_sal);
    const pct = salt === null ? 0 : clamp(salt, 0, 100);
    const tone = saltTone(salt);
    const offset = GAUGE_CIRCUMFERENCE * (1 - pct / 100);
    const days = this._num(ids.dias_sal);
    const gaugeSub = days === null ? "" : this._l("days_left_short", { days: this._fmt(days, 0) });

    const gauge = `<button type="button" class="gauge-wrap tone-${tone} entity-link" ${this._moreInfoAttrs(ids.nivel_sal)} aria-label="${esc(`${this._l("salt_level")}: ${salt === null ? "—" : `${this._fmt(pct, 0)} %`}`)}">
      <svg class="gauge" viewBox="0 0 132 132" aria-hidden="true">
        <circle class="gauge-track" cx="66" cy="66" r="${GAUGE_RADIUS}"></circle>
        <circle class="gauge-arc" cx="66" cy="66" r="${GAUGE_RADIUS}" stroke-dasharray="${GAUGE_CIRCUMFERENCE.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"></circle>
      </svg>
      <span class="gauge-center">
        ${salt === null ? `<span class="gauge-value na">—</span>` : `<span class="gauge-value">${esc(this._fmt(pct, 0))}<span class="pct">%</span></span>`}
        <span class="gauge-label">${esc(this._l("salt_level_short"))}</span>
        ${gaugeSub ? `<span class="gauge-sub">${esc(gaugeSub)}</span>` : ""}
      </span>
    </button>`;

    const today = this._num(ids.consumo_hoy);
    const average = this._num(ids.media_diaria);
    const available = this._num(ids.agua_disponible);
    const capacity = this._num(ids.capacidad_restante);
    const sinceRecharge = this._num(ids.dias_recarga);
    const outOfSaltDate = this._state(ids.fecha_sal);
    const lastRecharge = this._state(ids.ultima_recarga);

    const waterUnit = this._unit(ids.consumo_hoy, "L");
    const availableUnit = this._unit(ids.agua_disponible, "L");
    const capUnit = this._unit(ids.capacidad_restante, "%") || "%";
    const daysUnit = this._unit(ids.dias_sal, "d");

    let outDateText = isAvailable(outOfSaltDate) ? formatDate(outOfSaltDate.state, locale) : "";
    if (!outDateText && days !== null) {
      outDateText = formatDate(new Date(Date.now() + days * 86400000), locale);
    }
    const lastRechargeText = isAvailable(lastRecharge) ? formatDate(lastRecharge.state, locale) : "";

    const metrics = [
      this._metricHTML({
        entityId: ids.consumo_hoy,
        icon: "mdi:water",
        labelKey: "metric_consumption_today",
        value: today,
        digits: 0,
        unit: waterUnit,
        sub:
          average === null
            ? ""
            : this._l("metric_media_sub", { value: `${this._fmt(average, 0)} ${waterUnit}` }),
      }),
      this._metricHTML({
        entityId: ids.agua_disponible,
        icon: "mdi:water-check",
        labelKey: "metric_water_available",
        value: available,
        digits: 0,
        unit: availableUnit,
        sub:
          capacity === null
            ? ""
            : this._l("metric_capacity_sub", {
                value: `${this._fmt(capacity, 0)} ${capUnit}`,
              }),
      }),
      this._metricHTML({
        entityId: ids.dias_sal,
        icon: "mdi:calendar-clock",
        labelKey: "metric_salt_days",
        value: days,
        digits: 0,
        unit: daysUnit,
        sub: this._l("metric_salt_days_sub", { date: outDateText || this._l("no_date") }),
      }),
      this._metricHTML({
        entityId: ids.dias_recarga,
        icon: "mdi:refresh",
        labelKey: "metric_days_since_recharge",
        value: sinceRecharge,
        digits: 0,
        unit: daysUnit,
        sub: this._l("metric_last_recharge_sub", {
          date: lastRechargeText || this._l("no_date"),
        }),
      }),
    ].join("");

    const compare = showConsumption ? this._compareHTML(ids, today, average, waterUnit) : "";
    const nextInfo = this._nextRechargeInfo(ids);
    const nextNote = nextInfo
      ? `<div class="note${nextInfo.dayOffset !== null && nextInfo.dayOffset <= 1 ? "" : " info"}"><ha-icon icon="mdi:calendar-clock"></ha-icon><span>${esc(
          nextInfo.relative
            ? this._l("next_recharge_note_relative", {
                when: nextInfo.whenLong,
                relative: nextInfo.relative,
              })
            : this._l("next_recharge_note", { when: nextInfo.whenLong }),
        )}</span></div>`
      : "";

    return `<section class="hero" aria-label="${esc(this._l("salt_level"))}">
      ${gauge}
      <div class="metrics">${metrics}</div>
    </section>
    ${nextNote}
    ${compare}`;
  }

  _metricHTML({ entityId, icon, labelKey, value, digits, unit, sub }) {
    const label = this._l(labelKey);
    const valueHtml =
      value === null
        ? `<span class="metric-value na">—</span>`
        : `<span class="metric-value">${esc(this._fmt(value, digits))}${unit ? `<span class="unit">${esc(unit)}</span>` : ""}</span>`;
    return `<button type="button" class="metric entity-link" ${this._moreInfoAttrs(entityId)}>
      <span class="metric-top"><ha-icon icon="${icon}"></ha-icon><span>${esc(label)}</span></span>
      ${valueHtml}
      ${sub ? `<span class="metric-sub">${esc(sub)}</span>` : ""}
    </button>`;
  }

  _compareHTML(ids, today, average, unit) {
    if (today === null || average === null || average <= 0) return "";
    const consumptionDefs = ALERT_DEFS.filter((def) => def.mode === "above");

    const thresholds = [];
    const legend = [
      `<span class="legend-item"><span class="legend-dot avg"></span>${esc(this._l("consumption_avg_legend", { value: `${this._fmt(average, 0)} ${unit}` }))}</span>`,
    ];
    let hot = false;
    let deltaTone = "blue";

    consumptionDefs.forEach((def, index) => {
      const enabledSt = this._state(ids[def.enabledKey]);
      const pending = this._pending[def.enabledKey];
      const enabled =
        pending && typeof pending.value === "boolean" ? pending.value : isOn(enabledSt);
      const threshold = this._num(ids[def.thresholdKey]);
      if (!enabled || threshold === null) return;
      thresholds.push({
        key: def.key,
        value: threshold,
        label: def.labelKey,
        tone: def.triggeredTone,
      });
      legend.push(
        `<span class="legend-item tone-${def.triggeredTone}"><span class="legend-dot"></span>${esc(this._l("consumption_alert_legend", { n: index + 1, value: `${this._fmt(threshold, 0)} ${unit}` }))}</span>`,
      );
      if (today > threshold) {
        hot = true;
        deltaTone = def.triggeredTone;
      }
    });

    const delta = consumptionDelta(today, average);
    if (!delta) return "";
    let deltaText;
    if (delta.direction === "equal") {
      deltaText = this._l("consumption_delta_equal");
      if (deltaTone === "blue") deltaTone = "green";
    } else if (delta.direction === "below") {
      deltaText = this._l("consumption_delta_below", { pct: delta.pct });
      if (!hot) deltaTone = "green";
    } else {
      deltaText = this._l("consumption_delta_above", { pct: delta.pct });
      if (!hot) deltaTone = "amber";
    }

    const scale = consumptionScale({ today, average, thresholds });
    if (!scale) return "";
    const markers = scale.markers
      .map(
        (marker) =>
          `<span class="bar-marker tone-${marker.tone}" style="left:${marker.pct.toFixed(2)}%"></span>`,
      )
      .join("");

    return `<div class="compare" role="img" aria-label="${esc(this._l("consumption_bar_aria"))}">
      <div class="compare-head">
        <span class="compare-title"><ha-icon icon="mdi:gauge"></ha-icon>${esc(this._l("consumption_title"))}</span>
        <span class="compare-delta tone-${deltaTone}">${esc(deltaText)}</span>
      </div>
      <div class="bar">
        <span class="bar-fill ${hot ? "hot" : ""}" style="width:${scale.todayPct.toFixed(2)}%"></span>
        <span class="bar-avg" style="left:${scale.avgPct.toFixed(2)}%"></span>
        ${markers}
      </div>
      <div class="compare-legend">${legend.join("")}</div>
    </div>`;
  }

  /**
   * Collapsible section header. The whole row is a button so the section can be
   * folded from anywhere on the header; `actions` holds the summary chips.
   */
  _sectionHeadHTML(key, titleKey, actions = "") {
    const open = this._isSectionOpen(key);
    const title = this._l(titleKey);
    return `<button type="button" class="section-head" data-action="collapse" data-section="${key}" aria-expanded="${open}" aria-label="${esc(this._l(open ? "section_hide" : "section_show", { name: title }))}">
      <span class="section-title">${esc(title)}</span>
      <span class="section-actions">
        ${actions}
        <span class="section-btn" aria-hidden="true"><ha-icon icon="${open ? "mdi:chevron-up" : "mdi:chevron-down"}"></ha-icon></span>
      </span>
    </button>`;
  }

  // ---------------------------------------------------------------------------
  // Evolution chart (today's cumulative usage from Home Assistant history)
  // ---------------------------------------------------------------------------

  /** Entity whose history feeds the chart: `evolucion`, or `consumo_hoy` when missing. */
  _evolutionSource(ids) {
    if (this._state(ids.evolucion)) return ids.evolucion;
    if (this._state(ids.consumo_hoy)) return ids.consumo_hoy;
    return null;
  }

  /**
   * Fetch today's history only while the section is open (lazy), reusing the
   * cached points for HISTORY_REFRESH_MS. Called after every render.
   */
  _ensureEvolution() {
    if (!this._hass || this._config.show_evolution === false || !this._isSectionOpen("evolution")) return;
    // Wait for the remembered section state so a collapsed chart never fetches history.
    if (!this._prefsLoaded && typeof this._hass.callWS === "function") return;
    const ids = this._entities();
    const entityId = this._evolutionSource(ids);
    const now = Date.now();
    const dayKey = dayKeyOf(now);
    const history = this._history;

    if (history.entityId !== entityId || history.dayKey !== dayKey) {
      history.token += 1;
      history.entityId = entityId;
      history.dayKey = dayKey;
      history.status = "idle";
      history.points = [];
      history.fetchedAt = 0;
      history.error = null;
    }
    if (!entityId || history.status === "loading") return;
    if (history.status === "ready" && now - history.fetchedAt < HISTORY_REFRESH_MS) return;
    if (history.status === "error" && now - history.fetchedAt < HISTORY_REFRESH_MS) return;
    if (typeof this._hass.callWS !== "function") {
      history.status = "error";
      history.fetchedAt = now;
      history.error = "callWS unavailable";
      return;
    }

    history.status = "loading";
    history.error = null;
    const token = ++history.token;
    const start = dayStartOf(now);
    const request = {
      type: "history/history_during_period",
      start_time: new Date(start).toISOString(),
      end_time: new Date(now).toISOString(),
      entity_ids: [entityId],
      minimal_response: true,
      no_attributes: true,
      significant_changes_only: false,
    };
    Promise.resolve()
      .then(() => this._hass.callWS(request))
      .then((result) => {
        if (this._history.token !== token) return;
        this._history.status = "ready";
        this._history.points = historySeries(result, entityId);
        this._history.fetchedAt = Date.now();
        this._history.error = null;
        this._renderIfChanged();
      })
      .catch((err) => {
        if (this._history.token !== token) return;
        console.error("Ecowater Card: history request failed", err);
        this._history.status = "error";
        this._history.fetchedAt = Date.now();
        this._history.error = err?.message || String(err || "Error");
        this._renderIfChanged();
      });
  }

  /** Re-render once when the card width changes so the chart keeps 1:1 pixels. */
  _syncChartWidth() {
    const wrap = this.shadowRoot.querySelector(".evo-chart-wrap");
    if (!wrap) return;
    const width = Math.round(wrap.getBoundingClientRect().width);
    if (width > 0 && Math.abs(width - this._chartWidth) >= 2) {
      this._chartWidth = width;
      this._render();
    }
  }

  _evolutionHTML(ids) {
    const open = this._isSectionOpen("evolution");
    const sourceId = this._evolutionSource(ids);
    const unit = sourceId ? this._unit(sourceId, "L") : this._unit(ids.consumo_hoy, "L");
    const today = this._num(ids.consumo_hoy);
    const live = sourceId ? this._num(sourceId) : null;
    const summaryValue = today !== null ? today : live;

    // Collapsed: the header keeps a live summary of today's usage.
    const summary = open
      ? ""
      : `<span class="count-chip tone-blue"><ha-icon icon="mdi:chart-areaspline" style="--mdc-icon-size:12px"></ha-icon><span class="count-chip-label">${esc(
          this._l("evolution_summary", {
            value: summaryValue === null ? "—" : `${this._fmt(summaryValue, 0)} ${unit}`,
          }),
        )}</span></span>`;

    return `<section class="section evolution ${open ? "" : "collapsed"}">
      ${this._sectionHeadHTML("evolution", "section_evolution", summary)}
      <div class="section-body">${open ? this._evolutionBodyHTML(ids, sourceId, live, unit) : ""}</div>
    </section>`;
  }

  _evolutionMessageHTML(kind, icon, text) {
    return `<div class="evo-card evo-state ${kind}">
      <ha-icon icon="${icon}"></ha-icon>
      <span>${esc(text)}</span>
    </div>`;
  }

  _evolutionBodyHTML(ids, sourceId, live, unit) {
    const summary = this._evolutionSummaryHTML(ids);
    let chart;
    if (!sourceId) {
      chart = this._evolutionMessageHTML("info", "mdi:chart-areaspline", this._l("evolution_no_entity"));
    } else {
      const now = Date.now();
      const dayKey = dayKeyOf(now);
      const history = this._history;
      const current = history.entityId === sourceId && history.dayKey === dayKey;
      if (!current || history.status === "idle" || (history.status === "loading" && history.points.length === 0)) {
        chart = this._evolutionMessageHTML("loading", "mdi:chart-areaspline", this._l("evolution_loading"));
      } else if (history.status === "error" && history.points.length === 0) {
        chart = this._evolutionMessageHTML("error", "mdi:alert-circle-outline", this._l("evolution_error"));
      } else {
        const dayStart = dayStartOf(now);
        const dayEnd = nextDayStartOf(now);
        const series = buildTodaySeries(history.points, { now, live, dayStart });
        if (!series) {
          chart = this._evolutionMessageHTML("empty", "mdi:chart-areaspline", this._l("evolution_empty"));
        } else {
          const average = this._num(ids.media_diaria);
          const thresholds = [];
          let alertNumber = 0;
          for (const def of ALERT_DEFS) {
            if (def.mode !== "above") continue;
            alertNumber += 1;
            const enabledSt = this._state(ids[def.enabledKey]);
            const pending = this._pending[def.enabledKey];
            const hasPending = pending && typeof pending.value === "boolean";
            const enabled = hasPending ? pending.value : isOn(enabledSt);
            if (!enabled) continue;
            const value = this._num(ids[def.thresholdKey]);
            if (value !== null && value > 0) {
              thresholds.push({ key: def.key, n: alertNumber, value, tone: def.triggeredTone });
            }
          }
          const peak = Math.max(series.total, average !== null && average > 0 ? average : 0);
          const scale = niceScale(peak);
          chart = this._evolutionChartHTML({
            series,
            average,
            thresholds,
            scale,
            unit,
            now,
            dayStart,
            dayEnd,
            sourceId,
          });
        }
      }
    }
    return `${chart}${summary}`;
  }

  /**
   * Current-period totals under the chart (week, month, year and daily average).
   * Today's total is already the chart's headline chip. Hidden when none of the
   * four entities exist, so installations without these helpers stay clean.
   */
  _evolutionSummaryHTML(ids) {
    const items = [
      { entityId: ids.agua_semanal, icon: "mdi:calendar-week", labelKey: "period_week" },
      { entityId: ids.agua_mensual, icon: "mdi:calendar-month", labelKey: "period_month" },
      { entityId: ids.agua_anual, icon: "mdi:calendar", labelKey: "period_year" },
      { entityId: ids.media_diaria, icon: "mdi:scale-balance", labelKey: "period_avg_daily" },
    ];
    const values = items.map((item) => this._num(item.entityId));
    if (values.every((value) => value === null)) return "";
    const tiles = items.map((item, index) => {
      const value = values[index];
      const unit = value === null ? "" : this._unit(item.entityId, "");
      return this._tileHTML({
        entityId: item.entityId,
        icon: item.icon,
        labelKey: item.labelKey,
        value: value === null ? "—" : this._fmt(value, volumeDigits(unit, value)),
        unit,
        na: value === null,
      });
    });
    return `<div class="tiles evo-periods">${tiles.join("")}</div>`;
  }

  _evolutionChartHTML({ series, average, thresholds, scale, unit, now, dayStart, dayEnd, sourceId }) {
    const width = clamp(Math.round(this._chartWidth || 320), 220, 1200);
    const height = CHART_HEIGHT;
    const { left, right, top, bottom } = CHART_PAD;
    const plotW = width - left - right;
    const plotH = height - top - bottom;
    const span = Math.max(dayEnd - dayStart, 1);
    const locale = this._localeTag();
    const xOf = (t) => left + clamp((t - dayStart) / span, 0, 1) * plotW;
    const yOf = (v) => top + plotH * (1 - clamp(v / scale.max, 0, 1));
    const tickDigits = precisionFromStep(scale.step);

    const yGrid = scale.ticks
      .map((tick) => {
        const y = yOf(tick);
        const label = `${formatNumber(tick, locale, tickDigits)} ${unit}`.trim();
        return `<line class="evo-grid-line" x1="${left}" y1="${y.toFixed(1)}" x2="${(left + plotW).toFixed(1)}" y2="${y.toFixed(1)}"></line><text class="evo-axis evo-y-label" x="${left - 7}" y="${(y + 3).toFixed(1)}" text-anchor="end">${esc(label)}</text>`;
      })
      .join("");

    const xTicks = [0, 1, 2, 3, 4]
      .map((i) => {
        const x = left + plotW * (i / 4);
        const hour = String(i * 6).padStart(2, "0");
        const anchor = i === 0 ? "start" : i === 4 ? "end" : "middle";
        return `<text class="evo-axis" x="${x.toFixed(1)}" y="${height - 7}" text-anchor="${anchor}">${hour}:00</text>`;
      })
      .join("");

    const refs = [];
    const legend = [
      `<span class="legend-item"><span class="evo-swatch solid"></span>${esc(this._l("evolution_today_legend"))}</span>`,
    ];
    if (average !== null && average > 0) {
      const y = yOf(average);
      refs.push(
        `<line class="evo-ref avg" x1="${left}" y1="${y.toFixed(1)}" x2="${(left + plotW).toFixed(1)}" y2="${y.toFixed(1)}"></line>`,
      );
      legend.push(
        `<span class="legend-item"><span class="evo-swatch dashed avg"></span>${esc(
          this._l("consumption_avg_legend", { value: `${this._fmt(average, 0)} ${unit}` }),
        )}</span>`,
      );
    }
    for (const threshold of thresholds) {
      if (threshold.value > scale.max) continue;
      const y = yOf(threshold.value);
      refs.push(
        `<line class="evo-ref th tone-${threshold.tone}" x1="${left}" y1="${y.toFixed(1)}" x2="${(left + plotW).toFixed(1)}" y2="${y.toFixed(1)}"></line>`,
      );
      legend.push(
        `<span class="legend-item tone-${threshold.tone}"><span class="evo-swatch dashed"></span>${esc(
          this._l("consumption_alert_legend", {
            n: threshold.n,
            value: `${this._fmt(threshold.value, 0)} ${unit}`,
          }),
        )}</span>`,
      );
    }

    const coords = series.points.map((p) => ({ x: xOf(p.t), y: yOf(p.v) }));
    const linePath = coords
      .map((c, index) => `${index === 0 ? "M" : "L"}${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(" ");
    const bottomY = (top + plotH).toFixed(1);
    const lastCoord = coords[coords.length - 1];
    const firstCoord = coords[0];
    const areaPath = `${linePath} L${lastCoord.x.toFixed(1)} ${bottomY} L${firstCoord.x.toFixed(1)} ${bottomY} Z`;

    const nowX = xOf(Math.min(now, dayEnd));
    const nowY = yOf(series.total);
    const labelOnLeft = nowX > left + plotW - 46;
    const nowLabelX = labelOnLeft ? nowX - 6 : nowX + 6;
    const nowAnchor = labelOnLeft ? "end" : "start";
    const nowTime = formatTime(new Date(Math.min(now, dayEnd)), locale);

    this._renderedEvolution = {
      width,
      height,
      left,
      top,
      plotW,
      plotH,
      dayStart,
      dayEnd,
      now,
      points: series.points,
      unit,
      max: scale.max,
    };

    const aria = this._l("evolution_chart_aria", {
      value: `${this._fmt(series.total, 0)} ${unit}`.trim(),
      time: nowTime,
    });
    return `<div class="evo-card">
      <div class="evo-top">
        <span class="evo-title"><ha-icon icon="mdi:chart-areaspline"></ha-icon>${esc(this._l("evolution_accumulated"))}</span>
        <button type="button" class="evo-total tone-blue entity-link" ${this._moreInfoAttrs(sourceId)}>${esc(`${this._fmt(series.total, 0)} ${unit}`.trim())}</button>
      </div>
      <div class="evo-chart-wrap">
        <svg class="evo-chart" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(aria)}">
          <defs>
            <linearGradient id="ew-evo-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" class="evo-grad-top"></stop>
              <stop offset="100%" class="evo-grad-bottom"></stop>
            </linearGradient>
          </defs>
          ${yGrid}
          ${xTicks}
          ${refs.join("")}
          <path class="evo-area" d="${areaPath}"></path>
          <path class="evo-line" d="${linePath}"></path>
          <line class="evo-now-line" x1="${nowX.toFixed(1)}" y1="${top}" x2="${nowX.toFixed(1)}" y2="${top + plotH}"></line>
          <text class="evo-axis evo-now-label" x="${nowLabelX.toFixed(1)}" y="${top - 6}" text-anchor="${nowAnchor}">${esc(this._l("evolution_now"))}</text>
          <circle class="evo-now-dot" cx="${nowX.toFixed(1)}" cy="${nowY.toFixed(1)}" r="4"></circle>
          <line class="evo-cross" x1="0" y1="${top}" x2="0" y2="${top + plotH}"></line>
          <circle class="evo-dot" cx="0" cy="0" r="4.5"></circle>
        </svg>
        <div class="evo-tip" aria-hidden="true"><span class="evo-tip-time"></span><span class="evo-tip-val"></span></div>
      </div>
      <div class="evo-legend">${legend.join("")}</div>
    </div>`;
  }

  _hideEvolutionTip() {
    for (const el of this.shadowRoot.querySelectorAll(".evo-cross.on, .evo-dot.on, .evo-tip.on")) {
      el.classList.remove("on");
    }
  }

  _handleEvolutionPointer(e) {
    const geom = this._renderedEvolution;
    const svg = e.target instanceof Element ? e.target.closest("svg.evo-chart") : null;
    const wrap = svg ? svg.closest(".evo-chart-wrap") : null;
    if (!geom || !svg || !wrap) {
      this._hideEvolutionTip();
      return;
    }
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((e.clientX - rect.left) / rect.width) * geom.width;
    const y = ((e.clientY - rect.top) / rect.height) * geom.height;
    const bottom = geom.top + geom.plotH;
    if (x < geom.left - 8 || x > geom.left + geom.plotW + 8 || y < geom.top - 12 || y > bottom + 8) {
      this._hideEvolutionTip();
      return;
    }

    const nowFrac = clamp((geom.now - geom.dayStart) / Math.max(geom.dayEnd - geom.dayStart, 1), 0, 1);
    const frac = clamp((x - geom.left) / geom.plotW, 0, nowFrac);
    const time = geom.dayStart + frac * (geom.dayEnd - geom.dayStart);
    const value = valueAtTime(geom.points, Math.min(time, geom.now));
    if (value === null) return;

    const px = geom.left + frac * geom.plotW;
    const py = geom.top + geom.plotH * (1 - clamp(value / geom.max, 0, 1));
    const cross = svg.querySelector(".evo-cross");
    const dot = svg.querySelector(".evo-dot");
    if (cross) {
      cross.setAttribute("x1", px.toFixed(1));
      cross.setAttribute("x2", px.toFixed(1));
      cross.classList.add("on");
    }
    if (dot) {
      dot.setAttribute("cx", px.toFixed(1));
      dot.setAttribute("cy", py.toFixed(1));
      dot.classList.add("on");
    }

    const tip = wrap.querySelector(".evo-tip");
    if (!tip) return;
    const wrapRect = wrap.getBoundingClientRect();
    const leftPx = (px / geom.width) * rect.width + (rect.left - wrapRect.left);
    const topPx = (py / geom.height) * rect.height + (rect.top - wrapRect.top);
    const half = 54;
    tip.style.left = `${clamp(leftPx, half, Math.max(half, wrapRect.width - half))}px`;
    tip.style.top = `${Math.max(topPx - 10, 22)}px`;
    const timeEl = tip.querySelector(".evo-tip-time");
    const valueEl = tip.querySelector(".evo-tip-val");
    if (timeEl) timeEl.textContent = formatTime(new Date(time), this._localeTag());
    if (valueEl) {
      const digits = Math.abs(value - Math.round(value)) < 0.05 ? 0 : 1;
      valueEl.textContent = `${this._fmt(value, digits)} ${geom.unit}`.trim();
    }
    tip.classList.add("on");
  }

  _equipmentHTML(ids) {
    const locale = this._localeTag();
    const open = this._isSectionOpen("equipment");
    const status = this._status(ids);
    const recharge = rechargeInfo(this._state(ids.estado_recarga));
    const valve = valveInfo(this._state(ids.valvula));
    const flow = this._num(ids.flujo);
    const flowUnit = this._unit(ids.flujo, "L/min");
    const lastUpdate = this._state(ids.ultima_actualizacion);
    const lastAvailable = isAvailable(lastUpdate);
    const rel = lastAvailable ? formatRelativeTime(lastUpdate.state, locale, Date.now()) : "";
    const abs = lastAvailable ? formatDateTime(lastUpdate.state, locale) : "";
    const nextInfo = this._nextRechargeInfo(ids);
    const rechargeTimeState = this._state(ids.hora_recarga);
    const rechargeTimeValue = isAvailable(rechargeTimeState)
      ? String(rechargeTimeState.state).trim()
      : "";
    const maxDays = this._num(ids.max_dias) ?? nextInfo?.maxDays ?? null;

    let note = "";
    if (status.status === "recharging") {
      const end = this._state(ids.recarga_fin);
      const endTime = isAvailable(end) ? formatTime(end.state, locale) : "";
      note = `<div class="note info"><ha-icon icon="mdi:autorenew"></ha-icon><span>${esc(
        endTime ? this._l("recharging_note", { time: endTime }) : this._l("recharging_note_no_time"),
      )}</span></div>`;
    }

    const nextTile = nextInfo
      ? this._tileHTML({
          entityId: ids.proxima_recarga,
          icon: "mdi:calendar-clock",
          labelKey: "next_recharge_label",
          value: nextInfo.relative || nextInfo.whenShort,
          sub: nextInfo.relative ? nextInfo.whenShort : "",
          text: true,
          tone: nextInfo.dayOffset !== null && nextInfo.dayOffset <= 1 ? "amber" : "",
        })
      : "";
    const rechargeTimeTile = rechargeTimeValue
      ? this._tileHTML({
          entityId: ids.hora_recarga,
          icon: "mdi:clock-outline",
          labelKey: "recharge_time",
          value: rechargeTimeValue,
          sub:
            maxDays !== null
              ? this._l("recharge_time_max", { days: this._fmt(maxDays, 0) })
              : this._l("recharge_time_sub"),
          text: true,
        })
      : "";

    const tiles = [
      this._tileHTML({
        entityId: ids.estado_recarga,
        icon: "mdi:refresh",
        labelKey: "recharge_status",
        value: this._l(recharge.labelKey),
        tone: recharge.tone,
        text: true,
      }),
      this._tileHTML({
        entityId: ids.valvula,
        icon: "mdi:valve",
        labelKey: "valve_position",
        value: this._l(valve.labelKey),
        tone: valve.tone,
        text: true,
      }),
      nextTile,
      rechargeTimeTile,
      this._tileHTML({
        entityId: ids.flujo,
        icon: "mdi:water-pump",
        labelKey: "current_flow",
        value: flow === null ? "—" : this._fmt(flow, 1),
        unit: flow === null ? "" : flowUnit,
        sub: this._l("flow_sub"),
        na: flow === null,
      }),
      this._tileHTML({
        entityId: ids.ultima_actualizacion,
        icon: "mdi:update",
        labelKey: "last_update",
        value: rel || "—",
        sub: abs || this._l("last_update_sub"),
        text: true,
        na: !rel,
      }),
    ].join("");

    const valveSummary = valveInfo(this._state(ids.valvula));
    const nextTone =
      nextInfo && nextInfo.dayOffset !== null && nextInfo.dayOffset <= 1
        ? "amber"
        : "blue";
    const rechargeChip = equipmentRechargeChip({
      recharge,
      status,
      nextWhen: nextInfo?.dayShort,
      nextTone,
    });
    const valveChip = `<span class="count-chip tone-${valveSummary.tone}"><span class="count-chip-label">${esc(this._l(valveSummary.labelKey))}</span></span>`;
    const rechargeChipHtml = rechargeChip
      ? `<span class="count-chip tone-${rechargeChip.tone}">${rechargeChip.icon ? `<ha-icon icon="${rechargeChip.icon}"></ha-icon>` : ""}<span class="count-chip-label">${esc(this._l(rechargeChip.labelKey, rechargeChip.vars))}</span></span>`
      : "";
    const summary = open ? "" : `${valveChip}${rechargeChipHtml}`;

    return `<section class="section equipment ${open ? "" : "collapsed"}">
      ${this._sectionHeadHTML("equipment", "section_equipment", summary)}
      <div class="section-body">
        ${note}
        <div class="tiles">${tiles}</div>
      </div>
    </section>`;
  }

  _tileHTML({ entityId, icon, labelKey, value, unit = "", sub = "", tone = "", text = false, na = false }) {
    const label = this._l(labelKey);
    const valueHtml = `<span class="tile-value ${text ? "text" : ""} ${na ? "na" : ""}">${esc(value)}${unit ? `<span class="unit">${esc(unit)}</span>` : ""}</span>`;
    return `<button type="button" class="tile ${tone ? `tone-${tone}` : ""} entity-link" ${this._moreInfoAttrs(entityId)}>
      <span class="tile-top"><ha-icon icon="${icon}"></ha-icon><span>${esc(label)}</span></span>
      ${valueHtml}
      ${sub ? `<span class="tile-sub">${esc(sub)}</span>` : ""}
    </button>`;
  }

  _powerHTML(ids) {
    const open = this._isSectionOpen("power");
    const plugSt = this._state(ids.enchufe);
    const plugAvailable = isAvailable(plugSt);
    const pending = this._pending.enchufe;
    const hasPending = pending && typeof pending.value === "boolean";
    const on = hasPending ? pending.value : isOn(plugSt);
    const busy = this._busy === "enchufe";
    const disabled = (!plugAvailable && !hasPending) || busy;
    let desc;
    if (!plugAvailable && !hasPending) desc = this._l("plug_unavailable");
    else desc = this._l(on ? "plug_on_desc" : "plug_off_desc");

    const plug = `<button type="button" class="plug tone-blue ${on ? "on" : ""}" role="switch" aria-checked="${on}" data-action="toggle" data-key="enchufe" ${disabled ? "disabled" : ""}>
      <span class="plug-icon"><ha-icon icon="mdi:power-plug"></ha-icon></span>
      <span class="plug-text">
        <span class="plug-name">${esc(this._l("plug_name"))}</span>
        <span class="plug-desc">${esc(desc)}</span>
      </span>
      <span class="mini-switch" aria-hidden="true"><span class="mini-knob"></span></span>
    </button>`;

    const power = this._num(ids.potencia);
    const energy = this._num(ids.energia);
    const powerUnit = this._unit(ids.potencia, "W");
    const energyUnit = this._unit(ids.energia, "kWh");

    const metrics = [
      this._tileHTML({
        entityId: ids.potencia,
        icon: "mdi:flash",
        labelKey: "power_now",
        value: power === null ? "—" : this._fmt(power, Math.abs(power) < 100 ? 1 : 0),
        unit: power === null ? "" : powerUnit,
        na: power === null,
      }),
      this._tileHTML({
        entityId: ids.energia,
        icon: "mdi:lightning-bolt",
        labelKey: "energy_total",
        value: energy === null ? "—" : this._fmt(energy, 2),
        unit: energy === null ? "" : energyUnit,
        na: energy === null,
      }),
    ].join("");

    const offNote =
      plugAvailable && !on && !hasPending
        ? `<div class="note tone-amber"><ha-icon icon="mdi:power-plug-off"></ha-icon><span>${esc(this._l("plug_off_note"))}</span></div>`
        : "";

    // Collapsed: the header keeps a live summary of the plug state (and power when on).
    let summary = "";
    if (!open) {
      const tone = !plugAvailable && !hasPending ? "grey" : on ? "blue" : "grey";
      const powerSuffix =
        on && power !== null ? ` · ${this._fmt(power, Math.abs(power) < 100 ? 1 : 0)} ${powerUnit}` : "";
      summary = `<span class="count-chip tone-${tone}"><ha-icon icon="mdi:power-plug" style="--mdc-icon-size:12px"></ha-icon><span class="count-chip-label">${esc(desc + powerSuffix)}</span></span>`;
    }

    return `<section class="section power ${open ? "" : "collapsed"}">
      ${this._sectionHeadHTML("power", "section_power", summary)}
      <div class="section-body">
        ${plug}
        ${offNote}
        <div class="tiles power-metrics">${metrics}</div>
      </div>
    </section>`;
  }

  _alertsHTML(ids) {
    const open = this._isSectionOpen("alerts");
    let enabledCount = 0;
    let triggeredCount = 0;
    let triggeredTone = "amber";
    const cards = [];

    for (const def of ALERT_DEFS) {
      const enabledSt = this._state(ids[def.enabledKey]);
      const enabledPending = this._pending[def.enabledKey];
      const hasEnabledPending =
        enabledPending && typeof enabledPending.value === "boolean";
      const enabled = hasEnabledPending ? enabledPending.value : isOn(enabledSt);
      const threshold = this._num(ids[def.thresholdKey]);
      const current = this._num(ids[def.sensorKey]);
      const status = alertState({ enabled, threshold, current, mode: def.mode });
      if (enabled) enabledCount += 1;
      if (status === "triggered") {
        triggeredCount += 1;
        if (def.triggeredTone === "red") triggeredTone = "red";
      }
      cards.push(
        this._alertCardHTML(def, ids, { enabled, hasEnabledPending, enabledSt, threshold, current, status }),
      );
    }

    const conns = [];
    for (const conn of CONNECTIVITY_ALERTS) {
      const entityId = ids[conn.enabledKey];
      const st = this._state(entityId);
      const pending = this._pending[conn.enabledKey];
      const hasPending = pending && typeof pending.value === "boolean";
      if (!st && !hasPending) continue;
      const on = hasPending ? pending.value : isOn(st);
      const available = isAvailable(st);
      const busy = this._busy === conn.enabledKey;
      const disabled = (!available && !hasPending) || busy;
      conns.push(`<button type="button" class="conn tone-${conn.tone} ${on ? "on" : ""}" role="switch" aria-checked="${on}" data-action="toggle" data-key="${conn.enabledKey}" ${disabled ? "disabled" : ""}>
        <span class="conn-icon"><ha-icon icon="${conn.icon}"></ha-icon></span>
        <span class="conn-text">
          <span class="conn-name">${esc(this._l(conn.labelKey))}</span>
          <span class="conn-desc">${esc(this._l(conn.descKey))}</span>
        </span>
        <span class="mini-switch" aria-hidden="true"><span class="mini-knob"></span></span>
      </button>`);
    }

    const triggeredChip =
      triggeredCount > 0
        ? `<span class="count-chip tone-${triggeredTone}"><ha-icon icon="mdi:alert-circle-outline" style="--mdc-icon-size:12px"></ha-icon><span class="count-chip-label">${esc(
            this._l(triggeredCount === 1 ? "alerts_triggered_one" : "alerts_triggered_other", {
              count: triggeredCount,
            }),
          )}</span></span>`
        : "";

    const headActions = `${triggeredChip}<span class="count-chip"><span class="count-chip-label">${esc(this._l("alerts_count", { enabled: enabledCount, total: ALERT_DEFS.length }))}</span></span>`;

    return `<section class="section alerts ${open ? "" : "collapsed"}">
      ${this._sectionHeadHTML("alerts", "section_alerts", headActions)}
      <div class="section-body">
        <p class="section-intro">${esc(this._l("alerts_intro"))}</p>
        <div class="alert-grid">${cards.join("")}</div>
        ${conns.length ? `<div class="conn-grid">${conns.join("")}</div>` : ""}
      </div>
    </section>`;
  }

  _sliderMeta(def, st, key) {
    const attrs = st?.attributes || {};
    const min = toNumber(attrs.min) ?? def.fallback.min;
    const maxAttr = toNumber(attrs.max) ?? def.fallback.max;
    const max = maxAttr > min ? maxAttr : min + (def.fallback.max - def.fallback.min);
    const stepAttr = toNumber(attrs.step);
    const step = stepAttr !== null && stepAttr > 0 ? stepAttr : def.fallback.step;
    const stateValue = isAvailable(st) ? toNumber(st.state) : null;
    const pending = this._pending[key];
    const pendingNumber = pending && typeof pending.value === "number" ? pending.value : null;
    const available = stateValue !== null || pendingNumber !== null;
    const rawValue = pendingNumber !== null ? pendingNumber : stateValue ?? min;
    const value = clamp(rawValue, min, max);
    const pct = max > min ? clamp(((value - min) / (max - min)) * 100, 0, 100) : 0;
    const digits = precisionFromStep(step);
    const unit = displayUnit(attrs.unit_of_measurement, def.fallbackUnit);
    return { min, max, step, value, pct, digits, available, unit };
  }

  _alertCardHTML(def, ids, { enabled, hasEnabledPending, enabledSt, current, status }) {
    const name = this._l(def.labelKey);
    const thresholdKey = def.thresholdKey;
    const thresholdSt = this._state(ids[thresholdKey]);
    const meta = this._sliderMeta(def, thresholdSt, thresholdKey);
    this._renderedSliders[thresholdKey] = meta;
    const sliderBusy = this._busy === thresholdKey;
    const sliderDisabled = !meta.available || sliderBusy;
    const thresholdText = meta.available
      ? `${formatNumber(meta.value, this._localeTag(), meta.digits)}${meta.unit ? ` ${meta.unit}` : ""}`
      : "—";

    const enabledAvailable = isAvailable(enabledSt);
    const toggleBusy = this._busy === def.enabledKey;
    const toggleDisabled = (!enabledAvailable && !hasEnabledPending) || toggleBusy;

    let badge;
    if (status === "triggered") {
      badge = { labelKey: "alert_state_triggered", icon: "mdi:alert-circle-outline", tone: def.triggeredTone };
    } else if (status === "armed") {
      badge = { labelKey: "alert_state_armed", icon: "mdi:bell-ring-outline", tone: "green" };
    } else if (status === "unknown") {
      badge = { labelKey: "alert_state_unknown", icon: "mdi:help-circle-outline", tone: "grey" };
    } else {
      badge = { labelKey: "alert_state_paused", icon: "mdi:bell-off-outline", tone: "grey" };
    }

    const currentUnit = this._unit(ids[def.sensorKey], def.fallbackUnit);
    const currentText = this._l(def.currentKey, {
      value:
        current === null
          ? "—"
          : `${this._fmt(current, 0)}${currentUnit ? ` ${currentUnit}` : ""}`,
    });

    const classes = ["alert-card", `tone-${def.tone}`];
    if (enabled) classes.push("on");
    if (status === "triggered") classes.push("triggered");

    return `<div class="${classes.join(" ")}" style="--trigger-tone: var(--ew-${def.triggeredTone})">
      <div class="alert-top">
        <span class="alert-icon"><ha-icon icon="${def.icon}"></ha-icon></span>
        <span class="alert-titles">
          <span class="alert-name">${esc(name)}</span>
          <span class="alert-desc">${esc(this._l(def.descKey))}</span>
        </span>
        <button type="button" class="toggle-btn" role="switch" aria-checked="${enabled}" aria-label="${esc(this._l("alert_toggle_aria", { name }))}" data-action="toggle" data-key="${def.enabledKey}" ${toggleDisabled ? "disabled" : ""}>
          <span class="mini-switch" aria-hidden="true"><span class="mini-knob"></span></span>
        </button>
      </div>
      <div class="alert-slider ${sliderDisabled ? "disabled" : ""} ${sliderBusy ? "busy" : ""}">
        <input type="range" data-key="${thresholdKey}" min="${esc(String(meta.min))}" max="${esc(String(meta.max))}" step="${esc(String(meta.step))}" value="${meta.value.toFixed(meta.digits)}" style="--pct:${meta.pct.toFixed(2)}%" aria-label="${esc(this._l("alert_threshold_aria", { name }))}" ${sliderDisabled ? "disabled" : ""}>
        <output class="threshold-val ${meta.available ? "" : "na"}">${esc(thresholdText)}</output>
      </div>
      <div class="alert-foot">
        <span class="state-badge tone-${badge.tone}"><ha-icon icon="${badge.icon}"></ha-icon>${esc(this._l(badge.labelKey))}</span>
        <span class="alert-current">${esc(currentText)}</span>
      </div>
    </div>`;
  }

  // ---------------------------------------------------------------------------
  // Interactions
  // ---------------------------------------------------------------------------

  /** Attributes that turn an element into a Home Assistant "more info" trigger when its entity exists. */
  _moreInfoAttrs(entityId) {
    if (!this._state(entityId)) return "disabled";
    return `data-action="more-info" data-entity="${esc(entityId)}" title="${esc(this._l("open_history"))}"`;
  }

  _openMoreInfo(entityId) {
    if (!entityId) return;
    this.dispatchEvent(
      new CustomEvent("hass-more-info", {
        detail: { entityId },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _handleClick(e) {
    const target = e.target instanceof Element ? e.target.closest("[data-action]") : null;
    if (!target || target.disabled) return;
    const action = target.dataset.action;
    if (action === "dismiss-error") {
      this._clearError();
      this._render();
    } else if (action === "toggle") {
      this._toggle(target.dataset.key);
    } else if (action === "collapse") {
      const key = target.dataset.section;
      if (key && SECTION_KEYS.includes(key)) {
        if (this._prefsKey !== this._storageKey()) this._initSectionPrefs();
        this._sectionOpen[key] = !this._isSectionOpen(key);
        const prefs = this._effectiveSectionPrefs();
        this._sectionPrefs = prefs;
        // An explicit toggle wins over a still in-flight profile read.
        this._prefsToken += 1;
        this._prefsLoading = false;
        this._prefsLoaded = true;
        this._pushUserData(this._prefsKey, prefs);
        this._render();
      }
    } else if (action === "more-info") {
      this._openMoreInfo(target.dataset.entity);
    }
  }

  _toggle(key) {
    const id = this._entities()[key];
    if (!id) return;
    const st = this._state(id);
    const pending = this._pending[key];
    const hasPending = pending && typeof pending.value === "boolean";
    if ((!isAvailable(st) && !hasPending) || this._busy === key) return;
    const current = hasPending ? pending.value : isOn(st);
    const next = !current;
    const domain = id.split(".")[0];
    if (domain !== "switch" && domain !== "input_boolean") return;
    this._setPending(key, id, next);
    this._run(key, () => this._hass.callService(domain, next ? "turn_on" : "turn_off", { entity_id: id }));
  }

  _sliderDef(key) {
    return ALERT_DEFS.find((def) => def.thresholdKey === key) || null;
  }

  _handleInput(e) {
    const input = e.target;
    if (!(input instanceof HTMLInputElement) || input.type !== "range" || !input.dataset.key) return;
    const def = this._sliderDef(input.dataset.key);
    if (!def) return;
    this._dragging = input.dataset.key;
    const value = parseFloat(input.value);
    if (!Number.isFinite(value)) return;
    const min = parseFloat(input.min);
    const max = parseFloat(input.max);
    const pct = max > min ? clamp(((value - min) / (max - min)) * 100, 0, 100) : 0;
    input.style.setProperty("--pct", `${pct.toFixed(2)}%`);
    const output = input.closest(".alert-slider")?.querySelector(".threshold-val");
    if (output) {
      const digits = precisionFromStep(input.step);
      const unit = this._renderedSliders[input.dataset.key]?.unit || "";
      output.textContent = `${formatNumber(value, this._localeTag(), digits)}${unit ? ` ${unit}` : ""}`;
    }
  }

  _handleChange(e) {
    const input = e.target;
    if (!(input instanceof HTMLInputElement) || input.type !== "range" || !input.dataset.key) return;
    const key = input.dataset.key;
    const def = this._sliderDef(key);
    const id = this._entities()[def?.thresholdKey];
    this._dragging = null;
    if (!id || !def) {
      this._render();
      return;
    }
    const value = parseFloat(input.value);
    if (!Number.isFinite(value) || this._busy === key) {
      this._render();
      return;
    }
    const st = this._state(id);
    const current = isAvailable(st) ? toNumber(st.state) : null;
    if (current !== null && Math.abs(current - value) < 1e-9) {
      this._render();
      return;
    }
    this._setPending(key, id, value);
    this._run(key, () =>
      this._hass.callService("input_number", "set_value", { entity_id: id, value }),
    );
  }
}

customElements.define(CARD_TAG, EcowaterCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: CARD_TAG,
  name: CARD_NAME,
  description: CARD_DESCRIPTION,
  preview: true,
  documentationURL: DOCUMENTATION_URL,
});

console.info(
  `%c ECOWATER-CARD %c v${CARD_VERSION} `,
  "color: white; background: #0ea5e9; font-weight: 700;",
  "color: #0ea5e9; background: white; font-weight: 700;",
);
