/**
 * Which skills are relevant to the stack currently selected in Scanner mode.
 *
 * The scanner's "stack" (Playwright TS, Selenium Java, ...) and a skill's own
 * `frameworks`/`languages` tags are two different vocabularies that happen to
 * overlap a lot. This is the explicit mapping between them — not derived from
 * the stack definitions automatically, because a stack's internal id/name
 * doesn't reliably match a skill's tag spelling (e.g. "restassured" the stack
 * vs "rest-assured" the tag).
 *
 * A skill matches a stack if it shares EITHER a framework or a language tag
 * — not both — so a Java skill with no framework tag still surfaces for
 * "Selenium (Java)", and a framework-specific skill surfaces even if its
 * language list doesn't happen to include this stack's language.
 */
const STACK_TAGS = {
  playwright:        { frameworks: ["playwright"], languages: ["typescript", "javascript"] },
  playwright_java:   { frameworks: ["playwright"], languages: ["java"] },
  playwright_python: { frameworks: ["playwright"], languages: ["python"] },
  selenium_java:     { frameworks: ["selenium"], languages: ["java"] },
  selenium_csharp:   { frameworks: ["selenium"], languages: ["csharp"] },
  cypress:           { frameworks: ["cypress"], languages: ["typescript", "javascript"] },
  appium_java:       { frameworks: ["appium"], languages: ["java"] },
  tosca_xml:         { frameworks: ["tosca"], languages: ["xml"] },
  restassured:       { frameworks: ["rest-assured", "restassured"], languages: ["java"] },
  karate:            { frameworks: ["karate"], languages: ["java"] },
  pytest_api:        { frameworks: ["pytest"], languages: ["python"] },
  postman:           { frameworks: ["postman"], languages: ["javascript"] },
  java_api:          { frameworks: [], languages: ["java"] },
  java_frontend:     { frameworks: [], languages: ["java"] },
  typescript:        { frameworks: [], languages: ["typescript"] },
  ts_frontend:       { frameworks: ["react"], languages: ["typescript", "javascript"] },
  python_api:        { frameworks: ["fastapi", "flask", "django"], languages: ["python"] },
  python_frontend:   { frameworks: ["django"], languages: ["python"] },
};

const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const overlaps = (tags, values) => tags.some((t) => values.includes(t.toLowerCase()));

/** Tags this stack would look for in a skill — null when the stack is unmapped (never filters). */
export function stackTags(stackId) {
  return STACK_TAGS[stackId] ?? null;
}

/** True when the skill shares a framework or a language with this stack. Unmapped stacks match everything. */
export function matchesStack(skill, stackId) {
  const tags = stackTags(stackId);
  if (!tags) return true;
  const frameworks = asList(skill.meta?.frameworks).map((f) => f.toLowerCase());
  const languages = asList(skill.meta?.languages).map((l) => l.toLowerCase());
  return (tags.frameworks.length === 0 && tags.languages.length === 0)
    || overlaps(tags.frameworks, frameworks)
    || overlaps(tags.languages, languages);
}
