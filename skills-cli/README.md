# @cqzskills/cli

Install Code Quality Zone agent skills into your project.

```bash
npx @cqzskills/cli add playwright-e2e        # one skill
npx @cqzskills/cli add playwright-suite      # a pack: many skills at once
npx @cqzskills/cli list [text]               # skills, optionally filtered
npx @cqzskills/cli packs                     # packs
```

It detects which agent your project uses (Claude Code, Cursor, GitHub Copilot,
Windsurf) and writes the skill where that agent looks for it. Nothing is
downloaded at install time and there are no dependencies — skills ship inside
the package.

| Option | |
|---|---|
| `-a, --agent <id[,id]>` | `claude-code`, `cursor`, `github-copilot`, `windsurf`, `raw` |
| `-g, --global` | Install for Claude Code in `~/.claude/skills` |
| `--dir <path>` | Project root (default: current directory) |
| `-f, --force` | Overwrite an existing file |

## Packs

A pack is a named list of skills (`Packs/packs.json` in the repo). `add <pack>`
installs every skill in it for the detected agent(s). Skills already present are
left alone unless you pass `--force`.

## Licence notices

Some skills are adapted from MIT-licensed open-source work. The notice ships in
`THIRD-PARTY-LICENSE-qaskills.txt` and must stay with the package.

## Publishing (maintainers)

Skills live in the repo's top-level `Skills/` folder as `<slug>.SKILL.md`.

1. Add or edit a file in `Skills/` (and a pack in `Packs/packs.json` if you like).
2. Bump `version` in this `package.json`.
3. `npm publish` from `skills-cli/` — `prepack` copies the skills in first.

The `@cqzskills` scope must be an npm organisation you own. Try it locally
before publishing with `npm test`, or `npm pack` and `npx ./cqzskills-cli-*.tgz add playwright-e2e`.
