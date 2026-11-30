---
name: TypeScript Core / API Rulebook
description: The 25 built-in rules cqz checks TypeScript Core / API code against, as guidance for writing it right the first time. Generated from cqz's own rule catalog — not imported from anywhere.
version: 1.0.0
author: vasantharajan mv
curator: vasantharajan mv
testingTypes: [e2e, code-quality]
frameworks: []
languages: [typescript]
domains: [web]
agents: [claude-code, cursor, github-copilot, windsurf]
---
# TypeScript Core / API Rulebook

You are writing or reviewing TypeScript Core / API test code. This skill is generated directly from cqz's own 25 built-in rules for this stack — the same rules `cqz <path>` checks code against. Follow it so code you write passes that scan the first time, instead of needing a remediation pass afterward.

**1 critical, 13 warning, 11 info** — critical findings are the ones to never introduce; warning and info are worth avoiding but not blocking.

## Core principle

Every item below is something cqz's scanner actually looks for in real code. "Avoid X" means: if you write X, a scan of this stack will flag it — at the severity shown.

## Type Safety

### Use of `any` `TS-TYP-001` — 🟡 warning

any / as any. Runtime bugs.

*Looks like:* `: any, as any`

### TypeScript error suppression `TS-TYP-002` — 🟡 warning

@ts-ignore. Hidden type debt.

*Looks like:* `@ts-ignore|@ts-expect-error`

### Heavy non-null assertion `TS-TYP-003` — 🔵 info

Frequent !. Undefined at runtime.

*Looks like:* `!. operator count > 3`

### Double type assertion `TS-TYP-004` — 🔵 info

as unknown as T. Bypasses the type system.

*Looks like:* `as unknown as`

### Weak type (Function/Object) `TS-TYP-005` — 🔵 info

: Function / : Object. Near-any types.

*Looks like:* `: Function | : Object`

## Http Clients

### fetch() without status handling `TS-HTTP-001` — 🟡 warning

No response.ok check. Silent HTTP failures.

*Looks like:* `fetch without .ok/status`

### Axios without visible catch `TS-HTTP-002` — 🔵 info

axios without error handling. Unhandled rejections.

*Looks like:* `axios without catch`

## Security

### Hardcoded secret or token `TS-SEC-001` — 🔴 critical

Secrets in source. Exposure in bundles/git.

*Looks like:* `token/password literals`

### Dynamic code execution (eval) `TS-SEC-002` — 🟡 warning

eval / new Function. Code-injection risk.

*Looks like:* `eval( | new Function(`

### Unsanitised HTML injection `TS-SEC-003` — 🟡 warning

innerHTML= / dangerouslySetInnerHTML. XSS.

*Looks like:* `innerHTML= | dangerouslySetInnerHTML`

## Standards

### Console logging `TS-STD-001` — 🔵 info

Many console.log calls. No structured logs.

*Looks like:* `console.log count > 2`

### Legacy var declaration `TS-STD-002` — 🔵 info

var used. Scoping bugs.

*Looks like:* `var <name>`

### Unresolved TODO/FIXME `TS-STD-003` — 🔵 info

Leftover TODO/FIXME. Unfinished work ships.

*Looks like:* `// TODO | // FIXME`

## Error Handling

### Empty catch block `TS-ERR-001` — 🟡 warning

Swallowed errors. Failed requests look OK.

*Looks like:* `empty catch`

### Throwing a non-Error value `TS-ERR-002` — 🟡 warning

throw 'string'. Loses stack; breaks instanceof.

*Looks like:* `throw '…' / "…" / `…``

## Validation

### Request body without validation `TS-VAL-001` — 🟡 warning

req.body without Zod/Yup. Invalid data in logic.

*Looks like:* `req.body without schema lib`

### JSON.parse without guard `TS-VAL-002` — 🔵 info

JSON.parse with no try/catch. Crashes on bad data; returns any.

*Looks like:* `JSON.parse( without try`

## Structure

### Repeated setup block across files `DUP-SETUP-001` — 🟡 warning

An identical beforeEach / afterEach / beforeAll / afterAll block exists in multiple loaded files. Each file must be updated independently; a missed update causes inconsistent test behaviour.

*Looks like:* `Cross-file setup-block hash matching`

### Large barrel re-exports `TS-STR-001` — 🔵 info

Many export * from. Circular deps / bundle size.

*Looks like:* `export * from count > 5`

## Async Io

### async callback in forEach `TS-ASY-001` — 🟡 warning

.forEach(async …). Unsequenced; errors lost.

*Looks like:* `.forEach(async`

## Performance

### Sequential await in loop `TS-PER-001` — 🔵 info

await inside for/while. Latency is the sum of calls.

*Looks like:* `for (…) { … await …`

## Testing

### Focused test (.only) `TS-TST-001` — 🟡 warning

it.only / describe.only. CI runs one test, stays green.

*Looks like:* `(it|test|describe).only(`

## Coding Standards

### Duplicate test block across files `DUP-BLOCK-001` — 🟡 warning

An identical test, describe, or setup block was found in another loaded file. Any bug or update must be applied in both places; one copy drifts silently.

*Looks like:* `Cross-file block hash matching (normalised body)`

### Near-duplicate test block across files `DUP-BLOCK-002` — 🔵 info

A test or describe block is ≥75% similar (line-level Jaccard) to one in another loaded file. Copy-paste drift — changes to one copy are often not mirrored in the other.

*Looks like:* `Cross-file Jaccard similarity ≥ 75%`

## Selectors

### Duplicate XPath used across files `DUP-XPATH-001` — 🟡 warning

The same XPath expression is used in multiple loaded test files. A DOM change breaks all files at once; each must be fixed separately without a shared abstraction.

*Looks like:* `Cross-file XPath string matching`

## Checking your work

```bash
cqz ./your-tests --stack typescript
```

Every finding above has a `ruleId` (e.g. `PW-SEL-001`) — the same one the scanner reports, so a finding and the guidance here are the same thing from two directions.
