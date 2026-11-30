---
name: build-and-test
description: Use before claiming a change works, when producing an artefact to share (.tgz, dist/cqz.js), or when adding a test file in this project. Covers the build order, the testing philosophy, and what to check before sending a file to the owner.
---

# Building and testing this project

## Build order (order matters — later steps embed earlier ones)

```bash
npm run catalog                 # Skills-wip + allowed.json → src/generated/*.json
npm run build                   # runs catalog, then the web app (dist/assets)
cd cli && node build.mjs        # bundles cli/dist/cqz.js — embeds the web app AND
                                 # whatever is currently allowed
cd cli && node build-mcp.mjs    # dist/cqz-mcp.js, if the MCP server is needed
```

If you change `Skills-wip/`, `allowed.json`, `Packs/packs.json`, or anything
under `cli/src/`, `dist/cqz.js` is stale until you rebuild it. A running
`cqz serve` process reads most of this fresh per-request — it does **not**
need a rebuild for allow-list changes, licence changes, or edits to a
released skill's file. It **does** need a restart to pick up a code change
to `cli/bin/*.js` or `cli/src/*.js` (those are only read at process start).

## Before sending a file to the owner (`.tgz`, `dist/cqz.js`, etc.)

Always `grep` the built artefact for anything that shouldn't travel:

```bash
grep -ao 'BEGIN PRIVATE KEY' cli/dist/cqz.js | wc -l   # must be 0
grep -ao '<any-real-pin-you-used-while-testing>' cli/dist/cqz.js
```

Nothing from `~/.cqz/` (PIN hash, licence file, issuer private key) is ever
embedded by design — but check anyway before handing over a file, the same
way you'd check before an email with an attachment.

## Testing philosophy already established here

Every `test/*.mjs` file follows the same split:

1. **Pure logic, no network, no process spawn** — test the functions
   directly (`import { x } from "../src/..."`). This is most of the test.
2. **CLI integration, but only the parts that fail before touching the
   network** — spawn `cli/bin/cqz.entry.js` (the *source* entry point, not
   `cli/dist/cqz.js` — tests must never depend on a build having run) and
   assert on argument-validation failures (missing flag, unknown skill, no
   AI provider configured). Never make a real network/API call from a test.
3. A real server test (`dev-mode.mjs`, `licensing.mjs`) spawns `cqz serve`
   as a child process, waits for `Ctrl-C` in its stdout as the "ready"
   signal, hits it with real `fetch()` calls, then kills it in a `finally`.

Run everything: `npm test` (runs `catalog` first, then every `test/*.mjs` in
sequence). Add a new suite by creating `test/<name>.mjs` and appending it to
the `"test"` script in `package.json` — nothing auto-discovers test files.

## A gotcha already hit twice in this project

A Python heredoc script with several sequential `edit()` calls to different
files: if an early `assert` fails, **every edit after it never runs**, but
the edits before it already landed (each `edit()` writes its own file
immediately). This has caused "the import exists but the function that uses
it doesn't" bugs — always re-grep for what you expected to land after a
multi-file scripted edit, don't assume a late assertion failure rolled back
earlier file writes. It didn't.
