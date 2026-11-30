// Installs into a scratch project through the real entry point and checks the result.
import { mkdtempSync, mkdirSync, existsSync, readFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { execFileSync, spawnSync } from "child_process";
import { fileURLToPath } from "url";

const cli = join(fileURLToPath(new URL("..", import.meta.url)), "bin", "cli.js");
const run = (args, cwd) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8" });
const ok = (c, m) => { if (!c) { console.error("FAIL:", m); process.exit(1); } };

const p = mkdtempSync(join(tmpdir(), "cqzskills-"));
ok(run(["list"], p).stdout.includes("playwright-e2e"), "list shows the skill");

ok(run(["add", "playwright-e"], p).status === 0, "add by unique prefix");
const f = join(p, ".claude/skills/playwright-e2e/SKILL.md");
ok(existsSync(f) && /^---\nname: playwright-e2e\n/.test(readFileSync(f, "utf8")), "claude-code file has slug name");
ok(run(["add", "playwright-e2e"], p).status === 1, "refuses to overwrite");
ok(run(["add", "playwright-e2e", "--force"], p).status === 0, "--force overwrites");

mkdirSync(join(p, ".cursor"));
mkdirSync(join(p, ".windsurf"));
const r = run(["add", "playwright-e2e", "--force"], p).stdout;
ok(existsSync(join(p, ".cursor/rules/playwright-e2e.mdc")) && existsSync(join(p, ".windsurf/rules/playwright-e2e.md")), "auto-detects cursor + windsurf");
ok(r.includes("Detected"), "reports detection");

ok(run(["add", "nope"], p).status === 1, "unknown skill fails");
ok(/several skills/.test(run(["add", "playwright"], p).stderr), "ambiguous prefix is rejected");
ok(run(["add", "playwright-e2e", "-a", "bogus"], p).status === 1, "unknown agent fails");
// Packs: one name installs several skills; unknown members are reported, not fatal.
const packs = JSON.parse(readFileSync(join(fileURLToPath(new URL("..", import.meta.url)), "packs", "packs.json"), "utf8"));
const pack = packs.find((x) => x.slug === "bdd-toolkit") || packs[0];
const q = mkdtempSync(join(tmpdir(), "cqzskills-pack-"));
ok(run(["packs"], q).stdout.includes(pack.slug), "packs lists the pack");
const r2 = run(["add", pack.slug], q);
ok(r2.status === 0, "pack installs");
ok(pack.skills.every((s) => existsSync(join(q, ".claude/skills", s, "SKILL.md"))), "every skill in the pack was written");
ok(run(["add", pack.slug], q).status === 1, "re-installing a pack without --force exits 1");
console.log("smoke ok");
