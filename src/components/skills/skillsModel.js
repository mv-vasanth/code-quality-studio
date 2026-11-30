/**
 * The rules of the Skills tab, with no React in them.
 *
 * Everything here is a pure function of its inputs, so the behaviour that
 * matters — what counts as live, what a filter selection does to the counts,
 * which skills a pack resolves to — is covered by test/skills-model.mjs
 * instead of being checked by eye in the browser.
 */

// Filter groups come straight from skill frontmatter, so a skill with a new
// framework adds the filter too — nothing here to maintain.
export const FACETS = [
  { key: "testingTypes", title: "Testing Type" },
  { key: "frameworks", title: "Framework" },
  { key: "languages", title: "Language" },
  { key: "domains", title: "Domain" },
];
export const FACET_PREVIEW = 10;
export const FACET_SEARCH_MIN = 14;   // lists longer than this get their own search box

// Display names for filter values whose plain title-casing would be wrong.
const LABELS = {
  e2e: "E2E", api: "API", ui: "UI", bdd: "BDD", tdd: "TDD", rest: "REST", ci: "CI", qa: "QA", ai: "AI", llm: "LLM",
  "llm-evals": "LLM Evals", seo: "SEO", sql: "SQL", php: "PHP", yaml: "YAML", ios: "iOS", devops: "DevOps",
  javascript: "JavaScript", typescript: "TypeScript", csharp: "C#",
  "rest-assured": "REST Assured", "axe-core": "axe-core", k6: "k6", jmeter: "JMeter", junit: "JUnit", junit5: "JUnit 5",
  testng: "TestNG", nunit: "NUnit", xunit: "xUnit", mstest: "MSTest", xctest: "XCTest", rspec: "RSpec", phpunit: "PHPUnit",
  webdriverio: "WebdriverIO", nightwatchjs: "Nightwatch.js", nemojs: "Nemo.js", testrigor: "testRigor", testrail: "TestRail",
  "openai-evals": "OpenAI Evals", deepeval: "DeepEval", ragas: "Ragas", "github-actions": "GitHub Actions",
  "gitlab-ci": "GitLab CI", "azure-devops": "Azure DevOps", "react-testing-library": "React Testing Library",
  "vue-test-utils": "Vue Test Utils", "serenity-bdd": "Serenity BDD", "robot-framework": "Robot Framework",
  seleniumlibrary: "SeleniumLibrary", requestslibrary: "RequestsLibrary", siteprism: "SitePrism", "test-unit": "Test::Unit",
  "laravel-dusk": "Laravel Dusk", "code-quality": "Code Quality", "browser-automation": "Browser Automation",
};

export const pretty = (t) => LABELS[t.toLowerCase()]
  ?? t.split(/[-_\s]+/).map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(" ");

export const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);
export const tagsOf = (s) => FACETS.flatMap((f) => asList(s.meta[f.key]));

/**
 * Live = listed in Skills/enabled.json (the build copies that into `enabled`;
 * a user's own skills arrive already enabled). Everything else is shown but
 * locked. The server and the CLI apply the same flag, so this is presentation
 * of a rule enforced elsewhere, not the rule itself.
 */
export const isLive = (s) => s.enabled === true;

/** Whether the caller may open it: a live skill, or anything at all in developer mode. */
export const canOpen = (s, dev) => dev || isLive(s);

export const isFeatured = (s) => String(s.meta.featured) === "true";
const byName = (a, b) => (a.meta.name || a.slug).localeCompare(b.meta.name || b.slug);
export const SORTS = [
  { id: "featured", label: "Featured", cmp: (a, b) => Number(isFeatured(b)) - Number(isFeatured(a)) || byName(a, b) },
  { id: "name", label: "A–Z", cmp: byName },
  { id: "yours", label: "Your skills", cmp: (a, b) => Number(b.source === "user") - Number(a.source === "user") || byName(a, b) },
];

const ACCENTS = ["#93c5fd", "#f9a8d4", "#c4b5fd", "#86efac", "#fcd34d", "#fdba74"];
export const accent = (slug) => ACCENTS[[...slug].reduce((a, c) => a + c.charCodeAt(0), 0) % ACCENTS.length];

const searchText = (s) => [s.slug, s.meta.name, s.meta.description, s.meta.author, s.meta.curator, ...tagsOf(s)].join(" ").toLowerCase();

/**
 * Build a predicate for the current search, agent, status and facet selection.
 * `ignoreKey` leaves one facet out, so that facet's own options can report what
 * selecting them would add — the usual "faceted search" counts.
 *
 * @param sel { query, agentPage, status: "all"|"live"|"progress", filters: {key: Set} }
 */
export function createMatcher({ query = "", agentPage = null, status = "all", filters = {} }) {
  const q = query.trim().toLowerCase();
  return (s, ignoreKey = null) =>
    (!agentPage || asList(s.meta.agents).includes(agentPage))
    && (status === "all" || (status === "live") === isLive(s))
    && (!q || searchText(s).includes(q))
    && FACETS.every((f) => f.key === ignoreKey || !filters[f.key]?.size
      || asList(s.meta[f.key]).some((t) => filters[f.key].has(t)));
}

/** Options per facet with live counts; a selected option is never dropped, even at zero. */
export function computeFacets(skills, matcher, filters = {}) {
  return FACETS.map((f) => {
    const counts = new Map();
    for (const s of skills) {
      if (!matcher(s, f.key)) continue;
      for (const t of new Set(asList(s.meta[f.key]))) counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    for (const t of filters[f.key] ?? []) if (!counts.has(t)) counts.set(t, 0);
    const options = [...counts.entries()].sort((a, b) => b[1] - a[1] || pretty(a[0]).localeCompare(pretty(b[0])));
    return { ...f, options };
  }).filter((f) => f.options.length);
}

/** Packs resolved against the skills actually present, featured first. */
export function resolvePacks(packs, skills) {
  const bySlug = new Map(skills.map((s) => [s.slug, s]));
  return packs
    .map((p) => {
      const items = p.skills.map((slug) => bySlug.get(slug)).filter(Boolean);
      return { ...p, items, liveItems: items.filter(isLive) };
    })
    .filter((p) => p.items.length)
    .sort((a, b) => Number(b.featured) - Number(a.featured) || b.items.length - a.items.length || a.name.localeCompare(b.name));
}
