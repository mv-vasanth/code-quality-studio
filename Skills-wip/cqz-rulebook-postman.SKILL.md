---
name: Postman / Newman Rulebook
description: The 19 built-in rules cqz checks Postman / Newman code against, as guidance for writing it right the first time. Generated from cqz's own rule catalog — not imported from anywhere.
version: 1.0.0
author: vasantharajan mv
curator: vasantharajan mv
testingTypes: [e2e, code-quality]
frameworks: [postman]
languages: [javascript]
domains: [web]
agents: [claude-code, cursor, github-copilot, windsurf]
---
# Postman / Newman Rulebook

You are writing or reviewing Postman / Newman test code. This skill is generated directly from cqz's own 19 built-in rules for this stack — the same rules `cqz <path>` checks code against. Follow it so code you write passes that scan the first time, instead of needing a remediation pass afterward.

**2 critical, 10 warning, 7 info** — critical findings are the ones to never introduce; warning and info are worth avoiding but not blocking.

## Core principle

Every item below is something cqz's scanner actually looks for in real code. "Avoid X" means: if you write X, a scan of this stack will flag it — at the severity shown.

## Coding Standards

### Duplicate test block across files `DUP-BLOCK-001` — 🟡 warning

An identical test, describe, or setup block was found in another loaded file. Any bug or update must be applied in both places; one copy drifts silently.

*Looks like:* `Cross-file block hash matching (normalised body)`

### Not a Postman collection `PM-FMT-001` — 🔵 info

JSON isn't a v2.1 collection. Nothing to audit.

*Looks like:* `no info/item shape`

### console.log in scripts `PM-STD-001` — 🔵 info

Leftover console.log. Noisy Newman output.

*Looks like:* `console.log`

### Deprecated Postman sandbox API `PM-STD-002` — 🔵 info

tests[…], responseCode.code, postman.setEnvironmentVariable. No per-assertion reporting; will break.

*Looks like:* `tests["…"] | responseCode.code | postman.set…Variable`

### Near-duplicate test block across files `DUP-BLOCK-002` — 🔵 info

A test or describe block is ≥75% similar (line-level Jaccard) to one in another loaded file. Copy-paste drift — changes to one copy are often not mirrored in the other.

*Looks like:* `Cross-file Jaccard similarity ≥ 75%`

## Assertions

### Requests without tests `PM-AST-001` — 🟡 warning

No pm.test scripts. Newman verifies nothing.

*Looks like:* `request present, no pm.test(`

### No negative-path coverage `PM-AST-004` — 🟡 warning

Only 2xx/3xx statuses asserted. Auth/validation/not-found paths untested.

*Looks like:* `status assertions present, none 4xx/5xx`

### Requests outnumber test scripts `PM-AST-005` — 🟡 warning

Fewer pm.test blocks than requests. Some requests assert nothing.

*Looks like:* `count("request":) > count(pm.test()`

### Tests without assertions `PM-AST-002` — 🔵 info

pm.test with no pm.expect. Trivially passing tests.

*Looks like:* `pm.test without pm.expect/response.to`

### Status asserted but body never read `PM-AST-003` — 🔵 info

No pm.response.json() anywhere. Empty or error-shaped bodies pass.

*Looks like:* `to.have.status without pm.response.json(`

## Security

### Hardcoded token / secret `PM-SEC-001` — 🔴 critical

Literal token instead of {{var}}. Secret leaks when shared.

*Looks like:* `Bearer <literal> | "token":"literal"`

### eval() in a collection script `PM-SEC-003` — 🔴 critical

Script executes dynamic code. A spoofed response can run code on the runner.

*Looks like:* `eval(`

### Secret written into a persisted variable `PM-SEC-002` — 🟡 warning

pm.environment/globals.set of a token. Live token exported with the environment file.

*Looks like:* `pm.environment.set("…token/secret…"`

### TLS verification disabled `PM-SEC-004` — 🟡 warning

protocolProfileBehavior strictSSL:false. Passes against bad/intercepted certs.

*Looks like:* `"strictSSL": false`

### No auth defined in the collection `PM-SEC-005` — 🔵 info

No "auth" block anywhere. Auth drifts into raw literal headers.

*Looks like:* `requests present, no "auth":`

## CI / Config

### Hardcoded URL (no {{baseUrl}}) `PM-CFG-001` — 🟡 warning

Full host in request URL. Can't retarget environments.

*Looks like:* `"raw":"http…" no {{`

### Request pinned to localhost / raw IP `PM-CFG-002` — 🟡 warning

URL targets localhost or a literal IP. Fails everywhere but the author's machine.

*Looks like:* `"raw"/"host": localhost|127.0.0.1|a.b.c.d`

## Structure

### Repeated setup block across files `DUP-SETUP-001` — 🟡 warning

An identical beforeEach / afterEach / beforeAll / afterAll block exists in multiple loaded files. Each file must be updated independently; a missed update causes inconsistent test behaviour.

*Looks like:* `Cross-file setup-block hash matching`

## Selectors

### Duplicate XPath used across files `DUP-XPATH-001` — 🟡 warning

The same XPath expression is used in multiple loaded test files. A DOM change breaks all files at once; each must be fixed separately without a shared abstraction.

*Looks like:* `Cross-file XPath string matching`

## Checking your work

```bash
cqz ./your-tests --stack postman
```

Every finding above has a `ruleId` (e.g. `PW-SEL-001`) — the same one the scanner reports, so a finding and the guidance here are the same thing from two directions.
