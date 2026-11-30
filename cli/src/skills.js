/**
 * Skills — installable agent instruction files.
 *
 * Skills live in the repo's top-level `Skills/` folder as `<slug>.SKILL.md`.
 * They are embedded into the bundle at build time (see embedApp.mjs), so
 * `cqz skill add playwright-e2e` works offline from the published package.
 * Running from source falls back to reading the folder directly.
 *
 * Adding a skill is dropping a file into `Skills/` and rebuilding.
 */
import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync, renameSync, rmSync } from "fs";
import { join, resolve, dirname } from "path";
import { homedir } from "os";
import { fileURLToPath } from "url";
import { parseFrontmatter, slugify, AGENT_FORMATS, toSkill } from "../../src/shared/skillFormats.js";
import { wipSkillsDir } from "./devMode.js";
import { readAllowed } from "./allowList.js";
import { readDrafts } from "./drafts.js";
import { covers, normaliseTier, DEFAULT_SKILL_TIER } from "../../src/shared/tiers.js";

export { parseFrontmatter, slugify };

/* global __CQZ_SKILLS__ */
const EMBEDDED = typeof __CQZ_SKILLS__ !== "undefined" ? __CQZ_SKILLS__ : null;

const SUFFIX = /\.SKILL\.md$/i;

function bundled() {
  if (EMBEDDED) return EMBEDDED;
  const here = dirname(fileURLToPath(import.meta.url));
  const dir = [join(here, "..", "..", "Skills"), join(here, "..", "..", "..", "Skills")].find(existsSync);
  return dir ? readDir(dir) : {};
}

function readDir(dir) {
  const out = {};
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir)) {
    if (SUFFIX.test(f)) out[f.replace(SUFFIX, "")] = readFileSync(join(dir, f), "utf8");
  }
  return out;
}

/** Skills the user added themselves. Per-user, so no sudo and no repo edits. */
export function userSkillsDir() {
  return process.env.CQZ_SKILLS_DIR || join(homedir(), ".cqz", "skills");
}

/**
 * Skills visible to the caller.
 *
 * Everyone sees the published skills (`Skills/`, embedded in the build) and
 * their own library. A skill still in `Skills-wip/` — present only on the
 * owner's checkout — is visible to everyone once the owner has allowed it,
 * and to the owner alone (`dev: true`) otherwise.
 *
 * `enabled` says whether a user may use the skill; `stage` says where it
 * comes from ("live" published, "wip" unfinished) so developer mode can show
 * the toggle. A hidden skill is simply absent from the result.
 *
 * `held` is the caller's licence tier. A skill above it is still listed —
 * people should be able to see what a licence would get them — but marked
 * `locked`, and its text is withheld by get() and install(). The owner in
 * developer mode is never locked out of their own catalogue.
 */
export function listSkills({ dev = false, held = "free" } = {}) {
  const user = readDir(userSkillsDir());
  const out = new Map();
  const wipDir = wipSkillsDir();
  const wip = wipDir ? readDir(wipDir) : {};

  // Embedded skills are what a published install has. On the owner's checkout the
  // folder on disk is authoritative for anything it holds — otherwise a skill
  // that was allowed when this build was made could never be withdrawn.
  for (const [slug, raw] of Object.entries(bundled())) {
    if (slug in wip) continue;
    out.set(slug, { ...toSkill(slug, raw), source: "bundled", stage: "live", enabled: true });
  }

  if (wipDir) {
    const allowed = readAllowed(wipDir);
    for (const [slug, raw] of Object.entries(wip)) {
      const isAllowed = allowed.has(slug);
      if (isAllowed || dev) out.set(slug, { ...toSkill(slug, raw), source: "bundled", stage: "wip", enabled: isAllowed });
    }
  }
  // A user's own skills are theirs: always usable, and they override a bundled one.
  for (const [slug, raw] of Object.entries(user)) out.set(slug, { ...toSkill(slug, raw), source: "user", stage: "live", enabled: true });

  // A local draft shadows the published text for this machine: downloads and
  // installs use it. It never changes whether a skill is released — a draft of
  // something unreleased is ignored, not promoted.
  const drafts = readDrafts();
  for (const [slug, text] of Object.entries(drafts)) {
    const base = out.get(slug);
    if (!base || !base.enabled) continue;
    out.set(slug, { ...base, ...toSkill(slug, text), source: base.source, stage: base.stage, enabled: true, edited: true });
  }

  // Tier last, so it applies to drafts and user skills consistently. A user's
  // own skill is theirs and is never locked.
  return [...out.values()]
    .map((s) => {
      const tier = s.source === "user" ? "free" : normaliseTier(s.meta.tier, DEFAULT_SKILL_TIER);
      return { ...s, tier, locked: !dev && !covers(held, tier) };
    })
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

/**
 * Where a skill's file lives, or null when this build has no repo behind it
 * (a published install carries the text inside the bundle, not on disk).
 * Checked in the same order listSkills prefers: the unfinished folder wins,
 * because that is the copy the owner is working on.
 */
export function skillFilePath(slug) {
  if (typeof slug !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw new Error("Invalid skill name.");
  const here = dirname(fileURLToPath(import.meta.url));
  const user = join(userSkillsDir(), `${slug}.SKILL.md`);
  const candidates = [
    wipSkillsDir() ? join(wipSkillsDir(), `${slug}.SKILL.md`) : null,
    join(here, "..", "..", "Skills", `${slug}.SKILL.md`),
    join(here, "..", "..", "..", "Skills", `${slug}.SKILL.md`),
    user,
  ].filter(Boolean);
  return candidates.find(existsSync) ?? null;
}

/**
 * Overwrite a skill's file. Used by the studio's editor, so the owner can fix
 * a name or strip a licence before anyone downloads it. Written through a
 * temporary file: a half-written SKILL.md would be served to the next reader.
 */
export function writeSkillFile(slug, content) {
  const file = skillFilePath(slug);
  if (!file) throw new Error(`No file on disk for "${slug}" — this build has no repo behind it.`);
  const text = String(content ?? "");
  if (!text.trim()) throw new Error("The skill is empty.");
  if (text.length > 400_000) throw new Error("The skill is too large (400 KB limit).");
  const { meta } = parseFrontmatter(text);
  if (!meta.name || !meta.description) throw new Error("Keep `name:` and `description:` in the frontmatter — the cards and search use them.");
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, text);
  renameSync(tmp, file);
  return { slug, bytes: text.length, path: file };
}

/**
 * Toggle a skill's `featured:` flag — what the owner sees as "favourite",
 * surfaced as a star in developer mode. This is a shared, catalogue-wide
 * property (it decides ordering for every user, via the existing "Featured"
 * sort), not a personal/per-user bookmark — hence owner-only, same gate as
 * the "Allowed for users" switch.
 */
export function setSkillFeatured(slug, featured) {
  const file = skillFilePath(slug);
  if (!file) throw new Error(`No file on disk for "${slug}" — this build has no repo behind it.`);
  const text = readFileSync(file, "utf8");
  const m = text.match(/^(---\r?\n)([\s\S]*?)(\r?\n---)/);
  if (!m) throw new Error(`"${slug}" has no frontmatter to edit.`);
  const [, head, block, tail] = m;
  const nl = head.includes("\r\n") ? "\r\n" : "\n";
  let newBlock;
  if (featured) {
    newBlock = /^featured:/m.test(block)
      ? block.replace(/^featured:.*$/m, "featured: true")
      : (() => {
          const lines = block.split(nl);
          const idx = lines.findIndex((l) => l.startsWith("curator:") || l.startsWith("author:"));
          lines.splice(idx >= 0 ? idx + 1 : lines.length, 0, "featured: true");
          return lines.join(nl);
        })();
  } else {
    newBlock = block.split(nl).filter((l) => !l.startsWith("featured:")).join(nl);
  }
  const newText = head + newBlock + tail + text.slice(m[0].length);
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, newText);
  renameSync(tmp, file);
  return { slug, featured: Boolean(featured) };
}

/** Save a skill to the user's library. Returns the listed skill. */
export function saveUserSkill(content, slugHint) {
  const { meta } = parseFrontmatter(content);
  const slug = slugify(slugHint || meta.name);
  if (!slug) throw new Error("Give the skill a name — either `name:` in its frontmatter or a filename.");
  if (!content.trim()) throw new Error("The skill is empty.");
  if (content.length > 200_000) throw new Error("The skill is too large (200 KB limit).");
  mkdirSync(userSkillsDir(), { recursive: true });
  writeFileSync(join(userSkillsDir(), `${slug}.SKILL.md`), content);
  return listSkills().find((s) => s.slug === slug);
}

/** Only the user's own skills can be removed; bundled ones ship with the build. */
export function removeUserSkill(slug) {
  const clean = slugify(slug);
  const file = join(userSkillsDir(), `${clean}.SKILL.md`);
  if (!clean || !existsSync(file)) return false;
  rmSync(file);
  return true;
}

/** Exact slug first, then a unique prefix (`playwright` → `playwright-e2e`). */
export function findSkill(query, { dev = false, held = "free" } = {}) {
  const q = String(query || "").toLowerCase().replace(SUFFIX, "");
  const all = listSkills({ dev, held });
  const exact = all.find((s) => s.slug.toLowerCase() === q);
  if (exact) return { skill: exact };
  const hits = all.filter((s) => s.slug.toLowerCase().startsWith(q));
  if (hits.length === 1) return { skill: hits[0] };
  return { error: hits.length ? "ambiguous" : "missing", matches: hits };
}

export const AGENTS = Object.fromEntries(Object.entries(AGENT_FORMATS).map(([id, f]) => [id, {
  label: f.label,
  project: (sk) => f.path(sk),
  render: f.render,
  ...(id === "claude-code" ? { global: (sk) => join(homedir(), ".claude", "skills", sk.slug, "SKILL.md") } : {}),
}]));

/** Writes the skill. Returns the path, or throws if it exists without `force`. */
export function installSkill(skill, { agent = "claude-code", global = false, dir = null, force = false } = {}) {
  const a = AGENTS[agent];
  if (!a) throw new Error(`Unknown agent "${agent}". Choose one of: ${Object.keys(AGENTS).join(", ")}`);
  if (global && !a.global) throw new Error(`--global is not supported for ${a.label}; install it per project instead.`);
  const target = global ? a.global(skill) : resolve(dir || process.cwd(), a.project(skill));
  if (existsSync(target) && !force) {
    const e = new Error(`${target} already exists (use --force to overwrite)`);
    e.code = "EEXIST";
    throw e;
  }
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, a.render(skill));
  return target;
}
