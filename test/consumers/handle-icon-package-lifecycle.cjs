const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { join, resolve } = require("node:path");

async function verifyHandleIconPackageLifecycle (toolingRoot, consumerDirectory, packageDirectory = join(consumerDirectory, "node_modules/vuetable-dnd")) {
  const tooling = createRequire(join(toolingRoot, "package.json"));
  const consumer = createRequire(join(consumerDirectory, "package.json"));
  const version = consumer("vue/package.json").version;
  if (!version.startsWith("3.")) return;
  const { build } = tooling("esbuild");
  const { JSDOM } = tooling("jsdom");
  for (const optionsApi of [true, false]) {
    const result = await build({
      stdin: {
        contents: `import { Vuetable } from ${JSON.stringify(join(consumerDirectory, "node_modules/vuetable-next/dist/vue3-table.js"))};
import { useColumnDrag } from ${JSON.stringify(join(packageDirectory, "dist/private/dnd-column.vue3.js"))};
import { createApp, h, nextTick, onUnmounted, ref, watchEffect } from "vue";
export async function verify (throwingHandler, stage, removal) {
  const state = ref(0);
  const styles = ref({ columnDragIcon: null });
  const table = ref(null);
  let effects = 0;
  let unmounted = 0;
  let handled = 0;
  let columns;
  const failure = new Error("ST4-ICON-02 confirmed icon mount failure");
  styles.value.columnDragIcon = {
    render: () => h("svg"),
    setup () {
      watchEffect(() => { state.value; effects++; });
      onUnmounted(() => { unmounted++; });
      if (stage === "setup") throw failure;
      return () => { throw failure; };
    }
  };
  const app = createApp({
    setup () {
      columns = useColumnDrag(table);
      return () => h(Vuetable, { ref: table, apiMode: false, unstyled: true, fields: ["name", "id"], data: [{ id: 1, name: "Ada" }], css: styles.value });
    }
  });
  if (throwingHandler) app.config.errorHandler = error => { handled++; throw error; };
  const host = document.createElement("div");
  document.body.appendChild(host);
  const settle = async () => { await nextTick(); await new Promise(resolve => setTimeout(resolve, 25)); await nextTick(); };
  app.mount(host);
  await settle();
  const before = { effects, unmounted, handled, handles: host.querySelectorAll(".vuetable-column-drag-handle").length, error: columns.error.value === failure };
  if (removal === "replacement") {
    styles.value.columnDragIcon = "recovered-icon";
    await settle();
  }
  const replaced = removal !== "replacement" || host.querySelectorAll(".vuetable-column-drag-handle i.recovered-icon").length === 2 && columns.error.value === null;
  app.unmount();
  await nextTick();
  state.value++;
  await nextTick();
  host.remove();
  return { before, after: { effects, unmounted, handled }, replaced };
}`,
        resolveDir: consumerDirectory, sourcefile: "handle-icon-package-lifecycle-entry.js"
      },
      absWorkingDir: consumerDirectory, bundle: true, write: false, metafile: true,
      platform: "browser", format: "iife", globalName: "handleIconPackageLifecycle", target: "es2020",
      alias: { vue: join(consumerDirectory, "node_modules/vue/dist/vue.runtime.esm-bundler.js") },
      define: { "process.env.NODE_ENV": '"development"', __VUE_OPTIONS_API__: String(optionsApi), __VUE_PROD_DEVTOOLS__: "false", __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false" }
    });
    assert.deepEqual(result.warnings, [], "ST4-ICON-02: package consumer bundles without warnings");
    assert.ok(Object.keys(result.metafile.inputs).some(filename => filename.includes("@vue/runtime-core/")), "ST4-ICON-02: real Vue runtime must be included, not externalized");
    assert.ok(!Object.values(result.metafile.outputs).some(output => output.imports.some(imported => imported.external && /vue/.test(imported.path))), "ST4-ICON-02: no external Vue runtime imports");
    const dom = new JSDOM("<!doctype html><html><body></body></html>", { runScripts: "outside-only", pretendToBeVisual: true });
    try {
      dom.window.eval(result.outputFiles[0].text);
      for (const throwingHandler of [false, true]) {
        for (const stage of ["render", "setup"]) {
          for (const removal of ["unmount", "replacement"]) {
            const label = `ST4-ICON-02 Vue ${version}/options-api=${optionsApi}/${stage}/${removal}/throwing-handler=${throwingHandler}`;
            const actual = JSON.parse(JSON.stringify(await dom.window.handleIconPackageLifecycle.verify(throwingHandler, stage, removal)));
            assert.deepEqual(actual.before, { effects: 2, unmounted: 2, handled: 0, handles: 2, error: true }, `${label}: failed icons release their scopes before parent removal`);
            assert.deepEqual(actual.after, { effects: 2, unmounted: 2, handled: 0 }, `${label}: parent removal and ref mutation do not leak effects or repeat hooks`);
            assert.equal(actual.replaced, true, `${label}: replacement recovers both handles and controller error`);
          }
        }
      }
    } finally {
      dom.window.close();
    }
    console.log(`PASS ST4-ICON-02: Vue-included package consumer ${version}, Options API ${optionsApi}, setup/render failures, replacement/unmount, default/throwing handlers`);
  }
}

if (require.main === module) {
  const [toolingRoot, consumerDirectory = toolingRoot, packageDirectory] = process.argv.slice(2).map(argument => resolve(argument));
  verifyHandleIconPackageLifecycle(toolingRoot, consumerDirectory, packageDirectory).catch(error => { console.error(error); process.exitCode = 1; });
}

module.exports = { verifyHandleIconPackageLifecycle };
