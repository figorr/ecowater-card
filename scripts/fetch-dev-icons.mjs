#!/usr/bin/env node
/**
 * Refreshes `dev/icons.json`: MDI SVG paths used by the dev harness to mock `<ha-icon>`.
 * Usage: node scripts/fetch-dev-icons.mjs
 */
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ICONS = [
  // Card
  "water-opacity",
  "shaker-outline",
  "calendar-clock",
  "calendar-alert",
  "refresh",
  "autorenew",
  "gauge",
  "valve",
  "update",
  "water",
  "water-check",
  "water-alert",
  "water-pump",
  "water-outline",
  "power-plug",
  "power-plug-off",
  "flash",
  "lightning-bolt",
  "cloud-check-outline",
  "cloud-off-outline",
  "alert-circle-outline",
  "alert-outline",
  "bell-ring-outline",
  "bell-off-outline",
  "help-circle-outline",
  "chevron-up",
  "chevron-down",
  "close",
  "wrench-outline",
  // Evolution chart + period tiles
  "chart-areaspline",
  "calendar-week",
  "calendar-month",
  "calendar",
  "scale-balance",
  // Editor
  "information-outline",
  "palette",
  "cog-outline",
];

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const result = {};

for (const name of ICONS) {
  const url = `https://cdn.jsdelivr.net/npm/@mdi/svg@latest/svg/${name}.svg`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${name}: HTTP ${response.status}`);
  }
  const svg = await response.text();
  const match = svg.match(/\sd="([^"]+)"/);
  if (!match) throw new Error(`No path found in ${name}`);
  result[name] = match[1];
}

const target = join(root, "dev", "icons.json");
await writeFile(target, `${JSON.stringify(result, null, 2)}\n`, "utf8");
console.log(`Wrote ${Object.keys(result).length} icons to ${target}`);
