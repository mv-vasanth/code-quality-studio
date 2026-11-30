---
name: TypeScript · Frontend (React) Rulebook
description: The 14 built-in rules cqz checks TypeScript · Frontend (React) code against, as guidance for writing it right the first time. Generated from cqz's own rule catalog — not imported from anywhere.
version: 1.0.0
author: vasantharajan mv
curator: vasantharajan mv
testingTypes: [e2e, code-quality]
frameworks: [react]
languages: [typescript, javascript]
domains: [web]
agents: [claude-code, cursor, github-copilot, windsurf]
---
# TypeScript · Frontend (React) Rulebook

You are writing or reviewing TypeScript · Frontend (React) test code. This skill is generated directly from cqz's own 14 built-in rules for this stack — the same rules `cqz <path>` checks code against. Follow it so code you write passes that scan the first time, instead of needing a remediation pass afterward.

**0 critical, 8 warning, 6 info** — critical findings are the ones to never introduce; warning and info are worth avoiding but not blocking.

## Core principle

Every item below is something cqz's scanner actually looks for in real code. "Avoid X" means: if you write X, a scan of this stack will flag it — at the severity shown.

## Security

### Unsanitised HTML injection `TSF-SEC-001` — 🟡 warning

dangerouslySetInnerHTML / innerHTML=. XSS.

*Looks like:* `dangerouslySetInnerHTML | innerHTML=`

### target=_blank without rel `TSF-SEC-002` — 🟡 warning

Missing rel=noopener. Reverse tabnabbing.

*Looks like:* `target="_blank" no rel`

## Hooks

### useEffect without dependency array `TSF-HOOK-001` — 🟡 warning

Effect runs every render. Loops / duplicate requests.

*Looks like:* `useEffect(() => …) no deps`

### Array index as React key `TSF-HOOK-002` — 🔵 info

key={index}. State reuse bugs on reorder.

*Looks like:* `key={i|idx|index}`

## Accessibility

### <img> without alt `TSF-A11Y-001` — 🟡 warning

Missing alt attribute. Inaccessible to screen readers.

*Looks like:* `<img> no alt=`

### onClick on non-interactive element `TSF-A11Y-002` — 🔵 info

onClick on div/span. Not keyboard accessible.

*Looks like:* `<div/span onClick> no role`

## Type Safety

### Use of any `TSF-TYP-001` — 🟡 warning

: any / as any. Runtime bugs.

*Looks like:* `: any | as any`

## Performance

### Direct DOM access in component `TSF-PER-001` — 🔵 info

document.querySelector/getElementById. Fights the virtual DOM.

*Looks like:* `document.querySelector/getElementById`

## Standards

### console logging `TSF-STD-001` — 🔵 info

console.log/debug. Noise; possible leak.

*Looks like:* `console.log/debug(`

### Unresolved TODO/FIXME `TSF-STD-002` — 🔵 info

Leftover markers. Unfinished work ships.

*Looks like:* `// TODO | // FIXME`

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
cqz ./your-tests --stack ts_frontend
```

Every finding above has a `ruleId` (e.g. `PW-SEL-001`) — the same one the scanner reports, so a finding and the guidance here are the same thing from two directions.
