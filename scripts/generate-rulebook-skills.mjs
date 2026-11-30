/**
 * Turns cqz's own built-in rule catalog into agent skills — one per stack.
 *
 * `cqz <path>` checks code against the 544 built-in rules; a skill is
 * instructions an agent follows *while writing* code. These two things have
 * had no connection to each other (see `.claude/skills/ai-powered-commands`
 * and the `cqz check --skill` work it followed from). A rulebook skill closes
 * that loop for the 13 stacks whose rules live in `src/rules/catalog.js` as
 * clean, declarative data — not scattered procedural checks — which is also
 * the only reason this generator can exist without hand-transcribing 544
 * rules by hand.
 *
 * Unlike every other skill in this project's catalogue, this content is
 * **wholly original** — it comes from the scanner's own rule definitions, not
 * an imported repo. `author:` is the project owner directly; no attribution
 * notice, no upstream licence, nothing to strip or preserve.
 *
 * Output goes to Skills-wip/ — unfinished until the owner explicitly enables
 * each one (see `.claude/skills/release-a-skill`). Re-running this script
 * after a rule changes just overwrites the file; it never touches
 * `enabled.json`/`allowed.json`.
 *
 * Usage: node scripts/generate-rulebook-skills.mjs [--apply]
 *   (dry run by default — prints what it would write; --apply writes it)
 */
import { readFileSync, writeFileSync, existsSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { RULE_CATALOG_BY_STACK } from "../src/rules/catalog.js";
import { AUDIT_STACKS } from "../src/stacks/definitions.js";
import { stackTags } from "../src/components/skills/stackRelevance.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const apply = process.argv.includes("--apply");
const OWNER = "vasantharajan mv";

const SEVERITY_ORDER = { critical: 0, warning: 1, info: 2 };
const CATEGORY_LABELS = {
  selectors: "Selectors", reliability: "Reliability", structure: "Structure",
  assertions: "Assertions", mobile: "Mobile & Viewport", security: "Security",
  performance: "Performance", accessibility: "Accessibility",
  coding_standards: "Coding Standards", ci_config: "CI / Config",
  duplication: "Duplication",
};
const catLabel = (id) => CATEGORY_LABELS[id] ?? id.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

function groupByCategory(rules) {
  const groups = new Map();
  for (const r of rules) {
    if (!groups.has(r.category)) groups.set(r.category, []);
    groups.get(r.category).push(r);
  }
  for (const list of groups.values()) list.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
  return groups;
}

function renderBody(stackName, stackId, rules) {
  const bySeverity = { critical: 0, warning: 0, info: 0 };
  for (const r of rules) bySeverity[r.severity]++;
  const groups = groupByCategory(rules);

  let body = `# ${stackName} Rulebook\n\n`;
  body += `You are writing or reviewing ${stackName} test code. This skill is generated directly from cqz's own ${rules.length} built-in rules for this stack — the same rules \`cqz <path>\` checks code against. Follow it so code you write passes that scan the first time, instead of needing a remediation pass afterward.\n\n`;
  body += `**${bySeverity.critical} critical, ${bySeverity.warning} warning, ${bySeverity.info} info** — critical findings are the ones to never introduce; warning and info are worth avoiding but not blocking.\n\n`;
  body += `## Core principle\n\nEvery item below is something cqz's scanner actually looks for in real code. "Avoid X" means: if you write X, a scan of this stack will flag it — at the severity shown.\n\n`;

  for (const [categoryId, categoryRules] of groups) {
    body += `## ${catLabel(categoryId)}\n\n`;
    for (const r of categoryRules) {
      const sev = r.severity === "critical" ? "🔴 critical" : r.severity === "warning" ? "🟡 warning" : "🔵 info";
      body += `### ${r.title} \`${r.ruleId}\` — ${sev}\n\n`;
      body += `${r.description} ${r.impact}\n\n`;
      if (r.detection) body += `*Looks like:* \`${r.detection}\`\n\n`;
    }
  }

  body += `## Checking your work\n\n\`\`\`bash\ncqz ./your-tests --stack ${stackId}\n\`\`\`\n\nEvery finding above has a \`ruleId\` (e.g. \`PW-SEL-001\`) — the same one the scanner reports, so a finding and the guidance here are the same thing from two directions.\n`;
  return body;
}

const results = [];
for (const [stackId, rules] of Object.entries(RULE_CATALOG_BY_STACK)) {
  const stack = AUDIT_STACKS[stackId];
  if (!stack) continue;
  const tags = stackTags(stackId) ?? { frameworks: [], languages: [] };
  const slug = `cqz-rulebook-${stackId.replace(/_/g, "-")}`;
  const frontmatter = [
    "---",
    `name: ${stack.name} Rulebook`,
    `description: The ${rules.length} built-in rules cqz checks ${stack.name} code against, as guidance for writing it right the first time. Generated from cqz's own rule catalog — not imported from anywhere.`,
    "version: 1.0.0",
    `author: ${OWNER}`,
    `curator: ${OWNER}`,
    "testingTypes: [e2e, code-quality]",
    `frameworks: [${tags.frameworks.join(", ")}]`,
    `languages: [${tags.languages.join(", ")}]`,
    "domains: [web]",
    "agents: [claude-code, cursor, github-copilot, windsurf]",
    "---",
    "",
  ].join("\n");
  const body = renderBody(stack.name, stackId, rules);
  const content = frontmatter + body;
  const path = join(root, "Skills-wip", `${slug}.SKILL.md`);
  results.push({ slug, stackId, ruleCount: rules.length, path, content });
  if (apply) writeFileSync(path, content);
}

for (const r of results) {
  console.log(`${apply ? "✓ wrote" : "would write"}  ${r.slug.padEnd(34)} ${String(r.ruleCount).padStart(3)} rules  ${existsSync(r.path) ? "(overwrites existing)" : "(new)"}`);
}
console.log(`\n${results.length} rulebook skill(s)${apply ? " written to Skills-wip/" : " — pass --apply to write"}`);
