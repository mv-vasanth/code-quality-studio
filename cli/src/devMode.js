/**
 * Developer mode: a PIN-gated view of skills that are still in progress.
 *
 * ── What this is, and is not ──────────────────────────────────────────────
 *
 * Unfinished skills live in `Skills-wip/`, which is never embedded in a build
 * and never published. So the PIN is not what keeps them private — their
 * absence from the shipped bundle is. The PIN decides who, on a machine that
 * *does* have the folder (yours), gets to see it.
 *
 * Consequences of that design:
 *   - The PIN is never in the repo, a bundle or an env file. It is set locally
 *     with `cqz dev set-pin` and stored as a salted scrypt hash in
 *     ~/.cqz/dev.json (mode 600). Someone who installs cqz has no such file,
 *     so developer mode simply does not exist for them.
 *   - The server verifies the PIN (never the browser), compares in constant
 *     time, and throttles failures. A correct PIN yields a random, short-lived
 *     session token held in memory; restarting the server locks everything.
 *
 * It is a local-tool gate against casual access, not a defence against someone
 * with the folder and a shell on your machine — they can just read the files.
 */
import { scryptSync, randomBytes, timingSafeEqual } from "crypto";
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, chmodSync } from "fs";
import { join, dirname } from "path";
import { homedir } from "os";
import { fileURLToPath } from "url";

export const MIN_PIN_LENGTH = 6;
const SCRYPT = { N: 16384, r: 8, p: 1 };
const KEYLEN = 32;

export function devConfigPath() {
  return process.env.CQZ_DEV_CONFIG || join(homedir(), ".cqz", "dev.json");
}

/**
 * Where the unfinished skills are: CQZ_WIP_SKILLS_DIR, else `Skills-wip/` in
 * the checkout this build runs from. Deliberately not searched for from the
 * current directory — a stray folder in someone's project must not count.
 */
export function wipSkillsDir() {
  const env = process.env.CQZ_WIP_SKILLS_DIR;
  if (env) return existsSync(env) ? env : null;
  const here = dirname(fileURLToPath(import.meta.url));
  const found = [join(here, "..", "..", "Skills-wip"), join(here, "..", "..", "..", "Skills-wip")].find(existsSync);
  return found ?? null;
}

const derive = (pin, salt, params) => scryptSync(String(pin), salt, KEYLEN, { N: params.N, r: params.r, p: params.p });

export function setPin(pin, file = devConfigPath()) {
  if (typeof pin !== "string" || pin.length < MIN_PIN_LENGTH) {
    throw new Error(`The PIN must be at least ${MIN_PIN_LENGTH} characters.`);
  }
  const salt = randomBytes(16);
  const record = { v: 1, ...SCRYPT, salt: salt.toString("hex"), hash: derive(pin, salt, SCRYPT).toString("hex") };
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  writeFileSync(file, JSON.stringify(record), { mode: 0o600 });
  chmodSync(file, 0o600);   // writeFileSync's mode is ignored when the file already existed
}

export function clearPin(file = devConfigPath()) {
  if (!existsSync(file)) return false;
  rmSync(file);
  return true;
}

export function hasPin(file = devConfigPath()) {
  return existsSync(file);
}

export function verifyPin(pin, file = devConfigPath()) {
  let rec;
  try { rec = JSON.parse(readFileSync(file, "utf8")); } catch { return false; }
  if (!rec?.salt || !rec?.hash || typeof pin !== "string" || !pin) return false;
  const expected = Buffer.from(rec.hash, "hex");
  const actual = derive(pin, Buffer.from(rec.salt, "hex"), rec);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/**
 * Unlock sessions, in memory. Failures are counted across the whole server —
 * this is a local tool with one owner, so there is no per-client identity to
 * key on — and trip a lockout that doubles each time it is hit.
 */
export class DevSessions {
  constructor({ configPath = devConfigPath(), ttlMs = 8 * 3600_000, maxFailures = 5, baseLockMs = 30_000, maxLockMs = 15 * 60_000, now = Date.now } = {}) {
    Object.assign(this, { configPath, ttlMs, maxFailures, baseLockMs, maxLockMs, now });
    this.sessions = new Map();   // token -> expiry (ms)
    this.failures = 0;
    this.lockedUntil = 0;
    this.lockouts = 0;
  }

  /** Is developer mode possible at all here? Needs a PIN and the unfinished folder. */
  available() {
    return hasPin(this.configPath) && wipSkillsDir() !== null;
  }

  unlock(pin) {
    if (!this.available()) return { ok: false, status: 404, error: "Developer mode is not set up on this machine." };
    const t = this.now();
    if (t < this.lockedUntil) {
      return { ok: false, status: 429, error: "Too many attempts. Try again later.", retryAfterMs: this.lockedUntil - t };
    }
    if (!verifyPin(pin, this.configPath)) {
      if (++this.failures >= this.maxFailures) {
        this.lockedUntil = t + Math.min(this.baseLockMs * 2 ** this.lockouts++, this.maxLockMs);
        this.failures = 0;
      }
      return { ok: false, status: 401, error: "Wrong PIN." };
    }
    this.failures = 0;
    this.lockouts = 0;
    const token = randomBytes(24).toString("hex");
    this.sessions.set(token, t + this.ttlMs);
    return { ok: true, token, expiresAt: t + this.ttlMs };
  }

  isValid(token) {
    if (typeof token !== "string" || !token) return false;
    const expiry = this.sessions.get(token);
    if (expiry === undefined) return false;
    if (this.now() >= expiry) { this.sessions.delete(token); return false; }
    return true;
  }

  lock(token) {
    return this.sessions.delete(token);
  }
}
