import assert from "node:assert/strict";
import { readFile, readdir, access } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { build } from "esbuild";
import { verifyPackageArchive } from "./package-archive.mjs";
import { compactDeclaration } from "./compact-declarations.mjs";
import { declarationExports, deduplicateDeclaration, expandDeclaration } from "./deduplicate-declarations.mjs";
import { verifyCoreArtifacts, verifyRuntimeIsolation } from "./runtime-isolation.mjs";
import { verifySharedPureModules } from "./shared-pure-modules.mjs";

const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
for (const field of ["dependencies", "devDependencies", "peerDependencies", "peerDependenciesMeta", "optionalDependencies"]) {
  assert.doesNotMatch(JSON.stringify(packageJson[field] || {}), /sortablejs|vuetable-dnd/i,
    "Core must not depend on Sortable or the addon: " + field);
}
assert.deepEqual(Object.keys(packageJson.exports), [
  ".", "./vue2", "./vue3", "./vue2/table", "./vue3/table", "./themes/tailwind",
  "./structure.css", "./themes/semantic.css", "./style.css", "./package.json"
], "Core public exports must remain unchanged except for removing DnD");
assert.doesNotMatch(JSON.stringify(packageJson.typesVersions), /dnd|sortable/i);

for (const declaration of [
  "reactivity.d.ts", "components/useVuetableField.d.ts", "components/useVuetableFieldCheckbox.d.ts",
  "components/useVuetableFilter.d.ts",
  "components/useVuetablePagination.d.ts", "components/useVuetablePaginationInfo.d.ts", "helpers/toValue.d.ts"
]) {
  const source = await readFile(new URL(`../dist/portable/${declaration}`, import.meta.url), "utf8");
  assert.doesNotMatch(source, /from\s*["'](?:vue|vue-demi|@vue\/composition-api)["']|DefineComponent/,
    `${declaration} must not pull framework-specific declarations into the portable entry`);
  for (const [, specifier] of source.matchAll(/from\s*["'](\.[^"']+)["']/g)) {
    assert.ok(specifier.endsWith(".js"), `${declaration} needs a NodeNext-compatible import: ${specifier}`);
  }
}

const filterDeclaration = await readFile(new URL("../dist/portable/components/useVuetableFilter.d.ts", import.meta.url), "utf8");
assert.match(filterDeclaration, /from\s*["']\.\.\/\.\.\/types\/components\/VuetablePublicTypes\.js["']/,
  "The portable filter helper must resolve the published public types");
assert.doesNotMatch(filterDeclaration, /vuetableFilterBindings/,
  "The portable filter helper must not expose its private adapter");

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
const viteCommonjs = [
  "vue2.cjs", "vue2-table.cjs", "vue3.cjs", "vue3-table.cjs",
  ...(await readdir(new URL("../dist/chunks/", import.meta.url), { recursive: true }))
    .filter(filename => filename.endsWith(".cjs")).map(filename => `chunks/${filename}`)
];
for (const filename of viteCommonjs) {
  const source = await readFile(new URL(`../dist/${filename}`, import.meta.url), "utf8");
  assert.match(source, /^\s*(["'])use strict\1;/, `${filename} must preserve CommonJS strict mode`);
}
console.log(`Vite CommonJS strict mode passed (${viteCommonjs.length} entries and chunks).`);
async function graph (filename, seen = new Set()) {
  if (seen.has(filename)) return "";
  seen.add(filename);
  const source = await readFile(new URL(filename), "utf8");
  assert.doesNotMatch(source, /sourceMappingURL=/, `${filename} must not reference unpublished maps`);
  let result = source;
  for (const [, specifier] of source.matchAll(/(?:from\s*|import\s*(?:\(\s*)?|require\s*\()\s*["'](\.[^"']+)["']/g)) {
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
  for (const entry of [target, `${target}-table`]) {
    for (const format of ["js", "cjs"]) {
      const ordinary = await graph(new URL(`../dist/${entry}.${format}`, import.meta.url).href);
      assert.doesNotMatch(ordinary, /sortablejs|useRowDrag|useColumnDrag|VuetableDraggable/,
        `${entry}.${format} must not reach DnD or Sortable`);
    }
  }
  assert.doesNotMatch(lean, /VuetablePaginationMixin|VuetableFieldMixin|\bVuetableFilterMixin\b|\buseVuetableFilter\b|promise-polyfill/,
    `${target} component entry must not include legacy installers, pagination, filter helpers or global polyfills`);
  assert.match(bundle, /VuetableFieldMixin/);
  for (const name of ["VuetableFilterMixin", "useVuetableFilter"]) {
    assert.match(bundle, new RegExp(`\\b${name}\\b`), `${target} must export ${name}`);
  }
  assert.match(bundle, /VuetablePaginationMixin/);
  for (const name of ["VuetableColumn", "useVuetableField", "useVuetableFieldCheckbox", "useVuetablePagination", "useVuetablePaginationInfo", "createVuetable"]) {
    assert.ok(bundle.includes(name), `${target} must export ${name}`);
  }
}

for (const entry of ["index.js", "selector.cjs"]) {
  const ordinary = await graph(new URL(`../dist/${entry}`, import.meta.url).href);
  assert.doesNotMatch(ordinary, /sortablejs|useRowDrag|useColumnDrag|VuetableDraggable/, `${entry} must remain DnD-free`);
}

for (const format of ["js", "cjs"]) {
  const preset = await readFile(new URL(`../dist/themes/tailwind.${format}`, import.meta.url), "utf8");
  assert.doesNotMatch(preset, /(?:import|require)\s*\(|from\s*["']|sourceMappingURL=/,
    "Tailwind presets must be isolated class maps");
}

const privateControllers = verifyRuntimeIsolation(fileURLToPath(new URL("..", import.meta.url)));
console.log(`Per-runtime native handle ownership passed (${privateControllers.length} private owners, no cross-runtime imports).`);
const sharedHelpers = await verifySharedPureModules(fileURLToPath(new URL("..", import.meta.url)));
console.log(`Runtime-neutral helper ownership passed (${sharedHelpers.length} independent shared outputs).`);

let compactDeclarations = 0;
const vuetableDeclaration = fileURLToPath(new URL("../dist/types/components/Vuetable.vue.d.ts", import.meta.url));
const authoredReactivity = fileURLToPath(new URL("../dist/portable/reactivity.d.ts", import.meta.url));
assert.equal(await readFile(authoredReactivity, "utf8"), await readFile(new URL("../types/reactivity.d.ts", import.meta.url), "utf8"),
  "The authored portable reactivity declaration must be published verbatim");
for (const directory of ["types", "portable"]) {
  for (const entry of await readdir(new URL(`../dist/${directory}/`, import.meta.url), { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".d.ts")) continue;
    const filename = resolve(entry.parentPath ?? entry.path, entry.name);
    if (filename === authoredReactivity) continue;
    const source = await readFile(filename, "utf8");
    assert.equal(compactDeclaration(source, filename), source, `${filename} must be emitted without layout-only whitespace`);
    const expanded = expandDeclaration(source, filename);
    if (filename === vuetableDeclaration) {
      assert.equal(compactDeclaration(expanded, filename), expanded, `${filename} must expand to a compact declaration`);
      assert.equal(deduplicateDeclaration(expanded, filename), source, `${filename} must be the reproducible alias form of its expansion`);
      assert.deepEqual(declarationExports(source, filename), ["Field", "default"], `${filename} must keep its exports`);
      assert.deepEqual(declarationExports(expanded, filename), ["Field", "default"], `${filename} must keep its exports`);
      console.log(`Vuetable declaration aliases expand exactly (${Buffer.byteLength(expanded)} B -> ${Buffer.byteLength(source)} B).`);
    } else {
      assert.equal(expanded, source, `${filename} must not contain declaration aliases`);
    }
    compactDeclarations += 1;
  }
}
assert.ok(compactDeclarations > 0, "Missing generated declarations");
console.log(`Generated declarations are compact and parse cleanly (${compactDeclarations} files).`);

assert.deepEqual(packageJson.browser, {
  "./dist/private/axios-loader.cjs": "./dist/private/axios-loader.browser.cjs"
}, "Only the private CommonJS loader may have a browser replacement");
for (const filename of ["axios-loader.js", "axios-loader.cjs", "axios-loader.browser.cjs", "axios-bridge.cjs"]) {
  await access(new URL(`../dist/private/${filename}`, import.meta.url));
}
for (const entry of ["index.js", "vue2-table.js", "vue3-table.js"]) {
  const browser = await build({
    entryPoints: [fileURLToPath(new URL(`../dist/${entry}`, import.meta.url))],
    bundle: true, splitting: true, format: "esm", platform: "browser", write: false,
    outdir: "package-check", metafile: true, external: ["vue", "vue-demi", "@vue/composition-api"]
  });
  const outputs = new Map(Object.entries(browser.metafile.outputs).map(([path, output]) => [resolve(path), output]));
  const initial = [...outputs].find(([, output]) => output.entryPoint?.endsWith(`dist/${entry}`));
  assert.ok(initial, `Missing browser ${entry} entry`);
  const visited = new Set();
  const visit = path => {
    if (visited.has(path)) return;
    visited.add(path);
    const output = outputs.get(path);
    assert.ok(output, `Missing initial chunk ${path}`);
    assert.ok(!Object.keys(output.inputs).some(input => input.includes("node_modules/axios/")), `${entry}: Axios must not enter the initial browser graph`);
    for (const imported of output.imports) {
      if (!imported.external && imported.kind !== "dynamic-import") visit(resolve(imported.path));
    }
  };
  visit(initial[0]);
  assert.ok(Object.values(browser.metafile.outputs).some(output => Object.keys(output.inputs).some(input => input.includes("node_modules/axios/"))),
    "Axios must remain available in an async browser chunk");
}

const packed = spawnSync("npm", ["pack", "--dry-run", "--ignore-scripts", "--json"], {
  cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8"
});
assert.equal(packed.status, 0, packed.stderr);
const [archive] = JSON.parse(packed.stdout);
assert.ok(archive.files.every(file => !/(?:^|\/)(?:website|\.vitepress|\.generated|\.github|node_modules)(?:\/|$)/.test(file.path)),
  "Published archives must not contain the documentation website, deployment files or installed tooling");
assert.ok(archive.files.some(file => file.path === "CHANGELOG.md"), "Published archives must include CHANGELOG.md");
for (const dependencies of [packageJson.dependencies, packageJson.optionalDependencies, packageJson.peerDependencies]) {
  assert.ok(!dependencies?.vitepress, "Installing the library must not install VitePress");
}
const reachableDeclarations = verifyPackageArchive(fileURLToPath(new URL("..", import.meta.url)), packageJson,
  archive.files.map(file => file.path));
console.log(`Packed declaration closure passed (${reachableDeclarations.size} reachable declarations).`);
assert.ok(archive.files.every(file => !file.path.endsWith(".map")), "Published archives must not contain source maps");
for (const filename of sharedHelpers) {
  assert.ok(archive.files.some(file => file.path === filename), `Published archives must include ${filename}`);
}
assert.ok(archive.files.some(file => file.path === "dist/vue3-table.js"));
verifyCoreArtifacts(fileURLToPath(new URL("..", import.meta.url)), archive.files.map(file => file.path));
console.log(`Package entries, shared graphs, deferred Axios and map-free archive passed (${archive.size} bytes packed, ${archive.unpackedSize} unpacked).`);
