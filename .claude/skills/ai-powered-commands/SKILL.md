---
name: ai-powered-commands
description: Use when adding a new AI-powered CLI command (like cqz remediate or cqz check), or touching AI provider calling code. Covers the existing prompt→model→parse pattern and where the reusable pieces live.
---

# Adding an AI-powered CLI command

There is already one reusable pipeline for "build a prompt, call whichever
provider the user configured, parse the JSON back out." Extend it; don't
build a parallel one.

## The pieces, and where they live

- **Provider resolution + credentials**: `resolveAiConfig(args)` in
  `cli/bin/cqz.entry.js`. Reads `--ai`/`--provider`, `--api-key`, AWS/Vertex
  flags, falling back to env vars (`ANTHROPIC_API_KEY`,
  `AWS_ACCESS_KEY_ID`, `GOOGLE_APPLICATION_CREDENTIALS`, etc.). Exits with a
  clear message if the chosen provider is missing what it needs — never
  reaches the network in that case.
- **Raw provider callers**: `callAnthropic(prompt, apiKey, model)`,
  `callBedrock(prompt, creds)`, `callVertex(prompt, creds)`,
  `callOpenAI(prompt, apiKey, model)` — also in `cqz.entry.js`. Each takes
  **one plain prompt string**, returns raw text. No fixed system prompt
  baked in, so they're reusable for any task, not just fixing.
- **Task-specific prompt building + response parsing**: its own file under
  `src/rules/` (e.g. `remediate.js` for fixing, `skillCheck.js` for
  skill-conformance checking). Pure functions, no network, no disk, no git —
  this is what gets unit-tested directly. `cli/bin/cqz.entry.js` imports
  from there and supplies the network/disk/git side.

## Pattern for a new command

```js
// src/rules/<yourTask>.js — pure, testable, no imports from cli/ or network
export function build<YourTask>Prompt(...) { return "..."; }
export function parse<YourTask>Response(text) { /* strict parse, throw on bad shape */ }
```

```js
// cli/bin/cqz.entry.js
import { build<YourTask>Prompt, parse<YourTask>Response } from "../../src/rules/<yourTask>.js";

async function run<YourTask>(args) {
  // 1. Validate everything that doesn't need the network first (skill
  //    exists? locked? files found?) — fail fast, see `cqz check`'s
  //    ordering as the template: missing --skill, then unknown skill, then
  //    locked, THEN resolveAiConfig. A test should be able to hit every one
  //    of those without ever making a real API call.
  const aiConfig = resolveAiConfig(args);
  if (!aiConfig) { /* clear error, exit 1 */ }
  // 2. Collect files (routeFilesByStack(inputPaths) — routes by content, not
  //    filename; a page object isn't named *.spec.ts).
  // 3. For each file: build the prompt, call the right provider by
  //    aiConfig.provider, parse the response, accumulate results.
  // 4. Print pretty, or JSON if args.output === "json". Exit code reflects
  //    whether anything serious was found.
}
```

Wire it in `parseArgs` (a `if (argv[0] === "yourcommand")` line, same spot as
`check`/`remediate`), in the dispatch near `main()`, and in `printHelp()`.

## Testing an AI command without hitting a real model

See `build-and-test`. Specifically for this category: test the prompt
builder's *content* (does it include what it must?), test the parser against
hand-written fixture responses (valid, fenced, malformed, self-contradictory,
missing-field) — and test that every CLI failure path up to and including
"needs an AI provider" exits before any network call, by spawning the
command with no `--api-key` and asserting on the error message, never on
live output.

## Known trap: default tier when checking a skill's lock state

If your new command looks up a skill via `findSkill`/`listSkills`, read
`licensing-and-tiers` first — passing no `held` silently locks everything on
a machine with no paywall configured.
