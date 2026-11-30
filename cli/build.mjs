/**
 * cqz CLI bundler
 * Produces a single self-contained dist/cqz.js with no external dependencies.
 *
 * Usage:  node build.mjs
 */
import { build } from "esbuild";
import { readBuiltApp, appDefines, skillDefines, assertNoRuntimeImports } from "./embedApp.mjs";
import { countRules } from "../src/rules/countRules.js";
import { writeFileSync, chmodSync, mkdirSync, readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Read version from package.json — injected into the bundle at build time
const { version } = JSON.parse(readFileSync(join(__dirname, "package.json"), "utf8"));

// Counted, not typed: the hardcoded figure had drifted to "530" while the
// real number moved past it.
const ruleCount = countRules(join(__dirname, "..", "src"));
console.log(`\n  rules: ${ruleCount}`);

const app = readBuiltApp();
if (app.js) {
  console.log(`\n  embedded app: ${(app.js.length / 1024).toFixed(0)} KB js + ${(app.css.length / 1024).toFixed(1)} KB css`);
}

mkdirSync(join(__dirname, "dist"), { recursive: true });

const result = await build({
  entryPoints: [join(__dirname, "bin/cqz.entry.js")],
  bundle: true,
  platform: "node",
  target: "node18",
  format: "esm",
  outfile: join(__dirname, "dist/cqz.js"),
  // Inject version and the built app from package.json / dist at build time
  define: {
    __CQZ_VERSION__: JSON.stringify(version),
    __CQZ_RULE_COUNT__: JSON.stringify(ruleCount),
    ...appDefines(app),
    ...skillDefines(),
  },
  // Exclude Node.js built-ins (they're always available)
  external: ["fs", "path", "process", "url", "os", "crypto", "stream", "util", "events"],
  // Mark AWS/Google SDKs as external — CLI doesn't need AI providers
  packages: "external",
  minify: false,
  sourcemap: false,
  metafile: true,
  banner: {
    js: `#!/usr/bin/env node\n// cqz v${version} — Code Quality Zone CLI\n`,
  },
  logLevel: "info",
});

// Make the output executable
const outPath = join(__dirname, "dist/cqz.js");
chmodSync(outPath, 0o755);

// Guard: nothing outside Node's builtins may survive into the bundle.
assertNoRuntimeImports(result.metafile);

// Print bundle stats
const outputs = Object.entries(result.metafile.outputs);
for (const [file, info] of outputs) {
  const kb = (info.bytes / 1024).toFixed(1);
  console.log(`\n  ✓ ${file}  (${kb} KB)`);
}

console.log("\n  Done! Install globally with:\n");
console.log("    npm install -g .\n");
console.log("  Then run:\n");
console.log("    cqz ./your-tests/ --stack playwright\n");
