import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";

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

for (const entry of [".", "./vue2", "./vue3"]) {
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
for (const physicalEntry of ["style.css", "vue2.js", "vue3.js"]) {
  await access(new URL(`../${physicalEntry}`, import.meta.url));
  assert.ok(packageJson.files.includes(physicalEntry));
}
const selector = await readFile(new URL("../dist/selector.cjs", import.meta.url), "utf8");
assert.match(selector, /require\(["']vue-demi["']\)\.isVue2/);
assert.match(selector, /require\(["']\.\/vue2\.cjs["']\)/);
assert.match(selector, /require\(["']\.\/vue3\.cjs["']\)/);

for (const target of ["vue2", "vue3"]) {
  const bundle = await readFile(new URL(`../dist/${target}.cjs`, import.meta.url), "utf8");
  assert.match(bundle, /require\(["']axios["']\)/, `${target} must externalize Axios`);
  assert.match(bundle, /VuetableFieldMixin/);
  assert.match(bundle, /VuetablePaginationMixin/);
  for (const name of ["VuetableColumn", "useVuetableField", "useVuetableFieldCheckbox", "useVuetablePagination", "useVuetablePaginationInfo", "createVuetable"]) {
    assert.ok(bundle.includes(name), `${target} must export ${name}`);
  }
}

console.log("Package entry points, automatic selector, CSS and external Axios checks passed.");
