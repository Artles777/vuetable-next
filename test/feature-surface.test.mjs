import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { features, surfaceFiles, verifyFeatureSurface } from "../scripts/verify-feature-surface.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const fixtures = [];
after(() => { for (const directory of fixtures) rmSync(directory, { recursive: true, force: true }); });

function fixture (mutate) {
  const directory = mkdtempSync(join(tmpdir(), "vuetable-feature-surface-"));
  fixtures.push(directory);
  for (const file of surfaceFiles(root)) {
    mkdirSync(dirname(join(directory, file)), { recursive: true });
    cpSync(join(root, file), join(directory, file));
  }
  mutate?.(directory);
  return verifyFeatureSurface({ root: directory });
}

function rewrite (directory, file, from, to) {
  const path = join(directory, file);
  const source = readFileSync(path, "utf8");
  assert.ok(source.includes(from), `${file} must contain ${from}`);
  writeFileSync(path, source.split(from).join(to));
}

function remove (directory, file) {
  rmSync(join(directory, file));
}

test("the repository passes the feature-surface gate", () => {
  assert.deepEqual(verifyFeatureSurface({ root }), []);
  assert.deepEqual(fixture(), []);
  assert.deepEqual(features.map(feature => feature.id), ["detail-row-mode", "local-sort", "rendering-context", "accessibility", "filtering"]);
});

test("every manifest feature covers runtime, types, tests, docs, site, examples, demo and changelog layers", () => {
  const required = ["runtime prop", "public types", "type contract", "unit tests", "packed consumer", "guide (EN)", "guide (RU)",
    "website example (EN)", "website example (RU)", "StackBlitz Vue 2", "StackBlitz Vue 3", "local demo fixture", "changelog (EN)", "changelog (RU)"];
  for (const feature of features) {
    if (feature.id === "rendering-context") continue;
    assert.ok(feature.examples?.length, `${feature.id}: no website example`);
    const layers = feature.checks.map(check => check.layer);
    for (const layer of required) assert.ok(layers.includes(layer), `${feature.id}: missing ${layer}`);
  }
  const rendering = features.find(feature => feature.id === "rendering-context");
  assert.ok(rendering?.examples?.length, "rendering-context: no website example");
  const renderingLayers = rendering?.checks.map(check => check.layer) ?? [];
  for (const layer of ["runtime formatter context", "runtime cell class callback", "runtime sort slot", "public types", "unit tests", "guide (EN)", "guide (RU)", "StackBlitz Vue 2", "StackBlitz Vue 3", "changelog (EN)", "changelog (RU)"]) {
    assert.ok(renderingLayers.includes(layer), `rendering-context: missing ${layer}`);
  }
});

for (const [name, mutate, expected] of [
  ["a missing filtering guide", directory => remove(directory, "docs/filtering.md"),
    [/filtering: missing guide \(EN\)/]],
  ["missing filtering consumer wiring", directory => rewrite(directory, "scripts/verify-consumers.mjs", '["filters-state.cjs", root]', '["filters-skip.cjs", root]'),
    [/filtering: packed consumer wiring/]],
  ["missing filter-row addon verification", directory => rewrite(directory, "scripts/verify-consumers.mjs", '"test/consumers/filters-dnd-state.cjs"', '"test/consumers/filters-skip.cjs"'),
    [/filtering: packed consumer wiring/]],
  ["a missing filtering overview bundle", directory => rewrite(directory, "scripts/verify-consumers.mjs", 'require("./filters-browser.cjs")', 'require("./filters-skip.cjs")'),
    [/filtering: packed consumer wiring/]],
  ["missing repeated filter parameter documentation", directory => rewrite(directory, "website/translations/ru/docs/filtering.md", "URLSearchParams", "SearchParams"),
    [/filtering: guide \(RU\)/]],
  ["a missing addon version requirement", directory => rewrite(directory, "docs/drag-and-drop.md", "`vuetable-dnd` 1.0.2", "`vuetable-dnd`"),
    [/filtering: drag-and-drop guide \(EN\)/]],
  ["removed filter labels in a guide", directory => rewrite(directory, "docs/filtering.md", "`unavailable`: the text", "`unavailable` and `unavailableValue`: the text"),
    [/filtering: stale statement in docs\/filtering\.md: "unavailableValue"/]],
  ["removed filter CSS keys in a translation", directory => rewrite(directory, "website/translations/ru/docs/filtering.md", "`filterCellClass`", "`filterCellClass`, `filterControlClass`"),
    [/filtering: stale statement in website\/translations\/ru\/docs\/filtering\.md: "filterControlClass"/]],
  ["a missing filtering embed", directory => rewrite(directory, "scripts/export-docs-demos.mjs", 'filtering: "#filters-section",', ""),
    [/catalog filtering: missing docs embed selector/, /filtering: docs embed/]],
  ["a missing filtering sidebar entry", directory => rewrite(directory, "website/.vitepress/config.mts", "{ text: '13 · Column filters', link: '/demos/filtering' },", ""),
    [/catalog filtering: missing sidebar link/]],
  ["missing compiled-browser accessibility verification", directory => rewrite(directory, "scripts/verify-consumers.mjs", '"test/consumers/accessibility-bundle.cjs"', '"test/consumers/accessibility-skip.cjs"'),
    [/accessibility: packed consumer wiring/]],
  ["missing canonical class precedence", directory => rewrite(directory, "src/components/Vuetable.vue", "field.cellClass !== undefined ? field.cellClass : field.dataClass", "field.dataClass"),
    [/rendering-context: runtime cell class callback/]],
  ["missing recursive class types", directory => rewrite(directory, "src/components/VuetablePublicTypes.ts", "readonly VuetableClassValue[]", "string[]"),
    [/rendering-context: public types/]],
  ["missing lean formatter type exports", directory => rewrite(directory, "types/table.d.ts", "VuetableFormatter", "RemovedFormatter"),
    [/rendering-context: published type exports in types\/table\.d\.ts/]],
  ["missing sortIndex runtime scope", directory => rewrite(directory, "src/components/VuetableRowHeader.vue", "sortIndex: index", "sortPriority: index"),
    [/accessibility: runtime sort accessibility/]],
  ["missing accessibility translations", directory => remove(directory, "website/translations/ru/docs/accessibility.md"),
    [/accessibility: missing guide \(RU\)/]],
  ["missing accessible selection examples", directory => rewrite(directory, "scripts/stackblitz/examples/vue2/selection/App.vue", ":aria-labels=", ":labels="),
    [/accessibility: StackBlitz Vue 2/]],
  ["missing strict formatter documentation", directory => rewrite(directory, "docs/typescript.md", "VuetableFormatter<Campaign, number>", "VuetableFormatter<Campaign>"),
    [/rendering-context: typed values guide \(EN\)/]],
  ["missing accessibility browser fixture wiring", directory => rewrite(directory, "scripts/verify-consumers.mjs", '"accessibility-browser.cjs"', '"accessibility-skip.cjs"'),
    [/accessibility: packed consumer wiring/]],
  ["accessibility changelog in the wrong release", directory => rewrite(directory, "CHANGELOG.md", "## [1.5.0]", "## [1.6.0]"),
    [/accessibility: changelog \(EN\).*release 1\.5\.0/]],
  ["a missing runtime prop", directory => rewrite(directory, "src/components/Vuetable.vue", "localSort: { type: Boolean", "localSorting: { type: Boolean"),
    [/local-sort: runtime prop in src\/components\/Vuetable\.vue lacks "localSort: \{ type: Boolean"/, /VuetableProps\.localSort has no runtime prop/]],
  ["a missing public type", directory => rewrite(directory, "src/components/VuetablePublicTypes.ts", 'detailRowMode?: "multiple" | "accordion";\n', ""),
    [/detail-row-mode: public types in src\/components\/VuetablePublicTypes\.ts/]],
  ["missing Russian docs", directory => rewrite(directory, "website/translations/ru/docs/table-basics.md", "(#accordion-detail-rows)", "(#detail-rows-and-custom-cells)"),
    [/detail-row-mode: guide \(RU\) in website\/translations\/ru\/docs\/table-basics\.md/]],
  ["a missing catalog registration", directory => rewrite(directory, "website/.vitepress/theme/example-catalog.mjs", "  { slug: 'details',", "  // { slug: 'details',"),
    [/detail-row-mode: example "details" is not registered/, /local-sort: example "details" is not registered/]],
  ["a missing sidebar link", directory => rewrite(directory, "website/.vitepress/config.mts", "link: '/demos/details'", "link: '/demos/detail'"),
    [/catalog details: missing sidebar link/, /detail-row-mode: navigation/]],
  ["a missing Russian sidebar label", directory => rewrite(directory, "website/.vitepress/config.mts", "'09 · Detail rows': '09 · Строки деталей', ", ""),
    [/catalog details: missing Russian sidebar label/]],
  ["a missing StackBlitz runtime", directory => remove(directory, "scripts/stackblitz/examples/vue2/details/App.vue"),
    [/missing StackBlitz Vue 2 file scripts\/stackblitz\/examples\/vue2\/details\/App\.vue/, /catalog details: missing StackBlitz vue2 App\.vue/]],
  ["a missing StackBlitz auxiliary file", directory => remove(directory, "scripts/stackblitz/examples/vue2/details/OrderDetail.vue"),
    [/detail-row-mode: missing StackBlitz Vue 2 OrderDetail\.vue file/, /local-sort: missing StackBlitz Vue 2 OrderDetail\.vue file/]],
  ["a missing English homepage feature mention", directory => rewrite(directory, "website/pages/index.md", "automatic sorting", "sorting"),
    [/detail-row-mode: homepage \(EN\)/, /local-sort: homepage \(EN\)/]],
  ["a missing Russian homepage feature mention", directory => rewrite(directory, "website/pages/ru/index.md", "строки деталей в режиме аккордеона", "строки деталей"),
    [/detail-row-mode: homepage \(RU\)/, /local-sort: homepage \(RU\)/]],
  ["a missing Russian example page", directory => remove(directory, "website/pages/ru/examples/details.md"),
    [/missing website example \(RU\) file/, /catalog details: missing page website\/pages\/ru\/examples\/details\.md/]],
  ["a missing example index link", directory => rewrite(directory, "website/pages/ru/demos/index.md", "](/ru/demos/details)", "](/ru/demos/themes)"),
    [/catalog details: missing link in website\/pages\/ru\/demos\/index\.md/]],
  ["a missing docs embed", directory => rewrite(directory, "scripts/export-docs-demos.mjs", 'details: "#details-section",', ""),
    [/catalog details: missing docs embed selector/]],
  ["missing demo verification", directory => rewrite(directory, "scripts/verify-consumers.mjs", '"details-state.cjs"', '"details-skip.cjs"'),
    [/detail-row-mode: packed consumer wiring in scripts\/verify-consumers\.mjs/]],
  ["changelog drift into an older release", directory => {
    rewrite(directory, "CHANGELOG.md", "## [1.4.0]", "## [1.3.0]");
  }, [/local-sort: changelog \(EN\) in CHANGELOG\.md lacks "`local-sort`" in release 1\.4\.0/]],
  ["a missing Russian changelog entry", directory => rewrite(directory, "website/translations/ru/CHANGELOG.md", "`local-sort`", "`local sort`"),
    [/local-sort: changelog \(RU\)/]],
  ["a stale documentation statement", directory => rewrite(directory, "README.md", "add `local-sort` to\nlet the table sort a copy of `data` (the original array is never mutated), or own\nsorting and pagination in the application through `data-manager`.",
    "your\napplication owns sorting and pagination, for example through `data-manager`;"),
  [/local-sort: stale statement in README\.md/]]
]) {
  test(`the gate reports ${name}`, () => {
    const failures = fixture(mutate);
    assert.ok(failures.length > 0, name);
    for (const pattern of expected) assert.ok(failures.some(failure => pattern.test(failure)), `${name}: ${pattern}\n${failures.join("\n")}`);
  });
}

test("broad mentions elsewhere do not satisfy a missing layer", () => {
  const failures = fixture(directory => rewrite(directory, "website/pages/ru/examples/details.md", 'detail-row-mode="accordion"', "detail-row-mode"));
  assert.ok(failures.some(failure => /detail-row-mode: website example \(RU\)/.test(failure)), failures.join("\n"));
});
