/**
 * Skill file formats — shared by the CLI (`cqz skill`), the local server and
 * the studio's Skills tab, so a skill downloaded from the browser is
 * byte-identical to one installed from the terminal.
 *
 * Pure: no Node or DOM APIs, so it bundles into either side.
 */

/**
 * Frontmatter as a flat object. Understands the three shapes skills use:
 * `key: value`, `key: [a, b]`, and a block list (`key:` then `- a` / `- b`).
 * Not a YAML parser — nested maps and multi-line scalars are out of scope.
 */
export function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: text };
  const unquote = (v) => v.replace(/^(["'])(.*)\1$/, "$2");
  const meta = {};
  const lines = m[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const kv = lines[i].match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    const v = kv[2].trim();
    if (v === "") {
      const items = [];
      while (i + 1 < lines.length && /^\s+-\s+/.test(lines[i + 1])) {
        items.push(unquote(lines[++i].replace(/^\s+-\s+/, "").trim()));
      }
      if (items.length) meta[key] = items;
      continue;
    }
    meta[key] = v.startsWith("[") && v.endsWith("]")
      ? v.slice(1, -1).split(",").map((x) => unquote(x.trim())).filter(Boolean)
      : unquote(v);
  }
  return { meta, body: m[2] };
}

/** A slug is a filename and a directory name, so keep it boring. */
export function slugify(text) {
  return String(text || "").toLowerCase().replace(/\.skill\.md$/i, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

const frontmatter = (fields) =>
  `---\n${Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join("\n")}\n---\n\n`;

/**
 * Where each agent looks for instructions, and what it expects inside.
 * `path` is relative to the project root. `skill` = { slug, meta, body, raw }.
 */
export const AGENT_FORMATS = {
  "claude-code": {
    label: "Claude Code",
    path: (s) => `.claude/skills/${s.slug}/SKILL.md`,
    filename: () => "SKILL.md",
    render: (s) => frontmatter({ name: s.slug, description: s.meta.description || s.meta.name || s.slug }) + s.body.trimStart(),
  },
  cursor: {
    label: "Cursor",
    path: (s) => `.cursor/rules/${s.slug}.mdc`,
    filename: (s) => `${s.slug}.mdc`,
    render: (s) => frontmatter({ description: s.meta.description || s.slug, globs: "", alwaysApply: "false" }) + s.body.trimStart(),
  },
  "github-copilot": {
    label: "GitHub Copilot",
    path: (s) => `.github/instructions/${s.slug}.instructions.md`,
    filename: (s) => `${s.slug}.instructions.md`,
    render: (s) => frontmatter({ applyTo: '"**"' }) + s.body.trimStart(),
  },
  windsurf: {
    label: "Windsurf",
    path: (s) => `.windsurf/rules/${s.slug}.md`,
    filename: (s) => `${s.slug}.md`,
    render: (s) => frontmatter({ trigger: "model_decision", description: s.meta.description || s.slug }) + s.body.trimStart(),
  },
  raw: {
    label: "Plain markdown",
    path: (s) => `${s.slug}.SKILL.md`,
    filename: (s) => `${s.slug}.SKILL.md`,
    render: (s) => s.raw,
  },
};

export function toSkill(slug, raw) {
  return { slug, raw, ...parseFrontmatter(raw) };
}
