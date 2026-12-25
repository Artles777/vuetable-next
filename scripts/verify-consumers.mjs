import assert from "node:assert/strict";
import process from "node:process";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build, transform } from "esbuild";
import { inlineDesignSystem } from "./design-system.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const archive = process.argv[2];
const addonArchive = process.argv[3];
assert.ok(archive, "Pass the path to the npm-packed library archive");
const manifestPath = process.env.VUETABLE_DEMO_MANIFEST;
const rootOnly = process.env.VUETABLE_ROOT_ONLY === "1";
const showcase = readFileSync(join(root, "demo/showcase.html"), "utf8");
const consumers = [];
const cases = [
  { name: "vue-2.6", version: "2.6.14", composition: true },
  { name: "vue-2.7", version: "2.7.16", composition: false },
  { name: "vue-3", version: "3.5.46", composition: false }
];

function renderDemoPage (template, consumer, section) {
  return inlineDesignSystem(template)
    .replaceAll("{{VUE_VERSION}}", consumer.version)
    .replaceAll("{{RUNTIME_PATH}}", ".")
    .replaceAll("{{CURRENT_RUNTIME}}", consumer.name)
    .replace(/<a data-demo-runtime="([^"]+)" href="[^"]*"/g, (link, runtime) => {
      const path = ["themes", "dnd"].includes(section) || (section === "factory" && runtime === "vue-3") ? `${section}/` : "";
      return `<a data-demo-runtime="${runtime}" href="/${runtime}/${path}"${runtime === consumer.name ? ' aria-current="page"' : ""}`;
    })
    .replace(/<a data-demo-section="([^"]+)"[^>]*>[^<]*<\/a>/g, (link, destination) => {
      if (destination === "factory" && consumer.name !== "vue-3") return "";
      return destination === section ? link.replace("<a ", '<a aria-current="page" ') : link;
    });
}

for (const consumer of cases) {
  const runtime = consumer.version.startsWith("2.") ? "vue2" : "vue3";
  const directory = mkdtempSync(join(manifestPath ? dirname(resolve(manifestPath)) : tmpdir(), `vuetable-${consumer.name}-`));
  const dependencies = {
    "vuetable-next": `file:${resolve(archive)}`,
    vue: consumer.version
  };
  if (addonArchive) dependencies["vuetable-dnd"] = `file:${resolve(addonArchive)}`;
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
  assert.ok(!existsSync(join(directory, "node_modules/sortablejs")), "Optional Sortable must not auto-install");
  execFileSync(process.execPath, ["--input-type=module", "-e", [
    'import assert from "node:assert/strict";',
    'import { createRequire } from "node:module";',
    'const require = createRequire(import.meta.url);',
    'assert.throws(() => require.resolve("sortablejs"), { code: "MODULE_NOT_FOUND" });',
    `for (const entry of ${JSON.stringify(["vuetable-next", `vuetable-next/${runtime}/table`])}) {`,
    '  const library = require(entry);',
    '  for (const name of ["useRowDrag", "useColumnDrag", "VuetableDraggable"]) assert.ok(!(name in library));',
    '}',
    `for (const entry of ${JSON.stringify(addonArchive ? ["vuetable-dnd", `vuetable-dnd/${runtime}`] : [])}) {`,
    '  for (const library of [require(entry), await import(entry)]) {',
    '    for (const name of ["useRowDrag", "useColumnDrag", "VuetableDraggable"]) assert.ok(library[name], `${entry} missing ${name}`);',
    '  }',
    '}',
    'console.log("PASS no-peer DnD CJS/ESM imports and ordinary entry isolation");'
  ].join("\n")], { cwd: directory, stdio: "inherit", timeout: 30000 });
  if (!rootOnly && addonArchive) {
    execFileSync(process.execPath, [join(root, "test/consumers/dnd-identity.mjs"), directory], {
      cwd: directory, stdio: "inherit", timeout: 30000
    });
  }
  writeFileSync(join(directory, "root-import.cjs"), readFileSync(join(root, "test/consumers/root-import.cjs")));
  execFileSync(process.execPath, ["root-import.cjs"], { cwd: directory, stdio: "inherit", timeout: 30000 });
  for (const filename of ["root-browser.mjs", "root-browser-common.cjs", "root-browser-api.cjs", "root-browser.html"]) {
    writeFileSync(join(directory, filename), readFileSync(join(root, "test/consumers", filename)));
  }
  execFileSync(process.execPath, [join(root, "test/consumers/root-node-state.cjs"), root, directory], {
    cwd: directory, stdio: "inherit", timeout: 30000
  });
  writeFileSync(join(directory, "runtime-axios.mjs"), readFileSync(join(root, "test/consumers/runtime-axios.mjs")));
  execFileSync(process.execPath, ["runtime-axios.mjs", root], { cwd: directory, stdio: "inherit", timeout: 30000 });
  const rootBrowser = await build({
    absWorkingDir: directory,
    entryPoints: [join(directory, "root-browser.mjs")], outdir: directory,
    chunkNames: "root-chunks/[name]-[hash]", bundle: true, splitting: true,
    platform: "browser", format: "esm", target: "es2020", metafile: true,
    define: { "process.env.NODE_ENV": '"production"', __VUE_OPTIONS_API__: "true", __VUE_PROD_DEVTOOLS__: "false", __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false" }
  });
  writeFileSync(join(directory, "root-browser-metafile.json"), JSON.stringify(rootBrowser.metafile, null, 2));
  execFileSync(process.execPath, ["--experimental-vm-modules", join(root, "test/consumers/root-browser-state.cjs"), root, directory], {
    cwd: directory, stdio: "inherit", timeout: 30000
  });
  if (consumer.name === "vue-2.6" && process.env.VUETABLE_WEBPACK_ROOT) {
    const { createRequire } = await import("node:module");
    const applicationRequire = createRequire(join(resolve(process.env.VUETABLE_WEBPACK_ROOT), "package.json"));
    const webpack = applicationRequire("webpack");
    const source = await transform(readFileSync(join(directory, "root-browser.mjs"), "utf8"), { target: "es2015", format: "esm" });
    writeFileSync(join(directory, "root-webpack-entry.js"), source.code);
    await new Promise((resolveBuild, rejectBuild) => webpack({
      mode: "production", context: directory, entry: "./root-webpack-entry.js",
      output: { path: directory, filename: "root-webpack.js", chunkFilename: "root-webpack-[id].js", publicPath: "./" },
      optimization: { minimize: false },
      plugins: [new webpack.DefinePlugin({ "process.env.NODE_ENV": '"production"' })]
    }, (error, stats) => {
      if (error || stats.hasErrors()) rejectBuild(error || new Error(stats.toString({ all: false, errors: true })));
      else resolveBuild();
    }));
    execFileSync(process.execPath, [join(root, "test/consumers/root-webpack-state.cjs"), root, directory], {
      cwd: directory, stdio: "inherit", timeout: 30000
    });
    console.log(`PASS ${consumer.name} / webpack ${applicationRequire("webpack/package.json").version} root split loading`);
  }
  execFileSync(process.execPath, [join(root, "scripts/measure-bundle.mjs"), directory, join(directory, "root-sizes")], {
    cwd: directory, stdio: "inherit", timeout: 30000, env: { ...process.env, VUETABLE_ROOT_ONLY: "1" }
  });
  const rootFixture = join(directory, "root-browser.html");
  if (rootOnly) {
    consumers.push({ name: consumer.name, version: consumer.version, directory, rootFixture });
    console.log(`PASS ${consumer.name} root-only: ${directory}`);
    continue;
  }
  const fixture = readFileSync(join(root, "test/consumers/mount.cjs"), "utf8");
  writeFileSync(join(directory, "columns.cjs"), readFileSync(join(root, "test/consumers/columns.cjs")));
  execFileSync(process.execPath, ["columns.cjs", root], {
    cwd: directory, stdio: "inherit", timeout: 30000
  });
  writeFileSync(join(directory, "checkbox-declaration.cjs"), readFileSync(join(root, "test/consumers/checkbox-declaration.cjs")));
  execFileSync(process.execPath, ["checkbox-declaration.cjs", root], {
    cwd: directory, stdio: "inherit", timeout: 30000
  });
  writeFileSync(join(directory, "table-layout.cjs"), readFileSync(join(root, "test/consumers/table-layout.cjs")));
  execFileSync(process.execPath, ["table-layout.cjs", root], {
    cwd: directory, stdio: "inherit", timeout: 30000
  });
  writeFileSync(join(directory, "verify.cjs"), fixture);
  writeFileSync(join(directory, "unstyled.cjs"), readFileSync(join(root, "test/consumers/unstyled.cjs")));
  execFileSync(process.execPath, ["unstyled.cjs", root], {
    cwd: directory, stdio: "inherit", timeout: 30000
  });
  writeFileSync(join(directory, "unstyled-esm.mjs"), readFileSync(join(root, "test/consumers/unstyled-esm.mjs")));
  execFileSync(process.execPath, ["unstyled-esm.mjs", root], {
    cwd: directory, stdio: "inherit", timeout: 30000
  });
  writeFileSync(join(directory, "request-concurrency.cjs"), readFileSync(join(root, "test/consumers/request-concurrency.cjs")));
  execFileSync(process.execPath, ["request-concurrency.cjs", root], {
    cwd: directory, stdio: "inherit", timeout: 30000
  });
  writeFileSync(join(directory, "nested.cjs"), readFileSync(join(root, "test/consumers/nested.cjs")));
  writeFileSync(join(directory, "fixed-columns.cjs"), readFileSync(join(root, "test/consumers/fixed-columns.cjs")));
  execFileSync(process.execPath, ["fixed-columns.cjs", root], {
    cwd: directory, stdio: "inherit", timeout: 30000
  });
  execFileSync(process.execPath, ["verify.cjs", root], {
    cwd: directory,
    stdio: "inherit",
    timeout: 30000
  });
  execFileSync(process.execPath, [join(root, "test/consumers/opus-findings.cjs"), root, directory], {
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
  writeFileSync(join(directory, "pagination-slots.cjs"), readFileSync(join(root, "test/consumers/pagination-slots.cjs")));
  execFileSync(process.execPath, ["pagination-slots.cjs", root], {
    cwd: directory,
    stdio: "inherit",
    timeout: 30000
  });
  writeFileSync(join(directory, "header-attrs.cjs"), readFileSync(join(root, "test/consumers/header-attrs.cjs")));
  execFileSync(process.execPath, ["header-attrs.cjs", root], {
    cwd: directory,
    stdio: "inherit",
    timeout: 60000
  });
  writeFileSync(join(directory, "factory.cjs"), readFileSync(join(root, "test/consumers/factory.cjs")));
  writeFileSync(join(directory, "factory-runner.cjs"), [
    'const { createRequire } = require("node:module");',
    'const { join } = require("node:path");',
    'const tooling = createRequire(join(process.argv[2], "package.json"));',
    'const dom = new (tooling("jsdom").JSDOM)("<!doctype html><html><body></body></html>");',
    'for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent"]) Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });',
    'const Vue = require("vue");',
    'if (Vue.version.startsWith("2.6.")) Vue.use(require("@vue/composition-api").default);',
    'const verify = require("./factory.cjs");',
    'Promise.all([verify(Vue, require("vuetable-next")), import("vuetable-next").then(library => verify(Vue, library))]).then(result => console.log("PASS packed factory CJS + ESM", result)).catch(error => { console.error(error); process.exitCode = 1; });'
  ].join("\n"));
  execFileSync(process.execPath, ["factory-runner.cjs", root], { cwd: directory, stdio: "inherit", timeout: 30000 });
  writeFileSync(join(directory, "spans-browser.cjs"), readFileSync(join(root, "test/consumers/spans-browser.cjs")));
  writeFileSync(join(directory, "spans-state.cjs"), readFileSync(join(root, "test/consumers/spans-state.cjs")));
  execFileSync(process.execPath, ["spans-state.cjs", root], { cwd: directory, stdio: "inherit", timeout: 30000 });
  writeFileSync(join(directory, "details-browser.cjs"), readFileSync(join(root, "test/consumers/details-browser.cjs")));
  writeFileSync(join(directory, "accessibility-browser.cjs"), readFileSync(join(root, "test/consumers/accessibility-browser.cjs")));
  writeFileSync(join(directory, "details-state.cjs"), readFileSync(join(root, "test/consumers/details-state.cjs")));
  execFileSync(process.execPath, ["details-state.cjs", root], { cwd: directory, stdio: "inherit", timeout: 30000 });
  for (const filename of ["filters-browser.cjs", "filters-state.cjs"]) {
    writeFileSync(join(directory, filename), readFileSync(join(root, "test/consumers", filename)));
  }
  execFileSync(process.execPath, ["filters-state.cjs", root], { cwd: directory, stdio: "inherit", timeout: 30000 });
  execFileSync(process.execPath, [join(root, "test/consumers/filter-helpers.cjs"), root, directory], {
    cwd: directory, stdio: "inherit", timeout: 30000, env: { ...process.env, NODE_ENV: "development" }
  });
  if (runtime === "vue2") {
    for (const scenario of ["all", "sequence", "component", "ambiguous", "invalid-param", "invalid-options", "introduced-predicate", "same-tick-predicate", "composition-slots"]) {
      const argumentsList = [join(root, "test/consumers/filters-vue2-inline.cjs"), root, directory];
      if (scenario !== "all") argumentsList.push(scenario);
      execFileSync(process.execPath, argumentsList, {
        cwd: directory, stdio: "inherit", timeout: 6000, env: { ...process.env, NODE_ENV: scenario === "composition-slots" ? "development" : "production" }
      });
    }
  }
  execFileSync(process.execPath, [join(root, "test/consumers/accessibility-state.cjs"), root, directory], {
    cwd: directory, stdio: "inherit", timeout: 30000
  });
  writeFileSync(join(directory, "browser.cjs"), readFileSync(join(root, "test/consumers/browser.cjs")));
  writeFileSync(join(directory, "docs-browser.cjs"), readFileSync(join(root, "test/consumers/docs-browser.cjs")));
  writeFileSync(join(directory, "docs-browser-state.cjs"), readFileSync(join(root, "test/consumers/docs-browser-state.cjs")));
  for (const example of ["basic", "sorting", "selection", "pagination"]) {
    for (const mode of example === "sorting" ? ["double", "reset"] : ["double"]) {
      execFileSync(process.execPath, ["docs-browser-state.cjs", root, example, mode], { cwd: directory, stdio: "inherit", timeout: 30000 });
    }
  }
  writeFileSync(join(directory, "browser-state.cjs"), readFileSync(join(root, "test/consumers/browser-state.cjs")));
  execFileSync(process.execPath, ["browser-state.cjs", root], {
    cwd: directory,
    stdio: "inherit",
    timeout: 30000
  });
  execFileSync(process.execPath, ["browser-state.cjs", root, "hero"], {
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
  execFileSync(process.execPath, [join(root, "scripts/verify-public-types.mjs"), directory], {
    cwd: directory, stdio: "inherit", timeout: 60000
  });
  if (addonArchive) {
  execFileSync("npm", ["install", "sortablejs@1.15.7", "--legacy-peer-deps", "--package-lock=false", "--no-audit", "--no-fund", "--registry=https://registry.npmjs.org"], {
    cwd: directory, stdio: "inherit", timeout: 180000
  });
  execFileSync(process.execPath, [join(root, "test/consumers/dnd-graph.cjs"), root, directory], {
    cwd: directory, stdio: "inherit", timeout: 30000
  });
  execFileSync(process.execPath, [join(root, "test/consumers/handle-icon-lifecycle.cjs"), root, directory], {
    cwd: directory, stdio: "inherit", timeout: 30000
  });
  if (consumer.name === "vue-3") {
    execFileSync(process.execPath, [join(root, "test/consumers/handle-icon-graph.cjs"), root, directory, join(directory, "node_modules/vuetable-dnd")], {
      cwd: directory, stdio: "inherit", timeout: 30000
    });
    execFileSync(process.execPath, [join(root, "test/consumers/handle-icon-package-lifecycle.cjs"), root, directory], {
      cwd: directory, stdio: "inherit", timeout: 30000
    });
  }
  execFileSync(process.execPath, [join(root, "test/consumers/dnd-ownership.cjs"), root, directory], {
    cwd: directory, stdio: "inherit", timeout: 30000
  });
  writeFileSync(join(directory, "dnd-browser.cjs"), readFileSync(join(root, "test/consumers/dnd-browser.cjs")));
  await build({
    entryPoints: [join(directory, "dnd-browser.cjs")], outfile: join(directory, "dnd.js"),
    absWorkingDir: directory,
    bundle: true, platform: "browser", format: "iife",
    define: { "process.env.NODE_ENV": '"production"', __VUE_OPTIONS_API__: "true", __VUE_PROD_DEVTOOLS__: "false", __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false" }
  });
  writeFileSync(join(directory, "dnd.html"), renderDemoPage(readFileSync(join(root, "demo/dnd.html"), "utf8"), consumer, "dnd"));
  execFileSync(process.execPath, [join(root, "test/consumers/dnd-demo-icons.cjs"), directory], {
    cwd: directory, stdio: "inherit", timeout: 30000
  });
  execFileSync(process.execPath, [join(root, "test/consumers/dnd-state.cjs"), root, directory], {
    cwd: directory, stdio: "inherit", timeout: 10000
  });
  execFileSync(process.execPath, [join(root, "test/consumers/dnd-once.cjs"), root, directory], {
    cwd: directory, stdio: "inherit", timeout: 10000
  });
  execFileSync(process.execPath, [join(root, "test/consumers/dnd-loading.cjs"), root, directory], {
    cwd: directory, stdio: "inherit", timeout: 30000
  });
  execFileSync(process.execPath, [join(root, "test/consumers/filters-dnd-state.cjs"), root, directory], {
    cwd: directory, stdio: "inherit", timeout: 60000
  });
  }
  writeFileSync(join(directory, "overview-browser.cjs"), 'require("./browser.cjs");\nrequire("./filters-browser.cjs");\n');
  await build({
    entryPoints: [join(directory, "overview-browser.cjs")],
    absWorkingDir: directory,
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
  writeFileSync(join(directory, "themes.cjs"), readFileSync(join(root, "test/consumers/themes.cjs")));
  writeFileSync(join(directory, "tailwind-utilities.css"), readFileSync(join(root, "demo/tailwind-utilities.css")));
  await build({
    entryPoints: [join(directory, "themes.cjs")], outfile: join(directory, "themes.js"),
    absWorkingDir: directory,
    bundle: true, platform: "browser", format: "iife",
    define: { "process.env.NODE_ENV": '"production"', __VUE_OPTIONS_API__: "true", __VUE_PROD_DEVTOOLS__: "false", __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false" }
  });
  writeFileSync(join(directory, "themes.html"), renderDemoPage(readFileSync(join(root, "demo/themes.html"), "utf8"), consumer, "themes"));
  execFileSync(process.execPath, [join(root, "test/consumers/themes-state.cjs"), root, directory], {
    cwd: directory, stdio: "inherit", timeout: 8000
  });
  writeFileSync(join(directory, "factory-browser.cjs"), [
    'const Vue = require("vue");',
    'const library = require("vuetable-next");',
    ...(consumer.composition ? ['Vue.use(require("@vue/composition-api").default);'] : []),
    'require("./factory.cjs")(Vue, library).then(result => { window.factoryResult = result; document.getElementById("factory-result").textContent = JSON.stringify(result); }).catch(error => { window.factoryError = error.message; document.getElementById("factory-result").textContent = error.stack; });'
  ].join("\n"));
  await build({
    entryPoints: [join(directory, "factory-browser.cjs")], outfile: join(directory, "factory-browser.js"),
    absWorkingDir: directory,
    bundle: true, platform: "browser", format: "iife",
    define: { "process.env.NODE_ENV": '"development"', __VUE_OPTIONS_API__: "true", __VUE_PROD_DEVTOOLS__: "false", __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false" }
  });
  writeFileSync(join(directory, "factory.html"), '<!doctype html><html><body><pre id="factory-result">Running fresh packed factory checks…</pre><script src="factory-browser.js"></script></body></html>');
  if (consumer.name === "vue-3") {
    writeFileSync(join(directory, "factory-showcase.cjs"), readFileSync(join(root, "test/consumers/factory-showcase.cjs")));
    await build({
      entryPoints: [join(directory, "factory-showcase.cjs")], outfile: join(directory, "factory-showcase.js"),
      absWorkingDir: directory,
      bundle: true, platform: "browser", format: "iife",
      define: { "process.env.NODE_ENV": '"development"', __VUE_OPTIONS_API__: "true", __VUE_PROD_DEVTOOLS__: "false", __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false" }
    });
    writeFileSync(join(directory, "factory-showcase.html"), renderDemoPage(readFileSync(join(root, "demo/factory.html"), "utf8"), consumer, "factory"));
    execFileSync(process.execPath, ["--test", join(root, "demo/verify-server.mjs")], {
      cwd: root, stdio: "inherit", timeout: 30000,
      env: { ...process.env, VUETABLE_FACTORY_CONSUMER: directory }
    });
  }
  if (consumer.name === "vue-2.6" && process.env.VUETABLE_WEBPACK_ROOT) {
    const { createRequire } = await import("node:module");
    const applicationRequire = createRequire(join(resolve(process.env.VUETABLE_WEBPACK_ROOT), "package.json"));
    const webpack = applicationRequire("webpack");
    if (addonArchive) execFileSync(process.execPath, [join(root, "test/consumers/dnd-webpack.cjs"), root, directory, resolve(process.env.VUETABLE_WEBPACK_ROOT)], {
      cwd: directory, stdio: "inherit", timeout: 60000
    });
    const transformedDnd = addonArchive && await transform(readFileSync(join(directory, "dnd-browser.cjs"), "utf8"), {
      target: "es2015", format: "cjs"
    });
    if (transformedDnd) writeFileSync(join(directory, "webpack-dnd-entry.cjs"), transformedDnd.code);
    for (const [entry, filename] of [["./browser.cjs", "webpack-browser.js"], ...(addonArchive ? [["./webpack-dnd-entry.cjs", "webpack-dnd.js"]] : [])]) {
      await new Promise((resolveBuild, rejectBuild) => webpack({
        mode: "production",
        context: directory,
        entry,
        output: { path: directory, filename },
        optimization: { minimize: false },
        resolve: { alias: entry === "./webpack-dnd-entry.cjs" ? {
          "vuetable-next/structure.css$": join(directory, "node_modules/vuetable-next/style.css")
        } : {} },
        module: {
          rules: [{ test: /\.css$/, use: [applicationRequire.resolve("vue-style-loader"), applicationRequire.resolve("css-loader")] }]
        },
        plugins: [new webpack.DefinePlugin({ "process.env.NODE_ENV": '"production"' })]
      }, (error, stats) => {
        if (error || stats.hasErrors()) rejectBuild(error || new Error(stats.toString({ all: false, errors: true })));
        else resolveBuild();
      }));
      console.log(`PASS Vue 2.6 / webpack 4 ${filename}`);
    }
  }
  writeFileSync(join(directory, "index.html"), renderDemoPage(showcase, consumer, "overview"));
  execFileSync(process.execPath, [join(root, "test/consumers/accessibility-bundle.cjs"), root, directory], {
    cwd: directory, stdio: "inherit", timeout: 30000
  });
  consumers.push({ name: consumer.name, version: consumer.version, directory, rootFixture });
  console.log(`PASS ${consumer.name}: ${directory}`);
}

if (manifestPath) {
  const packedPackage = JSON.parse(readFileSync(join(consumers[0].directory, "node_modules/vuetable-next/package.json"), "utf8"));
  writeFileSync(resolve(manifestPath), JSON.stringify({ schemaVersion: 1, packageVersion: packedPackage.version, consumers }, null, 2));
}
