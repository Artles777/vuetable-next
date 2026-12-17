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
      ...both("changelog", "CHANGELOG.md", "website/translations/ru/CHANGELOG.md", ['`detail-row-mode="accordion"`']).map(check => ({ ...check, latestRelease: true }))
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
      ...both("changelog", "CHANGELOG.md", "website/translations/ru/CHANGELOG.md", ["`local-sort`"]).map(check => ({ ...check, latestRelease: true }))
    ],
    forbidden: [
      { file: "docs/table-basics.md", pattern: "Local arrays are not automatically sorted or paginated simply by enabling a\nheader." },
      { file: "website/translations/ru/docs/table-basics.md", pattern: "сортировку данных и разбиение на страницы. Этими операциями управляет приложение, обычно через `data-manager`." },
      { file: "README.md", pattern: "application owns sorting and pagination, for example through `data-manager`;" },
      { file: "website/pages/examples/sorting.md", pattern: "The embedded demo supplies a `dataManager`" }
    ]
  }
];

function latestReleaseSection (markdown) {
  const headings = [...markdown.matchAll(/^## \[[^\]]+\].*$/gm)];
  if (!headings.length) return "";
  return markdown.slice(headings[0].index, headings[1]?.index ?? markdown.length);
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
      const scope = check.latestRelease ? latestReleaseSection(source) : source;
      for (const pattern of check.patterns) {
        if (!scope.includes(pattern)) {
          failures.push(`${feature.id}: ${check.layer} in ${check.file} lacks ${JSON.stringify(pattern)}${check.latestRelease ? " in its latest release section" : ""}`);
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
