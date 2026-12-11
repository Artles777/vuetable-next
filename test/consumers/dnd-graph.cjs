const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { existsSync, readFileSync } = require("node:fs");
const { dirname, join, relative, resolve } = require("node:path");

function retainedSources (inputs, packageDirectory, toolingRoot) {
  return [...new Set(inputs.flatMap(input => {
    const filename = resolve(input);
    if (!filename.startsWith(`${packageDirectory}/dist/`)) return [filename];
    const map = [`${filename}.map`, join(process.env.VUETABLE_DND_ROOT || resolve(toolingRoot, "../vuetable-next-dnd"), `${relative(packageDirectory, filename)}.map`)].find(existsSync);
    if (!map) return [filename];
    const metadata = JSON.parse(readFileSync(map, "utf8"));
    return [filename, ...metadata.sources.map(source => resolve(dirname(map), metadata.sourceRoot || "", source))];
  }))];
}

async function verifyGraph ({ toolingRoot, consumerDirectory, packageDirectory, runtime, symbol, entryKind }) {
  packageDirectory = resolve(packageDirectory);
  const { build } = createRequire(join(toolingRoot, "package.json"))("esbuild");
  const entry = join(packageDirectory, entryKind === "physical" ? "dnd.js" : `dist/${entryKind === "root" ? "dnd" : `${runtime}-dnd`}.js`);
  const result = await build({
    stdin: { contents: `export { ${symbol} } from ${JSON.stringify(entry)};`, resolveDir: consumerDirectory, sourcefile: "entry.js" },
    outdir: join(consumerDirectory, "dnd-graph-check"), bundle: true, minify: true, splitting: true,
    write: false, platform: "browser", format: "esm", target: "es2020", metafile: true,
    external: ["vue", "@vue/composition-api"], define: { "process.env.NODE_ENV": '"production"' }
  });
  const outputs = new Map(Object.entries(result.metafile.outputs).map(([filename, metadata]) => [resolve(filename), metadata]));
  const initial = new Set();
  const visit = filename => {
    if (initial.has(filename)) return;
    initial.add(filename);
    for (const imported of outputs.get(filename)?.imports || []) {
      if (!imported.external && imported.kind !== "dynamic-import") visit(resolve(imported.path));
    }
  };
  const entryOutput = [...outputs].find(([, metadata]) => metadata.entryPoint?.endsWith("entry.js"));
  assert.ok(entryOutput, "Missing DnD graph entry output");
  visit(entryOutput[0]);
  const reachable = new Set();
  const visitAll = filename => {
    if (reachable.has(filename)) return;
    reachable.add(filename);
    for (const imported of outputs.get(filename)?.imports || []) {
      if (!imported.external) visitAll(resolve(imported.path));
    }
  };
  visitAll(entryOutput[0]);
  const retained = entries => [...new Set(entries.flatMap(metadata => Object.entries(metadata.inputs)
    .filter(([, contribution]) => contribution.bytesInOutput > 0).map(([filename]) => filename)))];
  const inputs = retained([...reachable].map(filename => outputs.get(filename)));
  const sources = retainedSources(inputs, packageDirectory, toolingRoot);
  const label = `${runtime}/${entryKind}/${symbol}`;
  const forbidden = /(?:\/VuetableDraggable\.vue|\/components\/Vuetable\.vue|\/VuetablePagination[^/]*\.vue|\/axios\/|\/dist\/(?:vue[23]-dnd|dnd-selector)\.(?:js|cjs)$)/;
  const opposite = symbol === "useRowDrag" ? /\/(?:useColumnDrag|columnPreview)\.ts$/ : /\/useRowDrag\.ts$/;
  const unexpected = sources.filter(source => forbidden.test(source) || opposite.test(source));
  assert.deepEqual(unexpected, [], `${label} retains wrapper/table/aggregate/opposite-controller sources`);
  assert.ok(sources.some(source => source.endsWith(`/src/dnd/${symbol}.ts`)), `${label} must retain its controller`);
  if (entryKind === "runtime") {
    const initialInputs = retained([...initial].map(filename => outputs.get(filename)));
    assert.ok(!initialInputs.some(input => input.includes("node_modules/sortablejs/")), `${label} eagerly loads Sortable`);
    assert.ok(inputs.some(input => input.includes("node_modules/sortablejs/")), `${label} loses the optional engine`);
  }
  console.log(`PASS DnD graph ${label}`);
  return { inputs, sources };
}

module.exports = { retainedSources, verifyGraph };

if (require.main === module) {
  const [toolingRoot, consumerDirectory, explicitPackageDirectory, selectedRuntime, selectedSymbol, selectedEntry] = process.argv.slice(2);
  const packageDirectory = explicitPackageDirectory || join(consumerDirectory, "node_modules/vuetable-dnd");
  const version = JSON.parse(readFileSync(join(consumerDirectory, "node_modules/vue/package.json"), "utf8")).version;
  const runtime = version.startsWith("2.") ? "vue2" : "vue3";
  (async () => {
    for (const target of selectedRuntime ? [selectedRuntime] : explicitPackageDirectory ? ["vue2", "vue3"] : [runtime]) {
      for (const symbol of selectedSymbol ? [selectedSymbol] : ["useRowDrag", "useColumnDrag"]) {
        for (const entryKind of selectedEntry ? [selectedEntry] : ["root", "runtime", "physical"]) {
          await verifyGraph({ toolingRoot, consumerDirectory, packageDirectory, runtime: target, symbol, entryKind });
        }
      }
    }
  })().catch(error => { console.error(error); process.exitCode = 1; });
}
