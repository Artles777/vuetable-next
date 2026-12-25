import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const sidebarNumber = /\{ text: '(\d{2}) · ([^']+)', link: '\/demos\/([a-z-]+)' \}/g;

function both (layer, english, russian, patterns) {
  return [
    { layer: `${layer} (EN)`, file: english, patterns },
    { layer: `${layer} (RU)`, file: russian, patterns }
  ];
}

function stackblitz (slug, patterns) {
  return [
    { layer: "StackBlitz Vue 2", file: `scripts/stackblitz/examples/vue2/${slug}/App.vue`, patterns },
    { layer: "StackBlitz Vue 3", file: `scripts/stackblitz/examples/vue3/${slug}/App.vue`, patterns }
  ];
}

function stackblitzFiles (slug, file, patterns) {
  return [
    { layer: `StackBlitz Vue 2 ${file}`, file: `scripts/stackblitz/examples/vue2/${slug}/${file}`, patterns },
    { layer: `StackBlitz Vue 3 ${file}`, file: `scripts/stackblitz/examples/vue3/${slug}/${file}`, patterns }
  ];
}

export const features = [
  {
    id: "detail-row-mode",
    examples: ["details"],
    checks: [
      { layer: "runtime prop", file: "src/components/Vuetable.vue", patterns: ['detailRowMode: { type: String', 'default: "multiple"', 'props.detailRowMode === "accordion"'] },
      { layer: "public types", file: "src/components/VuetablePublicTypes.ts", patterns: ['detailRowMode?: "multiple" | "accordion";'] },
      { layer: "type contract", file: "scripts/verify-public-types.mjs", patterns: ['detailRowMode: "accordion"', "invalidNativeFactoryDetailRowMode"] },
      { layer: "unit tests", file: "test/Vuetable.AccordionDetails.test.ts", patterns: ['detailRowMode: "accordion"'] },
      { layer: "packed consumer", file: "test/consumers/details-state.cjs", patterns: ["accordion keeps one detail"] },
      { layer: "packed consumer wiring", file: "scripts/verify-consumers.mjs", patterns: ['"details-state.cjs"'] },
      ...both("guide", "docs/table-basics.md", "website/translations/ru/docs/table-basics.md", ['detail-row-mode="accordion"', "(#accordion-detail-rows)"]),
      ...both("documentation map", "docs/README.md", "website/translations/ru/docs/README.md", ["table-basics.md#accordion-detail-rows"]),
      ...both("package README", "README.md", "website/translations/ru/README.md", ['detail-row-mode="accordion"']),
      ...both("website example", "website/pages/examples/details.md", "website/pages/ru/examples/details.md", ['detail-row-mode="accordion"', '<ExamplePlayground example="details" />']),
      { layer: "homepage (EN)", file: "website/pages/index.md", patterns: ["automatic sorting", "accordion detail rows"] },
      { layer: "homepage (RU)", file: "website/pages/ru/index.md", patterns: ["автоматической сортировкой", "строки деталей в режиме аккордеона"] },
      ...both("example index", "website/pages/demos/index.md", "website/pages/ru/demos/index.md", ["/demos/details)"]),
      { layer: "navigation", file: "website/.vitepress/config.mts", patterns: ["link: '/demos/details'", "· Detail rows': '"] },
      ...stackblitz("details", [":detail-row-mode=", "toggleDetailRow"]),
      ...stackblitzFiles("details", "OrderDetail.vue", ["rowData", "order-detail"]),
      { layer: "local demo", file: "demo/showcase.html", patterns: ['id="details-section"', 'id="details-mode"'] },
      { layer: "local demo fixture", file: "test/consumers/details-browser.cjs", patterns: ['detailRowMode: state.accordion ? "accordion" : "multiple"'] },
      ...both("demo guide", "demo/README.md", "website/translations/ru/demo/README.md", ["#detail-rows-playground", 'detail-row-mode="accordion"']),
      ...both("changelog", "CHANGELOG.md", "website/translations/ru/CHANGELOG.md", ['`detail-row-mode="accordion"`']).map(check => ({ ...check, release: "1.4.0" }))
    ]
  },
  {
    id: "local-sort",
    examples: ["sorting", "details"],
    checks: [
      { layer: "runtime prop", file: "src/components/Vuetable.vue", patterns: ["localSort: { type: Boolean", "sortLocalRows(", "applyData(data, generation, true)"] },
      { layer: "runtime helper", file: "src/components/useVuetableLocalSort.ts", patterns: ["export function sortLocalRows"] },
      { layer: "public types", file: "src/components/VuetablePublicTypes.ts", patterns: ["localSort?: boolean;"] },
      { layer: "type contract", file: "scripts/verify-public-types.mjs", patterns: ["localSort: true", "invalidNativeComponentLocalSort"] },
      { layer: "unit tests", file: "test/Vuetable.LocalSort.test.ts", patterns: ["localSort: true", "without mutating the input array"] },
      { layer: "packed consumer", file: "test/consumers/details-state.cjs", patterns: ["source records are never mutated"] },
      { layer: "packed consumer", file: "test/consumers/docs-browser-state.cjs", patterns: ["local-sort must not mutate the source array"] },
      ...both("guide", "docs/table-basics.md", "website/translations/ru/docs/table-basics.md", ["local-sort sort-reset", "(#automatic-local-sorting)"]),
      ...both("data guide", "docs/data-and-requests.md", "website/translations/ru/docs/data-and-requests.md", ["(#local-sorting-and-data-managers)", "local-sort"]),
      ...both("TypeScript guide", "docs/typescript.md", "website/translations/ru/docs/typescript.md", ["localSort: true"]),
      ...both("documentation map", "docs/README.md", "website/translations/ru/docs/README.md", ["table-basics.md#automatic-local-sorting"]),
      ...both("package README", "README.md", "website/translations/ru/README.md", ["`local-sort`"]),
      ...both("website example", "website/pages/examples/sorting.md", "website/pages/ru/examples/sorting.md", ["local-sort sort-reset", "#automatic-local-sorting"]),
      { layer: "homepage (EN)", file: "website/pages/index.md", patterns: ["automatic sorting", "accordion detail rows"] },
      { layer: "homepage (RU)", file: "website/pages/ru/index.md", patterns: ["автоматической сортировкой", "строки деталей в режиме аккордеона"] },
      ...both("website example", "website/pages/examples/details.md", "website/pages/ru/examples/details.md", ["local-sort"]),
      ...stackblitz("sorting", ["<Vuetable local-sort ", ':data="rows"']),
      ...stackblitz("details", ["local-sort"]),
      ...stackblitzFiles("details", "OrderDetail.vue", ["rowData", "order-detail"]),
      { layer: "docs embed", file: "test/consumers/docs-browser.cjs", patterns: ["localSort: true"] },
      { layer: "local demo fixture", file: "test/consumers/details-browser.cjs", patterns: ["localSort: true"] },
      ...both("demo guide", "demo/README.md", "website/translations/ru/demo/README.md", ["`local-sort`"]),
      ...both("changelog", "CHANGELOG.md", "website/translations/ru/CHANGELOG.md", ["`local-sort`"]).map(check => ({ ...check, release: "1.4.0" }))
    ],
    forbidden: [
      { file: "docs/table-basics.md", pattern: "Local arrays are not automatically sorted or paginated simply by enabling a\nheader." },
      { file: "website/translations/ru/docs/table-basics.md", pattern: "сортировку данных и разбиение на страницы. Этими операциями управляет приложение, обычно через `data-manager`." },
      { file: "README.md", pattern: "application owns sorting and pagination, for example through `data-manager`;" },
      { file: "website/pages/examples/sorting.md", pattern: "The embedded demo supplies a `dataManager`" }
    ]
  },
  {
    id: "rendering-context",
    examples: ["sorting"],
    checks: [
      { layer: "runtime formatter context", file: "src/components/Vuetable.vue", patterns: ["field.formatter(getObjectValue(item, field.name), app?.proxy, item, field)"] },
      { layer: "runtime cell class callback", file: "src/components/Vuetable.vue", patterns: ["resolveFieldClass", "field.cellClass !== undefined ? field.cellClass : field.dataClass", "typeof field.name === \"string\" ? getObjectValue(row, field.name) : null", "cellClass(value, row, rowIndex, field)"] },
      { layer: "declarative cell class callback", file: "src/components/useVuetableColumns.ts", patterns: ["typeof cellClass === \"function\"", "commonClass"] },
      { layer: "runtime sort slot", file: "src/components/VuetableRowHeader.vue", patterns: ["getSortIconSlot", "sort-icon-${String(field.name)}", "sortIconScope"] },
      { layer: "public types", file: "src/components/VuetablePublicTypes.ts", patterns: ["VuetableCellClass<Row = any, Value = any>", "readonly VuetableClassValue[]", "false | null | undefined", "VuetableSortIconScope", "row: Row, field: VuetableField<Row, Value>", "export type VuetableFormatter<Row = any, Value = any>"] },
      ...["src/index.ts", "src/table.ts", "types/public.d.ts", "types/table.d.ts"].map(file => ({ layer: "published type exports", file, patterns: ["VuetableFormatter", "VuetableCellClass", "VuetableSortIconScope", "VuetableAriaLabels"] })),
      { layer: "column props", file: "src/components/VuetableColumn.ts", patterns: ["cellClass?: VuetableCellClass", "PropType<VuetableCellClass>"] },
      { layer: "unit tests", file: "test/Vuetable.FieldsDefinition.test.ts", patterns: ["passes the row and field to formatter callbacks", "resolves conditional cell classes for each row"] },
      { layer: "unit tests", file: "test/Vuetable.TriStateSort.test.ts", patterns: ["renders scoped sort-icon slots with the current field state"] },
      ...both("guide", "docs/table-basics.md", "website/translations/ru/docs/table-basics.md", ["sort-icon", "cellClass", "formatter", "row, field"]),
      { layer: "documentation map (EN)", file: "docs/README.md", patterns: ["sort icons", "cell classes"] },
      { layer: "documentation map (RU)", file: "website/translations/ru/docs/README.md", patterns: ["иконки сортировки", "классы ячеек"] },
      { layer: "package README (EN)", file: "README.md", patterns: ["sort-icon", "cell classes"] },
      { layer: "package README (RU)", file: "website/translations/ru/README.md", patterns: ["иконок сортировки", "классы ячеек"] },
      ...both("website example", "website/pages/examples/sorting.md", "website/pages/ru/examples/sorting.md", ["sort-icon", "sort-icon-{field}"]),
      { layer: "homepage (EN)", file: "website/pages/index.md", patterns: ["sort-icon slots", "conditional cell classes"] },
      { layer: "homepage (RU)", file: "website/pages/ru/index.md", patterns: ["слоты иконок сортировки", "условные классы ячеек"] },
      ...stackblitz("sorting", ["cellClass", "formatter", "#sort-icon"]),
      ...both("typed values guide", "docs/typescript.md", "website/translations/ru/docs/typescript.md", ["VuetableField<Campaign, number>", "VuetableFormatter<Campaign, number>", "VuetableCellClass<Campaign, number>"]),
      ...both("class semantics guide", "docs/table-basics.md", "website/translations/ru/docs/table-basics.md", ["cellClass", "dataClass", "undefined", "sortIndex", "readonly"]),
      ...both("declarative guide", "docs/declarative-columns.md", "website/translations/ru/docs/declarative-columns.md", ["column.cellClass", "column.dataClass", "accessibility.md"]),
      ...both("changelog", "CHANGELOG.md", "website/translations/ru/CHANGELOG.md", ["sort-icon", "cellClass", "formatter"]).map(check => ({ ...check, release: "1.5.0" }))
    ]
  },
  {
    id: "accessibility",
    examples: ["sorting", "selection", "pagination"],
    checks: [
      { layer: "runtime prop", file: "src/components/Vuetable.vue", patterns: ["ariaLabels"] },
      { layer: "runtime sort accessibility", file: "src/components/VuetableRowHeader.vue", patterns: ['class="vuetable-sort-button"', 'type="button"', 'attrs["aria-sort"]', "sortIndex: index", 'scope: "col"'] },
      { layer: "runtime labels", file: "src/components/resolveVuetableAriaLabels.ts", patterns: ["resolveVuetableAriaLabels", "sortColumn", "selectAllRows", "selectRow", "pageSelect"] },
      { layer: "public types", file: "src/components/VuetablePublicTypes.ts", patterns: ["VuetableAriaLabels", "ariaLabels", "sortIndex"] },
      { layer: "unit tests", file: "test/Vuetable.Accessibility.test.ts", patterns: ["aria-sort", "aria-label"] },
      { layer: "type contract", file: "scripts/verify-public-types.mjs", patterns: ["VuetableAriaLabels", "sortIndex"] },
      { layer: "packed consumer", file: "test/consumers/accessibility-state.cjs", patterns: ["aria-sort", "aria-label"] },
      { layer: "packed browser bundle", file: "test/consumers/accessibility-bundle.cjs", patterns: ["browser.js", "state.failures", "Select page"] },
      { layer: "packed consumer wiring", file: "scripts/verify-consumers.mjs", patterns: ['"accessibility-browser.cjs"', '"test/consumers/accessibility-state.cjs"', '"test/consumers/accessibility-bundle.cjs"'] },
      ...both("guide", "docs/accessibility.md", "website/translations/ru/docs/accessibility.md", ["aria-sort", "aria-current", "aria-expanded", "aria-controls", "ariaLabels", "VuetableAriaLabels"]),
      ...both("documentation map", "docs/README.md", "website/translations/ru/docs/README.md", ["accessibility.md"]),
      ...both("package README", "README.md", "website/translations/ru/README.md", ["docs/accessibility.md"]),
      ...both("website example", "website/pages/examples/sorting.md", "website/pages/ru/examples/sorting.md", ["aria-sort", "sortIndex", "docs/accessibility.md"]),
      ...both("selection example", "website/pages/examples/selection.md", "website/pages/ru/examples/selection.md", ["ariaLabels", "docs/accessibility.md"]),
      ...both("pagination example", "website/pages/examples/pagination.md", "website/pages/ru/examples/pagination.md", ["aria-current", "docs/accessibility.md"]),
      { layer: "navigation", file: "website/.vitepress/config.mts", patterns: ["link: '/guide/accessibility'", "Accessibility: 'Доступность'"] },
      ...stackblitz("sorting", [":aria-labels=", "sortIndex", 'aria-hidden="true"']),
      ...stackblitz("selection", [":aria-labels=", "selectAllRows", "selectRow"]),
      ...stackblitz("pagination", [":aria-labels=", "pagination:", ":aria-current="]),
      { layer: "docs embed", file: "test/consumers/docs-browser.cjs", patterns: ["ariaLabels", "selectAllRows", "pagination: \"Customer pages\""] },
      { layer: "local demo", file: "demo/showcase.html", patterns: ['id="accessibility-section"', 'id="accessibility-result"'] },
      { layer: "local demo fixture", file: "test/consumers/accessibility-browser.cjs", patterns: ["a11y-unstyled", "a11y-language", "a11y-icons", "header-action"] },
      ...both("demo guide", "demo/README.md", "website/translations/ru/demo/README.md", ["ariaLabels", "sortIndex"]),
      ...both("changelog", "CHANGELOG.md", "website/translations/ru/CHANGELOG.md", ["ariaLabels", "sortIndex"]).map(check => ({ ...check, release: "1.5.0" }))
    ]
  },
  {
    id: "filtering",
    examples: ["filtering"],
    checks: [
      { layer: "runtime prop", file: "src/components/Vuetable.vue", patterns: ["columnFilters: {", "initialColumnFilters: {", "filterParams: {", "filterLabels: {", "setColumnFilter", "clearColumnFilters", '"filter-change"', '"filter-error"'] },
      { layer: "runtime filter row", file: "src/components/VuetableFilterRow.vue", patterns: ["vuetable-filter-row", "vuetable.css.filterCellClass", "`filter-${name}`"] },
      { layer: "public types", file: "src/components/VuetablePublicTypes.ts", patterns: ["VuetableColumnFilters", "VuetableFilterScope", "VuetableFilterParamsMapper", "filterLabels?: Partial<VuetableFilterLabels>;"] },
      { layer: "type contract", file: "scripts/verify-public-types.mjs", patterns: ["VuetableColumnFilters", "invalidFilterValues"] },
      { layer: "unit tests", file: "test/Vuetable.Filters.test.ts", patterns: ["setColumnFilter"] },
      { layer: "packed consumer", file: "test/consumers/filters-state.cjs", patterns: ["OR within a column and AND across columns", "accepted filter dispatches one API request"] },
      { layer: "packed addon consumer", file: "test/consumers/filters-dnd-state.cjs", patterns: ["FILTER-DND-01", "FILTER-DND-02", "FILTER-DND-03", 'consumer("vuetable-dnd")'] },
      { layer: "packed consumer wiring", file: "scripts/verify-consumers.mjs", patterns: ['["filters-state.cjs", root]', '"test/consumers/filters-dnd-state.cjs"', 'require("./filters-browser.cjs")'] },
      ...both("guide", "docs/filtering.md", "website/translations/ru/docs/filtering.md", ["columnFilters", "initialColumnFilters", "filterParams", "filter-change", "filter-error", "`unavailable`", "`filterCellClass`", "URLSearchParams", "`{ type: 'select' }`", "`filterSummary`", "`vuetable-dnd` 1.0.2"]),
      ...both("data guide", "docs/data-and-requests.md", "website/translations/ru/docs/data-and-requests.md", ["(filtering.md#objects-and-urlsearchparams)"]),
      ...both("declarative guide", "docs/declarative-columns.md", "website/translations/ru/docs/declarative-columns.md", ["`{ options, param, predicate }`", "(filtering.md)"]),
      ...both("drag-and-drop guide", "docs/drag-and-drop.md", "website/translations/ru/docs/drag-and-drop.md", ["(filtering.md#drag-and-drop)", "`vuetable-dnd` 1.0.2"]),
      ...both("documentation map", "docs/README.md", "website/translations/ru/docs/README.md", ["(filtering.md)"]),
      ...both("website example", "website/pages/examples/filtering.md", "website/pages/ru/examples/filtering.md", ['<ExamplePlayground example="filtering" />', "docs/filtering.md#drag-and-drop"]),
      ...both("example index", "website/pages/demos/index.md", "website/pages/ru/demos/index.md", ["/demos/filtering)"]),
      { layer: "navigation", file: "website/.vitepress/config.mts", patterns: ["link: '/guide/filtering'", "link: '/demos/filtering'", "'Column filters': '"] },
      ...stackblitz("filtering", ["#filter", ":filter-params=", "scope.setValue"]),
      { layer: "StackBlitz Vue 2 model", file: "scripts/stackblitz/examples/vue2/filtering/App.vue", patterns: [':column-filters.sync="boundFilters"'] },
      { layer: "StackBlitz Vue 3 model", file: "scripts/stackblitz/examples/vue3/filtering/App.vue", patterns: ['v-model:column-filters="boundFilters"'] },
      { layer: "local demo", file: "demo/showcase.html", patterns: ['id="filters-section"', 'id="filters-mode"', 'id="filters-result"'] },
      { layer: "local demo fixture", file: "test/consumers/filters-browser.cjs", patterns: ["filter-change", "columnFilters", "dataManager"] },
      { layer: "docs embed", file: "scripts/export-docs-demos.mjs", patterns: ['filtering: "#filters-section"', 'filtering: "filters-result"'] },
      ...both("demo guide", "demo/README.md", "website/translations/ru/demo/README.md", ["(#column-filters-playground)", "(../docs/filtering.md)"]),
      ...both("changelog", "CHANGELOG.md", "website/translations/ru/CHANGELOG.md", ["filterParams", "filterLabels", "filter-change"]).map(check => ({ ...check, release: "1.6.0" }))
    ],
    forbidden: ["docs/filtering.md", "website/translations/ru/docs/filtering.md"].flatMap(file => [
      "unavailableValue", "notApplied", "filterControlClass", "filterButtonClass", "filterSummaryClass", "filterErrorClass"
    ].map(pattern => ({ file, pattern })))
  }
];

function releaseSection (markdown, version) {
  const headings = [...markdown.matchAll(/^## \[[^\]]+\].*$/gm)];
  if (!headings.length) return "";
  const heading = headings.find(match => match[0].startsWith(`## [${version}]`));
  if (!heading) return "";
  const index = headings.indexOf(heading);
  return markdown.slice(heading.index, headings[index + 1]?.index ?? markdown.length);
}

function catalogEntries (source) {
  return [...source.matchAll(/^ {2}\{ slug: '([a-z-]+)', title: \{ en: '([^']+)', ru: '([^']+)' \}, directory: '([^']*)'(, vue3Only: true)? \},?$/gm)]
    .map(match => ({ slug: match[1], title: match[2], directory: match[4], vue3Only: Boolean(match[5]) }));
}

export function surfaceFiles (root, manifest = features) {
  const files = new Set(["website/.vitepress/theme/example-catalog.mjs", "website/.vitepress/config.mts", "scripts/export-docs-demos.mjs",
    "website/pages/demos/index.md", "website/pages/ru/demos/index.md", "src/components/Vuetable.vue", "src/components/VuetablePublicTypes.ts"]);
  for (const feature of manifest) {
    for (const check of feature.checks) files.add(check.file);
    for (const rule of feature.forbidden || []) files.add(rule.file);
  }
  const catalogPath = join(root, "website/.vitepress/theme/example-catalog.mjs");
  if (existsSync(catalogPath)) {
    for (const entry of catalogEntries(readFileSync(catalogPath, "utf8"))) {
      files.add(`website/pages/examples/${entry.slug}.md`);
      files.add(`website/pages/ru/examples/${entry.slug}.md`);
      for (const runtime of entry.vue3Only ? ["vue3"] : ["vue2", "vue3"]) files.add(`scripts/stackblitz/examples/${runtime}/${entry.slug}/App.vue`);
    }
  }
  return [...files];
}

export function verifyFeatureSurface ({ root, manifest = features } = {}) {
  const failures = [];
  const cache = new Map();
  const read = file => {
    if (!cache.has(file)) cache.set(file, existsSync(join(root, file)) ? readFileSync(join(root, file), "utf8") : null);
    return cache.get(file);
  };
  for (const feature of manifest) {
    for (const check of feature.checks) {
      const source = read(check.file);
      if (source === null) {
        failures.push(`${feature.id}: missing ${check.layer} file ${check.file}`);
        continue;
      }
      const scope = check.release ? releaseSection(source, check.release) : source;
      for (const pattern of check.patterns) {
        if (!scope.includes(pattern)) {
          failures.push(`${feature.id}: ${check.layer} in ${check.file} lacks ${JSON.stringify(pattern)}${check.release ? ` in release ${check.release}` : ""}`);
        }
      }
    }
    for (const rule of feature.forbidden || []) {
      if (read(rule.file)?.includes(rule.pattern)) failures.push(`${feature.id}: stale statement in ${rule.file}: ${JSON.stringify(rule.pattern.split("\n")[0])}`);
    }
  }

  const catalog = catalogEntries(read("website/.vitepress/theme/example-catalog.mjs") || "");
  if (!catalog.length) failures.push("catalog: no examples found in website/.vitepress/theme/example-catalog.mjs");
  for (const feature of manifest) {
    for (const slug of feature.examples || []) {
      if (!catalog.some(entry => entry.slug === slug)) failures.push(`${feature.id}: example "${slug}" is not registered in website/.vitepress/theme/example-catalog.mjs`);
    }
  }
  const config = read("website/.vitepress/config.mts") || "";
  const sidebar = [...config.matchAll(sidebarNumber)].map(match => ({ number: Number(match[1]), label: `${match[1]} · ${match[2]}`, slug: match[3] }));
  const embeds = read("scripts/export-docs-demos.mjs") || "";
  const selectors = embeds.slice(embeds.indexOf("const selectors = {"), embeds.indexOf("};", embeds.indexOf("const selectors = {")));
  catalog.forEach((entry, index) => {
    const position = sidebar.findIndex(item => item.slug === entry.slug);
    if (position === -1) failures.push(`catalog ${entry.slug}: missing sidebar link in website/.vitepress/config.mts`);
    else {
      const item = sidebar[position];
      if (item.number !== index + 1) failures.push(`catalog ${entry.slug}: sidebar number ${item.number} should be ${index + 1}`);
      if (!new RegExp(`'${item.label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}': '\\d{2} · [^']*[А-Яа-яЁё]`, "u").test(config)) failures.push(`catalog ${entry.slug}: missing Russian sidebar label for "${item.label}"`);
    }
    for (const [file, route] of [["website/pages/examples/", ""], ["website/pages/ru/examples/", "/ru"]]) {
      const page = read(`${file}${entry.slug}.md`);
      if (page === null) failures.push(`catalog ${entry.slug}: missing page ${file}${entry.slug}.md`);
      else if (!page.includes(`<ExamplePlayground example="${entry.slug}"`)) failures.push(`catalog ${entry.slug}: ${file}${entry.slug}.md does not embed its playground`);
      const index = read(`website/pages${route}/demos/index.md`) || "";
      if (!index.includes(`](${route}/demos/${entry.slug})`)) failures.push(`catalog ${entry.slug}: missing link in website/pages${route}/demos/index.md`);
    }
    for (const runtime of entry.vue3Only ? ["vue3"] : ["vue2", "vue3"]) {
      if (read(`scripts/stackblitz/examples/${runtime}/${entry.slug}/App.vue`) === null) failures.push(`catalog ${entry.slug}: missing StackBlitz ${runtime} App.vue`);
    }
    if (!new RegExp(`(?:"${entry.slug}"|(?<![\\w-])${entry.slug}):`).test(selectors)) failures.push(`catalog ${entry.slug}: missing docs embed selector in scripts/export-docs-demos.mjs`);
  });

  const runtime = read("src/components/Vuetable.vue") || "";
  const propsBlock = runtime.slice(runtime.indexOf("  props: {"), runtime.indexOf("  computed: {"));
  const types = read("src/components/VuetablePublicTypes.ts") || "";
  const propsInterface = types.slice(types.indexOf("export interface VuetableProps"), types.indexOf("export interface VuetableInstance"));
  for (const [, name] of propsInterface.matchAll(/^ {2}([a-zA-Z]+)\?:/gm)) {
    if (!new RegExp(`^ {4}${name}: \\{`, "m").test(propsBlock)) failures.push(`public types: VuetableProps.${name} has no runtime prop in src/components/Vuetable.vue`);
  }
  return failures;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const failures = verifyFeatureSurface({ root });
  if (failures.length) {
    console.error(`Feature surface check failed:\n- ${failures.join("\n- ")}`);
    process.exitCode = 1;
  } else {
    console.log(`PASS feature surface: ${features.length} features, ${features.reduce((total, feature) => total + feature.checks.length, 0)} surface checks`);
  }
}
