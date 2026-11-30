/**
 * Skill-aware code check — the parts that do not touch the network, so they
 * can be tested directly. The CLI supplies the AI call; this decides what to
 * ask and how to make sense of the answer.
 *
 * A skill is instructions for an agent writing code ("use getByRole", "no
 * hardcoded waits"). `cqz`'s rule engine checks code against its own 544
 * built-in rules, which is a different, fixed rubric — it does not know a
 * skill exists. This closes that gap for one file at a time: it hands the
 * model the skill's own text as the standard and asks where the code falls
 * short of it, rather than of the generic rule set.
 */

const MAX_BODY_CHARS = 6000; // keeps the prompt (and the bill) bounded; a skill is guidance, not a spec to quote in full

/** Ask the model to judge code against one skill's own stated standard. */
export function buildSkillCheckPrompt(skill, filename, content) {
  const name = skill.meta?.name || skill.slug;
  const description = skill.meta?.description || "";
  const body = (skill.body || "").slice(0, MAX_BODY_CHARS);

  return `You are reviewing a test file against the standard set out in one specific skill — not general best practice, not a different framework's conventions, only what this skill says.

SKILL: ${name}
${description}

SKILL GUIDANCE (core principles, patterns and anti-patterns to check against):
${body}

FILE: ${filename}
\`\`\`
${content}
\`\`\`

Check the file against the skill's guidance above. For each place the code falls short of something the skill specifically says, record a finding. Do not invent rules the skill does not state. If the file already follows the skill well, say so and return an empty findings array — do not manufacture findings to fill space.

Return ONLY this JSON, no markdown fences, no commentary:
{
  "compliant": <true if no findings, else false>,
  "summary": "<one or two sentences: does this file follow ${JSON.stringify(name)}, and why>",
  "findings": [
    { "severity": "critical|warning|info", "guidance": "<the specific thing the skill says, quoted or closely paraphrased>", "issue": "<what the code does instead>", "line": <int or null>, "fix": "<concrete change, with a short code snippet if useful>" }
  ]
}`;
}

/**
 * Pull the JSON verdict out of a model response. Models occasionally wrap
 * JSON in a fenced block despite being told not to — strip that before parsing.
 */
export function parseSkillCheckResponse(responseText) {
  const text = String(responseText ?? "").trim();
  const unfenced = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  let data;
  try {
    data = JSON.parse(unfenced);
  } catch (e) {
    throw new Error(`Model did not return valid JSON (${e.message}). Try again or a different model.`, { cause: e });
  }
  if (!Array.isArray(data.findings)) {
    throw new Error("Model response is missing a `findings` array.");
  }
  const findings = data.findings.map((f) => ({
    severity: ["critical", "warning", "info"].includes(f.severity) ? f.severity : "info",
    guidance: String(f.guidance ?? "").trim(),
    issue: String(f.issue ?? "").trim(),
    line: Number.isInteger(f.line) ? f.line : null,
    fix: f.fix ? String(f.fix).trim() : null,
  }));
  return {
    // Derived, never trusted from the model: a response that lists findings
    // but also claims compliant:true is self-contradictory, and the findings
    // are the part a caller can actually act on.
    compliant: findings.length === 0,
    summary: String(data.summary ?? "").trim(),
    findings,
  };
}
