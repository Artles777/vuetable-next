import { spawnSync } from "node:child_process";
import process from "node:process";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { fileURLToPath } from "node:url";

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
await copyFile(new URL("../types/public.d.ts", import.meta.url), new URL("../dist/public.d.ts", import.meta.url));
await copyFile(new URL("../types/table.d.ts", import.meta.url), new URL("../dist/table.d.ts", import.meta.url));
await mkdir(new URL("../dist/portable/components/", import.meta.url), { recursive: true });
await mkdir(new URL("../dist/portable/helpers/", import.meta.url), { recursive: true });
await copyFile(new URL("../types/reactivity.d.ts", import.meta.url), new URL("../dist/portable/reactivity.d.ts", import.meta.url));
for (const declaration of [
  "components/useVuetableField.d.ts", "components/useVuetableFieldCheckbox.d.ts",
  "components/useVuetablePagination.d.ts", "components/useVuetablePaginationInfo.d.ts",
  "helpers/toValue.d.ts"
]) {
  const source = await readFile(new URL(`../dist/types/${declaration}`, import.meta.url), "utf8");
  const portable = source.replace(/from (["'])vue-demi\1/g, 'from "../reactivity.js"')
    .replace(/from (["'])(\.{1,2}\/[^"']+)\1/g, (_match, quote, specifier) => {
      const target = specifier.endsWith(".js") ? specifier : `${specifier.replace(/\.ts$/, "")}.js`;
      return `from ${quote}${target}${quote}`;
    });
  await writeFile(new URL(`../dist/portable/${declaration}`, import.meta.url), portable);
}
await writeFile(new URL("../dist/selector.cjs", import.meta.url),
  'module.exports = Object.assign({}, require("vue-demi").isVue2 ? require("./vue2.cjs") : require("./vue3.cjs"));\n');

const exports = [
  "Vuetable", "VuetableColumn", "VuetableFieldMixin", "VuetableFieldCheckboxMixin",
  "VuetablePaginationInfoMixin", "VuetablePaginationMixin", "VuetableColGutter",
  "VuetableFieldCheckbox", "VuetableFieldHandle", "VuetableFieldSequence",
  "VuetablePagination", "VuetablePaginationDropdown", "VuetablePaginationInfo",
  "VuetableRowHeader", "install", "useVuetableField", "useVuetableFieldCheckbox",
  "useVuetablePagination", "useVuetablePaginationInfo", "createVuetable"
];
await writeFile(new URL("../dist/index.js", import.meta.url), [
  'import selected from "./selector.cjs";',
  ...exports.map(name => `export const ${name} = selected.${name};`),
  "export default selected.default;",
  ""
].join("\n"));
