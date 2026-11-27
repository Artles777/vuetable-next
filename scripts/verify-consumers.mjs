import assert from "node:assert/strict";
import process from "node:process";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const archive = process.argv[2];
assert.ok(archive, "Pass the path to the npm-packed library archive");
const manifestPath = process.env.VUETABLE_DEMO_MANIFEST;
const showcase = readFileSync(join(root, "demo/showcase.html"), "utf8");
const consumers = [];
const cases = [
  { name: "vue-2.6", version: "2.6.14", composition: true },
  { name: "vue-2.7", version: "2.7.16", composition: false },
  { name: "vue-3", version: "3.5.46", composition: false }
];

for (const consumer of cases) {
  const directory = mkdtempSync(join(manifestPath ? dirname(resolve(manifestPath)) : tmpdir(), `vuetable-${consumer.name}-`));
  const dependencies = {
    "vuetable-next": `file:${resolve(archive)}`,
    vue: consumer.version
  };
  if (consumer.composition) dependencies["@vue/composition-api"] = "1.7.2";
  writeFileSync(join(directory, "package.json"), JSON.stringify({
    name: `verify-${consumer.name}`,
    version: "1.0.0",
    private: true,
    dependencies
  }, null, 2));
  execFileSync("npm", ["install", "--legacy-peer-deps", "--no-audit", "--no-fund", "--registry=https://registry.npmjs.org"], {
    cwd: directory,
    stdio: "inherit",
    timeout: 180000
  });
  const fixture = readFileSync(join(root, "test/consumers/mount.cjs"), "utf8");
  writeFileSync(join(directory, "verify.cjs"), fixture);
  execFileSync(process.execPath, ["verify.cjs", root], {
    cwd: directory,
    stdio: "inherit",
    timeout: 30000
  });
  writeFileSync(join(directory, "composables.cjs"), readFileSync(join(root, "test/consumers/composables.cjs")));
  execFileSync(process.execPath, ["composables.cjs", root], {
    cwd: directory,
    stdio: "inherit",
    timeout: 30000
  });
  writeFileSync(join(directory, "browser.cjs"), readFileSync(join(root, "test/consumers/browser.cjs")));
  writeFileSync(join(directory, "browser-state.cjs"), readFileSync(join(root, "test/consumers/browser-state.cjs")));
  execFileSync(process.execPath, ["browser-state.cjs", root], {
    cwd: directory,
    stdio: "inherit",
    timeout: 30000
  });
  writeFileSync(join(directory, "check-types.ts"), [
    'import Vuetable, { VuetableFieldMixin, VuetableRowHeader } from "vuetable-next";',
    consumer.name === "vue-3"
      ? 'import { createApp } from "vue"; const app = createApp({ components: { Vuetable, VuetableRowHeader }, mixins: [VuetableFieldMixin] }); app.component("PackedTable", Vuetable); app.use(Vuetable);'
      : 'import Vue from "vue"; Vue.component("PackedTable", Vuetable); Vue.use(Vuetable); new Vue({ components: { Vuetable, VuetableRowHeader }, mixins: [VuetableFieldMixin] });',
    "export { Vuetable, VuetableFieldMixin, VuetableRowHeader };",
    ""
  ].join("\n"));
  writeFileSync(join(directory, "tsconfig.json"), JSON.stringify({
    compilerOptions: {
      strict: true,
      allowSyntheticDefaultImports: true,
      skipLibCheck: false,
      noEmit: true,
      module: "esnext",
      moduleResolution: "node",
      target: "es2020",
      lib: ["es2020", "dom"],
      types: []
    },
    files: ["check-types.ts"]
  }, null, 2));
  execFileSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", join(directory, "tsconfig.json")], {
    cwd: directory,
    stdio: "inherit",
    timeout: 30000
  });
  await build({
    entryPoints: [join(directory, "browser.cjs")],
    outfile: join(directory, "browser.js"),
    bundle: true,
    platform: "browser",
    format: "iife",
    define: {
      "process.env.NODE_ENV": '"production"',
      __VUE_OPTIONS_API__: "true",
      __VUE_PROD_DEVTOOLS__: "false",
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false"
    }
  });
  if (consumer.name === "vue-2.6" && process.env.VUETABLE_WEBPACK_ROOT) {
    const { createRequire } = await import("node:module");
    const applicationRequire = createRequire(join(resolve(process.env.VUETABLE_WEBPACK_ROOT), "package.json"));
    const webpack = applicationRequire("webpack");
    await new Promise((resolveBuild, rejectBuild) => webpack({
      mode: "production",
      context: directory,
      entry: "./browser.cjs",
      output: { path: directory, filename: "webpack-browser.js" },
      optimization: { minimize: false },
      module: {
        rules: [{ test: /\.css$/, use: [applicationRequire.resolve("vue-style-loader"), applicationRequire.resolve("css-loader")] }]
      },
      plugins: [new webpack.DefinePlugin({ "process.env.NODE_ENV": '"production"' })]
    }, (error, stats) => {
      if (error || stats.hasErrors()) rejectBuild(error || new Error(stats.toString({ all: false, errors: true })));
      else resolveBuild();
    }));
    console.log("PASS Vue 2.6 / webpack 4 browser bundle");
  }
  writeFileSync(join(directory, "index.html"), showcase
    .replaceAll("{{VUE_VERSION}}", consumer.version)
    .replaceAll("{{RUNTIME_PATH}}", ".")
    .replaceAll(`href="/${consumer.name}/"`, `href="/${consumer.name}/" aria-current="page"`));
  consumers.push({ name: consumer.name, version: consumer.version, directory });
  console.log(`PASS ${consumer.name}: ${directory}`);
}

if (manifestPath) {
  const packedPackage = JSON.parse(readFileSync(join(consumers[0].directory, "node_modules/vuetable-next/package.json"), "utf8"));
  writeFileSync(resolve(manifestPath), JSON.stringify({ schemaVersion: 1, packageVersion: packedPackage.version, consumers }, null, 2));
}
