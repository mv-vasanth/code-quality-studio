/**
 * Skill packs, restricted to what the caller may see.
 *
 * The full pack list lives in the repo (`Packs/packs.json`) and names skills
 * that may be unfinished. A published build therefore embeds only the part of
 * it that refers to published skills, and the server narrows whatever it reads
 * to the skills visible to *this* caller — so a pack never reveals the name of
 * a skill the caller cannot see.
 */
import { readFileSync, writeFileSync, renameSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { wipSkillsDir } from "./devMode.js";
import { readAllowedPacks } from "./allowList.js";
import { covers, normaliseTier, DEFAULT_PACK_TIER } from "../../src/shared/tiers.js";

/* global __CQZ_PACKS__ */
const EMBEDDED = typeof __CQZ_PACKS__ !== "undefined" ? __CQZ_PACKS__ : null;

function repoPacksFile() {
  // CQZ_PACKS_FILE lets tests (and unusual layouts) point at another list.
  if (process.env.CQZ_PACKS_FILE) return existsSync(process.env.CQZ_PACKS_FILE) ? process.env.CQZ_PACKS_FILE : null;
  const here = dirname(fileURLToPath(import.meta.url));
  return [join(here, "..", "..", "Packs", "packs.json"), join(here, "..", "..", "..", "Packs", "packs.json")].find(existsSync) ?? null;
}

/** Keep only members in `visible`; drop a pack left with none. */
export function restrictPacks(packs, visible) {
  const seen = visible instanceof Set ? visible : new Set(visible);
  return packs
    .map((p) => ({ ...p, skills: p.skills.filter((s) => seen.has(s)) }))
    .filter((p) => p.skills.length);
}

/** Every pack in the repo (owner's checkout only), or null where the repo is absent. */
export function fullPacks() {
  const file = repoPacksFile();
  return file ? JSON.parse(readFileSync(file, "utf8")) : null;
}

/**
 * The packs this caller may see, each with `enabled` (allowed for users).
 *
 * A pack is visible to users only when the owner has allowed it, and even then
 * lists only skills the caller can see. Developer mode sees every pack, with
 * the switch state. Where the repo is absent (a published install) the packs
 * embedded at build time — already limited to allowed ones — are used as is.
 */
/**
 * Update one pack in Packs/packs.json: its name, description, Featured flag
 * and membership. The slug is the pack's identity — it is in install commands
 * people have already copied — so it cannot be changed here.
 *
 * `knownSkills` is every skill that exists, not just the visible ones: the
 * owner curates a pack before its skills are released.
 */
export function writePack(slug, patch, knownSkills) {
  const file = repoPacksFile();
  if (!file) throw new Error("This build has no repo behind it, so packs cannot be edited.");
  const packs = JSON.parse(readFileSync(file, "utf8"));
  const i = packs.findIndex((p) => p.slug === slug);
  if (i < 0) throw new Error(`No pack named "${slug}".`);

  const next = { ...packs[i] };
  if (patch.name !== undefined) {
    next.name = String(patch.name).trim();
    if (!next.name) throw new Error("A pack needs a name.");
  }
  if (patch.description !== undefined) {
    next.description = String(patch.description).trim();
    if (!next.description) throw new Error("A pack needs a description.");
  }
  if (patch.featured !== undefined) next.featured = Boolean(patch.featured);
  if (patch.skills !== undefined) {
    const known = knownSkills instanceof Set ? knownSkills : new Set(knownSkills);
    const list = [...new Set(patch.skills.map(String))];
    const unknown = list.filter((s) => !known.has(s));
    if (unknown.length) throw new Error(`Not a skill: ${unknown.slice(0, 3).join(", ")}`);
    if (!list.length) throw new Error("A pack needs at least one skill.");
    next.skills = list;
  }
  // `enabled` is computed from the allow-list; it must never be stored here.
  delete next.enabled;
  packs[i] = next;

  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(packs, null, 2) + "\n");
  renameSync(tmp, file);
  return next;
}

export function loadPacks({ visibleSlugs, dev = false, held = "free" }) {
  const all = fullPacks();
  const wipDir = wipSkillsDir();
  const withTier = (p) => {
    const tier = normaliseTier(p.tier, DEFAULT_PACK_TIER);
    return { ...p, tier, locked: !dev && !covers(held, tier) };
  };
  if (!all) return restrictPacks(EMBEDDED ?? [], visibleSlugs).map((p) => withTier({ ...p, enabled: true }));
  const allowed = wipDir ? readAllowedPacks(wipDir) : new Set();
  const marked = all.map((p) => withTier({ ...p, enabled: allowed.has(p.slug) }));
  return restrictPacks(dev ? marked : marked.filter((p) => p.enabled), visibleSlugs);
}
