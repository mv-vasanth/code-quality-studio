/**
 * The studio's editable wording, on disk: `Content/studio.json` in the repo.
 *
 * Only overrides are stored (see src/shared/studioContent.js). A published
 * install has no repo, so it uses whatever was embedded at build time and
 * cannot be edited — editing is an owner's act on an owner's checkout.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { cleanOverrides, missingVars } from "../../src/shared/studioContent.js";

/* global __CQZ_CONTENT__ */
const EMBEDDED = typeof __CQZ_CONTENT__ !== "undefined" ? __CQZ_CONTENT__ : null;

/** The repo's content file, or null when there is no repo behind this build. */
export function contentFile({ create = false } = {}) {
  if (process.env.CQZ_CONTENT_FILE) return process.env.CQZ_CONTENT_FILE;
  const here = dirname(fileURLToPath(import.meta.url));
  const roots = [join(here, "..", ".."), join(here, "..", "..", "..")];
  const existing = roots.map((r) => join(r, "Content", "studio.json")).find(existsSync);
  if (existing) return existing;
  // No file yet: only name one where a repo plainly is (Skills/ or Skills-wip/ beside it).
  if (!create) return null;
  const root = roots.find((r) => existsSync(join(r, "Skills")) || existsSync(join(r, "Skills-wip")));
  return root ? join(root, "Content", "studio.json") : null;
}

export function readContent() {
  const file = contentFile();
  if (!file) return EMBEDDED ?? {};
  try { return cleanOverrides(JSON.parse(readFileSync(file, "utf8"))); }
  catch { return {}; }   // a corrupt file falls back to the defaults in code
}

/** Replace the overrides. Returns what was stored, after cleaning. */
export function writeContent(overrides) {
  const file = contentFile({ create: true });
  if (!file) throw new Error("This build has no repo behind it, so its wording cannot be edited.");
  const clean = cleanOverrides(overrides);
  for (const [key, text] of Object.entries(clean)) {
    const missing = missingVars(key, text);
    if (missing.length) throw new Error(`"${key}" must keep ${missing.map((v) => `{${v}}`).join(", ")}.`);
  }
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(clean, null, 2) + "\n");
  renameSync(tmp, file);
  return clean;
}
