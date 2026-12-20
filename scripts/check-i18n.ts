import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * EN/BN message parity gate (docs/08 §6.8, §9).
 * Fails when the two catalogs have different key sets, empty values, or
 * mismatched interpolation placeholders (e.g. `{name}`).
 *
 * Usage: npm run check:i18n
 */

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

const MESSAGES_DIR = resolve(process.cwd(), "src/messages");
const PAIR = [
  ["en", "bn"],
] as const;

function isRecord(value: unknown): value is Record<string, Json> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function flatten(value: Json, prefix = "", out = new Map<string, string>()): Map<string, string> {
  if (isRecord(value)) {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, out);
    }
    return out;
  }
  if (typeof value === "string") {
    out.set(prefix, value);
    return out;
  }
  out.set(prefix, `[non-string:${typeof value}]`);
  return out;
}

function loadCatalog(locale: string): Map<string, string> {
  const file = resolve(MESSAGES_DIR, `${locale}.json`);
  // Strip a UTF-8 BOM if an editor added one; JSON.parse rejects it.
  const parsed = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, "")) as Json;
  if (!isRecord(parsed)) throw new Error(`${locale}.json must contain a JSON object`);
  return flatten(parsed);
}

function placeholders(value: string): string[] {
  return [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
}

let failures = 0;
function fail(message: string) {
  failures += 1;
  console.error(`✗ ${message}`);
}

for (const [base, other] of PAIR) {
  const baseKeys = loadCatalog(base);
  const otherKeys = loadCatalog(other);

  for (const key of baseKeys.keys()) {
    if (!otherKeys.has(key)) fail(`[${base}/${other}] "${key}" exists in ${base} but is missing in ${other}`);
  }
  for (const key of otherKeys.keys()) {
    if (!baseKeys.has(key)) fail(`[${base}/${other}] "${key}" exists in ${other} but is missing in ${base}`);
  }

  for (const [locale, catalog] of [
    [base, baseKeys],
    [other, otherKeys],
  ] as const) {
    for (const [key, value] of catalog) {
      if (value.trim().length === 0) fail(`[${locale}] "${key}" is empty`);
    }
  }

  for (const [key, baseValue] of baseKeys) {
    const otherValue = otherKeys.get(key);
    if (otherValue === undefined) continue;
    const a = placeholders(baseValue).join(",");
    const b = placeholders(otherValue).join(",");
    if (a !== b) {
      fail(`[${base}/${other}] "${key}" placeholders differ: {${a}} vs {${b}}`);
    }
  }
}

if (failures > 0) {
  console.error(`\ni18n check failed with ${failures} problem(s).`);
  process.exit(1);
}

const count = loadCatalog("en").size;
console.log(`✓ i18n check passed (${count} keys, EN ↔ BN in sync, no empty values)`);
