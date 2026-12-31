export const CARD_TAG = "ecowater-card";
export const EDITOR_TAG = "ecowater-card-editor";
export const CARD_NAME = "Ecowater Card";
export const CARD_VERSION = "1.0.0";
export const CARD_DESCRIPTION =
  "Monitor and control your Ecowater water softener, its alerts and smart plug";
export const DOCUMENTATION_URL = "https://github.com/figorr/ecowater-card";

export const GAUGE_RADIUS = 54;
export const GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;

export const PENDING_TIMEOUT_MS = 8000;
export const ERROR_TIMEOUT_MS = 9000;
export const TICK_MS = 30000;
/** How long the evolution chart reuses a fetched history before refreshing. */
export const HISTORY_REFRESH_MS = 5 * 60 * 1000;

/** Collapsible sections, in display order. */
export const SECTION_KEYS = ["evolution", "equipment", "power", "alerts"];
/** Prefix of the user-data / localStorage key that stores the open/closed state. */
export const SECTIONS_STORAGE_PREFIX = "ecowater-card-sections";

/** Salt level thresholds (%). */
export const SALT_OK = 40;
export const SALT_WARN = 20;

/** Remaining capacity thresholds (%). */
export const CAPACITY_OK = 40;
export const CAPACITY_WARN = 20;
