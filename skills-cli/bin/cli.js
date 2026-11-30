#!/usr/bin/env node
/**
 * @cqzskills/cli — install Code Quality Zone agent skills.
 *
 *   npx @cqzskills/cli add playwright-e2e
 *   npx @cqzskills/cli list
 *
 * No dependencies and no network: skills ship inside the package.
 */
import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync } from "fs";
import { join, dirname, resolve } from "path";
import { homedir } from "os";
import { fileURLToPath } from "url";
import { AGENT_FORMATS, toSkill } from "../lib/skillFormats.js";

const here = dirname(fileURLToPath(import.meta.url));
const SKILLS_DIR = join(here, "..", "skills");
const PACKS_FILE = join(here, "..", "packs", "packs.json");
const { version } = JSON.parse(readFileSync(join(here, "..", "package.json"), "utf8"));

const tty = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (c) => (s) => (tty ? `\x1b[${c}m${s}\x1b[0m` : String(s));
const bold = paint(1), dim = paint(2), green = paint(32), red = paint(31), yellow = paint(33);

const fail = (msg) => { console.error(`\n  ${red("✗")} ${msg}\n`); process.exit(1); };

function catalogue() {
  if (!existsSync(SKILLS_DIR)) return [];
  return readdirSync(SKILLS_DIR)
    .filter((f) => /\.SKILL\.md$/i.test(f))
    .map((f) => toSkill(f.replace(/\.SKILL\.md$/i, ""), readFileSync(join(SKILLS_DIR, f), "utf8")))
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

function packs() {
  try { return JSON.parse(readFileSync(PACKS_FILE, "utf8")); } catch { return []; }
}

/** Exact slug, else a unique prefix: `playwright` → `playwright-e2e`. */
function find(all, query) {
  const q = query.toLowerCase().replace(/\.skill\.md$/i, "");
  const exact = all.find((s) => s.slug === q);
  if (exact) return exact;
  const hits = all.filter((s) => s.slug.startsWith(q));
  if (hits.length === 1) return hits[0];
  fail(hits.length
    ? `"${query}" matches several skills: ${hits.map((h) => h.slug).join(", ")}`
    : `No skill named "${query}". Run ${bold("npx @cqzskills/cli list")} to see what is available.`);
}

// What each agent leaves in a project that tells us it is in use.
const MARKERS = {
  "claude-code": [".claude", "CLAUDE.md"],
  cursor: [".cursor", ".cursorrules"],
  "github-copilot": [".github/copilot-instructions.md", ".github/instructions"],
  windsurf: [".windsurf", ".windsurfrules"],
};

function detectAgents(dir) {
  return Object.entries(MARKERS)
    .filter(([, marks]) => marks.some((m) => existsSync(join(dir, m))))
    .map(([id]) => id);
}

function parse(argv) {
  const o = { _: [], agents: null, global: false, force: false, dir: null, help: false, version: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--help") o.help = true;
    else if (a === "-v" || a === "--version") o.version = true;
    else if (a === "-g" || a === "--global") o.global = true;
    else if (a === "-f" || a === "--force") o.force = true;
    else if ((a === "-a" || a === "--agent") && argv[i + 1]) o.agents = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--dir" && argv[i + 1]) o.dir = argv[++i];
    else if (a.startsWith("-")) fail(`Unknown option ${a}. Try --help.`);
    else o._.push(a);
  }
  return o;
}

const HELP = `
${bold("@cqzskills/cli")} ${dim(`v${version}`)} — agent skills from Code Quality Zone

${bold("USAGE")}
  npx @cqzskills/cli add <skill|pack...>  Install skills, or a whole pack, into this project
  npx @cqzskills/cli list [text]          List available skills (optionally matching text)
  npx @cqzskills/cli packs                List skill packs

${bold("OPTIONS")}
  -a, --agent <id[,id]>   claude-code | cursor | github-copilot | windsurf | raw
                          (default: auto-detect from the project, else claude-code)
  -g, --global            Install for Claude Code in ~/.claude/skills
      --dir <path>        Project root to install into (default: current directory)
  -f, --force             Overwrite an existing file
  -h, --help              Show this help
  -v, --version           Print the version

${bold("EXAMPLES")}
  npx @cqzskills/cli add playwright-e2e
  npx @cqzskills/cli add playwright-suite              ${dim("# a pack: many skills at once")}
  npx @cqzskills/cli add all                           ${dim("# every skill in this version of the catalogue")}
  npx @cqzskills/cli add playwright-e2e --agent cursor,github-copilot
  npx @cqzskills/cli add playwright-e2e --global
`;

function list(all, text) {
  if (!all.length) fail("This package contains no skills.");
  const q = (text || "").toLowerCase();
  const shown = q ? all.filter((s) => `${s.slug} ${s.meta.description || ""}`.toLowerCase().includes(q)) : all;
  if (!shown.length) fail(`No skills match "${text}".`);
  console.log(`\n  ${bold("Skills")} ${dim(`(${shown.length}${q ? ` of ${all.length}` : ""})`)}\n`);
  for (const s of shown) {
    console.log(`  ${bold(s.slug)}${s.meta.version ? dim(`  v${s.meta.version}`) : ""}`);
    if (s.meta.description) console.log(`    ${s.meta.description}`);
  }
  console.log(`\n  Install:  ${bold("npx @cqzskills/cli add <skill>")}\n`);
}

function listPacks(all) {
  const ps = packs();
  if (!ps.length) fail("This package contains no packs.");
  console.log(`\n  ${bold("Packs")} ${dim(`(${ps.length})`)}\n`);
  for (const p of ps) {
    const n = p.skills.filter((s) => all.some((a) => a.slug === s)).length;
    console.log(`  ${bold(p.slug)}  ${dim(`${n} skills${p.featured ? " · featured" : ""}`)}\n    ${p.description}`);
  }
  console.log(`\n  Install:  ${bold("npx @cqzskills/cli add <pack>")}\n`);
}

function targetFor(skill, agent, o) {
  if (o.global) return join(homedir(), ".claude", "skills", skill.slug, "SKILL.md");
  return resolve(o.dir || process.cwd(), AGENT_FORMATS[agent].path(skill));
}

function add(all, o) {
  if (!o._.length) fail("Which skill? Usage: npx @cqzskills/cli add <skill>");
  const root = resolve(o.dir || process.cwd());
  if (!existsSync(root)) fail(`Directory not found: ${root}`);

  let agents = o.global ? ["claude-code"] : o.agents;
  let detected = false;
  if (!agents) {
    agents = detectAgents(root);
    detected = agents.length > 0;
    if (!agents.length) agents = ["claude-code"];
  }
  for (const a of agents) if (!AGENT_FORMATS[a]) fail(`Unknown agent "${a}". Choose: ${Object.keys(AGENT_FORMATS).join(", ")}`);

  // A pack name expands to its skills; "all" expands to the whole catalogue
  // (not just the member of some pack — a skill outside every pack still
  // counts); anything else is a skill name, or a unique prefix of one.
  const wanted = [];
  for (const name of o._) {
    if (name.toLowerCase() === "all") {
      console.log(`\n  ${bold("All skills")} ${dim(`— ${all.length} skills`)}`);
      wanted.push(...all);
      continue;
    }
    const pack = packs().find((p) => p.slug === name.toLowerCase());
    if (pack) {
      console.log(`\n  ${bold(pack.name)} ${dim(`— ${pack.skills.length} skills`)}`);
      for (const slug of pack.skills) {
        const skill = all.find((x) => x.slug === slug);
        if (skill) wanted.push(skill);
        else console.log(`  ${yellow("•")} ${slug} ${dim("not in this version of the catalogue")}`);
      }
    } else wanted.push(find(all, name));
  }

  let wrote = 0, skipped = 0;
  console.log("");
  for (const skill of wanted) {
    for (const agent of agents) {
      const target = targetFor(skill, agent, o);
      if (existsSync(target) && !o.force) {
        console.log(`  ${yellow("•")} ${skill.slug} ${dim(`(${AGENT_FORMATS[agent].label})`)} already exists${wanted.length <= 3 ? ` — use --force to overwrite\n    ${dim(target)}` : ""}`);
        skipped++;
        continue;
      }
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, AGENT_FORMATS[agent].render(skill));
      console.log(`  ${green("✓")} ${bold(skill.slug)} ${dim(`→ ${AGENT_FORMATS[agent].label}`)}${wanted.length <= 3 ? `\n    ${dim(target)}` : ""}`);
      wrote++;
    }
  }
  if (skipped && wrote) console.log(`  ${dim(`${skipped} already installed — use --force to overwrite`)}`);
  if (detected) console.log(`\n  ${dim(`Detected: ${agents.map((a) => AGENT_FORMATS[a].label).join(", ")}`)}`);
  else if (!o.agents && !o.global) console.log(`\n  ${dim("No agent detected in this project — used Claude Code. Pick another with --agent.")}`);
  if (wrote) console.log(`  ${dim("Restart or reload your agent to pick the skill up.")}`);
  console.log("");
  if (!wrote && skipped) process.exitCode = 1;
}

const o = parse(process.argv.slice(2));
if (o.version) { console.log(version); process.exit(0); }
const [cmd, ...rest] = o._;
if (o.help || !cmd) { console.log(HELP); process.exit(o.help ? 0 : 1); }
o._ = rest;
const all = catalogue();
if (cmd === "list" || cmd === "ls") list(all, rest.join(" "));
else if (cmd === "packs") listPacks(all);
else if (cmd === "add" || cmd === "install" || cmd === "i") add(all, o);
else fail(`Unknown command "${cmd}". Try: add, list, packs.`);
