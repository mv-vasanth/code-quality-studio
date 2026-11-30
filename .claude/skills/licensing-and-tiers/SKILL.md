---
name: licensing-and-tiers
description: Use when working on the paywall, licence keys, the dev PIN, developer mode, or anything where a skill or pack appears "locked" or "unlocked" unexpectedly.
---

# Licensing, tiers, and developer mode

Two independent gates sit on top of every skill/pack. Confusing them is the
most common mistake here.

## Gate 1 — released vs unfinished (visibility)

See `release-a-skill`. A skill in `Skills-wip/` not in `allowed.json` does
not exist for a normal caller, full stop — it's absent from the bundle, not
hidden by a flag.

## Gate 2 — licence tier (paywall)

`free` < `skills` < `pro`. A skill defaults to `tier: skills`; a pack
defaults to `tier: pro`. `covers(held, required)` in
`src/shared/tiers.js` decides if a caller's held tier is enough.

**The rule that is easy to get wrong:** a build with no issuer public key
has **no paywall at all** — every tier must read as fully open. This is
`licensingEnabled()` in `cli/src/licence.js`. If you ever pass a `held`
value to `listSkills()`/`findSkill()` without checking this first, you will
silently lock skills on every machine that has never touched licensing,
because the library default is `held: "free"`.

```js
// The only correct way to get the caller's tier in a CLI command:
function heldTier() {
  return licensingEnabled() ? readLicence().tier : "pro";
}
```

This bug happened for real while building `cqz check`: `playwright-api` (an
*enabled* skill) came back "locked" because `held` was never computed. Fixed
by adding `heldTier()` and using it everywhere `findSkill`/`listSkills` is
called from a CLI command. `cqz skill add` had the same gap in the other
direction — it never checked `.locked` at all, so it worked by accident, not
by design. Both are fixed now; keep them that way if you touch this area
again.

## Developer mode (the PIN)

One PIN (`~/.cqz/dev.json`, scrypt-hashed, mode 600) unlocks: seeing
`Skills-wip` content, the "Allowed for users" switches, `✎ Edit markdown`,
and the `cqz dev *` terminal commands. It is **not** the licence system —
it's "are you the owner of this machine," separate from "does this caller's
licence cover this tier."

- Reveal gesture: tap the version label (global footer, or inside Skills) a
  set number of times — currently 8. No label names the gesture before it
  fires; don't add one.
- `cqz dev clear-pin` never asks for the old PIN — running it from a
  terminal already proves ownership.
- The PIN file is read fresh on every check; no server restart needed after
  changing it.
- Session is shared across every `useDevMode()` instance in the browser via
  a `sessionStorage` key + a `window` custom event — unlocking from the
  footer unlocks the Skills tab instantly, no reload. If you add a new place
  that needs dev-mode awareness, just call `useDevMode()` again; don't thread
  it through props.

## Issuing a licence (owner side)

```bash
cqz licence keygen                                   # ~/.cqz/issuer-{public,private}.pem
cqz licence issue --sub someone@x.com --tier pro     # prints a signed key
```

The private key must never be committed, printed in a shared doc, or placed
in `Licence/`. Only the **public** key goes in `Licence/issuer-public.pem`
to turn the paywall on for a build — and only do that when the owner
explicitly asks for it; it changes product behaviour for everyone.
