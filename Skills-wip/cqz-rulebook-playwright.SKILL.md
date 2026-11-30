---
name: Playwright (TS / JS) Rulebook
description: The 60 built-in rules cqz checks Playwright (TS / JS) code against, as guidance for writing it right the first time. Generated from cqz's own rule catalog — not imported from anywhere.
version: 1.0.0
author: vasantharajan mv
curator: vasantharajan mv
testingTypes: [e2e, code-quality]
frameworks: [playwright]
languages: [typescript, javascript]
domains: [web]
agents: [claude-code, cursor, github-copilot, windsurf]
---
# Playwright (TS / JS) Rulebook

You are writing or reviewing Playwright (TS / JS) test code. This skill is generated directly from cqz's own 60 built-in rules for this stack — the same rules `cqz <path>` checks code against. Follow it so code you write passes that scan the first time, instead of needing a remediation pass afterward.

**6 critical, 26 warning, 28 info** — critical findings are the ones to never introduce; warning and info are worth avoiding but not blocking.

## Core principle

Every item below is something cqz's scanner actually looks for in real code. "Avoid X" means: if you write X, a scan of this stack will flag it — at the severity shown.

## Selectors

### XPath locators detected `PW-SEL-001` — 🟡 warning

XPath-style locators in page.locator or xpath=. Brittle tests when DOM changes.

*Looks like:* `xpath=, locator('//…'), page.locator with //`

### Repeated XPath within file `PW-SEL-006` — 🟡 warning

The same XPath string is used 2+ times in the same file. A DOM change requires updates in every occurrence.

*Looks like:* `XPath string frequency count ≥ 2 within one file`

### Duplicate XPath used across files `DUP-XPATH-001` — 🟡 warning

The same XPath expression is used in multiple loaded test files. A DOM change breaks all files at once; each must be fixed separately without a shared abstraction.

*Looks like:* `Cross-file XPath string matching`

### CSS ID locators `PW-SEL-002` — 🔵 info

ID-based CSS selectors. Couples tests to implementation IDs.

*Looks like:* `locator('#…')`

### No user-facing locators found `PW-SEL-003` — 🔵 info

Spec file without getByRole/Label/Text/TestId. Suite may rely on brittle selectors.

*Looks like:* `Missing getByRole|getByLabel|getByText|getByTestId in .spec/.test files`

### Index-based locator (.nth) `PW-SEL-004` — 🔵 info

Selecting elements by position. Breaks when DOM order changes.

*Looks like:* `.nth(`

### Legacy string selector engine `PW-SEL-005` — 🔵 info

locator('text=' / 'css='). Less readable; misses getBy* API.

*Looks like:* `locator('text=' | 'css='`

## Reliability

### Hard waits (waitForTimeout) `PW-REL-001` — 🔴 critical

Fixed delays instead of auto-waiting. Flaky or slow CI.

*Looks like:* `waitForTimeout(`

### page.$$() without web-first assertion `PW-REL-002` — 🟡 warning

Bulk queries without locator assertions. Race conditions on dynamic UI.

*Looks like:* `page.$$(`

### waitForSelector used `PW-REL-003` — 🟡 warning

Explicit waits vs auto-waiting locators. Redundant, hides timing assumptions.

*Looks like:* `waitForSelector(`

### networkidle wait `PW-REL-004` — 🟡 warning

waitForLoadState('networkidle'). Flaky on polling/long connections.

*Looks like:* `networkidle`

### Deprecated waitForNavigation `PW-REL-005` — 🟡 warning

waitForNavigation(). Races; deprecated.

*Looks like:* `waitForNavigation(`

### Conditional on element state `PW-REL-006` — 🟡 warning

if (await …isVisible()). Racy branching.

*Looks like:* `if (await …isVisible/isEnabled(`

### force: true bypasses actionability `PW-REL-007` — 🟡 warning

{ force: true } on actions. Hides real UI problems.

*Looks like:* `force: true`

### Low-level DOM access `PW-REL-008` — 🟡 warning

$eval / $$eval / elementHandle. Stale refs; races.

*Looks like:* `$eval( | $$eval( | elementHandle`

## Structure

### Serial mode couples tests `PW-STR-002` — 🟡 warning

describe.serial / mode:'serial'. Cascading failures; no parallelism.

*Looks like:* `describe.serial( | mode:'serial'`

### Repeated setup block across files `DUP-SETUP-001` — 🟡 warning

An identical beforeEach / afterEach / beforeAll / afterAll block exists in multiple loaded files. Each file must be updated independently; a missed update causes inconsistent test behaviour.

*Looks like:* `Cross-file setup-block hash matching`

### No describe grouping `PW-STR-001` — 🔵 info

Tests without test.describe. Harder navigation in large suites.

*Looks like:* `test( without test.describe`

### beforeAll/afterAll shared state `PW-STR-003` — 🔵 info

State shared across tests. Order-dependent flakiness.

*Looks like:* `beforeAll( | afterAll(`

## Assertions

### No expect() assertions `PW-AST-002` — 🔴 critical

Tests with no expect() calls. Tests may pass without checks.

*Looks like:* `test( present, expect( absent`

### expect(await ...) anti-pattern `PW-AST-001` — 🟡 warning

Await inside expect(). No assertion retries.

*Looks like:* `expect(await …)`

### Non-Playwright assertion library `PW-AST-004` — 🟡 warning

Node assert / chai. No web-first retries.

*Looks like:* `assert( | from 'chai'`

### Weak assertion (toBeTruthy/Falsy) `PW-AST-003` — 🔵 info

Truthiness instead of concrete state. Passes for wrong reasons.

*Looks like:* `.toBeTruthy() | .toBeFalsy()`

### Brittle snapshot assertion `PW-AST-005` — 🔵 info

toMatchSnapshot on text/DOM. Noisy failures.

*Looks like:* `toMatchSnapshot(`

## Mobile & Viewport

### No mobile / viewport signals `PW-MOB-001` — 🔵 info

No viewport/device/mobile project references. Responsive regressions missed.

*Looks like:* `No viewport|devices|mobile in spec`

### Hardcoded viewport size `PW-MOB-002` — 🔵 info

setViewportSize() vs devices[]. Misses device UA/touch.

*Looks like:* `setViewportSize(`

## Security

### Possible hardcoded secret `PW-SEC-001` — 🔴 critical

Literal password/token/API key patterns. Secrets in git history.

*Looks like:* `password|api_key|secret|token = '…'`

### Credentials embedded in URL `PW-SEC-003` — 🔴 critical

user:password@host URL. Secret leaks via git/logs.

*Looks like:* `https://user:pass@…`

### ignoreHTTPSErrors enabled `PW-SEC-002` — 🟡 warning

TLS validation disabled. Masks cert problems.

*Looks like:* `ignoreHTTPSErrors: true`

### Browser security disabled `PW-SEC-004` — 🟡 warning

--disable-web-security launch flag. Unrealistic config.

*Looks like:* `disable-web-security`

## Performance

### Many page.goto calls `PW-PER-001` — 🔵 info

More than 3 navigations in one file. Slower suites.

*Looks like:* `page.goto( count > 3`

### Manual page.screenshot in test `PW-PER-002` — 🔵 info

Inline screenshots. Slower runs; extra artifacts.

*Looks like:* `page.screenshot(`

### test.slow() used `PW-PER-003` — 🔵 info

Triples timeout instead of fixing. Masks slow flows.

*Looks like:* `test.slow(`

## Accessibility

### Limited a11y-oriented interactions `PW-A11Y-001` — 🔵 info

No keyboard/role interaction patterns. A11y regressions uncaught.

*Looks like:* `No getByRole|keyboard|press in test file`

### No automated accessibility scan `PW-A11Y-002` — 🔵 info

Tests present without @axe-core. WCAG regressions missed.

*Looks like:* `tests present, no axe/AxeBuilder`

## Coding Standards

### Focused test (.only) `PW-STD-001` — 🔴 critical

test.only / describe.only. CI skips most tests.

*Looks like:* `.only(`

### Class name should be PascalCase `PW-NMC-002` — 🔴 critical

Class declared with a camelCase name. Readers cannot distinguish classes from functions.

*Looks like:* `class camelName {`

### page.pause() left in code `PW-STD-002` — 🟡 warning

Inspector pause committed. Hangs CI.

*Looks like:* `page.pause(`

### Possible unfinished / AI-boilerplate code `PW-STD-006` — 🟡 warning

Placeholder comments, TODO/FIXME stubs, generic YOUR_VALUE_HERE, or stray assistant text. Half-finished code ships with stubs and fake values.

*Looks like:* `// TODO | // ... your code | YOUR_..._HERE | 'as an AI' chatter`

### Variable name should be camelCase `PW-NMC-001` — 🟡 warning

Variables declared with PascalCase instead of camelCase. PascalCase is reserved for classes — misleads readers.

*Looks like:* `const|let|var PascalName =`

### Interface name should be PascalCase `PW-NMC-005` — 🟡 warning

TypeScript interface declared with a camelCase name. Non-PascalCase interfaces are indistinguishable from variables.

*Looks like:* `interface camelName {`

### Type alias should be PascalCase `PW-NMC-006` — 🟡 warning

TypeScript type alias declared with a camelCase name. Inconsistent casing between types and interfaces.

*Looks like:* `type camelName =`

### Enum name should be PascalCase `PW-NMC-007` — 🟡 warning

TypeScript enum declared with a camelCase name. Lowercase enum names break the type/value visual contract.

*Looks like:* `enum camelName {`

### High cyclomatic complexity `PW-CPX-001` — 🟡 warning

File has more than 12 branch points (if/else-if/case/&&/||). High complexity correlates with defects and fragility.

*Looks like:* `if/else-if/case/&&/|| count > 12`

### Duplicate test block across files `DUP-BLOCK-001` — 🟡 warning

An identical test, describe, or setup block was found in another loaded file. Any bug or update must be applied in both places; one copy drifts silently.

*Looks like:* `Cross-file block hash matching (normalised body)`

### console logging in tests `PW-STD-003` — 🔵 info

Leftover console.* calls. Noisy reports; possible data leak.

*Looks like:* `console.log/debug/info(`

### Skipped / fixme test committed `PW-STD-004` — 🔵 info

test.skip / test.fixme. Silent coverage loss.

*Looks like:* `test.skip( | .fixme(`

### Arbitrary sleep in test `PW-STD-005` — 🔵 info

setTimeout / custom sleep(). Flaky and slow.

*Looks like:* `setTimeout( | sleep(`

### Helper function should be camelCase in spec file `PW-NMC-003` — 🔵 info

Standalone function named PascalCase in a .spec or .test file. PascalCase functions look like constructors.

*Looks like:* `function PascalName( in spec file`

### Non-descriptive test name `PW-NMC-004` — 🔵 info

test() name is too short or a generic keyword. Vague names make failure reports unreadable.

*Looks like:* `test('ok'|'check'|name < 5 chars)`

### Boolean variable missing is/has/can prefix `PW-NMC-008` — 🔵 info

Boolean literal assigned to a variable without a boolean-prefix name. Without is/has prefix, intent is not obvious at a glance.

*Looks like:* `const someVar = true|false (no is/has/can prefix)`

### Describe block name starts with lowercase `PW-NMC-009` — 🔵 info

test.describe or describe name does not start with an uppercase letter. Inconsistent capitalisation in reports.

*Looks like:* `describe('lowerCase...')`

### Underscore-prefixed variable (outdated private notation) `PW-NMC-010` — 🔵 info

Variable uses _name convention instead of TypeScript private or JS #field. Underscore prefix does not enforce encapsulation.

*Looks like:* `const _varName = …`

### Deeply nested code (4+ levels) `PW-CPX-002` — 🔵 info

Lines indented 4 or more levels deep appear more than twice. Deep nesting hides complexity and reduces readability.

*Looks like:* `4+ tab/16+ space indent on > 2 lines`

### Spec file too long — consider splitting `PW-CPX-003` — 🔵 info

File exceeds 200 lines with an average of > 80 lines per test. Long spec files are hard to review and run selectively.

*Looks like:* `lineCount > 200 and avgLines/test > 80`

### Function has too many parameters (5+) `PW-CPX-004` — 🔵 info

A function signature contains 5 or more parameters. Long param lists are hard to read; callers must remember order.

*Looks like:* `function(a, b, c, d, e…) — 5+ params`

### Near-duplicate test block across files `DUP-BLOCK-002` — 🔵 info

A test or describe block is ≥75% similar (line-level Jaccard) to one in another loaded file. Copy-paste drift — changes to one copy are often not mirrored in the other.

*Looks like:* `Cross-file Jaccard similarity ≥ 75%`

## CI / Config

### Hardcoded absolute URLs `PW-CI-001` — 🟡 warning

goto('https://…') instead of baseURL. Breaks across environments.

*Looks like:* `goto('http…')`

### headless: false committed `PW-CI-002` — 🟡 warning

Forced headed mode. Slow / fails on headless agents.

*Looks like:* `headless: false`

### Hardcoded per-test timeout `PW-CI-003` — 🔵 info

test.setTimeout(). Masks slow flows.

*Looks like:* `test.setTimeout(`

## Checking your work

```bash
cqz ./your-tests --stack playwright
```

Every finding above has a `ruleId` (e.g. `PW-SEL-001`) — the same one the scanner reports, so a finding and the guidance here are the same thing from two directions.
