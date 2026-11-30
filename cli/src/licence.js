/**
 * Licences, verified offline.
 *
 * A key is `base64url(payload).base64url(signature)` — a tiny signed token,
 * Ed25519. The public key is embedded in the build; the private key stays with
 * the owner and never enters the repo. So a machine can check a key with no
 * network, which is what keeps cqz usable offline.
 *
 * ── What this does and does not buy ───────────────────────────────────────
 *
 * Verification proves a key was issued by the owner and has not been edited.
 * It does not stop someone sharing a key, and it cannot protect content that
 * is already inside the bundle on their disk. That is why the paid tiers are
 * meant to be *served*: the gate below decides what this process will hand
 * out, and the published bundle should not carry paid bodies at all.
 */
import { createPublicKey, createPrivateKey, verify, sign, generateKeyPairSync } from "crypto";
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from "fs";
import { join, dirname } from "path";
import { homedir } from "os";
import { normaliseTier } from "../../src/shared/tiers.js";

/* global __CQZ_LICENCE_PUBKEY__ */
const BUILT_IN_PUBKEY = typeof __CQZ_LICENCE_PUBKEY__ !== "undefined" ? __CQZ_LICENCE_PUBKEY__ : "";

const b64url = {
  encode: (buf) => Buffer.from(buf).toString("base64url"),
  decode: (text) => Buffer.from(text, "base64url"),
};

export const licencePath = () => process.env.CQZ_LICENCE_FILE || join(homedir(), ".cqz", "licence.json");

/** The key licences are checked against: the env override, else the built-in one. */
export function publicKeyPem() {
  return process.env.CQZ_LICENCE_PUBKEY || BUILT_IN_PUBKEY || null;
}

/**
 * Is there a paywall at all?
 *
 * A build with no issuer public key cannot check a licence, so it must not
 * pretend to: every tier is open and nothing is locked. That keeps the whole
 * mechanism inert until the owner generates keys and rebuilds — rather than
 * silently locking a catalogue that nobody can yet buy a key for.
 */
export const licensingEnabled = () => Boolean(publicKeyPem());

/** For the owner: a keypair to issue licences with. The private half is a secret. */
export function generateIssuerKeys() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  return {
    publicKeyPem: publicKey.export({ type: "spki", format: "pem" }).toString(),
    privateKeyPem: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  };
}

/** For the owner: mint a key. `exp` is epoch seconds, or omitted for no expiry. */
export function issueLicence({ sub, tier, exp, privateKeyPem }) {
  if (!sub) throw new Error("A licence needs a `sub` (who it is for).");
  const payload = { sub: String(sub), tier: normaliseTier(tier, "skills"), iat: Math.floor(Date.now() / 1000) };
  if (exp) payload.exp = Number(exp);
  const body = b64url.encode(JSON.stringify(payload));
  const signature = sign(null, Buffer.from(body), createPrivateKey(privateKeyPem));
  return `${body}.${b64url.encode(signature)}`;
}

/**
 * Check a key. Returns { ok, tier, sub, exp } or { ok: false, reason }.
 * Everything that is not a valid, unexpired, correctly signed key is `free`.
 */
export function verifyLicence(key, { now = Date.now(), publicKey = publicKeyPem() } = {}) {
  if (!key || typeof key !== "string") return { ok: false, tier: "free", reason: "No licence." };
  if (!publicKey) return { ok: false, tier: "free", reason: "This build cannot check licences." };
  const [body, signature] = key.trim().split(".");
  if (!body || !signature) return { ok: false, tier: "free", reason: "That key is malformed." };
  let payload;
  try {
    if (!verify(null, Buffer.from(body), createPublicKey(publicKey), b64url.decode(signature))) {
      return { ok: false, tier: "free", reason: "That key is not valid." };
    }
    payload = JSON.parse(b64url.decode(body).toString("utf8"));
  } catch {
    return { ok: false, tier: "free", reason: "That key is not valid." };
  }
  if (payload.exp && payload.exp * 1000 < now) {
    return { ok: false, tier: "free", reason: "That licence has expired.", sub: payload.sub, exp: payload.exp };
  }
  return { ok: true, tier: normaliseTier(payload.tier, "free"), sub: payload.sub, exp: payload.exp ?? null };
}

/** The licence stored on this machine, already verified. */
export function readLicence() {
  const file = licencePath();
  if (!existsSync(file)) return { ok: false, tier: "free", reason: "No licence." };
  try {
    const { key } = JSON.parse(readFileSync(file, "utf8"));
    return { ...verifyLicence(key), key };
  } catch {
    return { ok: false, tier: "free", reason: "The stored licence is unreadable." };
  }
}

/** Store a key, but only if it actually verifies — a bad key is never kept. */
export function saveLicence(key) {
  const result = verifyLicence(key);
  if (!result.ok) throw new Error(result.reason);
  const file = licencePath();
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  writeFileSync(file, JSON.stringify({ key: key.trim() }, null, 2) + "\n", { mode: 0o600 });
  return result;
}

export function clearLicence() {
  const file = licencePath();
  if (!existsSync(file)) return false;
  rmSync(file);
  return true;
}
