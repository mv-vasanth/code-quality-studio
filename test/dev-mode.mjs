/**
 * Developer mode: PIN storage, sessions, the allow-list, and — against a real
 * server process — that unfinished skills stay invisible and undownloadable
 * until a PIN-authenticated session allows them.
 * Run: node test/dev-mode.mjs   (also part of `npm test`)
 */
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, statSync, existsSync, realpathSync, rmSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const scratch = mkdtempSync(join(tmpdir(), "cqz-dev-test-"));
const wipDir = join(scratch, "Skills-wip");
mkdirSync(wipDir);
// `tier: free` so these cover visibility only; tiers have their own suite.
const skill = (name) => `---\nname: ${name}\ndescription: ${name} desc\nversion: 1.0.0\nauthor: me\ntier: free\ntestingTypes: [e2e]\nagents: [claude-code, cursor]\n---\n\n# ${name}\n`;
writeFileSync(join(wipDir, "alpha.SKILL.md"), skill("Alpha"));
writeFileSync(join(wipDir, "beta.SKILL.md"), skill("Beta"));
const cfg = join(scratch, "dev.json");
const packsFile = join(scratch, "packs.json");
writeFileSync(packsFile, JSON.stringify([
  { slug: "duo", name: "Duo", description: "two skills", featured: true, skills: ["alpha", "beta"] },
  { slug: "solo", name: "Solo", description: "one skill", featured: false, skills: ["beta"] },
]));
process.env.CQZ_PACKS_FILE = packsFile;
process.env.CQZ_WIP_SKILLS_DIR = wipDir;
process.env.CQZ_DEV_CONFIG = cfg;
process.env.CQZ_SKILLS_DIR = join(scratch, "user-skills");

const { setPin, clearPin, hasPin, verifyPin, DevSessions, MIN_PIN_LENGTH } = await import("../cli/src/devMode.js");
const { setAllowed, readAllowed, setPackAllowed, readAllowedPacks } = await import("../cli/src/allowList.js");
const { loadPacks } = await import("../cli/src/packs.js");

let n = 0;
const test = async (name, fn) => { await fn(); n++; console.log(`  ✓ ${name}`); };

console.log("pin");
await test("a short PIN is refused; nothing is written", () => {
  assert.throws(() => setPin("x".repeat(MIN_PIN_LENGTH - 1), cfg), /at least/);
  assert.equal(existsSync(cfg), false);
});
await test("the PIN is stored hashed, owner-readable only, and verifies", () => {
  setPin("correct horse", cfg);
  const text = readFileSync(cfg, "utf8");
  assert.ok(!text.includes("correct horse"), "plaintext PIN on disk");
  assert.equal(statSync(cfg).mode & 0o777, 0o600);
  assert.equal(verifyPin("correct horse", cfg), true);
  assert.equal(verifyPin("correct horsf", cfg), false);
  assert.equal(verifyPin("", cfg), false);
  assert.equal(verifyPin(undefined, cfg), false);
});
await test("each PIN gets its own salt", () => {
  setPin("correct horse", cfg); const a = JSON.parse(readFileSync(cfg, "utf8"));
  setPin("correct horse", cfg); const b = JSON.parse(readFileSync(cfg, "utf8"));
  assert.notEqual(a.salt, b.salt); assert.notEqual(a.hash, b.hash);
});

console.log("sessions");
const clock = { t: 1_000_000 };
const mkSessions = (o = {}) => new DevSessions({ configPath: cfg, now: () => clock.t, ...o });
await test("right PIN → a random token that is valid until it expires", () => {
  const s = mkSessions({ ttlMs: 1000 });
  const r = s.unlock("correct horse");
  assert.equal(r.ok, true);
  assert.match(r.token, /^[0-9a-f]{48}$/);
  assert.equal(s.isValid(r.token), true);
  clock.t += 999; assert.equal(s.isValid(r.token), true);
  clock.t += 2;   assert.equal(s.isValid(r.token), false);
});
await test("a token can be revoked, and garbage is never valid", () => {
  const s = mkSessions();
  const { token } = s.unlock("correct horse");
  assert.equal(s.lock(token), true);
  assert.equal(s.isValid(token), false);
  for (const bad of [undefined, null, "", "x", 42, {}]) assert.equal(s.isValid(bad), false);
});
await test("wrong PIN → 401, never a token", () => {
  const r = mkSessions().unlock("nope nope");
  assert.deepEqual([r.ok, r.status], [false, 401]);
  assert.equal(r.token, undefined);
});
await test("repeated failures lock out — even the right PIN — and the lockout doubles", () => {
  const s = mkSessions({ maxFailures: 3, baseLockMs: 1000 });
  for (let i = 0; i < 3; i++) assert.equal(s.unlock("bad pin!").status, 401);
  let r = s.unlock("correct horse");
  assert.equal(r.status, 429); assert.ok(r.retryAfterMs > 0 && r.retryAfterMs <= 1000);
  clock.t += 1001;
  for (let i = 0; i < 3; i++) assert.equal(s.unlock("bad pin!").status, 401);
  r = s.unlock("correct horse");
  assert.equal(r.status, 429); assert.ok(r.retryAfterMs > 1000, "second lockout should be longer");
  clock.t += 2001;
  assert.equal(s.unlock("correct horse").ok, true);          // and a success resets the counters
  for (let i = 0; i < 2; i++) assert.equal(s.unlock("bad pin!").status, 401);
});
await test("no PIN set, or no unfinished folder → developer mode does not exist (404)", () => {
  clearPin(cfg);
  const s = mkSessions();
  assert.equal(s.available(), false);
  assert.equal(s.unlock("anything").status, 404);
  setPin("correct horse", cfg);
  assert.equal(s.available(), true);
  const keep = process.env.CQZ_WIP_SKILLS_DIR;
  process.env.CQZ_WIP_SKILLS_DIR = join(scratch, "missing");
  assert.equal(s.available(), false);
  process.env.CQZ_WIP_SKILLS_DIR = keep;
});

console.log("allow-list");
await test("allowing and withdrawing, sorted and unique", () => {
  assert.equal(setAllowed(wipDir, "beta", true), true);
  assert.equal(setAllowed(wipDir, "alpha", true), true);
  assert.equal(setAllowed(wipDir, "alpha", true), true);
  assert.deepEqual(JSON.parse(readFileSync(join(wipDir, "allowed.json"), "utf8")), ["alpha", "beta"]);
  assert.equal(setAllowed(wipDir, "beta", false), false);
  assert.deepEqual([...readAllowed(wipDir)], ["alpha"]);
});
await test("only a real unfinished skill can be listed; odd names are rejected", () => {
  for (const bad of ["ghost", "../etc/passwd", "A B", "", undefined, "alpha/../beta"]) assert.throws(() => setAllowed(wipDir, bad, true));
});
await test("a corrupt allow-list fails closed", () => {
  writeFileSync(join(wipDir, "allowed.json"), "{not json");
  assert.equal(readAllowed(wipDir).size, 0);
  writeFileSync(join(wipDir, "allowed.json"), JSON.stringify({ alpha: true }));
  assert.equal(readAllowed(wipDir).size, 0);
  writeFileSync(join(wipDir, "allowed.json"), "[]");
});
await test("allowing a pack allows its skills; withdrawing it leaves the skills alone", () => {
  const ctx = { packSlugs: new Set(["duo", "solo"]), members: ["alpha", "beta", "not-here"] };
  const r = setPackAllowed(wipDir, "duo", true, ctx);
  assert.deepEqual([r.allowed, r.skills], [true, ["alpha", "beta"]]);
  assert.deepEqual([...readAllowed(wipDir)].sort(), ["alpha", "beta"]);
  assert.deepEqual([...readAllowedPacks(wipDir)], ["duo"]);
  assert.equal(setPackAllowed(wipDir, "duo", false, ctx).allowed, false);
  assert.deepEqual([...readAllowed(wipDir)].sort(), ["alpha", "beta"]);   // skills may belong to other packs
  assert.equal(readAllowedPacks(wipDir).size, 0);
  assert.throws(() => setPackAllowed(wipDir, "ghost", true, ctx), /No pack/);
  assert.throws(() => setPackAllowed(wipDir, "../x", true, ctx), /Invalid/);
  setAllowed(wipDir, "alpha", false); setAllowed(wipDir, "beta", false);
});
await test("packs: users see an allowed pack only, with only the skills they can see", async () => {
  const visible = (...s) => new Set(s);
  assert.deepEqual(loadPacks({ visibleSlugs: visible("alpha", "beta") }), []);                     // none allowed yet
  assert.deepEqual(loadPacks({ visibleSlugs: visible("alpha", "beta"), dev: true }).map((p) => [p.slug, p.enabled]), [["duo", false], ["solo", false]]);
  setPackAllowed(wipDir, "duo", true, { packSlugs: new Set(["duo", "solo"]), members: ["alpha", "beta"] });
  const users = loadPacks({ visibleSlugs: visible("alpha") });
  assert.deepEqual(users.map((p) => [p.slug, p.skills]), [["duo", ["alpha"]]]);                    // beta hidden → not named
  assert.deepEqual(loadPacks({ visibleSlugs: visible("beta") }).map((p) => p.slug), ["duo"]);      // solo is not allowed, however visible its skill
  setPackAllowed(wipDir, "duo", false, { packSlugs: new Set(["duo", "solo"]), members: [] });
  setAllowed(wipDir, "alpha", false); setAllowed(wipDir, "beta", false);
});
await test("the skills layer: hidden unless allowed, or dev", async () => {
  const { listSkills, findSkill } = await import("../cli/src/skills.js");
  const slugs = (o) => listSkills(o).map((s) => s.slug);
  assert.deepEqual(slugs(), []);
  assert.deepEqual(slugs({ dev: true }), ["alpha", "beta"]);
  assert.equal(findSkill("alpha").skill, undefined);
  assert.equal(findSkill("alpha", { dev: true }).skill.stage, "wip");
  setAllowed(wipDir, "alpha", true);
  assert.deepEqual(slugs(), ["alpha"]);
  assert.equal(listSkills().find((s) => s.slug === "alpha").enabled, true);
  assert.equal(listSkills({ dev: true }).find((s) => s.slug === "beta").enabled, false);
  setAllowed(wipDir, "alpha", false);
});

console.log("server");
const port = 4300 + Math.floor(Math.random() * 400);
const server = spawn(process.execPath, [join(root, "cli", "bin", "cqz.entry.js"), "serve", "--allow-write", "--port", String(port)], {
  cwd: scratch, env: process.env, stdio: ["ignore", "pipe", "pipe"],
});
let log = "";
server.stdout.on("data", (d) => { log += d; }); server.stderr.on("data", (d) => { log += d; });
const stop = () => server.kill();
process.on("exit", stop);
for (let i = 0; i < 100 && !/Ctrl-C/.test(log); i++) await new Promise((r) => setTimeout(r, 100));
assert.match(log, /Ctrl-C/, `server did not start:\n${log}`);

const base = `http://127.0.0.1:${port}`;
// Printed for direct API use; the same in source and bundled builds.
const token = log.match(/(?<![0-9a-f])([0-9a-f]{48})(?![0-9a-f])/)?.[1] ?? "";
assert.ok(token, `no token in server output:\n${log}`);
const call = async (path, { method = "GET", body, dev } = {}) => {
  const res = await fetch(base + path, { method, headers: { "content-type": "application/json", "x-cqz-token": token, ...(dev ? { "x-cqz-dev": dev } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json().catch(() => ({})) };
};

try {
  await test("the API refuses requests without the server token", async () => {
    assert.equal((await fetch(base + "/skills")).status, 401);
    assert.equal((await fetch(base + "/dev/status")).status, 401);
  });
  await test("anonymous users see nothing unfinished, in lists, packs or by name", async () => {
    assert.deepEqual((await call("/skills")).body.skills, []);
    assert.deepEqual((await call("/packs")).body.packs, []);
    assert.equal((await call("/skills/alpha")).status, 500);
    assert.equal((await call("/skills/install", { method: "POST", body: { slug: "alpha" } })).status, 500);
    assert.deepEqual((await call("/dev/status")).body, { available: true, unlocked: false });
  });
  let dev;
  await test("a wrong PIN is refused with a message that does not say why", async () => {
    const r = await call("/dev/unlock", { method: "POST", body: { pin: "wrong pin" } });
    assert.equal(r.status, 401); assert.equal(r.body.error, "Wrong PIN.");
  });
  await test("the right PIN unlocks: unfinished skills appear, marked wip and not allowed", async () => {
    const r = await call("/dev/unlock", { method: "POST", body: { pin: "correct horse" } });
    assert.equal(r.status, 200); dev = r.body.token;
    const list = (await call("/skills", { dev })).body.skills;
    assert.deepEqual(list.map((s) => [s.slug, s.stage, s.enabled]), [["alpha", "wip", false], ["beta", "wip", false]]);
    assert.ok(!("raw" in list[0]), "list must carry metadata only");
    assert.match((await call("/skills/alpha", { dev })).body.raw, /# Alpha/);
    assert.deepEqual((await call("/dev/status", { dev })).body, { available: true, unlocked: true });
  });
  await test("a made-up session token unlocks nothing", async () => {
    assert.deepEqual((await call("/skills", { dev: "0".repeat(48) })).body.skills, []);
    assert.equal((await call("/dev/allow", { method: "POST", body: { slug: "alpha", allowed: true }, dev: "0".repeat(48) })).status, 403);
  });
  await test("allowing a skill makes it visible and downloadable to users at once; withdrawing hides it again", async () => {
    assert.equal((await call("/dev/allow", { method: "POST", body: { slug: "alpha", allowed: true }, dev })).body.allowed, true);
    assert.deepEqual((await call("/skills")).body.skills.map((s) => s.slug), ["alpha"]);
    assert.match((await call("/skills/alpha")).body.raw, /# Alpha/);
    assert.equal((await call("/skills/beta")).status, 500, "beta was never allowed");
    const installed = await call("/skills/install", { method: "POST", body: { slug: "alpha", agent: "cursor" } });
    assert.equal(installed.status, 200);
    assert.ok(existsSync(join(scratch, ".cursor", "rules", "alpha.mdc")));
    assert.equal((await call("/dev/allow", { method: "POST", body: { slug: "alpha", allowed: false }, dev })).body.allowed, false);
    assert.deepEqual((await call("/skills")).body.skills, []);
  });
  await test("allow rejects names that are not unfinished skills", async () => {
    assert.equal((await call("/dev/allow", { method: "POST", body: { slug: "../x", allowed: true }, dev })).status, 500);
    assert.equal((await call("/dev/allow", { method: "POST", body: { slug: "ghost", allowed: true }, dev })).status, 500);
  });
  await test("packs over the wire: hidden, then allowed with their skills, then withdrawn", async () => {
    assert.deepEqual((await call("/packs")).body.packs, [], "nothing is allowed yet");
    assert.deepEqual((await call("/packs", { dev })).body.packs.map((p) => [p.slug, p.enabled]), [["duo", false], ["solo", false]]);
    assert.equal((await call("/dev/allow-pack", { method: "POST", body: { slug: "duo", allowed: true } })).status, 403, "needs a session");
    assert.equal((await call("/dev/allow-pack", { method: "POST", body: { slug: "ghost", allowed: true }, dev })).status, 500);
    const r = await call("/dev/allow-pack", { method: "POST", body: { slug: "duo", allowed: true }, dev });
    assert.deepEqual([r.body.allowed, r.body.skills], [true, ["alpha", "beta"]]);
    const users = (await call("/packs")).body.packs;
    assert.deepEqual(users.map((p) => [p.slug, p.skills, p.enabled]), [["duo", ["alpha", "beta"], true]]);   // solo stays hidden
    assert.deepEqual((await call("/skills")).body.skills.map((s) => s.slug), ["alpha", "beta"]);
    await call("/dev/allow-pack", { method: "POST", body: { slug: "duo", allowed: false }, dev });
    assert.deepEqual((await call("/packs")).body.packs, []);
    await call("/dev/allow", { method: "POST", body: { slug: "alpha", allowed: false }, dev });
    await call("/dev/allow", { method: "POST", body: { slug: "beta", allowed: false }, dev });
  });
  await test("editing a skill: owner only, validated, and what users download changes", async () => {
    const original = (await call("/skills/alpha", { dev })).body.raw;
    const edited = original.replace("# Alpha", "# Alpha (edited)").replace("author: me", "author: owner");
    assert.equal((await call("/skills/edit", { method: "POST", body: { slug: "alpha", content: edited } })).status, 403, "needs a session");
    assert.equal((await call("/skills/edit", { method: "POST", body: { slug: "alpha", content: "no frontmatter" }, dev })).status, 500);
    assert.equal((await call("/skills/edit", { method: "POST", body: { slug: "alpha", content: "   " }, dev })).status, 500);
    assert.equal((await call("/skills/edit", { method: "POST", body: { slug: "../escape", content: edited }, dev })).status, 500);
    assert.equal((await call("/skills/edit", { method: "POST", body: { slug: "alpha", content: edited }, dev })).status, 200);
    assert.match(readFileSync(join(wipDir, "alpha.SKILL.md"), "utf8"), /# Alpha \(edited\)/);
    assert.equal((await call("/skills", { dev })).body.skills.find((s) => s.slug === "alpha").meta.author, "owner");
    await call("/dev/allow", { method: "POST", body: { slug: "alpha", allowed: true }, dev });
    assert.match((await call("/skills/alpha")).body.raw, /# Alpha \(edited\)/, "users get the edited file");
    await call("/skills/edit", { method: "POST", body: { slug: "alpha", content: original }, dev });
    await call("/dev/allow", { method: "POST", body: { slug: "alpha", allowed: false }, dev });
  });
  await test("a user's draft is personal: it changes their install, not the repo, and cannot reveal a hidden skill", async () => {
    const draftsDir = join(scratch, "drafts");
    process.env.CQZ_DRAFTS_DIR = draftsDir;
    // beta is hidden, so drafting it is refused — a draft must not be a way to read one.
    assert.equal((await call("/skills/draft", { method: "POST", body: { slug: "beta", content: "---\nname: x\ndescription: y\n---\nhi" } })).status, 500);
    await call("/dev/allow", { method: "POST", body: { slug: "alpha", allowed: true }, dev });
    const published = (await call("/skills/alpha")).body.raw;
    const mine = published.replace("# Alpha", "# Alpha (my copy)");
    assert.equal((await call("/skills/draft", { method: "POST", body: { slug: "alpha", content: mine } })).status, 200);
    assert.equal(readFileSync(join(wipDir, "alpha.SKILL.md"), "utf8"), published, "the repo file must not change");
    assert.match((await call("/skills/alpha")).body.raw, /# Alpha \(my copy\)/);
    assert.equal((await call("/skills")).body.skills.find((s) => s.slug === "alpha").edited, true);
    assert.equal((await call("/skills/draft", { method: "POST", body: { slug: "alpha", content: "no frontmatter" } })).status, 500);
    assert.equal((await call("/skills/draft-reset", { method: "POST", body: { slug: "alpha" } })).body.cleared, true);
    assert.equal((await call("/skills/alpha")).body.raw, published);
    await call("/dev/allow", { method: "POST", body: { slug: "alpha", allowed: false }, dev });
    delete process.env.CQZ_DRAFTS_DIR;
  });
  await test("install targets: the server's folder by default, a named folder when allowed, never outside home", async () => {
    const ok = await call("/skills/install", { method: "POST", body: { slug: "alpha", agent: "cursor", force: true }, dev });
    assert.deepEqual([ok.status, ok.body.dir], [200, realpathSync(scratch)], JSON.stringify(ok.body));
    const elsewhere = mkdtempSync(join(homedir(), "cqz-target-"));
    const to = await call("/skills/install", { method: "POST", body: { slug: "alpha", agent: "cursor", dir: elsewhere, force: true }, dev });
    assert.equal(to.status, 200);
    assert.ok(existsSync(join(elsewhere, ".cursor", "rules", "alpha.mdc")));
    for (const bad of ["/etc", "/usr", join(homedir(), ".ssh"), join(elsewhere, "nope")]) {
      assert.equal((await call("/skills/install", { method: "POST", body: { slug: "alpha", agent: "cursor", dir: bad }, dev })).status, 500, bad);
    }
    rmSync(elsewhere, { recursive: true, force: true });
  });
  await test("locking ends the session", async () => {
    await call("/dev/lock", { method: "POST", dev });
    assert.deepEqual((await call("/skills", { dev })).body.skills, []);
    assert.deepEqual((await call("/dev/status", { dev })).body, { available: true, unlocked: false });
  });
} finally {
  stop();
}

console.log(`\n${n} passed`);
process.exit(0);
