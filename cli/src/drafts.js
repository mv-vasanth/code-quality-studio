/**
 * Personal edits, before installing.
 *
 * A user may want a skill with the headings renamed, a section cut, or a note
 * of their own added — without waiting for the owner to change it for
 * everyone. A draft is exactly that: a private copy in `~/.cqz/drafts` that
 * shadows the published file for this machine only.
 *
 * ── Why drafts are not just "editing the skill" ───────────────────────────
 *
 * The owner's editor rewrites the repo file, which is what every user
 * downloads. If a user could do that, anyone with the page open could change
 * what the whole team installs. So the two paths are kept apart on purpose:
 *
 *   owner  → writeSkillFile()  → Skills-wip/<slug>.SKILL.md   (everyone sees it)
 *   user   → writeDraft()      → ~/.cqz/drafts/<slug>.SKILL.md (this machine)
 *
 * Drafts exist only for skills the owner has already released. Drafting an
 * unreleased skill would be a way to read one, so it is refused.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync, renameSync } from "fs";
import { join } from "path";
import { homedir } from "os";
import { parseFrontmatter } from "../../src/shared/skillFormats.js";

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function draftsDir() {
  return process.env.CQZ_DRAFTS_DIR || join(homedir(), ".cqz", "drafts");
}

const draftFile = (slug) => {
  if (typeof slug !== "string" || !SLUG.test(slug)) throw new Error("Invalid skill name.");
  return join(draftsDir(), `${slug}.SKILL.md`);
};

/** Every draft on this machine, keyed by slug. */
export function readDrafts() {
  const dir = draftsDir();
  if (!existsSync(dir)) return {};
  const out = {};
  for (const f of readdirSync(dir)) {
    if (/\.SKILL\.md$/i.test(f)) {
      try { out[f.replace(/\.SKILL\.md$/i, "")] = readFileSync(join(dir, f), "utf8"); } catch { /* unreadable, treat as absent */ }
    }
  }
  return out;
}

export function readDraft(slug) {
  const file = draftFile(slug);
  return existsSync(file) ? readFileSync(file, "utf8") : null;
}

/**
 * Save a draft. The caller must have checked that the skill is one this user
 * may see and use — this layer only knows about text.
 */
export function writeDraft(slug, content) {
  const text = String(content ?? "");
  if (!text.trim()) throw new Error("The skill is empty.");
  if (text.length > 400_000) throw new Error("The skill is too large (400 KB limit).");
  const { meta } = parseFrontmatter(text);
  if (!meta.name || !meta.description) throw new Error("Keep `name:` and `description:` in the frontmatter.");
  const file = draftFile(slug);
  mkdirSync(draftsDir(), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, text);
  renameSync(tmp, file);
  return { slug, bytes: text.length };
}

/** Throw the draft away and go back to the published text. */
export function clearDraft(slug) {
  const file = draftFile(slug);
  if (!existsSync(file)) return false;
  rmSync(file);
  return true;
}
