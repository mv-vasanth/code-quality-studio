/**
 * Writes the studio's build-time indexes into src/generated/:
 *
 *   skillsCatalog.json  metadata (no bodies) of every skill a user may see
 *   contentCatalog.json the owner's wording changes (Content/studio.json)
 *   packsCatalog.json   the packs the owner has allowed (Skills-wip/allowed-packs.json),
 *                       narrowed to those skills
 *
 * "May see" = published (Skills/) plus any unfinished skill the owner has
 * allowed in Skills-wip/allowed.json. Everything else is left out of the
 * bundle entirely — hiding it in the UI would leave it readable in the
 * shipped JavaScript. Developer mode reads the rest from the server at run time.
 *
 * Runs before `vite`, `vite build` and `npm test` (see package.json).
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { parseFrontmatter } from "../src/shared/skillFormats.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "src", "generated");

const metaOf = (dir, only) => !existsSync(dir) ? [] : readdirSync(dir)
  .filter((f) => /\.SKILL\.md$/i.test(f))
  .map((f) => ({ slug: f.replace(/\.SKILL\.md$/i, ""), file: join(dir, f) }))
  .filter((s) => !only || only.has(s.slug))
  .map((s) => ({ slug: s.slug, meta: parseFrontmatter(readFileSync(s.file, "utf8")).meta }));

const wip = join(root, "Skills-wip");
const allowedFile = join(wip, "allowed.json");
const allowed = new Set(existsSync(allowedFile) ? JSON.parse(readFileSync(allowedFile, "utf8")) : []);

const live = metaOf(join(root, "Skills")).map((c) => ({ ...c, stage: "live", enabled: true }));
const liveSlugs = new Set(live.map((c) => c.slug));
const allowedWip = metaOf(wip, allowed).filter((c) => !liveSlugs.has(c.slug)).map((c) => ({ ...c, stage: "wip", enabled: true }));
const catalog = [...live, ...allowedWip].sort((a, b) => a.slug.localeCompare(b.slug));

const visible = new Set(catalog.map((c) => c.slug));
const packsFile = join(root, "Packs", "packs.json");
const allowedPacksFile = join(wip, "allowed-packs.json");
const allowedPacks = new Set(existsSync(allowedPacksFile) ? JSON.parse(readFileSync(allowedPacksFile, "utf8")) : []);
const packs = (existsSync(packsFile) ? JSON.parse(readFileSync(packsFile, "utf8")) : [])
  .filter((p) => allowedPacks.has(p.slug))
  .map((p) => ({ ...p, skills: p.skills.filter((s) => visible.has(s)), enabled: true }))
  .filter((p) => p.skills.length);

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "skillsCatalog.json"), JSON.stringify(catalog));
writeFileSync(join(outDir, "packsCatalog.json"), JSON.stringify(packs));
const contentFile = join(root, "Content", "studio.json");
const content = existsSync(contentFile) ? JSON.parse(readFileSync(contentFile, "utf8")) : {};
writeFileSync(join(outDir, "contentCatalog.json"), JSON.stringify(content));
console.log(`skills catalog: ${catalog.length} visible (${live.length} published, ${allowedWip.length} allowed), ${packs.length} pack(s), ${Object.keys(content).length} text override(s)`);
