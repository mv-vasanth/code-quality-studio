/**
 * Tiers and licences: what a key unlocks, and what it must not.
 * Run: node test/licensing.mjs   (also part of `npm test`)
 */
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { covers, normaliseTier, TIERS } from "../src/shared/tiers.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const test = async (name, fn) => { await fn(); n++; console.log(`  ✓ ${name}`); };

console.log("tiers");
await test("a tier covers itself and everything below it", () => {
  assert.deepEqual(TIERS, ["free", "skills", "pro"]);
  assert.equal(covers("pro", "pro"), true);
  assert.equal(covers("pro", "skills"), true);
  assert.equal(covers("skills", "pro"), false);
  assert.equal(covers("free", "skills"), false);
  assert.equal(covers("free", "free"), true);
});
await test("anything unrecognised is treated as the lowest tier, never the highest", () => {
  assert.equal(normaliseTier("platinum", "free"), "free");
  assert.equal(covers(undefined, "skills"), false);
  assert.equal(covers("PRO", "pro"), false);      // case matters; no accidental unlock
  assert.equal(covers({}, "free"), true);
});

// A throwaway issuer, so the test never needs the real private key.
const scratch = mkdtempSync(join(tmpdir(), "cqz-lic-"));
const licFile = join(scratch, "licence.json");
process.env.CQZ_LICENCE_FILE = licFile;
const { generateIssuerKeys, issueLicence, verifyLicence, saveLicence, readLicence, clearLicence } = await import("../cli/src/licence.js");
const issuer = generateIssuerKeys();
process.env.CQZ_LICENCE_PUBKEY = issuer.publicKeyPem;
const mint = (over = {}) => issueLicence({ sub: "qa@example.com", tier: "pro", privateKeyPem: issuer.privateKeyPem, ...over });

console.log("licences");
await test("a key the owner issued verifies, and carries its tier", () => {
  const r = verifyLicence(mint({ tier: "skills" }));
  assert.deepEqual([r.ok, r.tier, r.sub], [true, "skills", "qa@example.com"]);
});
await test("edited, forged, malformed and expired keys all fall back to free", () => {
  const key = mint();
  for (const bad of [key.slice(0, -4) + "AAAA", "nonsense", "", null, `${key}x`]) {
    const r = verifyLicence(bad);
    assert.equal(r.ok, false);
    assert.equal(r.tier, "free");
  }
  const other = generateIssuerKeys();
  assert.equal(verifyLicence(issueLicence({ sub: "x", tier: "pro", privateKeyPem: other.privateKeyPem })).ok, false);
  assert.equal(verifyLicence(mint({ exp: Math.floor(Date.now() / 1000) - 1 })).tier, "free");
});
await test("a tier cannot be raised by editing the payload", () => {
  const key = mint({ tier: "free" });
  const [body, sig] = key.split(".");
  const payload = JSON.parse(Buffer.from(body, "base64url").toString());
  payload.tier = "pro";
  const forged = `${Buffer.from(JSON.stringify(payload)).toString("base64url")}.${sig}`;
  assert.equal(verifyLicence(forged).tier, "free");
});
await test("only a valid key is stored, and the file is owner-readable", () => {
  assert.throws(() => saveLicence("nonsense"));
  assert.equal(existsSync(licFile), false);
  saveLicence(mint({ tier: "pro" }));
  assert.equal(statSync(licFile).mode & 0o777, 0o600);
  assert.equal(readLicence().tier, "pro");
  assert.equal(clearLicence(), true);
  assert.equal(readLicence().tier, "free");
});

// ── over the wire ────────────────────────────────────────────────────────────
console.log("server");
const wipDir = join(scratch, "Skills-wip");
mkdirSync(wipDir);
const skill = (name, tier) => `---\nname: ${name}\ndescription: ${name} desc\n${tier ? `tier: ${tier}\n` : ""}agents: [claude-code]\n---\n\n# ${name}\n`;
writeFileSync(join(wipDir, "starter.SKILL.md"), skill("Starter", "free"));
writeFileSync(join(wipDir, "paid.SKILL.md"), skill("Paid"));            // defaults to `skills`
writeFileSync(join(wipDir, "premium.SKILL.md"), skill("Premium", "pro"));
writeFileSync(join(wipDir, "allowed.json"), JSON.stringify(["starter", "paid", "premium"]));
writeFileSync(join(wipDir, "allowed-packs.json"), JSON.stringify(["bundle"]));
const packsFile = join(scratch, "packs.json");
writeFileSync(packsFile, JSON.stringify([{ slug: "bundle", name: "Bundle", description: "all of it", skills: ["starter", "paid", "premium"] }]));
Object.assign(process.env, { CQZ_WIP_SKILLS_DIR: wipDir, CQZ_PACKS_FILE: packsFile, CQZ_SKILLS_DIR: join(scratch, "user"), CQZ_DRAFTS_DIR: join(scratch, "drafts") });

const port = 4700 + Math.floor(Math.random() * 200);
const server = spawn(process.execPath, [join(root, "cli", "bin", "cqz.entry.js"), "serve", "--allow-write", "--port", String(port)], { cwd: scratch, env: process.env, stdio: ["ignore", "pipe", "pipe"] });
let log = "";
server.stdout.on("data", (d) => { log += d; });
server.stderr.on("data", (d) => { log += d; });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !/Ctrl-C/.test(log); i++) await new Promise((r) => setTimeout(r, 100));
assert.match(log, /Ctrl-C/, `server did not start:\n${log}`);
const token = log.match(/(?<![0-9a-f])([0-9a-f]{48})(?![0-9a-f])/)?.[1];
const call = async (path, { method = "GET", body } = {}) => {
  const res = await fetch(`http://127.0.0.1:${port}${path}`, {
    method, headers: { "content-type": "application/json", "x-cqz-token": token },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
};

try {
  await test("with no licence: the catalogue is browsable, paid text is not served", async () => {
    const list = (await call("/skills")).body.skills;
    assert.deepEqual(list.map((s) => [s.slug, s.tier, s.locked]),
      [["paid", "skills", true], ["premium", "pro", true], ["starter", "free", false]]);
    assert.match((await call("/skills/starter")).body.raw, /# Starter/);
    assert.equal((await call("/skills/paid")).status, 500);
    assert.equal((await call("/skills/premium")).status, 500);
    assert.equal((await call("/skills/install", { method: "POST", body: { slug: "paid" } })).status, 500);
    assert.equal((await call("/packs")).body.packs[0].locked, true, "packs default to pro");
  });
  await test("a Skills licence unlocks individual skills but not packs", async () => {
    assert.equal((await call("/licence/add", { method: "POST", body: { key: mint({ tier: "skills" }) } })).body.tier, "skills");
    const list = (await call("/skills")).body.skills;
    assert.deepEqual(list.filter((s) => s.locked).map((s) => s.slug), ["premium"]);
    assert.match((await call("/skills/paid")).body.raw, /# Paid/);
    assert.equal((await call("/skills/premium")).status, 500);
    assert.equal((await call("/packs")).body.packs[0].locked, true, "a pack stays locked on the Skills tier");
    assert.equal((await call("/skills/install", { method: "POST", body: { slug: "paid", force: true } })).status, 200);
  });
  await test("a Pro licence unlocks everything, including packs", async () => {
    assert.equal((await call("/licence/add", { method: "POST", body: { key: mint({ tier: "pro" }) } })).body.tier, "pro");
    assert.deepEqual((await call("/skills")).body.skills.filter((s) => s.locked), []);
    assert.match((await call("/skills/premium")).body.raw, /# Premium/);
    assert.equal((await call("/packs")).body.packs[0].locked, false);
  });
  await test("a bad key is refused and leaves the current licence alone", async () => {
    const bad = await call("/licence/add", { method: "POST", body: { key: "nonsense" } });
    assert.equal(bad.status, 400);
    assert.equal((await call("/licence")).body.tier, "pro");
  });
  await test("removing the licence re-locks everything at once", async () => {
    await call("/licence/remove", { method: "POST" });
    assert.equal((await call("/licence")).body.tier, "free");
    assert.equal((await call("/skills/premium")).status, 500);
    assert.deepEqual((await call("/skills")).body.skills.filter((s) => s.locked).map((s) => s.slug), ["paid", "premium"]);
  });
  await test("the page cannot claim a tier: a header or body naming one is ignored", async () => {
    const res = await fetch(`http://127.0.0.1:${port}/skills/premium`, {
      headers: { "content-type": "application/json", "x-cqz-token": token, "x-cqz-tier": "pro" },
    });
    assert.equal(res.status, 500);
    assert.equal((await call("/skills/install", { method: "POST", body: { slug: "premium", held: "pro", tier: "pro" } })).status, 500);
  });
} finally {
  server.kill();
}

await test("a build with no issuer key has no paywall at all", async () => {
  // The server under test has CQZ_LICENCE_PUBKEY set, so check the rule directly.
  const saved = process.env.CQZ_LICENCE_PUBKEY;
  delete process.env.CQZ_LICENCE_PUBKEY;
  const { licensingEnabled } = await import("../cli/src/licence.js?nokey");
  assert.equal(licensingEnabled(), false);
  process.env.CQZ_LICENCE_PUBKEY = saved;
});

console.log(`\n${n} passed`);
process.exit(0);
