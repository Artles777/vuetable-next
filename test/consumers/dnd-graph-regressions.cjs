const assert = require("node:assert/strict");
const { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync, realpathSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join, resolve } = require("node:path");
const { test } = require("node:test");
const { retainedSources, verifyGraph } = require("./dnd-graph.cjs");

const toolingRoot = resolve(__dirname, "../..");

function fixture (context) {
  const directory = mkdtempSync(join(tmpdir(), "dnd-graph-regression-"));
  const packageDirectory = join(directory, "node_modules/vuetable-dnd");
  const unavailableCheckout = join(directory, "empty-checkout");
  mkdirSync(unavailableCheckout);
  const previousRoot = process.env.VUETABLE_DND_ROOT;
  process.env.VUETABLE_DND_ROOT = unavailableCheckout;
  context.after(() => {
    if (previousRoot === undefined) delete process.env.VUETABLE_DND_ROOT;
    else process.env.VUETABLE_DND_ROOT = previousRoot;
    rmSync(directory, { recursive: true, force: true });
  });
  const write = (filename, contents) => {
    const target = join(packageDirectory, filename);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, contents);
    return target;
  };
  write("package.json", JSON.stringify({ sideEffects: false }));
  write("dist/dnd.js", 'export { useRowDrag } from "./private/dnd-row.js"; export { useColumnDrag } from "./private/dnd-column.js"; export { wrapper } from "./private/dnd-wrapper.js";');
  write("dnd.js", 'export * from "./dist/dnd.js";');
  write("dist/private/dnd-wrapper.js", 'export const wrapper = "wrapper";');
  write("../sortablejs/package.json", JSON.stringify({ main: "index.js" }));
  write("../sortablejs/index.js", 'export default function Sortable () { return "engine"; }');
  for (const runtime of ["vue2", "vue3"]) {
    write(`dist/${runtime}-dnd.js`, `export { useRowDrag } from "./private/dnd-row.${runtime}.js"; export { useColumnDrag } from "./private/dnd-column.${runtime}.js";`);
    for (const [kind, symbol] of [["row", "useRowDrag"], ["column", "useColumnDrag"]]) {
      write(`dist/private/dnd-${kind}.${runtime}.js`, `export function ${symbol} () { return import("sortablejs"); }`);
    }
  }
  for (const [kind, symbol] of [["row", "useRowDrag"], ["column", "useColumnDrag"]]) {
    write(`dist/private/dnd-${kind}.js`, `export { ${symbol} } from "./dnd-${kind}.vue2.js";`);
  }
  const verify = (options = {}) => verifyGraph({ toolingRoot, consumerDirectory: directory, packageDirectory, runtime: "vue2", symbol: "useRowDrag", entryKind: "root", ...options });
  return { directory, packageDirectory, unavailableCheckout, write, verify };
}

test("map-free published layout retains each controller without a source checkout", async context => {
  const { verify } = fixture(context);
  for (const runtime of ["vue2", "vue3"]) {
    for (const symbol of ["useRowDrag", "useColumnDrag"]) {
      for (const entryKind of ["root", "runtime", "physical"]) await verify({ runtime, symbol, entryKind });
    }
  }
});

test("map-free CommonJS runtime artifacts also prove controller retention", async context => {
  const { write, verify } = fixture(context);
  write("dist/private/dnd-row.vue2.cjs", 'exports.useRowDrag = function () { return import("sortablejs"); };');
  write("dist/private/dnd-row.js", 'import row from "./dnd-row.vue2.cjs"; export const useRowDrag = row.useRowDrag;');
  await verify();
});

test("a public shim or selector without its concrete controller fails", async context => {
  const { write, verify } = fixture(context);
  write("dist/private/dnd-row-selector.cjs", 'exports.useRowDrag = function () { return "stub"; };');
  write("dist/private/dnd-row.js", 'import row from "./dnd-row-selector.cjs"; export const useRowDrag = row.useRowDrag;');
  await assert.rejects(verify(), /must retain its controller/);
});

for (const [name, filename, contents] of [
  ["opposite controller", "dist/private/dnd-column.vue2.js", 'export const retained = "column"; export function useColumnDrag () {}'],
  ["row controller in a column consumer", "dist/private/dnd-row.vue2.js", 'export const retained = globalThis.__dndGraphRow; export function useRowDrag () {}'],
  ["wrapper", "dist/private/dnd-wrapper.vue2.js", 'export const retained = "wrapper";'],
  ["wrapper shim", "dist/private/dnd-wrapper.js", 'export const retained = "wrapper"; export const wrapper = retained;'],
  ["column preview", "dist/private/shared/columnPreview.js", 'export const retained = "preview";'],
  ["table entry", "dist/vue2-table.js", 'export const retained = "table";'],
  ["table chunk", "dist/chunks/vue2/createVuetable-hash.js", 'export const retained = "table";'],
  ["pagination chunk", "dist/chunks/vue2/VuetablePagination-hash.js", 'export const retained = "pagination";'],
  ["Axios", "../axios/index.js", 'export const retained = "axios";'],
  ["aggregate", "dist/vue2-dnd.js", 'export const retained = "aggregate";']
]) {
  test(`map-free graph rejects retained ${name} but allows it when tree-shaken`, async context => {
    const { write, verify } = fixture(context);
    const symbol = name === "row controller in a column consumer" ? "useColumnDrag" : "useRowDrag";
    const kind = symbol === "useRowDrag" ? "row" : "column";
    const imported = write(filename, contents);
    const dependency = JSON.stringify(imported);
    write(`dist/private/dnd-${kind}.vue2.js`, `import { retained } from ${dependency}; export function ${symbol} () { return retained; }`);
    await assert.rejects(verify({ symbol }), /retains wrapper\/table\/aggregate\/opposite-controller/);
    write(`dist/private/dnd-${kind}.vue2.js`, `import { retained } from ${dependency}; export function ${symbol} () { return "controller"; }`);
    const result = await verify({ symbol });
    assert.ok(!result.inputs.some(input => resolve(input) === realpathSync(imported)));
  });
}

test("runtime graph still rejects eager or omitted Sortable", async context => {
  const { write, verify } = fixture(context);
  write("dist/private/dnd-row.vue2.js", 'import Sortable from "sortablejs"; export function useRowDrag () { return Sortable; }');
  await assert.rejects(verify({ entryKind: "runtime" }), /eagerly loads Sortable/);
  write("dist/private/dnd-row.vue2.js", 'export function useRowDrag () { return "no engine"; }');
  await assert.rejects(verify({ entryKind: "runtime" }), /loses the optional engine/);
});

test("retainedSources resolves alias paths for installed and fallback maps", context => {
  const { directory, packageDirectory, unavailableCheckout, write } = fixture(context);
  const filename = write("dist/private/dnd-row.vue2.js", 'export const useRowDrag = () => "row";');
  const alias = join(directory, "package-alias");
  symlinkSync(packageDirectory, alias, "dir");
  const metadata = JSON.stringify({ sources: ["../../src/dnd/useRowDrag.ts"], sourceRoot: "" });
  const fallback = join(unavailableCheckout, "dist/private/dnd-row.vue2.js.map");
  mkdirSync(dirname(fallback), { recursive: true });
  writeFileSync(fallback, metadata);
  const inputs = [realpathSync(filename)];
  assert.ok(retainedSources(inputs, alias, toolingRoot).includes(resolve(fallback, "..", "../../src/dnd/useRowDrag.ts")));
  writeFileSync(`${filename}.map`, metadata);
  const sources = retainedSources(inputs, alias, toolingRoot);
  assert.ok(sources.includes(realpathSync(filename)));
  assert.ok(sources.includes(resolve(realpathSync(filename), "..", "../../src/dnd/useRowDrag.ts")));
});

test("source-map evidence remains subject to exclusions", async context => {
  const { write, verify } = fixture(context);
  write("dist/private/dnd-row.vue2.js.map", JSON.stringify({ sources: ["../../src/dnd/useColumnDrag.ts"] }));
  await assert.rejects(verify(), /retains wrapper\/table\/aggregate\/opposite-controller/);
});
