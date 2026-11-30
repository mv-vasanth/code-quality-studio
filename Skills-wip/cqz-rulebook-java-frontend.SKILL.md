---
name: Java · Core / General Rulebook
description: The 13 built-in rules cqz checks Java · Core / General code against, as guidance for writing it right the first time. Generated from cqz's own rule catalog — not imported from anywhere.
version: 1.0.0
author: vasantharajan mv
curator: vasantharajan mv
testingTypes: [e2e, code-quality]
frameworks: []
languages: [java]
domains: [web]
agents: [claude-code, cursor, github-copilot, windsurf]
---
# Java · Core / General Rulebook

You are writing or reviewing Java · Core / General test code. This skill is generated directly from cqz's own 13 built-in rules for this stack — the same rules `cqz <path>` checks code against. Follow it so code you write passes that scan the first time, instead of needing a remediation pass afterward.

**0 critical, 7 warning, 6 info** — critical findings are the ones to never introduce; warning and info are worth avoiding but not blocking.

## Core principle

Every item below is something cqz's scanner actually looks for in real code. "Avoid X" means: if you write X, a scan of this stack will flag it — at the severity shown.

## Error Handling

### printStackTrace() instead of logging `JVF-ERR-001` — 🟡 warning

e.printStackTrace(). Bypasses log aggregation.

*Looks like:* `printStackTrace(`

### Empty catch block `JVF-ERR-002` — 🟡 warning

Swallowed exception. Undiagnosable failures.

*Looks like:* `catch (…) { }`

## Coding Standards

### System.out/err instead of logger `JVF-STD-001` — 🟡 warning

Console print. No levels/aggregation.

*Looks like:* `System.out/err.print`

### String compared with == / != `JVF-STD-002` — 🟡 warning

Reference comparison on String. Wrong comparisons.

*Looks like:* `== " | " ==`

### Duplicate test block across files `DUP-BLOCK-001` — 🟡 warning

An identical test, describe, or setup block was found in another loaded file. Any bug or update must be applied in both places; one copy drifts silently.

*Looks like:* `Cross-file block hash matching (normalised body)`

### Raw collection type `JVF-STD-003` — 🔵 info

Collection without generics. Loses type safety.

*Looks like:* `List x = new ArrayList()`

### Unresolved TODO/FIXME `JVF-STD-004` — 🔵 info

Leftover markers. Unfinished work ships.

*Looks like:* `// TODO | // FIXME`

### Near-duplicate test block across files `DUP-BLOCK-002` — 🔵 info

A test or describe block is ≥75% similar (line-level Jaccard) to one in another loaded file. Copy-paste drift — changes to one copy are often not mirrored in the other.

*Looks like:* `Cross-file Jaccard similarity ≥ 75%`

## Security

### java.util.Random used `JVF-SEC-001` — 🔵 info

Predictable RNG. Guessable if security-sensitive.

*Looks like:* `new Random(`

## Performance

### String concatenation in loop `JVF-PER-001` — 🔵 info

+= String inside a loop. GC pressure.

*Looks like:* `for/while { … += "`

## Maintainability

### Large class — consider splitting `JVF-MNT-001` — 🔵 info

Very long class body. Harder reviews/testing.

*Looks like:* `class > ~250 lines`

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
cqz ./your-tests --stack java_frontend
```

Every finding above has a `ruleId` (e.g. `PW-SEL-001`) — the same one the scanner reports, so a finding and the guidance here are the same thing from two directions.
