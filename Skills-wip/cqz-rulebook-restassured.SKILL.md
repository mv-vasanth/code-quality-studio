---
name: REST Assured (Java) Rulebook
description: The 24 built-in rules cqz checks REST Assured (Java) code against, as guidance for writing it right the first time. Generated from cqz's own rule catalog — not imported from anywhere.
version: 1.0.0
author: vasantharajan mv
curator: vasantharajan mv
testingTypes: [e2e, code-quality]
frameworks: [rest-assured, restassured]
languages: [java]
domains: [web]
agents: [claude-code, cursor, github-copilot, windsurf]
---
# REST Assured (Java) Rulebook

You are writing or reviewing REST Assured (Java) test code. This skill is generated directly from cqz's own 24 built-in rules for this stack — the same rules `cqz <path>` checks code against. Follow it so code you write passes that scan the first time, instead of needing a remediation pass afterward.

**2 critical, 14 warning, 8 info** — critical findings are the ones to never introduce; warning and info are worth avoiding but not blocking.

## Core principle

Every item below is something cqz's scanner actually looks for in real code. "Avoid X" means: if you write X, a scan of this stack will flag it — at the severity shown.

## Assertions

### No response assertions `RA-AST-001` — 🟡 warning

No .then()/statusCode()/body(). Passes without verifying response.

*Looks like:* `@Test/given() present, no assertion`

### No negative-path coverage `RA-AST-003` — 🟡 warning

Only 2xx/3xx statusCode() asserted. Error/auth/validation paths untested.

*Looks like:* `statusCode( present, no 4xx/5xx`

### Status asserted but not body/schema `RA-AST-002` — 🔵 info

statusCode() only. Body regressions slip through.

*Looks like:* `statusCode( without body(/schema`

### No JSON-schema contract validation `RA-AST-004` — 🔵 info

body() field checks without a schema. Unasserted field drift unnoticed.

*Looks like:* `body( without matchesJsonSchema`

### Response time / SLA never asserted `RA-AST-005` — 🔵 info

No .time(...) assertion. Perf regressions ship silently.

*Looks like:* `tests present, no time(/ResponseTime`

## Security

### Hardcoded secret / token `RA-SEC-001` — 🔴 critical

Literal credential or bearer. Leak via git/logs.

*Looks like:* `password/token = "…" | Bearer <literal>`

### Credentials inlined in auth() `RA-SEC-004` — 🔴 critical

basic/digest/oauth2 with string literals. Committed credentials that can't be rotated.

*Looks like:* `.basic("…" | .oauth2("…"`

### TLS validation relaxed `RA-SEC-002` — 🟡 warning

relaxedHTTPSValidation(). Passes against insecure endpoints.

*Looks like:* `relaxedHTTPSValidation`

### Full request/response logged `RA-SEC-003` — 🟡 warning

log().all() / prettyPrint(). Tokens and PII in CI logs.

*Looks like:* `log().all( | prettyPrint( | prettyPeek(`

## CI / Config

### Hardcoded absolute URL / baseURI `RA-CFG-001` — 🟡 warning

Full URL vs configurable baseURI. Breaks across environments.

*Looks like:* `baseURI="http… | get("http…`

## Reliability

### Thread.sleep() in test `RA-REL-001` — 🟡 warning

Blocking hard wait. Flaky and slow.

*Looks like:* `Thread.sleep(`

### No HTTP connect/read timeout `RA-REL-002` — 🟡 warning

No HttpClientConfig timeout setting. A hung endpoint blocks the build.

*Looks like:* `tests present, no CONNECTION_TIMEOUT/SO_TIMEOUT`

### Exception swallowed inside test `RA-REL-003` — 🟡 warning

catch block with no fail()/rethrow. Real failures reported as passes.

*Looks like:* `catch (…Exception) without fail(/throw/assertThrows`

## Structure

### Order-dependent tests `RA-STR-002` — 🟡 warning

Explicit execution ordering declared. No isolation or parallelism; cascading failures.

*Looks like:* `@TestMethodOrder | @Order( | dependsOnMethods`

### Shared mutable static state `RA-STR-003` — 🟡 warning

Non-final static field in a test class. Order-dependent, parallel-unsafe tests.

*Looks like:* `static <type> field (not final)`

### Repeated setup block across files `DUP-SETUP-001` — 🟡 warning

An identical beforeEach / afterEach / beforeAll / afterAll block exists in multiple loaded files. Each file must be updated independently; a missed update causes inconsistent test behaviour.

*Looks like:* `Cross-file setup-block hash matching`

### No reusable RequestSpecification `RA-STR-001` — 🔵 info

Repeated given() setup. Duplicated auth/headers.

*Looks like:* `given() >2, no RequestSpecification`

### Auth token re-fetched per test `RA-STR-004` — 🔵 info

Multiple login/token calls, no @BeforeAll. Slow suite; IdP rate limiting.

*Looks like:* `post("/login|/oauth/token") >1, no @BeforeAll`

## Coding Standards

### Disabled / ignored test `RA-STD-003` — 🟡 warning

@Disabled or @Ignore. Silent coverage loss.

*Looks like:* `@Disabled | @Ignore`

### Duplicate test block across files `DUP-BLOCK-001` — 🟡 warning

An identical test, describe, or setup block was found in another loaded file. Any bug or update must be applied in both places; one copy drifts silently.

*Looks like:* `Cross-file block hash matching (normalised body)`

### System.out in test `RA-STD-001` — 🔵 info

Console prints. Noisy output.

*Looks like:* `System.out/err.print`

### Unresolved TODO/FIXME `RA-STD-002` — 🔵 info

Leftover markers. Unfinished tests ship.

*Looks like:* `// TODO | // FIXME`

### Near-duplicate test block across files `DUP-BLOCK-002` — 🔵 info

A test or describe block is ≥75% similar (line-level Jaccard) to one in another loaded file. Copy-paste drift — changes to one copy are often not mirrored in the other.

*Looks like:* `Cross-file Jaccard similarity ≥ 75%`

## Selectors

### Duplicate XPath used across files `DUP-XPATH-001` — 🟡 warning

The same XPath expression is used in multiple loaded test files. A DOM change breaks all files at once; each must be fixed separately without a shared abstraction.

*Looks like:* `Cross-file XPath string matching`

## Checking your work

```bash
cqz ./your-tests --stack restassured
```

Every finding above has a `ruleId` (e.g. `PW-SEL-001`) — the same one the scanner reports, so a finding and the guidance here are the same thing from two directions.
