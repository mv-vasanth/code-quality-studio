---
name: Karate (API DSL) Rulebook
description: The 21 built-in rules cqz checks Karate (API DSL) code against, as guidance for writing it right the first time. Generated from cqz's own rule catalog — not imported from anywhere.
version: 1.0.0
author: vasantharajan mv
curator: vasantharajan mv
testingTypes: [e2e, code-quality]
frameworks: [karate]
languages: [java]
domains: [web]
agents: [claude-code, cursor, github-copilot, windsurf]
---
# Karate (API DSL) Rulebook

You are writing or reviewing Karate (API DSL) test code. This skill is generated directly from cqz's own 21 built-in rules for this stack — the same rules `cqz <path>` checks code against. Follow it so code you write passes that scan the first time, instead of needing a remediation pass afterward.

**1 critical, 11 warning, 9 info** — critical findings are the ones to never introduce; warning and info are worth avoiding but not blocking.

## Core principle

Every item below is something cqz's scanner actually looks for in real code. "Avoid X" means: if you write X, a scan of this stack will flag it — at the severity shown.

## Assertions

### Scenario without assertions `KA-AST-001` — 🟡 warning

No Then status / match. Nothing verified.

*Looks like:* `Scenario:, no status/match`

### No negative-path coverage `KA-AST-003` — 🟡 warning

Only 2xx/3xx 'status' asserted. Error/auth/validation paths untested.

*Looks like:* `status <2xx> present, no status 4xx/5xx`

### Status asserted but not body `KA-AST-002` — 🔵 info

status without match. Body regressions slip through.

*Looks like:* `Then status, no match`

### No fuzzy-match / schema validation `KA-AST-004` — 🔵 info

match without #string/#number markers. Type changes and dropped fields slip through.

*Looks like:* `match response without #marker`

### assert used where match belongs `KA-AST-005` — 🔵 info

* assert on response instead of match. Loses deep comparison and diff output.

*Looks like:* `* assert … response`

## CI / Config

### Hardcoded URL `KA-CFG-001` — 🟡 warning

Given url 'http…'. Breaks across environments.

*Looks like:* `url 'http…'`

### Environment URL defined in the feature `KA-CFG-002` — 🟡 warning

* def baseUrl = 'http…'. Feature pinned to one environment.

*Looks like:* `* def …Url/Host = 'http…'`

## Security

### Hardcoded token / password `KA-SEC-001` — 🔴 critical

Literal secret in feature. Leak via git/logs.

*Looks like:* `token/password = '…' | Bearer <literal>`

### TLS certificate validation disabled `KA-SEC-002` — 🟡 warning

configure ssl = true. Passes against bad/intercepted certs.

*Looks like:* `configure ssl = true`

## Reliability

### sleep in scenario `KA-REL-001` — 🟡 warning

Fixed sleep. Flaky and slow.

*Looks like:* `sleep( | Thread.sleep`

### Response time / SLA never asserted `KA-REL-002` — 🔵 info

responseTime never checked. Gradual degradation goes unnoticed.

*Looks like:* `status asserted, no responseTime`

## Structure

### Global 'configure' inside a feature `KA-STR-002` — 🟡 warning

HTTP config set in the feature, not karate-config.js. Drifts per feature; can leak across runs.

*Looks like:* `* configure headers/proxy/connectTimeout/…`

### Scenario Outline without Examples `KA-STR-003` — 🟡 warning

Outline declared with no data table. Placeholders never substituted; coverage absent.

*Looks like:* `Scenario Outline: without Examples:`

### Repeated setup block across files `DUP-SETUP-001` — 🟡 warning

An identical beforeEach / afterEach / beforeAll / afterAll block exists in multiple loaded files. Each file must be updated independently; a missed update causes inconsistent test behaviour.

*Looks like:* `Cross-file setup-block hash matching`

### No Background for shared setup `KA-STR-001` — 🔵 info

Multiple Scenarios, no Background. Duplicated setup.

*Looks like:* `Scenario: >1, no Background:`

## Coding Standards

### Duplicate test block across files `DUP-BLOCK-001` — 🟡 warning

An identical test, describe, or setup block was found in another loaded file. Any bug or update must be applied in both places; one copy drifts silently.

*Looks like:* `Cross-file block hash matching (normalised body)`

### Leftover * print `KA-STD-001` — 🔵 info

Debug prints. Noisy output.

*Looks like:* `* print`

### Unresolved TODO/FIXME `KA-STD-002` — 🔵 info

Leftover markers. Unfinished scenarios ship.

*Looks like:* `# TODO | # FIXME`

### No tags on Feature or Scenarios `KA-STD-003` — 🔵 info

No @tags anywhere in the feature. No smoke subset or quarantine in CI.

*Looks like:* `Scenario: present, no ^@tag line`

### Near-duplicate test block across files `DUP-BLOCK-002` — 🔵 info

A test or describe block is ≥75% similar (line-level Jaccard) to one in another loaded file. Copy-paste drift — changes to one copy are often not mirrored in the other.

*Looks like:* `Cross-file Jaccard similarity ≥ 75%`

## Selectors

### Duplicate XPath used across files `DUP-XPATH-001` — 🟡 warning

The same XPath expression is used in multiple loaded test files. A DOM change breaks all files at once; each must be fixed separately without a shared abstraction.

*Looks like:* `Cross-file XPath string matching`

## Checking your work

```bash
cqz ./your-tests --stack karate
```

Every finding above has a `ruleId` (e.g. `PW-SEL-001`) — the same one the scanner reports, so a finding and the guidance here are the same thing from two directions.
