const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { createRequire } = require("node:module");
const { join, resolve } = require("node:path");

async function verifyHandleIconGraph (toolingRoot, consumerDirectory, packageDirectory) {
  const { build } = createRequire(join(toolingRoot, "package.json"))("esbuild");
  const marker = "__VUETABLE_UNUSED_VUE_EXPORT_ST4_ICON_01__";
  let probed = false;
  const imports = packageDirectory
    ? `export { Vuetable } from ${JSON.stringify(join(consumerDirectory, "node_modules/vuetable-next/dist/vue3-table.js"))};\nexport { useColumnDrag } from ${JSON.stringify(join(packageDirectory, "dist/private/dnd-column.vue3.js"))};`
    : `export { useColumnDrag } from ${JSON.stringify(join(process.env.VUETABLE_DND_ROOT || resolve(toolingRoot, "../vuetable-next-dnd"), "src/dnd/useColumnDrag.ts"))};`;
  const result = await build({
    stdin: { contents: imports, resolveDir: consumerDirectory, sourcefile: "handle-icon-graph-entry.js" },
    absWorkingDir: consumerDirectory, bundle: true, write: false, metafile: true,
    platform: "browser", format: "esm", target: "es2020", external: ["sortablejs"],
    define: { "process.env.NODE_ENV": '"production"', __VUE_OPTIONS_API__: "true", __VUE_PROD_DEVTOOLS__: "false", __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false" },
    plugins: [{
      name: "unused-vue-export-probe",
      setup (builder) {
        builder.onLoad({ filter: /[/\\]vue[/\\]dist[/\\]vue\.runtime\.esm-bundler\.js$/ }, args => {
          probed = true;
          return { contents: `${readFileSync(args.path, "utf8")}\nexport function unusedVuetableGraphProbe () { throw new Error(${JSON.stringify(marker)}); }`, loader: "js" };
        });
      }
    }]
  });
  assert.ok(probed, "ST4-ICON-01: the consumer must include the real Vue runtime, not externalize it");
  assert.ok(Object.entries(result.metafile.inputs).some(([filename]) => filename.includes("@vue/runtime-dom/")), "ST4-ICON-01: Vue runtime-dom must be in the bundled graph");
  assert.ok(!result.outputFiles.some(output => output.text.includes(marker)), "ST4-ICON-01: an unused Vue export survives tree-shaking (escaped Vue namespace)");
  console.log("PASS ST4-ICON-01: Vue-included column consumer drops the unused Vue export probe");
}

if (require.main === module) {
  const [toolingRoot, consumerDirectory = toolingRoot, packageDirectory] = process.argv.slice(2).map(argument => resolve(argument));
  verifyHandleIconGraph(toolingRoot, consumerDirectory, packageDirectory).catch(error => { console.error(error); process.exitCode = 1; });
}

module.exports = { verifyHandleIconGraph };
