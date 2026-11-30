/**
 * Which unfinished skills — and which packs — users may see:
 * `Skills-wip/allowed.json` and `Skills-wip/allowed-packs.json`, each a sorted
 * array of slugs. The owner flips entries from developer mode; the server
 * enforces the list on every request, so a change takes effect at once and
 * needs no rebuild. Build scripts read the same file, so what gets embedded
 * or published matches what users could see at that moment.
 */
import { readFileSync, writeFileSync, existsSync, renameSync } from "fs";
import { join } from "path";

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const allowedFile = (dir) => join(dir, "allowed.json");
export const allowedPacksFile = (dir) => join(dir, "allowed-packs.json");

function readList(file) {
  if (!existsSync(file)) return new Set();
  try {
    const list = JSON.parse(readFileSync(file, "utf8"));
    return new Set(Array.isArray(list) ? list.filter((s) => typeof s === "string") : []);
  } catch {
    return new Set();   // a corrupt file must fail closed: nothing is allowed
  }
}

export const readAllowed = (dir) => readList(allowedFile(dir));
export const readAllowedPacks = (dir) => readList(allowedPacksFile(dir));

function writeList(file, set) {
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify([...set].sort(), null, 2) + "\n");
  renameSync(tmp, file);   // atomic: a reader never sees half a list
}

/** Allow or withdraw one skill. Only a skill that really is in `dir` can be listed. */
export function setAllowed(dir, slug, allowed) {
  if (typeof slug !== "string" || !SLUG.test(slug)) throw new Error("Invalid skill name.");
  if (!existsSync(join(dir, `${slug}.SKILL.md`))) throw new Error(`No unfinished skill named "${slug}".`);
  const next = readAllowed(dir);
  if (allowed) next.add(slug); else next.delete(slug);
  writeList(allowedFile(dir), next);
  return next.has(slug);
}

/**
 * Allow or withdraw a pack. `packSlugs` is the set of packs that exist (the
 * caller knows where they are kept). Allowing a pack also allows the
 * unfinished skills in it — a pack with nothing visible would be pointless.
 * Withdrawing leaves the skills alone: they may belong to other packs.
 */
export function setPackAllowed(dir, slug, allowed, { packSlugs, members = [] }) {
  if (typeof slug !== "string" || !SLUG.test(slug)) throw new Error("Invalid pack name.");
  if (!packSlugs.has(slug)) throw new Error(`No pack named "${slug}".`);
  const next = readAllowedPacks(dir);
  if (allowed) next.add(slug); else next.delete(slug);
  writeList(allowedPacksFile(dir), next);
  const skills = [];
  if (allowed) {
    for (const m of members) {
      if (existsSync(join(dir, `${m}.SKILL.md`))) { setAllowed(dir, m, true); skills.push(m); }
    }
  }
  return { allowed: next.has(slug), skills };
}
