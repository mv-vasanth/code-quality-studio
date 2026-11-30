---
name: Python · Frontend (Templates) Rulebook
description: The 9 built-in rules cqz checks Python · Frontend (Templates) code against, as guidance for writing it right the first time. Generated from cqz's own rule catalog — not imported from anywhere.
version: 1.0.0
author: vasantharajan mv
curator: vasantharajan mv
testingTypes: [e2e, code-quality]
frameworks: [django]
languages: [python]
domains: [web]
agents: [claude-code, cursor, github-copilot, windsurf]
---
# Python · Frontend (Templates) Rulebook

You are writing or reviewing Python · Frontend (Templates) test code. This skill is generated directly from cqz's own 9 built-in rules for this stack — the same rules `cqz <path>` checks code against. Follow it so code you write passes that scan the first time, instead of needing a remediation pass afterward.

**0 critical, 6 warning, 3 info** — critical findings are the ones to never introduce; warning and info are worth avoiding but not blocking.

## Core principle

Every item below is something cqz's scanner actually looks for in real code. "Avoid X" means: if you write X, a scan of this stack will flag it — at the severity shown.

## Security

### Unescaped template output `PYF-SEC-001` — 🟡 warning

|safe / mark_safe / autoescape off. XSS.

*Looks like:* `|safe | mark_safe( | autoescape off`

### POST form without CSRF token `PYF-SEC-002` — 🟡 warning

method=post form, no csrf_token. CSRF.

*Looks like:* `<form method=post> no csrf_token`

## Accessibility

### <img> without alt `PYF-A11Y-001` — 🟡 warning

Missing alt attribute. Inaccessible.

*Looks like:* `<img> no alt=`

## Standards

### Inline event handler `PYF-STD-001` — 🔵 info

on* handlers in markup. Weaker CSP.

*Looks like:* `onclick/onload="…"`

### Unresolved TODO/FIXME `PYF-STD-002` — 🔵 info

Leftover markers. Unfinished markup ships.

*Looks like:* `{# TODO #} | <!-- TODO -->`

## Coding Standards

### Duplicate test block across files `DUP-BLOCK-001` — 🟡 warning

An identical test, describe, or setup block was found in another loaded file. Any bug or update must be applied in both places; one copy drifts silently.

*Looks like:* `Cross-file block hash matching (normalised body)`

### Near-duplicate test block across files `DUP-BLOCK-002` — 🔵 info

A test or describe block is ≥75% similar (line-level Jaccard) to one in another loaded file. Copy-paste drift — changes to one copy are often not mirrored in the other.

*Looks like:* `Cross-file Jaccard similarity ≥ 75%`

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
cqz ./your-tests --stack python_frontend
```

Every finding above has a `ruleId` (e.g. `PW-SEL-001`) — the same one the scanner reports, so a finding and the guidance here are the same thing from two directions.
