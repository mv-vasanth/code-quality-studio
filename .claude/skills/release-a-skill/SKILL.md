---
name: release-a-skill
description: Use when the owner asks to enable, disable, allow, hide, or release a skill or pack for users — or asks why something in Skills-wip isn't showing up for users. Covers the allow-list files, the dev PIN gate, and what must never be touched.
---

# Releasing a skill or pack to users

This project ships a catalogue of agent skills (`Skills/`, `Skills-wip/`) as
its own product — separate from this `.claude/skills/` folder, which is
instructions for working on the *codebase*, not something sold to users. Do
not confuse the two, and never copy content between them.

## The model

- `Skills/` — published, in every build, everyone sees it.
- `Skills-wip/` — unfinished. Present in the owner's checkout only. A build
  embeds `Skills/` plus whatever `Skills-wip/allowed.json` names — nothing
  else. **The folder a skill sits in is what keeps it private, not a flag in
  the UI.** There is no "hide this in the UI but it's still in the bundle."
- `Skills-wip/allowed.json` — sorted array of skill slugs users may see.
- `Skills-wip/allowed-packs.json` — same, for packs (`Packs/packs.json`).
  Allowing a pack also allows every skill in it.

## To enable one skill

```js
// Call directly — no PIN needed from here, since direct filesystem access to
// the repo already is the proof of ownership. The PIN gate exists for the
// *built product* (cqz dev allow / the studio's 8-tap gesture), not for you.
import { setAllowed } from "./cli/src/allowList.js";
setAllowed("Skills-wip", "the-skill-slug", true);
```

Or, if the owner wants the real built product's path: `cqz dev allow <slug>`
(terminal) or the 8-tap-on-version-label gesture in the studio footer, then
flip the skill's "Allowed for users" switch. Either way needs the PIN
(`~/.cqz/dev.json`) — `cqz dev clear-pin` resets it with no old-PIN check,
since running a terminal command on the machine already proves ownership.

## After changing the allow-list

```bash
npm run catalog                       # regenerates src/generated/*.json
npm run build && (cd cli && node build.mjs)   # only needed for NEW offline artifacts
node test/skills-model.mjs            # confirms nothing hidden leaked into the bundle
```

A running `cqz serve` picks up allow-list changes immediately — it reads the
file fresh on every request. Rebuilding is only for producing a new `.tgz` or
`dist/cqz.js` to hand someone.

## The one rule that must never be broken

**Never remove, blank, or "fix" the `author:` field, the `license:` field, or
the end-of-body attribution notice on a skill imported from an upstream
source** (check for an `_Imported from ... used under the MIT Licence_` line,
or an `author:` that isn't the project owner). These are unmodified copies of
someone else's work; MIT lets you sell them but requires the notice survive.
A `curator:` field is fine to add/show instead in the UI — that's the
project's own byline and can be whatever the owner wants, since the file
itself keeps the real attribution.

If asked to strip an author field from an imported skill: say no, explain why
(copyright, not a vague policy), and offer the honest alternatives — write an
original skill instead (then `author:` naming the owner is simply true), or
keep the import attributed and sell the tool/curation around it.

## Common follow-up: "why is it still locked for me?"

Enabled (allowed.json) and licence-locked (tier/paywall) are two independent
gates — see `licensing-and-tiers`. A skill can be allowed but still `locked`
if a paywall is configured and the caller's tier doesn't cover it.
