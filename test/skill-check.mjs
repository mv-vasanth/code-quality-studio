/**
 * The skill-aware check: the network-free half (prompt building, response
 * parsing) plus the CLI's deterministic failure paths — no AI call needed to
 * verify those, and none is made here.
 * Run: node test/skill-check.mjs   (also part of `npm test`)
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSkillCheckPrompt, parseSkillCheckResponse } from "../src/rules/skillCheck.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`  ✓ ${name}`); };

const SKILL = {
  slug: "playwright-e2e",
  meta: { name: "Playwright E2E Testing", description: "E2E patterns" },
  body: "## Selectors\n\nAlways prefer getByRole over CSS selectors. Never use page.waitForTimeout.",
};
const CODE = 'await page.waitForTimeout(2000);\nawait page.click(".btn-login");';

console.log("prompt");
test("names the skill, carries its guidance text, and the file under review", () => {
  const prompt = buildSkillCheckPrompt(SKILL, "login.spec.ts", CODE);
  assert.ok(prompt.includes("Playwright E2E Testing"));
  assert.ok(prompt.includes("Never use page.waitForTimeout"));
  assert.ok(prompt.includes("login.spec.ts"));
  assert.ok(prompt.includes(CODE));
  assert.ok(/no markdown fences/i.test(prompt), "must tell the model not to wrap the JSON");
});
test("a skill with no body still produces a usable prompt", () => {
  const prompt = buildSkillCheckPrompt({ slug: "x", meta: {} }, "f.ts", "code");
  assert.ok(prompt.includes("f.ts"));
});
test("a very long skill body is capped, not sent in full (bounds the prompt and the bill)", () => {
  const huge = { ...SKILL, body: "x".repeat(50_000) };
  const prompt = buildSkillCheckPrompt(huge, "f.ts", "code");
  assert.ok(prompt.length < 20_000);
});

console.log("response parsing");
test("a well-formed verdict parses through as-is", () => {
  const raw = JSON.stringify({
    compliant: false,
    summary: "Uses a hard wait and a CSS selector, both against this skill.",
    findings: [
      { severity: "warning", guidance: "Never use page.waitForTimeout", issue: "2s hard wait", line: 1, fix: "Use an auto-waiting assertion" },
      { severity: "critical", guidance: "Always prefer getByRole", issue: "CSS class selector", line: 2, fix: null },
    ],
  });
  const r = parseSkillCheckResponse(raw);
  assert.equal(r.compliant, false);
  assert.equal(r.findings.length, 2);
  assert.equal(r.findings[1].severity, "critical");
});
test("a fenced code block around the JSON is stripped first", () => {
  const raw = "```json\n" + JSON.stringify({ compliant: true, summary: "ok", findings: [] }) + "\n```";
  assert.equal(parseSkillCheckResponse(raw).compliant, true);
});
test("compliant is derived from the findings list, never trusted from the model directly", () => {
  // A self-contradictory response — findings present but compliant:true — must
  // not let the false claim through; findings are what a caller acts on.
  const r = parseSkillCheckResponse(JSON.stringify({ compliant: true, findings: [{ severity: "info", guidance: "g", issue: "i" }] }));
  assert.equal(r.compliant, false);
  const clean = parseSkillCheckResponse(JSON.stringify({ compliant: false, findings: [] }));
  assert.equal(clean.compliant, true);
});
test("an unrecognised severity falls back to info rather than being dropped or crashing", () => {
  const r = parseSkillCheckResponse(JSON.stringify({ findings: [{ severity: "catastrophic", guidance: "g", issue: "i" }] }));
  assert.equal(r.findings[0].severity, "info");
});
test("prose with no JSON in it is a clear error, not a silent empty result", () => {
  assert.throws(() => parseSkillCheckResponse("Sure, here is my review: looks fine!"), /valid JSON/);
});
test("JSON missing the findings array is rejected rather than treated as compliant", () => {
  assert.throws(() => parseSkillCheckResponse(JSON.stringify({ compliant: true })), /findings/);
});
test("a non-integer line number becomes null instead of leaking a bad value", () => {
  const r = parseSkillCheckResponse(JSON.stringify({ findings: [{ severity: "info", guidance: "g", issue: "i", line: "many" }] }));
  assert.equal(r.findings[0].line, null);
});

// ── CLI: the paths that must fail without ever reaching the network ─────────
console.log("cli (no network reached)");
// The source entry point, not dist/cqz.js — same convention as dev-mode.mjs
// and licensing.mjs, so this never silently tests a stale build.
const cqz = join(root, "cli", "bin", "cqz.entry.js");
const run = (args, cwd) => spawnSync(process.execPath, [cqz, ...args], { cwd, encoding: "utf8", timeout: 10_000 });

test("no --skill at all is refused immediately", () => {
  const r = run(["check", "."]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /needs a skill/);
});
test("a skill name that matches nothing is refused before any AI config is needed", () => {
  const r = run(["check", ".", "--skill", "there-is-no-such-skill"]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /No skill named/);
});
test("a real, unlocked skill with no --ai still stops before a network call", () => {
  const r = run(["check", ".", "--skill", "playwright-api"]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /needs an AI provider/);
  assert.ok(!/is locked/.test(r.stderr), "a build with no paywall configured must never report a skill as locked");
});
test("a folder with nothing to check is reported, not silently a no-op", () => {
  const empty = mkdtempSync(join(tmpdir(), "cqz-check-empty-"));
  const r = run(["check", empty, "--skill", "playwright-api", "--ai", "anthropic", "--api-key", "x"]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /No supported files found/);
});
test("--help documents the command", () => {
  const r = run(["--help"]);
  assert.match(r.stdout, /cqz check \[path\.\.\.\] --skill/);
  assert.match(r.stdout, /--skill <slug>/);
});

console.log(`\n${n} passed`);
