import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";
import { setImmediate as tick } from "node:timers/promises";
import process from "node:process";
import { JSDOM, VirtualConsole } from "jsdom";
import { exportStackblitz, selectExample } from "../scripts/export-stackblitz.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("filtering examples demonstrate native model bindings", () => {
  const vue2 = readFileSync(join(root, "scripts/stackblitz/examples/vue2/filtering/App.vue"), "utf8");
  const vue3 = readFileSync(join(root, "scripts/stackblitz/examples/vue3/filtering/App.vue"), "utf8");
  assert.match(vue2, /:column-filters\.sync="boundFilters"/);
  assert.match(vue3, /v-model:column-filters="boundFilters"/);
  for (const source of [vue2, vue3]) assert.doesNotMatch(source, /@vuetable:filter-change="acceptFilters"/);
});

test("filtering examples explicitly own accessible typed checkbox controls", () => {
  for (const runtime of ["vue2", "vue3"]) {
    const source = readFileSync(join(root, `scripts/stackblitz/examples/${runtime}/filtering/App.vue`), "utf8");
    assert.match(source, /<template #filter="scope">/, runtime);
    assert.match(source, /<fieldset[^>]*class="example-filter-control"/, runtime);
    assert.match(source, /<legend>/, runtime);
    assert.match(source, /class="example-filter-choice"/, runtime);
    assert.match(source, /:checked="scope.value.includes\(option.value\)"/, runtime);
    assert.match(source, /@change="toggleFilter\(scope, option.value, \$event\)"/, runtime);
    assert.match(source, /:disabled="scope.disabled"/, runtime);
    assert.match(source, /UI-kit select/, runtime);
    assert.doesNotMatch(source, /<select[^>]*\bmultiple\b|vuetable-filter-summary|vuetable-filter-control/, runtime);
  }
});

test("filtering examples confine horizontal overflow to the table", () => {
  for (const runtime of ["vue2", "vue3"]) {
    const source = readFileSync(join(root, `scripts/stackblitz/examples/${runtime}/filtering/App.vue`), "utf8");
    assert.match(source, /<div class="filters-table-scroll">\s*<Vuetable/, runtime);
    assert.match(source, /\.filtering-example \.filters-table-scroll\s*\{[^}]*overflow-x:\s*auto/, runtime);
  }
});

test("HL003: filtering SFC filter-cell styles beat later Semantic CSS", () => {
  for (const runtime of ["vue2", "vue3"]) {
    const source = readFileSync(join(root, `scripts/stackblitz/examples/${runtime}/filtering/App.vue`), "utf8");
    const styles = source.match(/<style>([\s\S]*?)<\/style>/)[1];
    const semantic = readFileSync(join(root, "src/styles/semantic.css"), "utf8");
    const dom = new JSDOM(`<html data-theme="dark"><head><style>${styles}</style><style>${semantic}</style></head><body><main class="filtering-example"><table class="vuetable vuetable-styled"><thead><tr class="vuetable-filter-row"><td class="vuetable-filter-cell vuetable-semantic-filter-cell"></td></tr></thead></table></main></body></html>`);
    try {
      const { document } = dom.window;
      const cell = document.querySelector("td");
      const specificity = selector => (selector.match(/\.[\w-]+|\[[^\]]+\]/g) || []).length * 100 + (selector.match(/(?:^|[\s>+~])[a-z][\w-]*/gi) || []).length;
      for (const [property, token] of [["background", "--example-filter-soft"], ["color", "--example-filter-fg"]]) {
        const winner = [...document.styleSheets].flatMap(sheet => [...sheet.cssRules]).filter(rule => rule.selectorText && rule.style?.getPropertyValue(property) && cell.matches(rule.selectorText)).sort((first, second) => specificity(first.selectorText) - specificity(second.selectorText)).at(-1);
        assert.equal(winner?.style.getPropertyValue(property), `var(${token})`, `${runtime}: ${property} must use the app token even when package CSS loads last`);
      }
    } finally { dom.window.close(); }
  }
});

const temporary = mkdtempSync(join(tmpdir(), "vuetable-stackblitz-test-"));
after(() => {
  if (process.env.STACKBLITZ_TEST_KEEP === "1" && existsSync(join(temporary, "actual"))) process.stdout.write("Retained projects: " + join(temporary, "actual") + "\n");
  else rmSync(temporary, { recursive: true, force: true });
});
const version = JSON.parse(readFileSync(join(root, "package.json"))).version;
const packed = join(temporary, "package");
mkdirSync(join(packed, "dist"), { recursive: true });
writeFileSync(join(packed, "package.json"), JSON.stringify({ name: "vuetable-next", version, type: "module", files: ["dist/index.js"], exports: "./dist/index.js", dependencies: { "vue-demi": "^0.14.10" } }));
writeFileSync(join(packed, "dist/index.js"), "export const snapshotMarker = 'packed-not-local-dist';\n");
const archivePath = join(temporary, "library.tgz");
execFileSync("tar", ["-czf", archivePath, "-C", temporary, "package"]);
const addonVersion = "1.0.0";
const addonDirectory = join(temporary, "addon");
const packedAddon = join(addonDirectory, "package");
mkdirSync(join(packedAddon, "dist"), { recursive: true });
const addonExports = Object.fromEntries([[".", "index"], ["./vue2", "vue2"], ["./vue3", "vue3"]].map(([entry, stem]) => {
  writeFileSync(join(packedAddon, "dist", stem + ".js"), "export const addonSnapshotMarker = 'packed-addon-not-local-dist';\n");
  writeFileSync(join(packedAddon, "dist", stem + ".cjs"), "exports.addonSnapshotMarker = 'packed-addon-not-local-dist';\n");
  writeFileSync(join(packedAddon, "dist", stem + ".d.ts"), "export declare const addonSnapshotMarker: string;\n");
  return [entry, { types: `./dist/${stem}.d.ts`, import: `./dist/${stem}.js`, require: `./dist/${stem}.cjs` }];
}));
writeFileSync(join(packedAddon, "package.json"), JSON.stringify({
  name: "vuetable-dnd", version: addonVersion, type: "module",
  files: ["dist/**/*.js", "dist/**/*.cjs", "dist/**/*.d.ts"], exports: addonExports,
  peerDependencies: { "vuetable-next": "^" + version }
}));
const addonArchivePath = join(temporary, "addon.tgz");
execFileSync("tar", ["-czf", addonArchivePath, "-C", addonDirectory, "package"]);
const archiveSources = {
  core: { directory: temporary, option: "archivePath", target: "vuetable-next" },
  addon: { directory: addonDirectory, option: "addonArchivePath", target: "vuetable-dnd" }
};

function withExtraFile ({ directory, option }, filename, body, check) {
  const extraFile = join(directory, "package", filename);
  const extraArchive = join(temporary, "extra-file.tgz");
  const outDir = join(temporary, "extra-file-output");
  try {
    mkdirSync(dirname(extraFile), { recursive: true });
    writeFileSync(extraFile, body);
    execFileSync("tar", ["-czf", extraArchive, "-C", directory, "package"]);
    check({ archivePath, addonArchivePath, [option]: extraArchive, outDir, expectedPackageVersion: version });
  } finally {
    rmSync(join(directory, "package", filename.split("/")[0]), { recursive: true, force: true });
    rmSync(extraArchive, { force: true });
    rmSync(outDir, { recursive: true, force: true });
  }
}

test("rejects missing archives, stale versions and invalid selection", () => {
  assert.throws(() => exportStackblitz({ expectedPackageVersion: version }), /archivePath/);
  assert.throws(() => exportStackblitz({ archivePath, expectedPackageVersion: "0.0.0" }), /version/i);
  assert.throws(() => exportStackblitz({ archivePath, outDir: join(temporary, "missing-addon"), expectedPackageVersion: version }), /addonArchivePath.*required/);
  for (const [runtime, example] of [["vue-4", "basic"], ["vue-2.6", "factory"], ["vue-3", "https://evil.test"], ["vue-3", "../dnd"]]) {
    assert.throws(() => selectExample(runtime, new URLSearchParams({ example })), /runtime|example|available/i);
  }
  const selected = selectExample("vue-3", new URLSearchParams("example=sorting&sort-reset=1&theme=dark&lang=ru&redirect=https://evil.test"));
  assert.equal(selected.openFile, "App.vue");
  assert.equal(selected.url, "example.html?embed=docs&example=sorting&theme=dark&lang=ru&sort-reset=1");
  assert.ok(!selectExample("vue-3", new URLSearchParams("example=themes&sort-reset=1")).url.includes("sort-reset"));
});

test("rejects an old-name addon archive before installing", () => {
  const oldAddonDirectory = join(temporary, "old-addon");
  mkdirSync(join(oldAddonDirectory, "package"), { recursive: true });
  const manifest = JSON.parse(readFileSync(join(packedAddon, "package.json"), "utf8"));
  writeFileSync(join(oldAddonDirectory, "package/package.json"), JSON.stringify({ ...manifest, name: "vuetable-next-dnd" }));
  const oldAddonArchive = join(temporary, "old-addon.tgz");
  execFileSync("tar", ["-czf", oldAddonArchive, "-C", oldAddonDirectory, "package"]);
  const outDir = join(temporary, "old-addon-output");
  assert.throws(() => exportStackblitz({ archivePath, addonArchivePath: oldAddonArchive, outDir, expectedPackageVersion: version }), /Unexpected addon package name/);
  assert.equal(existsSync(outDir), false);
});

for (const [name, source] of Object.entries(archiveSources)) {
  test(`rejects ${name} archive files outside the package allowlist before installing`, () => {
    for (const filename of ["unowned.txt", "notes.md", "docs/CHANGELOG.md", "CHANGELOG.md.bak", "CHANGELOG"]) {
      withExtraFile(source, filename, "not a public package artifact", options => {
        assert.throws(() => exportStackblitz(options), { message: `Unowned archive file: ${filename}` });
        assert.equal(existsSync(options.outDir), false, filename);
      });
    }
  });
}

test("standalone server serves only local pages and built assets", { timeout: 10000 }, async () => {
  const directory = join(temporary, "server");
  mkdirSync(join(directory, ".build"), { recursive: true });
  writeFileSync(join(directory, "server.mjs"), readFileSync(join(root, "scripts/stackblitz/server.mjs")));
  writeFileSync(join(directory, "index.html"), "standalone demo");
  writeFileSync(join(directory, ".build/example.js"), "demo asset");
  writeFileSync(join(directory, "showcase.html"), "unrelated page");
  writeFileSync(join(directory, "example.html"), "selected page");
  writeFileSync(join(directory, "package.json"), "do not serve source manifests");
  const child = spawn(process.execPath, ["server.mjs"], { cwd: directory, env: { ...process.env, PORT: "0" }, stdio: ["ignore", "pipe", "pipe"] });
  try {
    const port = await new Promise((resolve, reject) => {
      child.once("error", reject);
      child.once("exit", code => reject(new Error(`Server exited: ${code}`)));
      child.stdout.on("data", data => {
        const match = /port (\d+)/.exec(data.toString());
        if (match) resolve(match[1]);
      });
    });
    const origin = `http://127.0.0.1:${port}`;
    const page = await fetch(origin);
    assert.equal(await page.text(), "standalone demo");
    assert.match(page.headers.get("content-type"), /text\/html/);
    assert.equal((await fetch(`${origin}/.build/example.js`)).status, 200);
    assert.equal((await fetch(`${origin}/example.html`)).status, 200);
    assert.equal((await fetch(`${origin}/showcase.html`)).status, 404);
    assert.equal((await fetch(`${origin}/package.json`)).status, 404);
    assert.equal((await fetch(`${origin}/%2e%2e%2fpackage.json`)).status, 404);
    assert.equal((await fetch(`${origin}/%ZZ`)).status, 404);
    assert.equal((await fetch(origin, { method: "POST" })).status, 405);
    assert.equal(await (await fetch(origin, { method: "HEAD" })).text(), "");
  } finally {
    child.kill();
    await new Promise(resolve => child.once("exit", resolve));
  }
});

function materialize (directory, files) {
  for (const [filename, body] of Object.entries(files)) {
    mkdirSync(dirname(join(directory, filename)), { recursive: true });
    writeFileSync(join(directory, filename), body);
  }
}

const runtimes = { "vue-2.6": "2.6.14", "vue-2.7": "2.7.16", "vue-3": "3.5.46" };
const slugs = ["basic", "sorting", "selection", "pagination", "columns", "groups", "fixed-columns", "merged-cells", "details", "themes", "drag-and-drop", "factory", "filtering"];

test("exports 37 SFC projects sharing three locked compiler bases", { timeout: 240000 }, async () => {
  const outDir = join(temporary, "output");
  const result = exportStackblitz({ archivePath, addonArchivePath, outDir, expectedPackageVersion: version });
  assert.equal(result.files.length, 77);
  for (const [runtime, vue] of Object.entries(runtimes)) {
    const base = JSON.parse(readFileSync(join(outDir, runtime, "base.json")));
    const manifest = JSON.parse(base["package.json"]);
    assert.deepEqual(manifest.dependencies, {
      "vuetable-next": "file:./vuetable-next", vue, "vue-demi": "0.14.10", sortablejs: "1.15.7", "esbuild-wasm": "0.21.5",
      "vuetable-dnd": "file:./vuetable-dnd",
      "@vue/compiler-sfc": "3.5.46",
      ...(runtime !== "vue-3" ? { "@vue/component-compiler-utils": "3.3.0", "vue-template-compiler": vue } : {}),
      ...(runtime === "vue-2.6" ? { "@vue/composition-api": "1.7.2" } : {})
    });
    assert.match(base["vuetable-next/dist/index.js"], /packed-not-local-dist/);
    const addonManifest = JSON.parse(base["vuetable-dnd/package.json"]);
    assert.equal(addonManifest.name, "vuetable-dnd");
    assert.equal(addonManifest.version, addonVersion);
    assert.equal(addonManifest.peerDependencies["vuetable-next"], "^" + version);
    for (const entry of Object.values(addonManifest.exports)) {
      for (const target of Object.values(entry)) assert.ok(base["vuetable-dnd/" + target.slice(2)], target);
    }
    assert.match(base["vuetable-dnd/dist/index.js"], /packed-addon-not-local-dist/);
    const lock = JSON.parse(base["package-lock.json"]);
    assert.equal(lock.packages["node_modules/vuetable-next"].version, version);
    assert.equal(lock.packages["node_modules/vuetable-next"].resolved, "file:vuetable-next");
    assert.equal(lock.packages["node_modules/vuetable-dnd"].version, addonVersion);
    assert.equal(lock.packages["node_modules/vuetable-dnd"].resolved, "file:vuetable-dnd");
    for (const [path, dependency] of Object.entries(lock.packages)) {
      if (/(?:^|\/)node_modules\/vuetable-next(?:-dnd)?$/.test(path)) assert.match(dependency.resolved, /^file:/, path);
    }
    assert.match(base[".npmrc"], /legacy-peer-deps=true\ninstall-links=true/);
    assert.equal(JSON.parse(base[".stackblitzrc"]).startCommand, "npm start");
    assert.match(base["build.mjs"], /entryPoints: \{ example: "main.js" \}/);
    assert.match(base["build.mjs"], /require\("vue-demi"\)\.install\(\)/);
    for (const slug of slugs.filter(slug => slug !== "factory" || runtime === "vue-3")) {
      const project = JSON.parse(readFileSync(join(outDir, runtime, slug, "project.json")));
      assert.ok(project["App.vue"]);
      assert.ok(!Object.values(project).some(source => /vuetable-next(?:\/vue[23])?\/dnd/.test(source)), "Examples must not import removed core DnD entries");
      if (slug === "drag-and-drop") assert.match(project["App.vue"], /from ["']vuetable-dnd["']/);
      assert.equal(Object.keys(project).some(filename => filename.endsWith(".cjs")), false);
      assert.match(project["App.vue"], runtime === "vue-3" ? /<script setup(?: lang="ts")?>/ : /<script>/);
      assert.ok(!/docs-browser|browser-state|spans-browser|errorCaptured|module.exports|require\(/.test(project["App.vue"]));
      if (slug === "columns") {
        assert.match(project["App.vue"], /:header-attrs="headerAttrs\(column\)"/);
        assert.match(project["App.vue"], /"data-testid": `\$\{column.field\}-header`/);
        assert.match(project["App.vue"], /"aria-label": column.label/);
        assert.match(project["App.vue"], /scope: "col"/);
        assert.match(project["App.vue"], /headerAttrsEnabled(?:: true| = ref\(true\))/);
        assert.match(project["App.vue"], /:aria-pressed="String\(headerAttrsEnabled\)"/);
        assert.match(project["App.vue"], /\} : null/);
        assert.match(project["App.vue"], /customer name/);
        assert.match(project["App.vue"], /order total in USD/);
        assert.match(project["App.vue"], /Customer · revision/);
        assert.match(project["App.vue"], /Toggle amount[\s\S]*Reverse columns[\s\S]*Update caption[\s\S]*Header attributes/);
      }
      if (slug === "sorting") {
        assert.match(project["App.vue"], /<Vuetable local-sort [^>]*:data="rows"/);
        assert.doesNotMatch(project["App.vue"], /dataManager|data-manager/);
      }
      if (slug === "details") {
        assert.match(project["App.vue"], /local-sort/);
        assert.match(project["App.vue"], /:detail-row-mode="accordion \? 'accordion' : 'multiple'"/);
        assert.ok(project["OrderDetail.vue"]);
      }
      if (slug === "pagination") {
        assert.deepEqual([...project["App.vue"].matchAll(/\{ id: (\d+), name:/g)].map(match => Number(match[1])),
          Array.from({ length: 18 }, (_, index) => index + 1));
        assert.match(project["App.vue"], /Page \{\{ page \}\} of \{\{ totalPages \}\}/);
        assert.match(project["App.vue"], runtime === "vue-3" ? /totalPages\.value = pagination\.last_page/ : /this\.totalPages = pagination\.last_page/);
      }
      if (slug === "filtering") {
        assert.match(project["App.vue"], /pagination-path="pagination"/);
        assert.match(project["App.vue"], /:local-sort="mode === 'local' && localSort"/);
      }
      assert.equal(project["main.js"].includes("@vue/composition-api"), runtime === "vue-2.6");
      if (runtime === "vue-2.7") assert.ok(!Object.values(project).some(source => source.includes('from "@vue/composition-api"')));
      if (slug === "factory") assert.ok(Object.keys(project).filter(filename => filename.endsWith(".vue")).length > 1);
      assert.match(project["main.js"], /import App from "\.\/App.vue"/);
      const preview = new JSDOM(project["example.html"]);
      assert.ok(preview.window.document.querySelector("#app"));
      assert.equal(preview.window.document.querySelector("script[src]").getAttribute("src"), ".build/example.js");
      preview.window.close();
      const html = readFileSync(join(outDir, runtime, slug, "index.html"), "utf8");
      assert.ok(!html.includes("innerHTML") && !html.includes("cdn."));
      for (const sortReset of slug === "sorting" ? [false, true] : [false]) {
        let submitted;
        const fetched = [];
        const dom = new JSDOM(html, { url: "https://docs.test/sandboxes/" + runtime + "/" + slug + "/?theme=dark&lang=ru&example=drag-and-drop&redirect=https://evil.test" + (sortReset ? "&sort-reset=1" : ""), runScripts: "dangerously", beforeParse(window) {
          window.fetch = async url => { fetched.push(url); return { ok: true, json: async () => url === "../base.json" ? base : project }; };
          window.HTMLFormElement.prototype.submit = function () { submitted = { action: this.action, method: this.method, elements: [...this.elements] }; };
        } });
        await tick();
        assert.deepEqual(fetched.sort(), ["../base.json", "./project.json"].sort());
        assert.equal(submitted.action, "https://stackblitz.com/run?file=App.vue");
        assert.equal(submitted.method, "post");
        const fields = Object.fromEntries(submitted.elements.map(input => [input.name, input.value]));
        assert.equal(fields["project[template]"], "node");
        assert.ok(fields["project[files][index.html]"].includes("example.html?embed=docs&example=" + slug + "&theme=dark&lang=ru"));
        assert.equal(fields["project[files][index.html]"].includes("sort-reset=1"), sortReset);
        assert.ok(!fields["project[files][index.html]"].includes("evil.test"));
        if (slug === "sorting") assert.ok(fields["project[title]"].includes(sortReset ? "asc/desc/reset" : "asc/desc)"));
        for (const [filename, body] of Object.entries({ ...base, ...project })) {
          assert.ok(!filename.startsWith("/") && !filename.split("/").includes(".."));
          assert.ok(!/\/Users\/|localhost|127\.0\.0\.1|\{\{(?:CURRENT_RUNTIME|RUNTIME_PATH|VUE_VERSION)\}\}/.test(body), filename);
        }
        dom.window.close();
      }
    }
  }
  const unknown = join(outDir, "vue-3", "basic", "unowned.txt");
  writeFileSync(unknown, "preserve me");
  assert.throws(() => exportStackblitz({ archivePath, addonArchivePath, outDir, expectedPackageVersion: version }), /unowned|unexpected/i);
  rmSync(unknown);
  assert.deepEqual(exportStackblitz({ archivePath, addonArchivePath, outDir, expectedPackageVersion: version }).files, result.files);
});

for (const [name, source] of Object.entries(archiveSources)) {
  test(`exports a changelog packed only in the ${name} archive`, { timeout: 240000 }, () => {
    const changelog = `# Changelog\n\n- ${name} release notes\n`;
    withExtraFile(source, "CHANGELOG.md", changelog, options => {
      assert.equal(exportStackblitz(options).files.length, 77);
      for (const runtime of Object.keys(runtimes)) {
        const base = JSON.parse(readFileSync(join(options.outDir, runtime, "base.json")));
        const changelogs = Object.entries(base).filter(([filename]) => filename.endsWith("CHANGELOG.md"));
        assert.deepEqual(changelogs, [[`${source.target}/CHANGELOG.md`, changelog]], runtime);
      }
    });
  });
}

async function mountProject (directory, query = "") {
  const errors = [];
  const console = new VirtualConsole();
  console.on("jsdomError", error => errors.push(error.message));
  console.on("error", (...messages) => errors.push(messages.join(" ")));
  const dom = new JSDOM(readFileSync(join(directory, "example.html"), "utf8"), {
    url: "https://demo.test/example.html?theme=dark&lang=ru" + query,
    runScripts: "outside-only", pretendToBeVisual: true, virtualConsole: console
  });
  dom.window.eval([...dom.window.document.querySelectorAll("script:not([src])")].map(script => script.textContent).join("\n"));
  dom.window.eval(readFileSync(join(directory, ".build/example.js"), "utf8"));
  await new Promise(resolve => setTimeout(resolve, 80));
  assert.deepEqual(errors, [], directory);
  assert.ok(dom.window.document.querySelectorAll(".vuetable tbody tr").length > 0, directory + ": mounted table");
  assert.equal(dom.window.document.documentElement.dataset.theme, "dark");
  assert.equal(dom.window.document.documentElement.lang, "ru");
  return { dom, errors };
}

async function interact (dom, element) {
  assert.ok(element, "Expected an interactive element");
  assert.equal(element.ownerDocument, dom.window.document);
  element.click();
  await new Promise(resolve => setTimeout(resolve, 50));
}

test("installs, builds and mounts all 37 actual SFC projects from the supplied archive", { skip: !process.env.STACKBLITZ_TEST_ARCHIVE, timeout: 900000 }, async context => {
  const outDir = join(temporary, "actual-output");
  assert.ok(process.env.STACKBLITZ_TEST_DND_ARCHIVE, "STACKBLITZ_TEST_DND_ARCHIVE is required alongside STACKBLITZ_TEST_ARCHIVE");
  exportStackblitz({ archivePath: process.env.STACKBLITZ_TEST_ARCHIVE, addonArchivePath: process.env.STACKBLITZ_TEST_DND_ARCHIVE, outDir, expectedPackageVersion: version });
  let count = 0;
  for (const runtime of Object.keys(runtimes)) {
    const base = JSON.parse(readFileSync(join(outDir, runtime, "base.json")));
    for (const slug of slugs.filter(slug => slug !== "factory" || runtime === "vue-3")) {
      count++;
      await context.test(runtime + "/" + slug, async () => {
        const project = JSON.parse(readFileSync(join(outDir, runtime, slug, "project.json")));
        const directory = join(temporary, "actual", runtime, slug);
        materialize(directory, { ...base, ...project });
        execFileSync("npm", ["ci", "--ignore-scripts", "--no-audit", "--no-fund", "--registry=https://registry.npmjs.org"], { cwd: directory, stdio: "pipe", timeout: 180000 });
        execFileSync(process.execPath, ["build.mjs"], { cwd: directory, stdio: "pipe", timeout: 60000 });
        assert.ok(readFileSync(join(directory, ".build/example.css"), "utf8").includes("font-family"));
        assert.equal(execFileSync(process.execPath, ["-e", 'const { createRequire } = require("node:module"); const libraryRequire = createRequire(require.resolve("vuetable-next")); console.log(require.resolve("vue-demi") === libraryRequire.resolve("vue-demi"));'], { cwd: directory, encoding: "utf8" }).trim(), "true");
        const { dom, errors } = await mountProject(directory, slug === "sorting" ? "&sort-reset=1" : "");
        try {
          const document = dom.window.document;
          const names = () => [...document.querySelectorAll(".vuetable tbody tr")].map(row => row.textContent);
          if (slug === "sorting") {
            const initial = names();
            const heading = document.querySelector("th.sortable");
            await interact(dom, heading);
            assert.ok(names()[1].includes("Casey Brown"));
            await interact(dom, heading);
            assert.ok(names()[0].includes("Taylor Park"));
            await interact(dom, heading);
            assert.deepEqual(names(), initial);
          }
          if (slug === "details") {
            assert.ok(names()[0].includes("Taylor Park"), "initial sort-order is applied locally");
            const rows = () => [...document.querySelectorAll(".vuetable tbody tr[item-index]")];
            await interact(dom, rows()[0]);
            await interact(dom, rows()[1]);
            assert.equal(document.querySelectorAll(".order-detail").length, 1);
            assert.match(document.querySelector(".order-detail").textContent, /Sam Rivera/);
            await interact(dom, document.querySelector('button[aria-pressed]'));
            await interact(dom, rows()[2]);
            assert.equal(document.querySelectorAll(".order-detail").length, 2);
          }
          if (slug === "selection") {
            await interact(dom, document.querySelector('tbody input[type="checkbox"]'));
            assert.match(document.querySelector('[role="status"]').textContent, /Selected: 1/);
            await interact(dom, document.querySelector('thead input[type="checkbox"]'));
            assert.match(document.querySelector('[role="status"]').textContent, /Selected: 0/);
            await interact(dom, document.querySelector('thead input[type="checkbox"]'));
            assert.match(document.querySelector('[role="status"]').textContent, /Selected: 6/);
            await interact(dom, document.querySelector("button"));
            assert.match(document.querySelector('[role="status"]').textContent, /Selected: 0/);
          }
          if (slug === "pagination") {
            const customers = [
              "Alex Morgan", "Sam Rivera", "Jordan Lee", "Taylor Park", "Casey Brown", "Robin Chen",
              "Jamie Patel", "Morgan Davis", "Avery Wilson", "Riley Thompson", "Quinn Garcia", "Cameron Brooks",
              "Drew Anderson", "Reese Martinez", "Skyler Nguyen", "Parker Evans", "Rowan Williams", "Finley Scott"
            ];
            const navigation = label => {
              const link = document.querySelector(`.demo-pagination [aria-label="${label} page"]`);
              assert.ok(link);
              return link;
            };
            const verifyPage = page => {
              assert.equal(document.querySelector('[role="status"]').textContent.trim(), `Page ${page} of 6`);
              assert.deepEqual([...document.querySelectorAll(".vuetable tbody tr")].map(row => row.querySelector("td").textContent.trim()),
                customers.slice((page - 1) * 3, page * 3));
            };
            verifyPage(1);
            await interact(dom, navigation("Previous"));
            verifyPage(1);
            for (let page = 2; page <= 6; page++) {
              await interact(dom, navigation("Next"));
              verifyPage(page);
            }
            await interact(dom, navigation("Next"));
            verifyPage(6);
            for (let page = 5; page >= 1; page--) {
              await interact(dom, navigation("Previous"));
              verifyPage(page);
            }
            await interact(dom, navigation("Last"));
            verifyPage(6);
            await interact(dom, navigation("First"));
            verifyPage(1);
            const toggle = document.querySelector('button[aria-pressed]');
            assert.equal(toggle.textContent.trim(), "Custom buttons");
            assert.equal(toggle.getAttribute("aria-pressed"), "false");
            await interact(dom, [...document.querySelectorAll(".demo-pagination a")].find(link => link.textContent.trim() === "3"));
            verifyPage(3);
            const pager = document.querySelector(".demo-pagination");
            await interact(dom, toggle);
            assert.equal(document.querySelector(".demo-pagination"), pager, "Toggling must reuse the paginator");
            assert.equal(toggle.getAttribute("aria-pressed"), "true");
            verifyPage(3);
            assert.equal(pager.querySelectorAll("a").length, 0);
            assert.equal(pager.querySelector('button[aria-current="page"]').textContent.trim(), "3");
            for (const label of ["Previous", "Next"]) assert.ok(navigation(label).querySelector("svg"));
            await interact(dom, navigation("Next"));
            verifyPage(4);
            await interact(dom, navigation("Last"));
            verifyPage(6);
            for (const label of ["Next", "Last"]) {
              assert.equal(navigation(label).disabled, true);
              await interact(dom, navigation(label));
              verifyPage(6);
            }
            await interact(dom, navigation("First"));
            verifyPage(1);
            for (const label of ["Previous", "First"]) {
              assert.equal(navigation(label).disabled, true);
              await interact(dom, navigation(label));
              verifyPage(1);
            }
            await interact(dom, pager.querySelector('button[aria-label="Page 3"]'));
            verifyPage(3);
            await interact(dom, navigation("Previous"));
            verifyPage(2);
            await interact(dom, toggle);
            assert.equal(toggle.getAttribute("aria-pressed"), "false");
            assert.equal(document.querySelector(".demo-pagination"), pager);
            verifyPage(2);
            assert.equal(pager.querySelectorAll("button").length, 0);
            await interact(dom, navigation("Next"));
            verifyPage(3);
          }
          if (slug === "columns") {
            const appButton = label => {
              const button = [...document.querySelectorAll("button")].find(candidate => candidate.textContent.trim() === label);
              assert.ok(button, `Application button exists: ${label}`);
              return button;
            };
            const headerAttrsButton = appButton("Header attributes");
            const updateCaptionButton = appButton("Update caption");
            const nameHeader = document.querySelector('[data-testid="name-header"]');
            const amountHeader = document.querySelector('[data-testid="amount-header"]');
            assert.ok(nameHeader);
            assert.ok(amountHeader);
            const defaultHeaderId = nameHeader.id;
            const defaultHeaderClass = nameHeader.className;
            const checkHeaderAttrs = (enabled, caption = "Customer") => {
              for (const [header, field, label, tooltip] of [[nameHeader, "name", caption, `${caption}: customer name`], [amountHeader, "amount", "Amount", "Amount: order total in USD"]]) {
                assert.equal(header.getAttribute("data-testid"), enabled ? `${field}-header` : null);
                assert.equal(header.getAttribute("title"), enabled ? tooltip : null);
                assert.equal(header.getAttribute("aria-label"), enabled ? label : null);
                assert.equal(header.getAttribute("scope"), "col", "Native column scope survives custom header attribute removal");
              }
              assert.equal(headerAttrsButton.getAttribute("aria-pressed"), String(enabled));
              assert.equal(nameHeader.id, defaultHeaderId);
              assert.equal(nameHeader.className, defaultHeaderClass);
              assert.equal(document.querySelector("tbody [data-testid], tbody [title], tbody [aria-label], tbody [scope]"), null);
            };
            checkHeaderAttrs(true);
            for (const enabled of [false, true]) {
              await interact(dom, headerAttrsButton);
              checkHeaderAttrs(enabled);
            }
            await interact(dom, updateCaptionButton);
            checkHeaderAttrs(true, "Customer · revision 1");
            await interact(dom, appButton("Reverse columns"));
            assert.equal(document.querySelector("th"), amountHeader);
            assert.equal(document.querySelector('[data-testid="name-header"]'), nameHeader, "Reorder preserves keyed header identity");
            checkHeaderAttrs(true, "Customer · revision 1");
            await interact(dom, appButton("Reverse columns"));
            assert.equal(document.querySelectorAll("th").length, 2);
            await interact(dom, appButton("Toggle amount"));
            assert.equal(document.querySelectorAll("th").length, 1);
            await interact(dom, appButton("Toggle amount"));
            await interact(dom, appButton("Reverse columns"));
            assert.match(document.querySelector("th").textContent, /Amount/);
            const restoredAmountHeader = document.querySelector('[data-testid="amount-header"]');
            assert.equal(restoredAmountHeader.getAttribute("title"), "Amount: order total in USD");
            assert.equal(restoredAmountHeader.getAttribute("aria-label"), "Amount");
            await interact(dom, headerAttrsButton);
            assert.equal(document.querySelector("thead th[data-testid], thead th[title], thead th[aria-label]"), null);
            assert.equal(document.querySelectorAll('thead th[scope="col"]').length, 2, "Both native column scopes remain after custom attributes are removed");
            assert.deepEqual([...document.querySelectorAll("thead th .vuetable-sort-button")].map(button => button.getAttribute("aria-label")).sort(), ["Sort by Amount", "Sort by Customer · revision 1"].sort(), "Native sort button accessible labels survive custom header attribute removal");
            assert.equal(nameHeader.id, defaultHeaderId);
            assert.equal(nameHeader.className, defaultHeaderClass);
            const rowsBeforeSorting = names();
            assert.equal(document.getElementById(defaultHeaderId), nameHeader, "Sorting uses the live keyed header");
            await interact(dom, nameHeader);
            assert.ok(nameHeader.classList.contains("sorted-asc"), "Ascending sort state still works with header attributes disabled");
            await interact(dom, nameHeader);
            assert.ok(nameHeader.classList.contains("sorted-desc"), "Descending sort state still works with header attributes disabled");
            assert.deepEqual(names(), rowsBeforeSorting, "The supplied data array retains its order without a data manager");
            await interact(dom, headerAttrsButton);
            assert.equal(nameHeader.getAttribute("aria-label"), "Customer · revision 1");
            assert.ok(nameHeader.classList.contains("sorted-desc"), "Reapplying header attributes preserves sort state");
          }
          if (slug === "filtering") {
            const tableScroller = document.querySelector(".filters-table-scroll");
            assert.ok(tableScroller?.querySelector(".vuetable"), "The table has a dedicated horizontal scroller on narrow screens");
            assert.equal(tableScroller.querySelector(".filters-toolbar, .filters-settings, .filters-pagination"), null, "Horizontal table scrolling must not move surrounding controls");
            const mode = [...document.querySelectorAll("select")].find(control => !control.multiple);
            const amounts = () => [...document.querySelectorAll("tbody tr[item-index]")].map(row => Number(row.lastElementChild.textContent.trim()));
            const sortBy = async field => {
              const button = document.querySelector(`button[aria-label="Sort by ${field}"]`);
              assert.ok(button, `${runtime}: ${field} exposes an accessible sort action`);
              await interact(dom, button);
              const direction = button.closest("th").getAttribute("aria-sort");
              assert.ok(["ascending", "descending"].includes(direction));
              assert.match(document.getElementById("filters-sort-status").textContent, new RegExp(`${field}.*${direction}`), "Visible sort status follows the table even when sort clicks stop bubbling");
            };
            const choices = () => [...document.querySelectorAll('[data-filter-field="status"] .example-filter-choice')];
            const selectedLabels = () => choices().filter(choice => choice.querySelector("input").checked).map(choice => choice.textContent.trim()).join();
            const chooseStatus = async label => {
              const choice = choices().find(choice => choice.textContent.trim() === label);
              assert.ok(choice, `App-owned ${label} checkbox is present`);
              await interact(dom, choice.querySelector("input"));
            };
            assert.equal(document.querySelectorAll("select[multiple]").length, 0);
            assert.equal(choices().length, 3);
            const state = () => JSON.parse(document.querySelector("pre").textContent);
            const waitForPagination = async (total, selectedStatus) => {
              for (let attempt = 0; attempt < 200; attempt++) {
                await new Promise(resolve => setTimeout(resolve, 10));
                assert.deepEqual(errors, [], runtime + "/" + slug);
                const pagination = state().pagination;
                if (pagination?.total === total && pagination.current_page === 1 && names().length === Math.min(total, 2) &&
                    (selectedStatus === undefined || selectedLabels() === selectedStatus)) return;
              }
              assert.fail(`FILTER-VUE26-MODE-SWITCH ${runtime}/${slug} mode=${mode.value}: pagination did not settle to total ${total}: ${JSON.stringify(state())}; rows=${JSON.stringify(names())}`);
            };
            assert.equal(state().pagination, null);
            assert.equal(names().length, 4);
            await sortBy("Amount");
            assert.deepEqual(amounts(), [10, 20, 30, 40], "Local Amount sorts numerically ascending");
            await sortBy("Amount");
            assert.deepEqual(amounts(), [40, 30, 20, 10], "Local Amount sorts numerically descending");
            for (const [field, ascending, descending] of [["Status", [40, 30, 20, 10], [10, 30, 20, 40]], ["Region", [10, 20, 40, 30], [30, 10, 20, 40]]]) {
              await sortBy(field);
              assert.deepEqual(amounts(), ascending, `Local ${field} ascending`);
              await sortBy(field);
              assert.deepEqual(amounts(), descending, `Local ${field} descending`);
            }
            await sortBy("Name");
            for (const dataMode of ["api", "manager"]) {
              mode.value = dataMode;
              mode.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
              await waitForPagination(4);
              assert.deepEqual([...document.querySelectorAll("tbody tr[item-index] td:first-child")].map(cell => cell.textContent.trim()), ["Alex", "Jordan"], "FILTER-VUE26-MODE-SWITCH: mode changes preserve Name ascending on the first page");
              assert.equal(state().pagination.total, 4);
              assert.equal(state().pagination.current_page, 1);
              for (const [field, ascending, descending] of [["Status", [40, 30], [10, 30]], ["Region", [10, 20], [30, 10]]]) {
                await sortBy(field);
                assert.deepEqual(amounts(), ascending, `${dataMode}: ${field} ascending before pagination`);
                await sortBy(field);
                assert.deepEqual(amounts(), descending, `${dataMode}: ${field} descending before pagination`);
              }
              await sortBy("Amount");
              assert.deepEqual(amounts(), [10, 20], `${dataMode}: ascending sort precedes pagination`);
              await sortBy("Amount");
              assert.deepEqual(amounts(), [40, 30], `${dataMode}: descending sort precedes pagination`);
              const nextPage = document.getElementById("filters-next");
              assert.ok(nextPage && !nextPage.disabled, `${dataMode}: second page is reachable`);
              await interact(dom, nextPage);
              assert.deepEqual(amounts(), [20, 10], `${dataMode}: page two retains descending order`);
              assert.equal(state().pagination.current_page, 2);
              await sortBy("Name");
              assert.equal(state().pagination.current_page, 1, "Changing sort returns to page one");
              assert.deepEqual(amounts(), [10, 20]);
              await chooseStatus("Closed");
              await waitForPagination(1);
              assert.equal(state().pagination.total, 1);
              assert.equal(state().pagination.current_page, 1);
              assert.match(document.querySelector("tbody").textContent, /Taylor/);
              await interact(dom, [...document.querySelectorAll("button")].find(button => button.textContent.trim() === "Clear filters"));
              await waitForPagination(4);
              const controlled = [...document.querySelectorAll("label")].find(label => label.textContent.includes("Controlled state")).querySelector("input");
              const accept = [...document.querySelectorAll("label")].find(label => label.textContent.includes("Accept proposals")).querySelector("input");
              await interact(dom, controlled);
              await chooseStatus("Closed");
              await waitForPagination(1, "Closed");
              assert.deepEqual(state().filters, { status: ["closed"] });
              assert.match(document.querySelector("tbody").textContent, /Taylor/);
              await interact(dom, accept);
              const requestsBeforeRejection = state().requests;
              await chooseStatus("Confirmed");
              await waitForPagination(1, "Closed");
              assert.deepEqual(state().filters, { status: ["closed"] });
              assert.equal(state().requests, requestsBeforeRejection);
              assert.match(document.querySelector("tbody").textContent, /Taylor/);
              await interact(dom, accept);
              await interact(dom, [...document.querySelectorAll("button")].find(button => button.textContent.trim() === "Clear filters"));
              await waitForPagination(4, "");
              await interact(dom, controlled);
            }
            assert.equal(document.getElementById("filters-accept").disabled, true, "Acceptance is disabled outside controlled state");
            assert.equal(document.getElementById("filters-sort").disabled, true, "Local sorting toggle does not pretend to control server sorting");
            const requestsBeforePresentation = state().requests;
            const amountsBeforePresentation = amounts();
            const paginationBeforePresentation = state().pagination;
            await interact(dom, document.getElementById("filters-hide"));
            assert.equal(document.querySelector('[data-filter-field="status"]'), null);
            assert.deepEqual(amounts(), amountsBeforePresentation, "Hiding a column preserves the loaded manager rows");
            await interact(dom, document.getElementById("filters-hide"));
            assert.equal(choices().length, 3);
            await interact(dom, document.getElementById("filters-fixed"));
            assert.ok(document.querySelector(".vuetable-body-wrapper.fixed-header"));
            assert.equal(document.querySelectorAll(".vuetable-filter-row").length, 1);
            await interact(dom, document.getElementById("filters-fixed"));
            assert.equal(document.querySelector(".vuetable-body-wrapper.fixed-header"), null);
            assert.equal(state().requests, requestsBeforePresentation, "Presentation changes do not request new data");
            assert.deepEqual(amounts(), amountsBeforePresentation, "Restoring normal headers preserves the loaded manager rows");
            assert.deepEqual(state().pagination, paginationBeforePresentation, "Presentation preserves pagination metadata");
            mode.value = "local";
            mode.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
            await new Promise(resolve => setTimeout(resolve, 50));
            await sortBy("Amount");
            await sortBy("Amount");
            assert.deepEqual(amounts(), [40, 30, 20, 10]);
            await interact(dom, document.getElementById("filters-sort"));
            assert.deepEqual(amounts(), [10, 30, 20, 40], "Local sorting disabled restores original source order");
            assert.equal(document.querySelector('button[aria-label="Sort by Amount"]'), null);
          }
          assert.deepEqual(errors, [], runtime + "/" + slug);
        } finally {
          dom.window.close();
        }
        if (slug === "sorting") {
          const { dom, errors } = await mountProject(directory);
          try {
            const heading = dom.window.document.querySelector("th.sortable");
            for (let click = 0; click < 3; click++) await interact(dom, heading);
            assert.ok(dom.window.document.querySelector("tbody tr").textContent.includes("Alex Morgan"));
            assert.deepEqual(errors, []);
          } finally { dom.window.close(); }
        }
        if (slug === "basic") {
          writeFileSync(join(directory, "App.vue"), project["App.vue"] + '\n<style scoped>.demo { color: red; }</style>');
          assert.throws(() => execFileSync(process.execPath, ["build.mjs"], { cwd: directory, stdio: "pipe" }), /Scoped styles/);
          writeFileSync(join(directory, "App.vue"), project["App.vue"] + '\n<style>.sfc-style-check { color: red; }</style>');
          execFileSync(process.execPath, ["build.mjs"], { cwd: directory, stdio: "pipe" });
          assert.match(readFileSync(join(directory, ".build/example.css"), "utf8"), /sfc-style-check/);
          if (runtime === "vue-3") {
            writeFileSync(join(directory, "App.vue"), project["App.vue"].replace("<script setup>", '<script setup lang="ts">\nconst compilerTypeCheck: number = 1;'));
            execFileSync(process.execPath, ["build.mjs"], { cwd: directory, stdio: "pipe" });
          }
          writeFileSync(join(directory, "App.vue"), project["App.vue"]);
          execFileSync(process.execPath, ["build.mjs"], { cwd: directory, stdio: "pipe" });
        }
        process.stdout.write("Validated " + runtime + "/" + slug + "\n");
      });
    }
  }
  assert.equal(count, 37);
});
