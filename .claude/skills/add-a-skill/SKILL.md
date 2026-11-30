---
name: add-a-skill
description: Use when the owner asks to add, write, or import a new QA skill into the catalogue (Skills-wip/), or asks why a skill isn't showing up in the studio's filters or facets.
---

# Adding a skill to the catalogue

A skill is a `<slug>.SKILL.md` file: YAML frontmatter + markdown body, read
by an AI coding agent. New ones go in `Skills-wip/` (unfinished, owner-only
until released — see `release-a-skill`), never directly in `Skills/`.

## Required frontmatter

```yaml
---
name: Human-Readable Name
description: One sentence, shown on the card and in search.
version: 1.0.0
author: <who actually wrote this>
curator: vasantharajan mv
testingTypes: [e2e, api, ...]
frameworks: [playwright, cypress, ...]
languages: [typescript, python, ...]
domains: [web, mobile, ...]
agents: [claude-code, cursor, github-copilot, windsurf]
---
```

- `name:` and `description:` are required — `writeSkillFile()` and
  `writeDraft()` both refuse a save without them.
- The four list fields (`testingTypes`, `frameworks`, `languages`, `domains`)
  **are** the studio's filter sidebar — adding a new value there adds a new
  filter chip automatically. No code change needed for that.
- `agents:` drives which per-agent pages (`/agents/cursor`-style view in the
  Skills tab) list this skill.
- `tier:` is optional (`free` | `skills` | `pro`); defaults to `skills` for a
  skill, `pro` for a pack. See `licensing-and-tiers`.
- Slugs are lowercase-hyphen — they become the filename and the install path
  (`.claude/skills/<slug>/SKILL.md`, `.cursor/rules/<slug>.mdc`, etc.).

## Importing from an external source (MIT or similarly licensed)

If the content comes from somewhere else:

1. `author:` = the real original author. Never the project owner's name.
2. Keep `license:` in the frontmatter.
3. Append an attribution line at the end of the body:
   `_Imported from [owner/repo](url) by **author**, used under the MIT
   Licence._`
4. `curator:` can name the project owner — that's what the UI shows by
   default; the real author stays in the file for anyone who downloads it.

See `release-a-skill` for why this is non-negotiable, not a style choice.

## After adding or editing a skill

```bash
npm run catalog              # rebuild src/generated/skillsCatalog.json + packsCatalog.json
node test/skills-model.mjs   # checks frontmatter is well-formed, slugs are valid,
                              # allow-lists/packs don't reference something that doesn't exist
```

A new skill is invisible to everyone (including the owner's own `cqz skill
list` without `--dev`) until it's released — that's by design, see
`release-a-skill`.

## Packs

`Packs/packs.json` is a flat array: `{ slug, name, description, featured,
skills: [...] }`. A pack's `slug` must not collide with any skill's slug (the
CLI's `add <name>` would be ambiguous). Packs default to `tier: pro`.
