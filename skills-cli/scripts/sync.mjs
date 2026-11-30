/**
 * Copy what the package ships out of the monorepo:
 *   ../Skills/*.SKILL.md           → skills/   (published skills)
 *   ../Skills-wip/<allowed>        → skills/   (unfinished skills the owner has allowed)
 *   ../Packs/packs.json            → packs/    (only the packs the owner has allowed)
 *   ../src/shared/skillFormats.js  → lib/      (the same agent formats the studio and `cqz skill` use)
 *
 * Runs on `npm pack` / `npm publish`, so the published package is
 * self-contained and has no runtime dependencies — and contains nothing the
 * owner has not allowed. `--all` ships every skill and pack, for exercising the
 * CLI locally; the test script restores the real selection afterwards.
 */
import { cpSync, mkdirSync, readdirSync, rmSync, existsSync, readFileSync, writeFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(root, "..");
const all = process.argv.includes("--all");

for (const d of ["skills", "packs"]) { rmSync(join(root, d), { recursive: true, force: true }); mkdirSync(join(root, d), { recursive: true }); }
mkdirSync(join(root, "lib"), { recursive: true });

const readList = (file) => (existsSync(file) ? new Set(JSON.parse(readFileSync(file, "utf8"))) : new Set());
const skillFiles = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => /\.SKILL\.md$/i.test(f)).map((f) => ({ file: join(dir, f), name: f })) : []);
const slugOf = (name) => name.replace(/\.SKILL\.md$/i, "");

const live = join(repo, "Skills");
const wip = join(repo, "Skills-wip");
const allowed = readList(join(wip, "allowed.json"));
const allowedPacks = readList(join(wip, "allowed-packs.json"));

const files = [
  ...skillFiles(live),
  ...skillFiles(wip).filter((f) => all || allowed.has(slugOf(f.name))),
];
if (!files.length) console.warn("warning: nothing is allowed yet — the package will contain no skills.");
for (const f of files) cpSync(f.file, join(root, "skills", f.name));

// Packs list only what ships; a pack with nothing left, or not allowed, is left out.
const shipped = new Set(files.map((f) => slugOf(f.name)));
const packsFile = join(repo, "Packs", "packs.json");
const packs = (existsSync(packsFile) ? JSON.parse(readFileSync(packsFile, "utf8")) : [])
  .filter((p) => all || allowedPacks.has(p.slug))
  .map((p) => ({ ...p, skills: p.skills.filter((s) => shipped.has(s)) }))
  .filter((p) => p.skills.length);
writeFileSync(join(root, "packs", "packs.json"), JSON.stringify(packs, null, 2) + "\n");

const notice = [join(live, "THIRD-PARTY-LICENSE-qaskills.txt"), join(wip, "THIRD-PARTY-LICENSE-qaskills.txt")].find(existsSync);
if (notice) cpSync(notice, join(root, "THIRD-PARTY-LICENSE-qaskills.txt"));
cpSync(join(repo, "src", "shared", "skillFormats.js"), join(root, "lib", "skillFormats.js"));

console.log(`synced ${files.length} skill(s), ${packs.length} pack(s)${all ? " (--all)" : ""}`);
