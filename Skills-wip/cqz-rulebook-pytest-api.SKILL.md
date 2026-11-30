---
name: Python API (pytest) Rulebook
description: The 25 built-in rules cqz checks Python API (pytest) code against, as guidance for writing it right the first time. Generated from cqz's own rule catalog — not imported from anywhere.
version: 1.0.0
author: vasantharajan mv
curator: vasantharajan mv
testingTypes: [e2e, code-quality]
frameworks: [pytest]
languages: [python]
domains: [web]
agents: [claude-code, cursor, github-copilot, windsurf]
---
# Python API (pytest) Rulebook

You are writing or reviewing Python API (pytest) test code. This skill is generated directly from cqz's own 25 built-in rules for this stack — the same rules `cqz <path>` checks code against. Follow it so code you write passes that scan the first time, instead of needing a remediation pass afterward.

**2 critical, 13 warning, 10 info** — critical findings are the ones to never introduce; warning and info are worth avoiding but not blocking.

## Core principle

Every item below is something cqz's scanner actually looks for in real code. "Avoid X" means: if you write X, a scan of this stack will flag it — at the severity shown.

## Assertions

### No response assertion `PYA-AST-001` — 🟡 warning

No status_code/body assert. Passes without verifying API.

*Looks like:* `def test_ present, no status_code`

### No negative-path coverage `PYA-AST-003` — 🟡 warning

Only 2xx/3xx status_code asserted. Error/auth/validation paths untested.

*Looks like:* `status_code present, no 4xx/5xx or pytest.raises(HTTPError)`

### Truthiness assertion on the response `PYA-AST-004` — 🟡 warning

assert resp.ok / assert resp. Any 2xx/3xx (or any object) passes.

*Looks like:* `assert …ok | assert resp`

### Status checked but not body `PYA-AST-002` — 🔵 info

status_code only. Body regressions slip through.

*Looks like:* `status_code without .json()`

## Security

### Hardcoded secret / token `PYA-SEC-001` — 🔴 critical

Literal credential or bearer. Leak via git/logs.

*Looks like:* `password/token = "…" | Bearer <literal>`

### TLS verification disabled `PYA-SEC-002` — 🔴 critical

verify=False. Passes against bad/intercepted certs.

*Looks like:* `verify=False`

### Full response body/headers logged `PYA-SEC-003` — 🟡 warning

print/logger of resp.text/headers/json(). Tokens, cookies and PII in CI logs.

*Looks like:* `print|logger.*(resp|response).(text|content|headers|json())`

## Reliability

### time.sleep() in test `PYA-REL-001` — 🟡 warning

Fixed hard wait. Flaky and slow.

*Looks like:* `time.sleep(`

### Order-dependent / shared mutable state `PYA-REL-002` — 🟡 warning

Ordering markers or module-level global. Breaks isolation, xdist and random order.

*Looks like:* `@pytest.mark.dependency/order/run | global x`

### Exception silently swallowed `PYA-REL-003` — 🟡 warning

except block whose body is just pass. Real failures reported as passes.

*Looks like:* `except …: pass`

## Performance

### HTTP request without timeout `PYA-PER-001` — 🔵 info

requests.* no timeout. Can hang.

*Looks like:* `requests.get/post no timeout=`

### Response time / SLA never asserted `PYA-PER-002` — 🔵 info

resp.elapsed / perf_counter never used. Gradual degradation goes unnoticed.

*Looks like:* `tests present, no .elapsed/perf_counter`

## Structure

### Auth token re-fetched per test `PYA-STR-003` — 🟡 warning

Multiple login/token calls, no session-scoped fixture. Slow suite; IdP rate limiting and 429 flakes.

*Looks like:* `get/post("…/login|/token|/oauth") >1, no scope="session" fixture`

### Repeated setup block across files `DUP-SETUP-001` — 🟡 warning

An identical beforeEach / afterEach / beforeAll / afterAll block exists in multiple loaded files. Each file must be updated independently; a missed update causes inconsistent test behaviour.

*Looks like:* `Cross-file setup-block hash matching`

### No client/session fixture `PYA-STR-001` — 🔵 info

No @pytest.fixture. Duplicated setup/auth.

*Looks like:* `tests present, no @pytest.fixture`

### New connection per request (no Session) `PYA-STR-002` — 🔵 info

3+ requests.* calls without Session/Client. Repeated TLS handshakes; no shared auth.

*Looks like:* `requests.get/post >=3, no requests.Session(/httpx.Client(`

## Validation

### No response schema validation `PYA-VAL-001` — 🔵 info

Body not schema-validated. Shape drift unnoticed.

*Looks like:* `.json() without jsonschema/pydantic`

### Response headers never validated `PYA-VAL-002` — 🔵 info

No Content-Type or header assertion. HTML error pages and dropped headers pass.

*Looks like:* `.json() without headers[/headers.get`

## Coding Standards

### Hardcoded base URL `PYA-STD-002` — 🟡 warning

Full URL hard-coded. Breaks across environments.

*Looks like:* `get("http…")`

### Skipped / xfailed test `PYA-STD-004` — 🟡 warning

@pytest.mark.skip/skipif/xfail. Silent coverage loss.

*Looks like:* `@pytest.mark.skip|skipif|xfail | pytest.skip(`

### Duplicate test block across files `DUP-BLOCK-001` — 🟡 warning

An identical test, describe, or setup block was found in another loaded file. Any bug or update must be applied in both places; one copy drifts silently.

*Looks like:* `Cross-file block hash matching (normalised body)`

### print() in test `PYA-STD-001` — 🔵 info

Console prints. Noisy output.

*Looks like:* `print(`

### Unresolved TODO/FIXME `PYA-STD-003` — 🔵 info

Leftover markers. Unfinished tests ship.

*Looks like:* `# TODO | # FIXME`

### Near-duplicate test block across files `DUP-BLOCK-002` — 🔵 info

A test or describe block is ≥75% similar (line-level Jaccard) to one in another loaded file. Copy-paste drift — changes to one copy are often not mirrored in the other.

*Looks like:* `Cross-file Jaccard similarity ≥ 75%`

## Selectors

### Duplicate XPath used across files `DUP-XPATH-001` — 🟡 warning

The same XPath expression is used in multiple loaded test files. A DOM change breaks all files at once; each must be fixed separately without a shared abstraction.

*Looks like:* `Cross-file XPath string matching`

## Checking your work

```bash
cqz ./your-tests --stack pytest_api
```

Every finding above has a `ruleId` (e.g. `PW-SEL-001`) — the same one the scanner reports, so a finding and the guidance here are the same thing from two directions.
