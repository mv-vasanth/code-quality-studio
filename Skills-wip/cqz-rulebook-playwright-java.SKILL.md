---
name: Playwright (Java) Rulebook
description: The 22 built-in rules cqz checks Playwright (Java) code against, as guidance for writing it right the first time. Generated from cqz's own rule catalog — not imported from anywhere.
version: 1.0.0
author: vasantharajan mv
curator: vasantharajan mv
testingTypes: [e2e, code-quality]
frameworks: [playwright]
languages: [java]
domains: [web]
agents: [claude-code, cursor, github-copilot, windsurf]
---
# Playwright (Java) Rulebook

You are writing or reviewing Playwright (Java) test code. This skill is generated directly from cqz's own 22 built-in rules for this stack — the same rules `cqz <path>` checks code against. Follow it so code you write passes that scan the first time, instead of needing a remediation pass afterward.

**3 critical, 12 warning, 7 info** — critical findings are the ones to never introduce; warning and info are worth avoiding but not blocking.

## Core principle

Every item below is something cqz's scanner actually looks for in real code. "Avoid X" means: if you write X, a scan of this stack will flag it — at the severity shown.

## Selectors

### XPath locator `PWJ-SEL-001` — 🟡 warning

locator("//…") / xpath=. Brittle when DOM changes.

*Looks like:* `locator("//" | xpath=`

### Duplicate XPath used across files `DUP-XPATH-001` — 🟡 warning

The same XPath expression is used in multiple loaded test files. A DOM change breaks all files at once; each must be fixed separately without a shared abstraction.

*Looks like:* `Cross-file XPath string matching`

### CSS id locator `PWJ-SEL-002` — 🔵 info

locator("#…"). Couples tests to ids.

*Looks like:* `locator("#"`

### No user-facing locators `PWJ-SEL-003` — 🔵 info

No getByRole/Text/Label/TestId. Likely brittle selectors.

*Looks like:* `@Test present, no getBy*`

## Reliability

### Hard wait (waitForTimeout) `PWJ-REL-001` — 🔴 critical

Fixed delay. Flaky/slow CI.

*Looks like:* `waitForTimeout(`

### Thread.sleep() in test `PWJ-REL-002` — 🔴 critical

Blocking hard wait. Flaky and slow.

*Looks like:* `Thread.sleep(`

### waitForSelector used `PWJ-REL-003` — 🟡 warning

Explicit wait vs auto-waiting. Redundant; hides assumptions.

*Looks like:* `waitForSelector(`

### Conditional on element state `PWJ-REL-004` — 🟡 warning

if (locator.isVisible()). Racy branching.

*Looks like:* `if (…isVisible()/isEnabled())`

## Assertions

### No web-first assertions `PWJ-AST-001` — 🟡 warning

No assertThat(...) in a test file. Tests may not verify UI.

*Looks like:* `@Test present, no assertThat(`

### JUnit assertion on locator state `PWJ-AST-002` — 🟡 warning

assertTrue(locator.isVisible()). No web-first retry.

*Looks like:* `assertTrue/Equals(…isVisible()/textContent()`

## Structure

### Repeated setup block across files `DUP-SETUP-001` — 🟡 warning

An identical beforeEach / afterEach / beforeAll / afterAll block exists in multiple loaded files. Each file must be updated independently; a missed update causes inconsistent test behaviour.

*Looks like:* `Cross-file setup-block hash matching`

### No setup hooks `PWJ-STR-001` — 🔵 info

No @BeforeEach/@BeforeAll. Duplicated setup.

*Looks like:* `@Test present, no @BeforeEach/@BeforeAll`

## Security

### Hardcoded secret `PWJ-SEC-001` — 🔴 critical

Literal password/token/apiKey. Secret leaks via git/logs.

*Looks like:* `password/apiKey/secret/token = "…"`

### TLS validation disabled `PWJ-SEC-002` — 🟡 warning

setIgnoreHTTPSErrors(true). Masks cert problems.

*Looks like:* `setIgnoreHTTPSErrors(true)`

## Performance

### Inline screenshot `PWJ-PER-001` — 🔵 info

Manual .screenshot(). Slower runs; extra artifacts.

*Looks like:* `.screenshot(`

## Resource Mgmt

### Playwright not closed `PWJ-RES-001` — 🟡 warning

Playwright.create() without try-with-resources. Leaked browser processes.

*Looks like:* `Playwright.create() without try (`

## Coding Standards

### page.pause() left in code `PWJ-STD-001` — 🟡 warning

Inspector pause committed. Hangs CI.

*Looks like:* `.pause()`

### Duplicate test block across files `DUP-BLOCK-001` — 🟡 warning

An identical test, describe, or setup block was found in another loaded file. Any bug or update must be applied in both places; one copy drifts silently.

*Looks like:* `Cross-file block hash matching (normalised body)`

### System.out in tests `PWJ-STD-002` — 🔵 info

Console prints. Noisy output.

*Looks like:* `System.out/err.print`

### Unresolved TODO/FIXME `PWJ-STD-003` — 🔵 info

Leftover TODO/FIXME. Unfinished work ships.

*Looks like:* `// TODO | // FIXME`

### Near-duplicate test block across files `DUP-BLOCK-002` — 🔵 info

A test or describe block is ≥75% similar (line-level Jaccard) to one in another loaded file. Copy-paste drift — changes to one copy are often not mirrored in the other.

*Looks like:* `Cross-file Jaccard similarity ≥ 75%`

## CI / Config

### Hardcoded absolute URL `PWJ-CI-001` — 🟡 warning

navigate("https://…"). Breaks across environments.

*Looks like:* `navigate("http…")`

## Checking your work

```bash
cqz ./your-tests --stack playwright_java
```

Every finding above has a `ruleId` (e.g. `PW-SEL-001`) — the same one the scanner reports, so a finding and the guidance here are the same thing from two directions.
