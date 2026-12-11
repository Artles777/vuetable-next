const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { retainedSources } = require("./dnd-graph.cjs");

async function verify () {
  const [toolingRoot, directory, webpackRoot] = process.argv.slice(2);
  const application = createRequire(join(webpackRoot, "package.json"));
  const webpack = application("webpack");
  assert.match(webpack.version, /^4\./, "This fixture must use the existing webpack 4 toolchain");
  const packageDirectory = join(directory, "node_modules/vuetable-dnd");
  for (const [kind, symbol] of [["row", "useRowDrag"], ["column", "useColumnDrag"]]) {
    const entry = `webpack-dnd-${kind}.js`;
    writeFileSync(join(directory, entry), `import { ${symbol} } from "vuetable-dnd";\nwindow.packedDnd = ${symbol};\n`);
    const stats = await new Promise((resolveBuild, rejectBuild) => webpack({
      mode: "production", context: directory, entry: `./${entry}`,
      output: { path: directory, filename: `webpack-dnd-${kind}-bundle.js` },
      optimization: { minimize: false },
      plugins: [new webpack.DefinePlugin({ "process.env.NODE_ENV": '"production"' })]
    }, (error, stats) => {
      if (error || stats.hasErrors()) rejectBuild(error || new Error(stats.toString({ all: false, errors: true })));
      else resolveBuild(stats);
    }));
    const modules = [];
    const visit = (module, active = false) => {
      active ||= module.chunks?.length > 0;
      if (active && module.identifier?.startsWith(`${packageDirectory}/`)) modules.push(module.identifier);
      for (const child of module.modules || []) visit(child, active);
    };
    stats.toJson({ all: false, modules: true, nestedModules: true }).modules.forEach(module => visit(module));
    const sources = retainedSources(modules, packageDirectory, toolingRoot);
    const opposite = kind === "row" ? /\/(?:useColumnDrag|columnPreview)\.ts$/ : /\/useRowDrag\.ts$/;
    assert.ok(sources.some(source => source.endsWith(`/src/dnd/${symbol}.ts`)), "The named import must retain its controller");
    assert.deepEqual(sources.filter(source => /\/VuetableDraggable\.vue|\/components\/Vuetable\.vue|\/dist\/(?:vue[23]-dnd|dnd-selector)\.(?:js|cjs)$/.test(source) || opposite.test(source)), [],
      `webpack 4 ${kind} named import retains unrelated DnD modules`);
    const output = readFileSync(join(directory, `webpack-dnd-${kind}-bundle.js`), "utf8");
    assert.doesNotMatch(output, /VuetableDraggable|vuetable-pagination/);
    const tooling = createRequire(join(toolingRoot, "package.json"));
    const dom = new (tooling("jsdom").JSDOM)("<!doctype html><html><body></body></html>", { runScripts: "outside-only" });
    try {
      dom.window.eval(output);
      assert.equal(typeof dom.window.packedDnd, "function");
    } finally {
      dom.window.close();
    }
    console.log(`PASS webpack 4 named ${symbol} through the unchanged physical DnD shim`);
  }
}

verify().catch(error => { console.error(error); process.exitCode = 1; });
