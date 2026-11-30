---
name: Java API / Core Rulebook
description: The 25 built-in rules cqz checks Java API / Core code against, as guidance for writing it right the first time. Generated from cqz's own rule catalog — not imported from anywhere.
version: 1.0.0
author: vasantharajan mv
curator: vasantharajan mv
testingTypes: [e2e, code-quality]
frameworks: []
languages: [java]
domains: [web]
agents: [claude-code, cursor, github-copilot, windsurf]
---
# Java API / Core Rulebook

You are writing or reviewing Java API / Core test code. This skill is generated directly from cqz's own 25 built-in rules for this stack — the same rules `cqz <path>` checks code against. Follow it so code you write passes that scan the first time, instead of needing a remediation pass afterward.

**2 critical, 14 warning, 9 info** — critical findings are the ones to never introduce; warning and info are worth avoiding but not blocking.

## Core principle

Every item below is something cqz's scanner actually looks for in real code. "Avoid X" means: if you write X, a scan of this stack will flag it — at the severity shown.

## Security

### SQL injection risk `JV-SEC-001` — 🔴 critical

Dynamic SQL or Statement. Data breach risk.

*Looks like:* `createStatement, concatenated SQL`

### Hardcoded credential or secret `JV-SEC-002` — 🔴 critical

Literals for passwords/keys. Leak via source control.

*Looks like:* `password|apiKey = "…"`

### Weak cryptographic algorithm `JV-SEC-003` — 🟡 warning

MD5/SHA-1/DES/RC4. Forgeable hashes / reversible ciphers.

*Looks like:* `getInstance("MD5"|"SHA-1"|"DES"`

### Permissive CORS (*) `JV-SEC-004` — 🟡 warning

origins="*" / allowedOrigins("*"). Any site can call the API.

*Looks like:* `@CrossOrigin origins="*" | allowedOrigins("*")`

## Error Handling

### Empty catch block `JV-ERR-001` — 🟡 warning

Swallowed exceptions. Undiagnosable failures.

*Looks like:* `catch () { }`

### printStackTrace() instead of logging `JV-ERR-002` — 🟡 warning

e.printStackTrace(). Errors bypass log aggregation.

*Looks like:* `printStackTrace(`

### Overly broad exception catch `JV-ERR-003` — 🔵 info

catch (Exception|Throwable). Hides unexpected bugs.

*Looks like:* `catch (Exception | Throwable`

## Observability

### System.out/err instead of logger `JV-OBS-001` — 🟡 warning

Console print in services. Poor observability.

*Looks like:* `System.out.print`

## Api Design

### Nullable returns on API layer `JV-API-002` — 🟡 warning

return null on API paths. NPEs or empty 200s.

*Looks like:* `return null in controller`

### @RequestBody without @Valid `JV-API-003` — 🟡 warning

Payload bound without validation. Invalid input reaches logic.

*Looks like:* `@RequestBody present, no @Valid/@Validated`

### Consider explicit HTTP responses `JV-API-001` — 🔵 info

REST without ResponseEntity. Ambiguous status codes.

*Looks like:* `@RestController without ResponseEntity`

## Concurrency

### Manual thread creation `JV-CON-001` — 🟡 warning

new Thread() or .start(). Thread leaks under load.

*Looks like:* `new Thread(, .start()`

### Thread.sleep() blocks the thread `JV-CON-002` — 🟡 warning

Blocking sleep. Thread-pool starvation.

*Looks like:* `Thread.sleep(`

## Performance

### Possible N+1 query pattern `JV-PER-001` — 🟡 warning

find in loop with JPA. Latency at scale.

*Looks like:* `for + findById in loop`

## Testing

### No test annotations in file `JV-TST-001` — 🔵 info

Service/controller without @Test. Untested changes.

*Looks like:* `class Service/Controller, no @Test`

### Disabled test committed `JV-TST-002` — 🔵 info

@Disabled / @Ignore. Silent coverage loss.

*Looks like:* `@Disabled | @Ignore`

## Maintainability

### Large class `JV-MNT-001` — 🔵 info

Class body very long. Hard to maintain.

*Looks like:* `class > ~250 lines heuristic`

### Unresolved TODO/FIXME `JV-MNT-002` — 🔵 info

Leftover TODO/FIXME. Unfinished work ships.

*Looks like:* `// TODO | // FIXME`

## Data Access

### SELECT * query `JV-DAT-001` — 🔵 info

Selecting all columns. Extra I/O; fragile mapping.

*Looks like:* `SELECT *`

## Java Standards

### System.exit() in application code `JV-STD-002` — 🟡 warning

Abrupt JVM termination. Kills the server/container.

*Looks like:* `System.exit(`

### Field injection (@Autowired) `JV-STD-001` — 🔵 info

Field-level @Autowired. Hard to unit test.

*Looks like:* `@Autowired on field`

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
cqz ./your-tests --stack java_api
```

Every finding above has a `ruleId` (e.g. `PW-SEL-001`) — the same one the scanner reports, so a finding and the guidance here are the same thing from two directions.
