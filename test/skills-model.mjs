/**
 * Skills tab rules and the integrity of the data behind them.
 * Run: node test/skills-model.mjs   (also part of `npm test`)
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  pretty, isLive, createMatcher, computeFacets, resolvePacks, asList, FACETS,
} from "../src/components/skills/skillsModel.js";
import { parseFrontmatter } from "../src/shared/skillFormats.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`  ✓ ${name}`); };

// ── model ────────────────────────────────────────────────────────────────────
const mk = (slug, meta, enabled = false, source = "bundled") => ({ slug, meta, enabled, source });
const pw = mk("pw", { name: "PW", description: "playwright things", frameworks: ["playwright"], languages: ["typescript"], testingTypes: ["e2e"], agents: ["cursor"] }, true);
const cy = mk("cy", { name: "CY", description: "cypress", frameworks: ["cypress"], languages: ["typescript"], testingTypes: ["e2e"], agents: ["claude-code"] });
const pt = mk("pt", { name: "PT", description: "pytest", frameworks: ["pytest"], languages: ["python"], testingTypes: ["unit"], agents: ["cursor", "claude-code"] }, true);
const skills = [pw, cy, pt];

console.log("model");
test("labels fix the awkward ones and title-case the rest", () => {
  assert.equal(pretty("rest-assured"), "REST Assured");
  assert.equal(pretty("typescript"), "TypeScript");
  assert.equal(pretty("e2e"), "E2E");
  assert.equal(pretty("code-quality"), "Code Quality");
  assert.equal(pretty("some-new-tool"), "Some New Tool");
});
test("only enabled === true is live (missing flag is locked, never live)", () => {
  assert.equal(isLive(pw), true);
  assert.equal(isLive(cy), false);
  assert.equal(isLive({ meta: {} }), false);
  assert.equal(isLive({ enabled: "true", meta: {} }), false);
});
test("matcher: status, agent, query and facets combine", () => {
  const ids = (sel) => skills.filter(createMatcher(sel)).map((s) => s.slug);
  assert.deepEqual(ids({}), ["pw", "cy", "pt"]);
  assert.deepEqual(ids({ status: "live" }), ["pw", "pt"]);
  assert.deepEqual(ids({ status: "progress" }), ["cy"]);
  assert.deepEqual(ids({ agentPage: "cursor" }), ["pw", "pt"]);
  assert.deepEqual(ids({ query: "  CYPRESS " }), ["cy"]);
  assert.deepEqual(ids({ filters: { languages: new Set(["typescript"]) } }), ["pw", "cy"]);
  assert.deepEqual(ids({ filters: { languages: new Set(["typescript"]), frameworks: new Set(["cypress"]) } }), ["cy"]);
  assert.deepEqual(ids({ filters: { frameworks: new Set(["cypress", "pytest"]) } }), ["cy", "pt"]);   // OR inside a facet
  assert.deepEqual(ids({ status: "live", agentPage: "claude-code" }), ["pt"]);
});
test("facet counts reflect the other filters, not the facet's own selection", () => {
  const filters = { languages: new Set(["typescript"]) };
  const facets = computeFacets(skills, createMatcher({ filters }), filters);
  const lang = Object.fromEntries(facets.find((f) => f.key === "languages").options);
  const fw = Object.fromEntries(facets.find((f) => f.key === "frameworks").options);
  assert.deepEqual(lang, { typescript: 2, python: 1 });      // python still offered: selecting it would add 1
  assert.deepEqual(fw, { playwright: 1, cypress: 1 });       // pytest is excluded by the language filter
});
test("a selected option survives at zero, so it can be unselected", () => {
  const filters = { languages: new Set(["typescript"]), frameworks: new Set(["pytest"]) };
  const facets = computeFacets(skills, createMatcher({ filters }), filters);
  const fw = Object.fromEntries(facets.find((f) => f.key === "frameworks").options);
  assert.equal(fw.pytest, 0);
});
test("packs drop unknown members, keep order, and report what is live", () => {
  const packs = [
    { slug: "a", name: "A", featured: false, enabled: false, skills: ["pw", "missing", "cy"] },
    { slug: "b", name: "B", featured: true, skills: ["pt"] },
    { slug: "c", name: "C", featured: true, skills: ["nope"] },
  ];
  const out = resolvePacks(packs, skills);
  assert.deepEqual(out.map((p) => p.slug), ["b", "a"]);                    // featured first; empty pack omitted
  assert.deepEqual(out[1].items.map((s) => s.slug), ["pw", "cy"]);
  assert.deepEqual(out[1].liveItems.map((s) => s.slug), ["pw"]);
  assert.equal(out[1].enabled, false);                                       // the pack's own switch passes through
});

test("frontmatter: inline lists, block lists, quotes and colons", () => {
  const { meta, body } = parseFrontmatter('---\nname: "Q"\ntags:\n  - a\n  - b\nx: [1, \'2\']\nd: plain: colon\n---\nbody');
  assert.deepEqual(meta, { name: "Q", tags: ["a", "b"], x: ["1", "2"], d: "plain: colon" });
  assert.equal(body, "body");
  assert.deepEqual(parseFrontmatter("no frontmatter").meta, {});
});

// ── data integrity ───────────────────────────────────────────────────────────
console.log("data");
const folderSlugs = (dir) => (existsSync(dir) ? readdirSync(dir) : []).filter((f) => /\.SKILL\.md$/i.test(f)).map((f) => f.replace(/\.SKILL\.md$/i, ""));
const liveDir = join(root, "Skills");
const wipDir = join(root, "Skills-wip");
const liveSlugs = folderSlugs(liveDir);
const wipSlugs = folderSlugs(wipDir);
const slugs = [...liveSlugs, ...wipSlugs];
const metaOf = Object.fromEntries([
  ...liveSlugs.map((s) => [s, parseFrontmatter(readFileSync(join(liveDir, `${s}.SKILL.md`), "utf8")).meta]),
  ...wipSlugs.map((s) => [s, parseFrontmatter(readFileSync(join(wipDir, `${s}.SKILL.md`), "utf8")).meta]),
]);
const allowed = new Set(existsSync(join(wipDir, "allowed.json")) ? JSON.parse(readFileSync(join(wipDir, "allowed.json"), "utf8")) : []);

test("a skill is in exactly one folder", () => {
  assert.deepEqual(liveSlugs.filter((s) => wipSlugs.includes(s)), []);
});
test("every skill has a name and a description", () => {
  assert.deepEqual(slugs.filter((s) => !metaOf[s].name || !metaOf[s].description), []);
});
test("slugs are lowercase-hyphen (they become folder and file names)", () => {
  assert.deepEqual(slugs.filter((s) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s)), []);
});
test("allowed.json lists unique, existing unfinished skills", () => {
  const file = join(wipDir, "allowed.json");
  if (!existsSync(file)) return;
  const list = JSON.parse(readFileSync(file, "utf8"));
  assert.ok(Array.isArray(list));
  assert.equal(new Set(list).size, list.length, "duplicate in allowed.json");
  assert.deepEqual(list.filter((s) => !wipSlugs.includes(s)), [], "allowed.json names a skill that is not in Skills-wip");
});
test("packs: unique slugs, no clash with a skill, members exist, no duplicates", () => {
  const packs = JSON.parse(readFileSync(join(root, "Packs", "packs.json"), "utf8"));
  const ps = packs.map((p) => p.slug);
  assert.equal(new Set(ps).size, ps.length, "duplicate pack slug");
  assert.deepEqual(ps.filter((p) => slugs.includes(p)), [], "a pack shares a slug with a skill — `add` would be ambiguous");
  for (const p of packs) {
    assert.ok(p.name && p.description && p.skills.length, `pack ${p.slug} is incomplete`);
    assert.equal(new Set(p.skills).size, p.skills.length, `pack ${p.slug} lists a skill twice`);
    assert.deepEqual(p.skills.filter((s) => !slugs.includes(s)), [], `pack ${p.slug} names a skill that does not exist`);
  }
});
test("the shipped indexes hold exactly what users may see — never a hidden skill's name", () => {
  const dir = join(root, "src", "generated");
  assert.ok(existsSync(join(dir, "skillsCatalog.json")), "catalogue not generated (run `npm run catalog`)");
  const catalog = JSON.parse(readFileSync(join(dir, "skillsCatalog.json"), "utf8"));
  const visible = [...liveSlugs, ...wipSlugs.filter((s) => allowed.has(s))].sort();
  assert.deepEqual(catalog.map((c) => c.slug).sort(), visible);
  const hidden = wipSlugs.filter((s) => !allowed.has(s));
  const packs = JSON.parse(readFileSync(join(dir, "packsCatalog.json"), "utf8"));
  // Look at slug fields and pack members only: a hidden skill may share its name with a tag (`vitest`).
  const named = new Set([...catalog.map((c) => c.slug), ...packs.flatMap((p) => p.skills)]);
  assert.deepEqual(hidden.filter((h) => named.has(h)), [], "a hidden skill leaked into the shipped index");
  assert.ok(packs.every((p) => p.enabled === true), "a shipped pack must be an allowed one");
  for (const p of packs) assert.deepEqual(p.skills.filter((s) => !visible.includes(s)), [], `pack ${p.slug} names a hidden skill`);
});
test("facet keys in the skills are lists (so counts and filters are well-formed)", () => {
  for (const s of slugs) for (const f of FACETS) {
    const v = metaOf[s][f.key];
    assert.ok(v === undefined || Array.isArray(v), `${s}: ${f.key} should be [a, b]`);
    assert.ok(asList(v).every((x) => typeof x === "string" && x === x.trim() && x !== ""), `${s}: bad ${f.key} value`);
  }
});

console.log(`\n${n} passed`);
