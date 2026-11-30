// What the published package contains must be exactly what the owner has allowed.
// Runs after a plain `sync` (no --all), which is what `prepack` does on publish.
import { readFileSync, readdirSync, existsSync } from "fs";
import { fileURLToPath } from "url";
import { join } from "path";
import assert from "assert/strict";

const pkg = join(fileURLToPath(new URL("..", import.meta.url)));
const repo = join(pkg, "..");
const list = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".SKILL.md")).map((f) => f.replace(/\.SKILL\.md$/, "")) : []);
const read = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : []);

const live = list(join(repo, "Skills"));
const wip = list(join(repo, "Skills-wip"));
const allowed = read(join(repo, "Skills-wip", "allowed.json"));
const allowedPacks = read(join(repo, "Skills-wip", "allowed-packs.json"));

const expected = [...live, ...wip.filter((s) => allowed.includes(s))].sort();
const shipped = list(join(pkg, "skills")).sort();
assert.deepEqual(shipped, expected, "the package ships skills the owner has not allowed (or misses allowed ones)");
assert.deepEqual(shipped.filter((s) => wip.includes(s) && !allowed.includes(s)), [], "an unfinished skill leaked into the package");

const packs = read(join(pkg, "packs", "packs.json"));
for (const p of packs) {
  assert.ok(allowedPacks.includes(p.slug), `pack ${p.slug} ships but is not allowed`);
  assert.ok(p.skills.length, `pack ${p.slug} is empty`);
  assert.deepEqual(p.skills.filter((s) => !shipped.includes(s)), [], `pack ${p.slug} names a skill that does not ship`);
}
console.log(`gating ok: ${shipped.length} skill(s), ${packs.length} pack(s) ship`);
