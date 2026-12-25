import { spawnSync } from "node:child_process";
import process from "node:process";
import { copyFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { compactDeclaration } from "./compact-declarations.mjs";
import { deduplicateDeclaration } from "./deduplicate-declarations.mjs";
import { relocatePublicDeclaration } from "./relocate-public-declaration.mjs";
import { buildSharedPureModules } from "./shared-pure-modules.mjs";

const styles = new Set();
for (const target of ["vue3", "vue2"]) {
  const result = spawnSync(process.execPath, ["node_modules/vite/bin/vite.js", "build"], {
    stdio: "inherit",
    env: { ...process.env, VUETABLE_TARGET: target }
  });
  if (result.status !== 0) process.exit(result.status || 1);
  try {
    styles.add(await readFile(new URL("../dist/style.css", import.meta.url), "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

await buildSharedPureModules(fileURLToPath(new URL("..", import.meta.url)));

await mkdir(new URL("../dist/private/", import.meta.url), { recursive: true });
for (const [filename, source] of [
  ["axios-loader.js", 'export default function loadAxios () { return import("axios").then(module => module.default); }\n'],
  ["axios-loader.cjs", 'module.exports = function loadAxios () { return Promise.resolve().then(() => require("axios")); };\n'],
  ["axios-loader.browser.cjs", 'module.exports = function loadAxios () { return import("./axios-bridge.cjs").then(module => { const axios = module.default; return axios.default || axios; }); };\n'],
  ["axios-bridge.cjs", 'module.exports = require("axios");\n']
]) {
  await writeFile(new URL(`../dist/private/${filename}`, import.meta.url), source);
}

await mkdir(new URL("../dist/themes/", import.meta.url), { recursive: true });
for (const [source, destination] of [["structure.css", "structure.css"], ["semantic.css", "themes/semantic.css"]]) {
  const css = await readFile(new URL(`../src/styles/${source}`, import.meta.url), "utf8");
  styles.add(css);
  await writeFile(new URL(`../dist/${destination}`, import.meta.url), css);
}
for (const format of ["esm", "cjs"]) {
  await build({
    entryPoints: [fileURLToPath(new URL("../src/themes/tailwind.ts", import.meta.url))],
    outfile: fileURLToPath(new URL(`../dist/themes/tailwind.${format === "esm" ? "js" : "cjs"}`, import.meta.url)),
    bundle: true,
    packages: "external",
    format,
    target: "es2015",
    sourcemap: "external"
  });
}
await writeFile(new URL("../dist/style.css", import.meta.url), [...styles].join("\n"));
await copyFile(new URL("../dist/style.css", import.meta.url), new URL("../style.css", import.meta.url));
const generatedTypes = fileURLToPath(new URL("../dist/types/", import.meta.url));
for (const entry of await readdir(generatedTypes, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith(".d.ts")) continue;
  const filename = join(entry.parentPath ?? entry.path, entry.name);
  await writeFile(filename, compactDeclaration(await readFile(filename, "utf8"), filename));
}
const vuetableDeclaration = join(generatedTypes, "components/Vuetable.vue.d.ts");
await writeFile(vuetableDeclaration, deduplicateDeclaration(await readFile(vuetableDeclaration, "utf8"), vuetableDeclaration));
await writeFile(new URL("../dist/public.d.ts", import.meta.url),
  relocatePublicDeclaration(await readFile(new URL("../types/public.d.ts", import.meta.url), "utf8")));
await copyFile(new URL("../types/table.d.ts", import.meta.url), new URL("../dist/table.d.ts", import.meta.url));
await mkdir(new URL("../dist/portable/components/", import.meta.url), { recursive: true });
await mkdir(new URL("../dist/portable/helpers/", import.meta.url), { recursive: true });
await copyFile(new URL("../types/reactivity.d.ts", import.meta.url), new URL("../dist/portable/reactivity.d.ts", import.meta.url));
for (const declaration of [
  "components/useVuetableField.d.ts", "components/useVuetableFieldCheckbox.d.ts",
  "components/useVuetableFilter.d.ts",
  "components/useVuetablePagination.d.ts", "components/useVuetablePaginationInfo.d.ts",
  "helpers/toValue.d.ts"
]) {
  const source = await readFile(new URL(`../dist/types/${declaration}`, import.meta.url), "utf8");
  const portable = source.replace(/from (["'])vue-demi\1/g, 'from "../reactivity.js"')
    .replace(/from (["'])\.\/VuetablePublicTypes(?:\.[jt]s)?\1/g, 'from "../../types/components/VuetablePublicTypes.js"')
    .replace(/from (["'])(\.{1,2}\/[^"']+)\1/g, (_match, quote, specifier) => {
      const target = specifier.endsWith(".js") ? specifier : `${specifier.replace(/\.ts$/, "")}.js`;
      return `from ${quote}${target}${quote}`;
    });
  await writeFile(new URL(`../dist/portable/${declaration}`, import.meta.url), portable);
}
await writeFile(new URL("../dist/selector.cjs", import.meta.url),
  'module.exports = Object.assign({}, require("vue-demi").isVue2 ? require("./vue2.cjs") : require("./vue3.cjs"));\n');
const exports = [
  "Vuetable", "VuetableColumn", "VuetableCheckbox", "VuetableFieldMixin", "VuetableFieldCheckboxMixin",
  "VuetableFilterMixin", "VuetablePaginationInfoMixin", "VuetablePaginationMixin", "VuetableColGutter",
  "VuetableFieldCheckbox", "VuetableFieldHandle", "VuetableFieldSequence",
  "VuetablePagination", "VuetablePaginationDropdown", "VuetablePaginationInfo",
  "VuetableRowHeader", "install", "useVuetableField", "useVuetableFieldCheckbox", "useVuetableFilter",
  "useVuetablePagination", "useVuetablePaginationInfo", "createVuetable"
];
await writeFile(new URL("../dist/index.js", import.meta.url), [
  'import selected from "./selector.cjs";',
  ...exports.map(name => `export const ${name} = selected.${name};`),
  "export default selected.default;",
  ""
].join("\n"));
