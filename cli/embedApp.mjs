/**
 * Read the built web app so the CLI can inline it into `cqz --open` reports.
 *
 * Shared by build.mjs and build-binary.mjs — both need the identical defines,
 * and a binary that silently shipped without the app would be hard to spot.
 */
import { readFileSync, readdirSync, existsSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));

export function readBuiltApp({ quiet = false } = {}) {
  const assets = join(__dirname, "..", "dist", "assets");
  const warn = (msg) => { if (!quiet) console.log(msg); };

  if (!existsSync(assets)) {
    warn("\n  ! dist/assets not found — run `npm run build` at the repo root first.");
    warn("    Building without the embedded app; --open will fall back to the flat report.\n");
    return { js: "", css: "" };
  }
  const files = readdirSync(assets);
  const entryJs = files.find((f) => /^index-.*\.js$/.test(f));
  const entryCss = files.find((f) => /^index-.*\.css$/.test(f));
  if (!entryJs) {
    warn("\n  ! No index-*.js in dist/assets; --open will fall back to the flat report.\n");
    return { js: "", css: "" };
  }
  return {
    js: readFileSync(join(assets, entryJs), "utf8"),
    css: entryCss ? readFileSync(join(assets, entryCss), "utf8") : "",
  };
}

/** esbuild `define` entries for the embedded app. */
export function appDefines(app) {
  return {
    __CQZ_APP_JS__: JSON.stringify(app.js),
    __CQZ_APP_CSS__: JSON.stringify(app.css),
  };
}

/**
 * Fail the build if the bundle still imports a package at runtime.
 *
 * esbuild runs with `packages: "external"`, so a stray import of anything
 * outside Node's builtins survives into dist/ and the CLI dies on startup
 * with ERR_MODULE_NOT_FOUND \u2014 on every command, including --help. That is
 * exactly how `react` shipped once, via a pure helper that happened to live
 * beside a React hook.
 *
 * Reads esbuild's metafile rather than grepping the output: the bundle is full
 * of example code in template literals that looks exactly like an import
 * statement, and those are rule guidance, not dependencies.
 */
const NODE_BUILTINS = new Set([
  "fs", "fs/promises", "path", "process", "url", "os", "crypto", "stream",
  "util", "events", "child_process", "readline", "tty", "http", "https",
  "net", "zlib", "buffer", "assert", "module", "worker_threads", "perf_hooks",
]);

export function assertNoRuntimeImports(metafile, { allow = [] } = {}) {
  const allowed = new Set([...NODE_BUILTINS, ...allow]);
  const bad = new Map();
  for (const [outFile, out] of Object.entries(metafile.outputs ?? {})) {
    for (const imp of out.imports ?? []) {
      if (!imp.external) continue;
      const spec = imp.path.replace(/^node:/, "");
      // Subpath imports count as the package: "@scope/pkg/server/index.js"
      // is satisfied by a dependency on "@scope/pkg".
      if ([...allowed].some((a) => spec === a || spec.startsWith(a + "/"))) continue;
      if (!bad.has(spec)) bad.set(spec, outFile);
    }
  }
  if (bad.size) {
    console.error("\n  \u2718 The bundle imports packages that will not exist at runtime:");
    for (const [spec, outFile] of bad) console.error(`      ${spec}   (in ${outFile})`);
    console.error("\n    The CLI ships no node_modules, so this fails on startup with");
    console.error("    ERR_MODULE_NOT_FOUND \u2014 on every command, including --help.");
    console.error("    Move the shared code into a module free of framework imports.\n");
    process.exit(1);
  }
}

/**
 * The skills a build embeds: everything in Skills/ (published) plus any
 * unfinished skill the owner has allowed in Skills-wip/allowed.json. Anything
 * else stays out of the artefact entirely — that, not the PIN, is what keeps
 * unfinished work private.
 */
export function readSkills() {
  const out = {};
  const take = (dir, only) => {
    if (!existsSync(dir)) return;
    for (const f of readdirSync(dir)) {
      if (!/\.SKILL\.md$/i.test(f)) continue;
      const slug = f.replace(/\.SKILL\.md$/i, "");
      if (only && !only.has(slug)) continue;
      out[slug] = readFileSync(join(dir, f), "utf8");
    }
  };
  take(join(__dirname, "..", "Skills"));
  const wip = join(__dirname, "..", "Skills-wip");
  const allowedFile = join(wip, "allowed.json");
  if (existsSync(allowedFile)) take(wip, new Set(JSON.parse(readFileSync(allowedFile, "utf8"))));
  return out;
}

/**
 * Packs the owner has allowed (Skills-wip/allowed-packs.json), narrowed to the
 * embedded skills — a pack never names a hidden one.
 */
export function readPacks() {
  const file = join(__dirname, "..", "Packs", "packs.json");
  const allowedFile = join(__dirname, "..", "Skills-wip", "allowed-packs.json");
  if (!existsSync(file)) return [];
  const allowed = new Set(existsSync(allowedFile) ? JSON.parse(readFileSync(allowedFile, "utf8")) : []);
  const have = new Set(Object.keys(readSkills()));
  return JSON.parse(readFileSync(file, "utf8"))
    .filter((p) => allowed.has(p.slug))
    .map((p) => ({ ...p, skills: p.skills.filter((s) => have.has(s)) }))
    .filter((p) => p.skills.length);
}

/** Content/studio.json — the owner's wording changes, if any. */
export function readContentOverrides() {
  const file = join(__dirname, "..", "Content", "studio.json");
  if (!existsSync(file)) return {};
  try { return JSON.parse(readFileSync(file, "utf8")); } catch { return {}; }
}

export function skillDefines() {
  return {
    __CQZ_SKILLS__: JSON.stringify(readSkills()),
    __CQZ_PACKS__: JSON.stringify(readPacks()),
    __CQZ_CONTENT__: JSON.stringify(readContentOverrides()),
  };
}
