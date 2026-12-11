import { context } from "esbuild-wasm";
import { createRequire } from "node:module";
import { sfcPlugin } from "./sfc-plugin.mjs";

const require = createRequire(import.meta.url);
const vueVersion = require("vue").version;
require("vue-demi/scripts/utils.js").switchVersion(vueVersion.startsWith("2.7.") ? 2.7 : vueVersion.startsWith("2.") ? 2 : 3, "vue");
require("vue-demi").install();

const builder = await context({
  entryPoints: { example: "main.js" },
  plugins: [sfcPlugin(vueVersion)],
  alias: {
    vue: require.resolve("vue"),
    "vue-demi": require.resolve("vue-demi"),
    ...(vueVersion.startsWith("2.") ? { "@vue/composition-api": require.resolve(vueVersion.startsWith("2.7.") ? "vue" : "@vue/composition-api") } : {})
  },
  outdir: ".build",
  bundle: true,
  platform: "browser",
  format: "iife",
  define: {
    "process.env.NODE_ENV": '"development"',
    __VUE_OPTIONS_API__: "true",
    __VUE_PROD_DEVTOOLS__: "false",
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false"
  },
  logLevel: "info"
});
try {
  await builder.rebuild();
  if (process.argv.includes("--watch")) {
    await builder.watch();
    await import("./server.mjs");
  } else {
    await builder.dispose();
  }
} catch (error) {
  await builder.dispose();
  throw error;
}
