---
name: Playwright (Python) Rulebook
description: The 20 built-in rules cqz checks Playwright (Python) code against, as guidance for writing it right the first time. Generated from cqz's own rule catalog — not imported from anywhere.
version: 1.0.0
author: vasantharajan mv
curator: vasantharajan mv
testingTypes: [e2e, code-quality]
frameworks: [playwright]
languages: [python]
domains: [web]
agents: [claude-code, cursor, github-copilot, windsurf]
---
# Playwright (Python) Rulebook

You are writing or reviewing Playwright (Python) test code. This skill is generated directly from cqz's own 20 built-in rules for this stack — the same rules `cqz <path>` checks code against. Follow it so code you write passes that scan the first time, instead of needing a remediation pass afterward.

**3 critical, 10 warning, 7 info** — critical findings are the ones to never introduce; warning and info are worth avoiding but not blocking.

## Core principle

Every item below is something cqz's scanner actually looks for in real code. "Avoid X" means: if you write X, a scan of this stack will flag it — at the severity shown.

## Selectors

### XPath locator `PWPY-SEL-001` — 🟡 warning

locator("//…") / xpath=. Brittle on DOM change.

*Looks like:* `locator("//" | xpath=`

### Duplicate XPath used across files `DUP-XPATH-001` — 🟡 warning

The same XPath expression is used in multiple loaded test files. A DOM change breaks all files at once; each must be fixed separately without a shared abstraction.

*Looks like:* `Cross-file XPath string matching`

### CSS id locator `PWPY-SEL-002` — 🔵 info

locator("#…"). Couples to ids.

*Looks like:* `locator("#"`

### No user-facing locators `PWPY-SEL-003` — 🔵 info

No get_by_role/text/label. Likely brittle.

*Looks like:* `test present, no get_by_*`

## Reliability

### Hard wait (wait_for_timeout) `PWPY-REL-001` — 🔴 critical

Fixed delay. Flaky/slow.

*Looks like:* `wait_for_timeout(`

### time.sleep() in test `PWPY-REL-002` — 🔴 critical

Blocking hard wait. Flaky and slow.

*Looks like:* `time.sleep(`

### wait_for_selector used `PWPY-REL-003` — 🟡 warning

Explicit wait vs auto-wait. Hides assumptions.

*Looks like:* `wait_for_selector(`

### Conditional on element state `PWPY-REL-004` — 🟡 warning

if …is_visible(): Racy branching.

*Looks like:* `if …is_visible()/is_enabled()`

## Assertions

### No web-first assertions `PWPY-AST-001` — 🟡 warning

No expect(...) in a test file. May not verify UI.

*Looks like:* `test present, no expect(`

### Bare assert on locator state `PWPY-AST-002` — 🟡 warning

assert locator.is_visible(). No retry.

*Looks like:* `assert …is_visible()/inner_text()`

## Structure

### Repeated setup block across files `DUP-SETUP-001` — 🟡 warning

An identical beforeEach / afterEach / beforeAll / afterAll block exists in multiple loaded files. Each file must be updated independently; a missed update causes inconsistent test behaviour.

*Looks like:* `Cross-file setup-block hash matching`

### No pytest fixtures `PWPY-STR-001` — 🔵 info

No @pytest.fixture / conftest. Duplicated setup.

*Looks like:* `test present, no @pytest.fixture`

## Security

### Hardcoded secret `PWPY-SEC-001` — 🔴 critical

Literal password/token/api_key. Leak via git/logs.

*Looks like:* `password/api_key = "…"`

## Coding Standards

### page.pause() left in code `PWPY-STD-001` — 🟡 warning

Inspector pause committed. Hangs CI.

*Looks like:* `.pause()`

### Duplicate test block across files `DUP-BLOCK-001` — 🟡 warning

An identical test, describe, or setup block was found in another loaded file. Any bug or update must be applied in both places; one copy drifts silently.

*Looks like:* `Cross-file block hash matching (normalised body)`

### print() in tests `PWPY-STD-002` — 🔵 info

Console prints. Noisy output.

*Looks like:* `print(`

### Unresolved TODO/FIXME `PWPY-STD-003` — 🔵 info

Leftover markers. Unfinished work ships.

*Looks like:* `# TODO | # FIXME`

### Near-duplicate test block across files `DUP-BLOCK-002` — 🔵 info

A test or describe block is ≥75% similar (line-level Jaccard) to one in another loaded file. Copy-paste drift — changes to one copy are often not mirrored in the other.

*Looks like:* `Cross-file Jaccard similarity ≥ 75%`

## CI / Config

### Hardcoded absolute URL `PWPY-CI-001` — 🟡 warning

goto("https://…"). Breaks across environments.

*Looks like:* `goto("http…")`

## Performance

### Inline screenshot `PWPY-PER-001` — 🔵 info

Manual .screenshot(). Slower runs.

*Looks like:* `.screenshot(`

## Checking your work

```bash
cqz ./your-tests --stack playwright_python
```

Every finding above has a `ruleId` (e.g. `PW-SEL-001`) — the same one the scanner reports, so a finding and the guidance here are the same thing from two directions.
