---
name: Python · API / Core Rulebook
description: The 16 built-in rules cqz checks Python · API / Core code against, as guidance for writing it right the first time. Generated from cqz's own rule catalog — not imported from anywhere.
version: 1.0.0
author: vasantharajan mv
curator: vasantharajan mv
testingTypes: [e2e, code-quality]
frameworks: [fastapi, flask, django]
languages: [python]
domains: [web]
agents: [claude-code, cursor, github-copilot, windsurf]
---
# Python · API / Core Rulebook

You are writing or reviewing Python · API / Core test code. This skill is generated directly from cqz's own 16 built-in rules for this stack — the same rules `cqz <path>` checks code against. Follow it so code you write passes that scan the first time, instead of needing a remediation pass afterward.

**2 critical, 9 warning, 5 info** — critical findings are the ones to never introduce; warning and info are worth avoiding but not blocking.

## Core principle

Every item below is something cqz's scanner actually looks for in real code. "Avoid X" means: if you write X, a scan of this stack will flag it — at the severity shown.

## Security

### SQL injection risk `PY-SEC-001` — 🔴 critical

String-built SQL in execute(). Data breach.

*Looks like:* `execute(f"… | % | +`

### Hardcoded secret `PY-SEC-002` — 🔴 critical

Literal password/token/api_key. Leak via git/logs.

*Looks like:* `password/api_key = "…"`

### subprocess shell=True `PY-SEC-003` — 🟡 warning

Shell command execution. Command injection.

*Looks like:* `subprocess … shell=True`

### eval / exec `PY-SEC-004` — 🟡 warning

Dynamic code execution. Code injection.

*Looks like:* `eval( | exec(`

## Error Handling

### Bare / swallowed except `PY-ERR-001` — 🟡 warning

except: or except Exception: pass. Errors disappear.

*Looks like:* `except: | except Exception: pass`

## Validation

### Request body without validation `PY-VAL-001` — 🟡 warning

request.json without pydantic/schema. Invalid data in logic.

*Looks like:* `request.json, no pydantic/schema`

## Standards

### Mutable default argument `PY-STD-002` — 🟡 warning

def f(x=[]) / ={}. State leaks across calls.

*Looks like:* `def f(x=[] | ={})`

### print() instead of logging `PY-STD-001` — 🔵 info

Multiple print() calls. No levels/aggregation.

*Looks like:* `print( (>1)`

### Unresolved TODO/FIXME `PY-STD-003` — 🔵 info

Leftover markers. Unfinished work ships.

*Looks like:* `# TODO | # FIXME`

## Performance

### HTTP request without timeout `PY-PER-001` — 🔵 info

requests.* with no timeout. Can hang forever.

*Looks like:* `requests.get/post no timeout=`

## Data Access

### SELECT * query `PY-DAT-001` — 🔵 info

Selecting all columns. Extra I/O; fragile.

*Looks like:* `SELECT *`

## Async Io

### Blocking sleep in async code `PY-ASY-001` — 🟡 warning

time.sleep in async file. Stalls the event loop.

*Looks like:* `time.sleep( in async def`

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
cqz ./your-tests --stack python_api
```

Every finding above has a `ruleId` (e.g. `PW-SEL-001`) — the same one the scanner reports, so a finding and the guidance here are the same thing from two directions.
