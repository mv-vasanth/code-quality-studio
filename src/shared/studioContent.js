/**
 * The wording of the Skills tab, as data.
 *
 * Defaults live here in code so the page always has sensible text, even with
 * no repo, no server and no overrides. `Content/studio.json` holds only what
 * the owner has changed — an override layer, not a copy — so text we improve
 * later still reaches anyone who never edited that line.
 *
 * Placeholders are `{name}` and are filled at render time. Keep them: a line
 * that loses its `{agent}` reads as a mistake on every agent page.
 */
export const DEFAULT_CONTENT = {
  "packs.title": "Skill Packs",
  "packs.subtitle": "Curated collections of QA skills. Install an entire testing toolkit with one command.",
  "packs.included": "{count} Skills Included",
  "packs.notAllowed": "Not allowed for users yet.",
  "packs.noneLive": "No skills in this pack are live yet.",

  "filters.title": "Filters",
  "filters.hint": "Counts show how many of the {total} skills you would see. A skill can have several tags, so they add up to more than {total}.",

  "agent.heading": "QA Skills for {agent}",
  "agent.intro": "Give {agent} expert testing knowledge — end-to-end, API, mobile, visual and code-review practices — by installing a skill into your project.",
  "agent.quickInstall": "Quick install any live skill into {agent}:",
  "agent.location": "Skills are installed to {path} and loaded automatically by {agent} in that project.",

  "detail.writes": "Writes {path} into the current project. Auto-detects Claude Code, Cursor, Copilot and Windsurf in your project.",
  "detail.howToTitle": "How to install",
  "detail.step1": "Run the command above from your project root.",
  "detail.step2": "Or download the file and save it as {path}.",
  "detail.step3": "Restart or reload your agent so it picks the skill up.",
  "detail.about": "About this skill",
  "detail.unavailable": "The full text is not available in this view. Run `cqz serve --open` to read it here, or install the skill with the command above.",

  "browse.noServer": "Showing the skills bundled with this build. Run `cqz serve --allow-write --open` to add your own skills and install into a project.",
  "browse.empty": "No skills are available yet.",
  "browse.noMatch": "No skills match.",
  "browse.searchPlaceholder": "Search skills…",
};

/** Grouped for the editor, so related lines are edited together. */
export const CONTENT_GROUPS = [
  { title: "Packs page", keys: ["packs.title", "packs.subtitle", "packs.included", "packs.notAllowed", "packs.noneLive"] },
  { title: "Filters", keys: ["filters.title", "filters.hint"] },
  { title: "Agent page", keys: ["agent.heading", "agent.intro", "agent.quickInstall", "agent.location"] },
  { title: "Skill page", keys: ["detail.writes", "detail.howToTitle", "detail.step1", "detail.step2", "detail.step3", "detail.about", "detail.unavailable"] },
  { title: "Browse page", keys: ["browse.searchPlaceholder", "browse.noServer", "browse.empty", "browse.noMatch"] },
];

/** Which placeholders a line may use — shown in the editor, and checked on save. */
export const CONTENT_VARS = {
  "packs.included": ["count"],
  "filters.hint": ["total"],
  "agent.heading": ["agent"],
  "agent.intro": ["agent"],
  "agent.quickInstall": ["agent"],
  "agent.location": ["agent", "path"],
  "detail.writes": ["path"],
  "detail.step2": ["path"],
};

export const interpolate = (text, vars = {}) =>
  String(text).replace(/\{(\w+)\}/g, (whole, key) => (key in vars ? String(vars[key]) : whole));

/** `t("agent.intro", { agent: "Cursor" })`, falling back to the default text. */
export function makeT(overrides = {}) {
  return (key, vars) => interpolate(overrides[key] ?? DEFAULT_CONTENT[key] ?? key, vars);
}

/** Keep only known keys that actually differ from the default — the file stays small and readable. */
export function cleanOverrides(input = {}) {
  const out = {};
  for (const [k, v] of Object.entries(input)) {
    if (!(k in DEFAULT_CONTENT) || typeof v !== "string") continue;
    const text = v.trim();
    if (text && text !== DEFAULT_CONTENT[k]) out[k] = text;
  }
  return out;
}

/** The placeholders a line must keep. Returns the missing ones. */
export const missingVars = (key, text) => (CONTENT_VARS[key] ?? []).filter((v) => !text.includes(`{${v}}`));
