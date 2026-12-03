import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));

for (const declaration of [
  "reactivity.d.ts", "components/useVuetableField.d.ts", "components/useVuetableFieldCheckbox.d.ts",
  "components/useVuetablePagination.d.ts", "components/useVuetablePaginationInfo.d.ts", "helpers/toValue.d.ts"
]) {
  const source = await readFile(new URL(`../dist/portable/${declaration}`, import.meta.url), "utf8");
  assert.doesNotMatch(source, /from\s*["'](?:vue|vue-demi|@vue\/composition-api)["']|DefineComponent/,
    `${declaration} must not pull framework-specific declarations into the portable entry`);
  for (const [, specifier] of source.matchAll(/from\s*["'](\.[^"']+)["']/g)) {
    assert.ok(specifier.endsWith(".js"), `${declaration} needs a NodeNext-compatible import: ${specifier}`);
  }
}

for (const entry of [".", "./vue2", "./vue3", "./vue2/table", "./vue3/table", "./themes/tailwind"]) {
  assert.ok(packageJson.exports[entry], `Missing ${entry} export`);
  for (const condition of ["types", "import", "require"]) {
    const target = packageJson.exports[entry][condition];
    assert.equal(typeof target, "string", `${entry} needs ${condition}`);
    await access(new URL(`../${target}`, import.meta.url));
  }
}

for (const field of ["main", "module", "types"]) {
  await access(new URL(`../${packageJson[field]}`, import.meta.url));
}

await access(new URL(`../${packageJson.exports["./style.css"]}`, import.meta.url));
for (const entry of ["./structure.css", "./themes/semantic.css"]) {
  await access(new URL(`../${packageJson.exports[entry]}`, import.meta.url));
}
const aggregateCss = (await readFile(new URL("../style.css", import.meta.url), "utf8")).replace(/\s+/g, "");
for (const sheet of ["structure.css", "semantic.css"]) {
  const canonicalCss = (await readFile(new URL(`../src/styles/${sheet}`, import.meta.url), "utf8")).replace(/\s+/g, "");
  const firstSelector = canonicalCss.slice(0, canonicalCss.indexOf("{"));
  assert.ok(firstSelector, `${sheet} must contain a CSS rule`);
  assert.equal(aggregateCss.split(firstSelector).length, canonicalCss.split(firstSelector).length,
    `${sheet} must not be duplicated in the legacy aggregate`);
}
for (const physicalEntry of ["style.css", "vue2.js", "vue3.js"]) {
  await access(new URL(`../${physicalEntry}`, import.meta.url));
  assert.ok(packageJson.files.includes(physicalEntry));
}
const selector = await readFile(new URL("../dist/selector.cjs", import.meta.url), "utf8");
assert.match(selector, /require\(["']vue-demi["']\)\.isVue2/);
assert.match(selector, /require\(["']\.\/vue2\.cjs["']\)/);
assert.match(selector, /require\(["']\.\/vue3\.cjs["']\)/);

async function graph (filename, seen = new Set()) {
  if (seen.has(filename)) return "";
  seen.add(filename);
  const source = await readFile(new URL(filename), "utf8");
  assert.doesNotMatch(source, /sourceMappingURL=/, `${filename} must not reference unpublished maps`);
  let result = source;
  for (const [, specifier] of source.matchAll(/(?:from\s*|import\s*\(|require\s*\()\s*["'](\.[^"']+)["']/g)) {
    result += await graph(new URL(specifier, filename).href, seen);
  }
  return result;
}

for (const target of ["vue2", "vue3"]) {
  const bundle = await readFile(new URL(`../dist/${target}.cjs`, import.meta.url), "utf8");
  const commonjs = await graph(new URL(`../dist/${target}.cjs`, import.meta.url).href);
  assert.match(commonjs, /\.then\s*\(\s*\(\s*\)\s*=>\s*[\s\S]*?require\s*\(\s*["']axios["']\s*\)/, `${target} must defer the CommonJS Axios singleton`);
  assert.doesNotMatch(commonjs, /import\(["']axios["']\)/, `${target} CommonJS must not select Axios's separate ESM singleton`);
  const esm = await graph(new URL(`../dist/${target}.js`, import.meta.url).href);
  assert.match(esm, /import\(["']axios["']\)/, `${target} must preserve dynamic Axios imports`);
  assert.doesNotMatch(esm, /from\s*["']axios["']/, `${target} must not eagerly import Axios`);
  const lean = await graph(new URL(`../dist/${target}-table.js`, import.meta.url).href);
  assert.doesNotMatch(lean, /VuetablePaginationMixin|VuetableFieldMixin|promise-polyfill/,
    `${target} component entry must not include legacy installers, pagination or global polyfills`);
  assert.match(bundle, /VuetableFieldMixin/);
  assert.match(bundle, /VuetablePaginationMixin/);
  for (const name of ["VuetableColumn", "useVuetableField", "useVuetableFieldCheckbox", "useVuetablePagination", "useVuetablePaginationInfo", "createVuetable"]) {
    assert.ok(bundle.includes(name), `${target} must export ${name}`);
  }
}

for (const format of ["js", "cjs"]) {
  const preset = await readFile(new URL(`../dist/themes/tailwind.${format}`, import.meta.url), "utf8");
  assert.doesNotMatch(preset, /(?:import|require)\s*\(|from\s*["']|sourceMappingURL=/,
    "Tailwind presets must be isolated class maps");
}

const browser = await build({
  entryPoints: [fileURLToPath(new URL("../dist/vue3-table.js", import.meta.url))],
  bundle: true, splitting: true, format: "esm", platform: "browser", write: false,
  outdir: "package-check", metafile: true, external: ["vue", "vue-demi", "@vue/composition-api"]
});
const initial = Object.values(browser.metafile.outputs).find(output => output.entryPoint?.endsWith("dist/vue3-table.js"));
assert.ok(initial, "Missing browser table entry");
assert.ok(!Object.keys(initial.inputs).some(input => input.includes("node_modules/axios/")), "Axios must not enter the initial browser chunk");
assert.ok(Object.values(browser.metafile.outputs).some(output => Object.keys(output.inputs).some(input => input.includes("node_modules/axios/"))),
  "Axios must remain available in an async browser chunk");

const packed = spawnSync("npm", ["pack", "--dry-run", "--ignore-scripts", "--json"], {
  cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8"
});
assert.equal(packed.status, 0, packed.stderr);
const [archive] = JSON.parse(packed.stdout);
assert.ok(archive.files.every(file => !file.path.endsWith(".map")), "Published archives must not contain source maps");
assert.ok(archive.files.some(file => file.path === "dist/vue3-table.js"));
console.log(`Package entries, shared graphs, deferred Axios and map-free archive passed (${archive.size} bytes packed, ${archive.unpackedSize} unpacked).`);
