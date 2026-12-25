import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { JSDOM } from "jsdom";
import { transformSync } from "esbuild";
import { exportDemos } from "../scripts/export-docs-demos.mjs";
import { designSystemCss, inlineDesignSystem } from "../scripts/design-system.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const packageVersion = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version;
const runtimes = ["vue-2.6", "vue-2.7", "vue-3"];

function fixture (context) {
  const directory = mkdtempSync(join(realpathSync(tmpdir()), "docs-demo-export-"));
  context.after(() => rmSync(directory, { recursive: true, force: true }));
  const consumers = runtimes.map((name, index) => {
    const consumer = { name, version: ["2.6.14", "2.7.16", "3.5.46"][index], directory: join(directory, name) };
    mkdirSync(consumer.directory);
    for (const section of ["overview", "themes", "dnd", ...(name === "vue-3" ? ["factory"] : [])]) {
      const stem = section === "overview" ? "browser" : section === "factory" ? "factory-showcase" : section;
      const route = section === "overview" ? "" : `${section}/`;
      const navigation = runtimes.map(runtime => `<a data-demo-runtime="${runtime}" href="/${runtime}/${section === "factory" && runtime !== "vue-3" ? "" : route}">${runtime}</a>`).join("");
      const sections = ["overview", "themes", "dnd", ...(name === "vue-3" ? ["factory"] : [])].map(target => `<a data-demo-section="${target}" href="/${name}/${target === "overview" ? "" : `${target}/`}">${target}</a>`).join("");
      writeFileSync(join(consumer.directory, section === "overview" ? "index.html" : `${stem}.html`), `<!doctype html><html><head><link rel="stylesheet" href="./${stem}.css"></head><body>${navigation}${sections}${section === "themes" ? '<a href="../">Back</a><link rel="stylesheet" href="../browser.css">' : ""}<div>{{ value }}</div><script src="./${stem}.js"></script></body></html>`);
      writeFileSync(join(consumer.directory, `${stem}.js`), '// ../../.codex/project-notes/local/browser.js\n/*! Retained demo license */\nconst sample = "/vue-3/themes/"; const template = "{{ value }}"; const config = { env: {} }; const environment = config.env;');
      writeFileSync(join(consumer.directory, `${stem}.css`), `/* /Users/private/build/browser.css */\n/*! Retained CSS license */\n${section === "themes" ? '@import "../browser.css"; .example { color: red; }' : ".example { color: blue; }"}`);
    }
    for (const filename of ["package.json", ".env.local", "browser.js.map", "root-browser.html", "metafile.json", "fixture.json"]) writeFileSync(join(consumer.directory, filename), "PRIVATE");
    mkdirSync(join(consumer.directory, "node_modules"));
    writeFileSync(join(consumer.directory, "node_modules", "private.js"), "PRIVATE");
    return consumer;
  });
  const manifestPath = join(directory, "consumers.json");
  const metadata = { schemaVersion: 1, packageVersion, consumers };
  const save = () => writeFileSync(manifestPath, JSON.stringify(metadata));
  save();
  return { directory, manifestPath, metadata, save, outDir: join(directory, "website/.generated/public/examples"), expectedPackageVersion: packageVersion };
}

function filesIn (directory, prefix = "") {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? filesIn(join(directory, entry.name), `${prefix}${entry.name}/`) : [`${prefix}${entry.name}`]).sort();
}

function themesFixture (context) {
  const options = fixture(context);
  const template = readFileSync(join(root, "demo/themes.html"), "utf8");
  for (const consumer of options.metadata.consumers) {
    writeFileSync(join(consumer.directory, "themes.html"), template.replaceAll("{{CURRENT_RUNTIME}}", consumer.name).replaceAll("{{VUE_VERSION}}", consumer.version));
  }
  exportDemos(options);
  return options;
}

function realPagesFixture (context) {
  const options = fixture(context);
  for (const consumer of options.metadata.consumers) {
    for (const [template, filename] of [["showcase", "index"], ["themes", "themes"], ["dnd", "dnd"], ...(consumer.name === "vue-3" ? [["factory", "factory-showcase"]] : [])]) {
      const html = readFileSync(join(root, `demo/${template}.html`), "utf8");
      writeFileSync(join(consumer.directory, `${filename}.html`), inlineDesignSystem(html).replaceAll("{{RUNTIME_PATH}}", ".").replaceAll("{{CURRENT_RUNTIME}}", consumer.name).replaceAll("{{VUE_VERSION}}", consumer.version));
    }
  }
  return options;
}

async function openEmbed (options, page, example, prepare = () => {}) {
  const dom = new JSDOM(readFileSync(join(options.outDir, page), "utf8"), { url: `https://docs.example/vuetable-next/examples/${page}?embed=docs&example=${example}&theme=dark`, runScripts: "outside-only" });
  dom.window.requestAnimationFrame = callback => dom.window.setTimeout(callback, 0);
  prepare(dom.window.document);
  const before = [...dom.window.document.querySelectorAll("button, select, a")].map(control => control.className);
  dom.window.eval(dom.window.document.querySelector("script[data-docs-embed]").textContent);
  await new Promise(resolve => dom.window.setTimeout(resolve, 10));
  return { dom, document: dom.window.document, before };
}

function sharedToken (name, theme) {
  const [, light, dark] = designSystemCss().match(new RegExp(`--ds-${name}: var\\(--ds-if-light, (.+?)\\) var\\(--ds-if-dark, (.+?)\\);`));
  return theme === "dark" ? dark : light;
}

function splitSelectors (text) {
  let depth = 0;
  return Array.from(text).reduce((parts, character) => {
    if ("([".includes(character)) depth += 1;
    if (")]".includes(character)) depth -= 1;
    if (character === "," && !depth) parts.push("");
    else parts[parts.length - 1] += character;
    return parts;
  }, [""]).map(part => part.trim());
}

function specificity (selector) {
  let weight = 0;
  let rest = selector;
  for (let match = /:(is|not|where)\(/.exec(rest); match; match = /:(is|not|where)\(/.exec(rest)) {
    const start = match.index + match[0].length;
    let end = start;
    for (let depth = 1; depth; end += 1) depth += { "(": 1, ")": -1 }[rest[end]] || 0;
    if (match[1] !== "where") weight += Math.max(...splitSelectors(rest.slice(start, end - 1)).map(specificity));
    rest = rest.slice(0, match.index) + rest.slice(end);
  }
  rest = rest.replace(/\[[^\]]*\]/g, () => { weight += 100; return ""; });
  const count = pattern => (rest.match(pattern) || []).length;
  return weight + count(/#[\w-]+/g) * 10000 + count(/[.:][\w-]+/g) * 100 + count(/(?:^|[\s>+~])[a-z][\w-]*/gi);
}

function winningRule (element, property) {
  return [...element.ownerDocument.styleSheets].flatMap(sheet => [...sheet.cssRules])
    .filter(rule => rule.selectorText && Array.from(rule.style).some(name => property.test(name)))
    .flatMap(rule => splitSelectors(rule.selectorText).filter(selector => !selector.includes("::") && element.matches(selector)).map(selector => ({ selector, style: rule.style, weight: specificity(selector) })))
    .sort((first, second) => first.weight - second.weight).at(-1);
}

const lookProperties = [/^color$/, /^background(?:-color)?$/, /^background(?:-image)?$/, /^border(?:-color)?$/, /^border-radius$/, /^box-shadow$/, /^padding$/, /^transition$/];

function snapshot (directory) {
  return filesIn(directory).map(filename => [filename, readFileSync(join(directory, filename)).toString("base64")]);
}

test("exports ten pages and twenty transformed assets with working navigation and licenses", context => {
  const options = fixture(context);
  const result = exportDemos(options);
  assert.equal(result.packageVersion, packageVersion);
  assert.equal(result.pages.length, 10);
  assert.equal(result.files.length, 30);
  assert.deepEqual([...result.files].sort(), filesIn(options.outDir));
  const exported = new Set(result.files);
  for (const filename of result.files) assert.match(filename, /^vue-(?:2\.6|2\.7|3)\/(?:[a-z-]+\/)?[a-z.-]+$/);
  for (const filename of result.files.filter(filename => !filename.endsWith(".html"))) {
    const [runtime] = filename.split("/");
    const source = readFileSync(join(options.directory, runtime, filename.split("/").at(-1)), "utf8");
    const exportedText = readFileSync(join(options.outDir, filename), "utf8");
    assert.equal(exportedText, transformSync(source, { loader: filename.endsWith(".js") ? "js" : "css", minify: true, legalComments: "eof" }).code);
    assert.ok(!exportedText.includes(".codex/project-notes") && !exportedText.includes("/Users/private"));
    assert.match(exportedText, /Retained (?:demo|CSS) license/);
  }
  for (const filename of result.pages) {
    const pageUrl = new URL(`/vuetable-next/examples/${filename}`, "https://docs.example");
    const dom = new JSDOM(readFileSync(join(options.outDir, filename), "utf8"));
    try {
      for (const element of dom.window.document.querySelectorAll("[href],[src]")) {
        const href = element.getAttribute("href") ?? element.getAttribute("src");
        const url = new URL(href, pageUrl);
        if (url.pathname === "/vuetable-next/demos") continue;
        if (element.matches('link[rel="icon"][type="image/svg+xml"]') && href === "/vuetable-next/images/vuetable-mark.svg") continue;
        assert.ok(url.pathname.startsWith("/vuetable-next/examples/"), href);
        let destination = url.pathname.slice("/vuetable-next/examples/".length);
        if (destination.endsWith("/")) destination += "index.html";
        assert.ok(exported.has(destination), `${filename} -> ${href}`);
      }
      for (const element of dom.window.document.querySelectorAll("[data-demo-runtime]")) {
        const runtime = element.getAttribute("data-demo-runtime");
        const section = filename.split("/").length === 2 ? "" : filename.split("/")[1];
        assert.equal(element.getAttribute("href"), `/vuetable-next/examples/${runtime}/${section && !(section === "factory" && runtime !== "vue-3") ? `${section}/` : ""}`);
      }
    } finally {
      dom.window.close();
    }
  }
  assert.ok(!result.files.some(filename => /PRIVATE|node_modules|\.json|\.map|\.env|fixture/.test(filename)));
  const previous = snapshot(options.outDir);
  assert.deepEqual(exportDemos(options), result);
  assert.deepEqual(snapshot(options.outDir), previous);
});

test("fully minifies executable demo scripts while preserving behavior and legal comments", context => {
  const options = fixture(context);
  const source = `/*! Executable demo license */
(() => {
  function summarizeDemoValues (demoInputValues) {
    if (false) {
      throw new Error("Unreachable demo branch");
    }
    let accumulatedDemoTotal = 0;
    for (const currentDemoValue of demoInputValues) {
      accumulatedDemoTotal += currentDemoValue;
    }
    return { total: accumulatedDemoTotal, count: demoInputValues.length };
  }
  globalThis.docsDemoSummary = summarizeDemoValues;
})();
`;
  for (const consumer of options.metadata.consumers) writeFileSync(join(consumer.directory, "browser.js"), source);
  exportDemos(options);
  for (const runtime of runtimes) {
    const exported = readFileSync(join(options.outDir, runtime, "browser.js"), "utf8");
    const sandbox = {};
    runInNewContext(exported, sandbox);
    for (const [values, total, count] of [[[2, 4, 6], 12, 3], [[], 0, 0], [[-3, 1], -2, 2]]) {
      const summary = sandbox.docsDemoSummary(values);
      assert.equal(summary.total, total, runtime);
      assert.equal(summary.count, count, runtime);
    }
    assert.match(exported, /\/\*! Executable demo license \*\//);
    assert.doesNotMatch(exported, /summarizeDemoValues|demoInputValues|accumulatedDemoTotal|currentDemoValue/, runtime);
    assert.doesNotMatch(exported, /Unreachable demo branch/, runtime);
    assert.doesNotMatch(exported.replace(/\/\*![\s\S]*?\*\//g, "").trim(), /\n| {2}/, runtime);
    assert.ok(exported.length < source.length / 2, runtime);
  }
});

test("requires a fresh full manifest and the current expected package version", context => {
  const options = fixture(context);
  assert.throws(() => exportDemos({ ...options, expectedPackageVersion: undefined }), /expectedPackageVersion/);
  assert.throws(() => exportDemos({ ...options, expectedPackageVersion: "0.0.0" }), /version/i);
  options.metadata.packageVersion = "0.0.0";
  options.save();
  assert.throws(() => exportDemos(options), /version/i);
  options.metadata.packageVersion = packageVersion;
  options.metadata.consumers[1].name = "vue-2.6";
  options.save();
  assert.throws(() => exportDemos(options), /runtime/i);
});

test("hero embeds keep the real runtime and only enable the explicit compact preview mode", context => {
  const options = fixture(context);
  exportDemos(options);
  for (const runtime of runtimes) {
    const html = readFileSync(join(options.outDir, runtime, "index.html"), "utf8");
    for (const [query, expected] of [["", null], ["?embed=other", null], ["?embed=hero&theme=dark", "dark"], ["?embed=hero&theme=unexpected", "light"]]) {
      const dom = new JSDOM(html, { url: `https://docs.example/vuetable-next/examples/${runtime}/${query}`, runScripts: "outside-only" });
      try {
        const script = dom.window.document.querySelector("script[data-hero-embed]");
        assert.ok(script, `${runtime} needs the compact preview bootstrap`);
        dom.window.eval(script.textContent);
        assert.equal(dom.window.document.documentElement.getAttribute("data-hero-theme"), expected);
        assert.ok(dom.window.document.querySelector('script[src="./browser.js"]'), "The preview must retain the real packed runtime bundle");
      } finally {
        dom.window.close();
      }
    }
    const themes = new JSDOM(readFileSync(join(options.outDir, runtime, "themes/index.html"), "utf8"));
    assert.equal(themes.window.document.querySelector("script[data-hero-embed]"), null);
    themes.window.close();
  }
});

test("DESIGN-001 every exported page carries the shared stylesheet itself exactly once under any base", context => {
  const options = realPagesFixture(context);
  const stale = join(options.metadata.consumers[0].directory, "dnd.html");
  writeFileSync(stale, readFileSync(stale, "utf8").replace(designSystemCss(), ".ds-button { color: red; }"));
  const linked = join(options.metadata.consumers[1].directory, "dnd.html");
  writeFileSync(linked, readFileSync(join(root, "demo/dnd.html"), "utf8").replaceAll("{{CURRENT_RUNTIME}}", "vue-2.7").replaceAll("{{VUE_VERSION}}", "2.7.16"));
  for (const base of ["/", "/nested/project/"]) {
    const { pages } = exportDemos({ ...options, base });
    assert.equal(pages.length, 10);
    for (const page of pages) {
      const html = readFileSync(join(options.outDir, page), "utf8");
      const dom = new JSDOM(html);
      const shared = dom.window.document.querySelectorAll("[data-design-system]");
      assert.equal(shared.length, 1, page);
      assert.equal(shared[0].tagName, "STYLE", page);
      assert.equal(shared[0].textContent.trim(), designSystemCss(), `${page} must use the current source, not an older consumer copy`);
      assert.doesNotMatch(html, /design-system\.css/, `${page} must not depend on an extra file`);
      for (const later of dom.window.document.querySelectorAll("style:not([data-design-system])")) assert.ok(shared[0].compareDocumentPosition(later) & 4, `${page}: layout must follow the shared styles`);
      dom.window.close();
    }
  }
});

test("PAG-DEMO-001: active pagination controls use the shared accent state in the real fixture", context => {
  const options = fixture(context);
  exportDemos(options);
  const source = readFileSync(join(root, "test/consumers/docs-browser.cjs"), "utf8");
  for (const name of ["pagination-toggle", "pagination-button"]) {
    assert.equal(source.split(`class: "${name} ds-button ds-compact"`).length, 3, `${name} adopts the shared button in Vue 2 and Vue 3`);
  }
  assert.doesNotMatch(source, /element\("button", legacy \? \{ (?!class: "[^"]*ds-button ds-compact")/, "Every rendered documentation button uses the shared class");
  const dom = new JSDOM(readFileSync(join(options.outDir, "vue-3/index.html"), "utf8"));
  try {
    const { document } = dom.window;
    document.documentElement.dataset.docsExample = "pagination";
    document.documentElement.dataset.docsTheme = "dark";
    document.body.innerHTML = '<button class="pagination-toggle ds-button" aria-pressed="true">Custom buttons</button><button class="pagination-button ds-button" aria-current="page">1</button><button class="pagination-button ds-button">2</button>';
    const [toggle, current, other] = document.querySelectorAll("button");
    for (const control of [toggle, current]) {
      assert.equal(winningRule(control, /^color$/).style.getPropertyValue("color"), "var(--ds-accent)");
      assert.equal(winningRule(control, /^border-color$/).style.getPropertyValue("border-color"), "var(--ds-accent)");
    }
    assert.equal(winningRule(other, /^color$/).style.getPropertyValue("color"), "var(--ds-text)");
  } finally {
    dom.window.close();
  }
});

test("documentation embeds adopt shared controls without touching table controls or hidden sections", async context => {
  const options = realPagesFixture(context);
  exportDemos(options);
  const showcase = await openEmbed(options, "vue-3/index.html", "columns", document => {
    document.querySelector("#columns-section").insertAdjacentHTML("beforeend", '<table><tbody><tr><td><button id="cell-control">Row action</button></td></tr></tbody></table>');
  });
  try {
    const controls = [...showcase.document.querySelectorAll("#columns-section .actions > button")];
    assert.equal(controls.length, 4);
    for (const control of controls) {
      assert.ok(control.matches(".ds-button.ds-compact"), control.id);
      const active = control.getAttribute("aria-pressed") === "true";
      for (const property of lookProperties) assert.match(winningRule(control, property).selector, /\.ds-(?:button|compact)/, `${control.id}: ${property} must come from the shared stylesheet`);
      assert.equal(winningRule(control, /^color$/).style.getPropertyValue("color"), active ? "var(--ds-accent)" : "var(--ds-text)", control.id);
      const edge = winningRule(control, /^border(?:-color)?$/).style;
      assert.equal(edge.getPropertyValue("border-color") || edge.getPropertyValue("border"), active ? "var(--ds-accent)" : "1px solid var(--ds-line)", control.id);
    }
    assert.equal(showcase.document.querySelector("#cell-control").className, "");
    assert.equal(showcase.document.querySelector("#replace").className, "", "Hidden showcase sections keep their own theme");
  } finally {
    showcase.dom.window.close();
  }
  const factory = await openEmbed(options, "vue-3/factory/index.html", "factory", document => {
    document.querySelector("#orders").innerHTML = '<table><tbody><tr><td><button data-action="detail">Details</button></td></tr></tbody></table>';
  });
  try {
    for (const [id, shared] of [["reload-orders", /\.ds-(?:button|compact)/], ["clear-selection", /\.ds-(?:button|compact)/], ["per-page", /\.ds-field/]]) {
      const control = factory.document.getElementById(id);
      for (const property of lookProperties.filter(property => id !== "per-page" || !/shadow|image/.test(property.source))) assert.match(winningRule(control, property).selector, shared, `${id}: ${property} must come from the shared stylesheet`);
    }
    assert.equal(factory.document.querySelector('[data-action="detail"]').className, "");
  } finally {
    factory.dom.window.close();
  }
  for (const runtime of runtimes) {
    const dnd = await openEmbed(options, `${runtime}/dnd/index.html`, "drag-and-drop", document => {
      document.querySelector("#dnd-wrapper").innerHTML = '<table><tbody><tr><td><button class="vuetable-drag-handle">↕</button></td></tr></tbody></table>';
    });
    try {
      assert.deepEqual([...dnd.document.querySelectorAll("button, select, a")].map(control => control.className), dnd.before, "The drag page already uses the shared controls");
      assert.equal(winningRule(dnd.document.querySelector(".vuetable-drag-handle"), /^padding$/).style.getPropertyValue("padding"), "0", "Embeds must not resize drag handles");
      const link = dnd.document.querySelector("a[data-demo-runtime]");
      link.setAttribute("aria-current", "page");
      const active = [dnd.document.querySelector("#dnd-tab-wrapper"), dnd.document.querySelector("#dnd-icons"), link];
      for (const property of [/^color$/, /^background(?:-image)?$/, /^border(?:-color)?$/]) {
        const [tab, ...others] = active.map(control => winningRule(control, property));
        for (const other of others) assert.equal(other.style, tab.style, "Tabs, toggles and current links share one active rule");
      }
      assert.equal(winningRule(active[0], /^color$/).style.getPropertyValue("color"), "var(--ds-accent)");
      for (const control of dnd.document.querySelectorAll("button:not(.vuetable-drag-handle)")) {
        for (const property of lookProperties) assert.match(winningRule(control, property).selector, /\.ds-(?:button|tab|compact)/, `${control.id}: ${property} must come from the shared stylesheet`);
      }
    } finally {
      dnd.dom.window.close();
    }
  }
});

test("DOCS-FILTER-01: filtering embeds use shared controls and readable documentation colors", async context => {
  const options = realPagesFixture(context);
  exportDemos(options);
  for (const runtime of runtimes) {
    const { dom, document } = await openEmbed(options, `${runtime}/index.html`, "filtering", page => {
      page.querySelector("#filters-table").innerHTML = '<table class="vuetable vuetable-styled"><thead><tr class="vuetable-filter-row"><td class="vuetable-filter-cell vuetable-semantic-filter-cell"><fieldset class="example-filter-control"><label class="example-filter-choice" data-selected="true"><input type="checkbox" checked><span>New</span></label><label class="example-filter-choice" data-selected="false"><input type="checkbox"><span>Closed</span></label></fieldset></td></tr></thead></table>';
      const semantic = page.createElement("style");
      semantic.textContent = readFileSync(join(root, "src/styles/semantic.css"), "utf8");
      page.head.append(semantic);
    });
    try {
      const section = document.querySelector("#filters-section");
      assert.deepEqual([...document.querySelectorAll("[data-docs-active]")], [section], `${runtime}: only the filtering section is active`);
      for (const id of ["clear", "previous", "next", "sort", "controlled", "accept", "hide", "fixed"]) {
        const control = document.getElementById(`filters-${id}`);
        assert.ok(control.matches(".ds-button.ds-compact"), id);
        for (const property of lookProperties) assert.match(winningRule(control, property).selector, /\.ds-(?:button|compact)/, `${id}: ${property} must come from the shared stylesheet`);
      }
      const mode = document.getElementById("filters-mode");
      assert.ok(mode.matches(".ds-field"));
      for (const property of lookProperties.filter(property => !/shadow|image/.test(property.source))) assert.match(winningRule(mode, property).selector, /\.ds-field/, `mode: ${property} must come from the shared stylesheet`);
      const tokens = winningRule(section, /^--example-filter-bg$/).style;
      for (const [name, token] of [["bg", "bg"], ["fg", "fg"], ["soft", "soft"], ["line", "line"], ["accent", "accent"]]) {
        assert.match(tokens.getPropertyValue(`--example-filter-${name}`), new RegExp(`^var\\(--docs-${token}, #[\\da-f]{3,6}\\)$`), `${name} follows the documentation theme and keeps a standalone fallback`);
      }
      const [selected, available] = section.querySelectorAll(".example-filter-choice");
      for (const [element, background] of [[section.querySelector(".vuetable-filter-cell"), "soft"], [selected, "soft"], [available, "bg"]]) {
        assert.equal(winningRule(element, /^background$/).style.getPropertyValue("background"), `var(--example-filter-${background})`, `${runtime}: ${element.className} background`);
        assert.equal(winningRule(element, /^color$/).style.getPropertyValue("color"), "var(--example-filter-fg)", `${runtime}: ${element.className} color`);
      }
      assert.equal(section.querySelector("input").className, "", "Embeds must not restyle controls inside the table");
    } finally { dom.window.close(); }
  }
  const luminance = hex => {
    const channels = hex.match(/[\da-f]{2}/gi).map(channel => {
      const value = Number.parseInt(channel, 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  };
  for (const theme of ["light", "dark"]) {
    for (const surface of ["bg", "surface-soft"]) {
      const values = [luminance(sharedToken("text", theme)), luminance(sharedToken(surface, theme))];
      const contrast = (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
      assert.ok(contrast >= 4.5, `${theme}: filter text contrast ${contrast} on ${surface} must meet AA`);
    }
  }
});

test("MOTION-001 refined: real Themes embeds exclude shared glass and shine in both Tailwind states", async context => {
  const options = themesFixture(context);
  for (const runtime of runtimes) {
    const { dom, document, before } = await openEmbed(options, `${runtime}/themes/index.html`, "themes");
    try {
      assert.deepEqual([...document.querySelectorAll("button, select, a")].map(control => control.className), before, "Themes embeds keep their own controls");
      const surface = document.querySelector("#themes-tailwind-surface");
      const button = document.querySelector("#themes-dark-toggle");
      const rulesIn = rules => [...rules].flatMap(rule => rule.cssRules ? rulesIn(rule.cssRules) : [rule]);
      const effectRules = [...document.styleSheets].flatMap(sheet => rulesIn(sheet.cssRules)).filter(rule => rule.selectorText?.includes(".ds-"));
      assert.ok(effectRules.length > 0);
      const darkRule = [...document.styleSheets].flatMap(sheet => [...sheet.cssRules]).find(rule => rule.selectorText === '#themes-tailwind-surface.dark .demo-actions button[aria-pressed="true"]');
      assert.equal(darkRule.style.getPropertyValue("background"), "#0f766e");
      assert.equal(darkRule.style.getPropertyValue("color"), "white");
      assert.equal(darkRule.style.getPropertyValue("border-color"), "#5eead4");
      for (const dark of [false, true]) {
        surface.classList.toggle("dark", dark);
        button.setAttribute("aria-pressed", String(dark));
        for (const rule of effectRules) {
          const selector = rule.selectorText.replaceAll("::after", "");
          assert.equal(document.querySelector(selector), null, `Themes must not match ${selector}`);
        }
        const computed = dom.window.getComputedStyle(button);
        assert.ok(["", "none"].includes(computed.backgroundImage));
        assert.equal(button.matches(darkRule.selectorText), dark);
      }
    } finally {
      dom.window.close();
    }
  }
});

test("MOTION-002: real Themes embeds retain headings and skin only the default table", context => {
  const options = themesFixture(context);
  const dom = new JSDOM(readFileSync(join(options.outDir, "vue-3/themes/index.html"), "utf8"));
  try {
    const { document } = dom.window;
    document.documentElement.dataset.docsExample = "themes";
    const cards = [...document.querySelectorAll("main > section.demo-card")];
    assert.equal(cards.length, 3);
    for (const card of cards) {
      card.setAttribute("data-docs-active", "");
      assert.notEqual(dom.window.getComputedStyle(card.querySelector("h2")).display, "none");
    }
    const rules = [...document.styleSheets].flatMap(sheet => [...sheet.cssRules]);
    const tableRule = rules.find(rule => rule.selectorText === 'html[data-docs-example="themes"] #themes-default table');
    assert.ok(tableRule);
    assert.equal(tableRule.style.getPropertyValue("font"), "inherit");
    assert.equal(tableRule.style.getPropertyValue("background"), "var(--docs-bg)");
    assert.equal(tableRule.style.getPropertyValue("color"), "var(--docs-fg)");
    assert.equal(tableRule.style.getPropertyValue("--vuetable-fixed-background"), "var(--docs-bg)");
    assert.equal(tableRule.style.getPropertyValue("--vuetable-fixed-header-background"), "var(--docs-soft)");
    assert.equal(tableRule.style.getPropertyValue("--vuetable-fixed-footer-background"), "var(--docs-bg)");
    for (const theme of ["light", "dark"]) {
      document.documentElement.dataset.docsTheme = theme;
      const computed = dom.window.getComputedStyle(document.documentElement);
      for (const [alias, token, color] of [
        ["--docs-bg", "bg", theme === "dark" ? "#0c1020" : "#fafbff"],
        ["--docs-fg", "text", theme === "dark" ? "#edf0ff" : "#20243c"],
        ["--docs-soft", "surface-soft", theme === "dark" ? "#141a2e" : "#f0f2fa"]
      ]) {
        assert.equal(computed.getPropertyValue(alias).trim(), `var(--ds-${token})`);
        assert.equal(sharedToken(token, theme), color);
      }
    }
    for (const target of ["default", "raw", "tailwind"]) {
      document.querySelector(`#themes-${target}`).innerHTML = '<table><thead><tr><th class="vuetable-fixed-column">Campaign</th></tr></thead><tbody><tr><td class="vuetable-fixed-column">Autumn</td></tr></tbody></table>';
    }
    const skinRules = rules.filter(rule => rule.selectorText?.includes('html[data-docs-example="themes"] #themes-default') && !rule.selectorText.includes(":hover"));
    assert.ok(skinRules.length >= 3);
    for (const rule of skinRules) {
      assert.ok(document.querySelector(`#themes-default`).querySelector(rule.selectorText));
      for (const target of ["raw", "tailwind"]) assert.equal(document.querySelector(`#themes-${target}`).querySelector(rule.selectorText), null);
    }
    const cellRule = skinRules.find(rule => rule.selectorText.endsWith(":is(th, td)"));
    assert.equal(cellRule?.style.getPropertyValue("text-align"), "left");
    assert.equal(cellRule?.style.getPropertyValue("padding"), "12px");
    const cardRule = rules.find(rule => rule.selectorText === 'html[data-docs-example="themes"] section.demo-card[data-docs-active]');
    assert.equal(cardRule?.style.getPropertyValue("border"), "1px solid var(--docs-line)");
    assert.equal(cardRule?.style.getPropertyValue("padding"), "12px");
  } finally {
    dom.window.close();
  }
});

test("MOTION-003: default Themes sortable header hover overrides the legacy color with AA contrast", context => {
  const options = themesFixture(context);
  const dom = new JSDOM(readFileSync(join(options.outDir, "vue-3/themes/index.html"), "utf8"));
  try {
    const { document } = dom.window;
    document.documentElement.dataset.docsExample = "themes";
    const legacyStyle = document.createElement("style");
    legacyStyle.textContent = readFileSync(join(root, "src/styles/semantic.css"), "utf8");
    document.head.append(legacyStyle);
    for (const target of ["default", "raw", "tailwind"]) {
      document.querySelector(`#themes-${target}`).innerHTML = '<table class="vuetable vuetable-styled"><thead><tr><th class="sortable vuetable-fixed-column vuetable-fixed-header">Campaign</th></tr></thead></table>';
    }
    const rules = [...document.styleSheets].flatMap(sheet => [...sheet.cssRules]);
    const hoverRules = rules.filter(rule => rule.selectorText?.endsWith("th.sortable:hover") && document.querySelector(`#themes-default th`).matches(rule.selectorText.replace(":hover", "")));
    const specificity = selector => [
      (selector.match(/#[\w-]+/g) || []).length,
      (selector.match(/\.[\w-]+|\[[^\]]+\]|:[\w-]+/g) || []).length,
      (selector.match(/(?:^|[\s>+~])[a-z][\w-]*/gi) || []).length
    ];
    const compareSpecificity = (first, second) => {
      const firstWeight = specificity(first.selectorText);
      const secondWeight = specificity(second.selectorText);
      return firstWeight[0] - secondWeight[0] || firstWeight[1] - secondWeight[1] || firstWeight[2] - secondWeight[2];
    };
    const winner = hoverRules.toSorted(compareSpecificity).at(-1);
    assert.equal(winner.style.getPropertyValue("color"), "var(--docs-accent)");
    assert.equal(winner.style.getPropertyPriority("color"), "");
    assert.ok(compareSpecificity(winner, hoverRules.find(rule => rule.style.color === "#2185d0")) > 0);
    for (const target of ["raw", "tailwind"]) assert.equal(document.querySelector(`#themes-${target} th`).matches(winner.selectorText.replace(":hover", "")), false);
    const luminance = hex => {
      const channels = hex.match(/[\da-f]{2}/gi).map(channel => {
        const value = Number.parseInt(channel, 16) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
    };
    for (const theme of ["light", "dark"]) {
      const foreground = luminance(sharedToken("accent", theme));
      const background = luminance(sharedToken("surface-soft", theme));
      const contrast = (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
      assert.ok(contrast >= 4.5, `${theme} hover contrast ${contrast} must meet AA`);
    }
  } finally {
    dom.window.close();
  }
});

test("documentation embeds activate only the requested feature and report real readiness and failures", async context => {
  const options = fixture(context);
  exportDemos(options);
  const html = readFileSync(join(options.outDir, "vue-3/index.html"), "utf8");
  for (const [query, expected] of [["", null], ["?embed=hero", null], ["?embed=docs&example=unknown", null], ["?embed=docs&example=basic&theme=dark", "basic"]]) {
    const dom = new JSDOM(html, { url: `https://docs.example/vuetable-next/examples/vue-3/${query}`, runScripts: "outside-only" });
    try {
      const { window } = dom;
      window.document.body.innerHTML += '<main><section id="docs-example" hidden><table><tbody><tr><td>Real row</td></tr></tbody></table><pre id="docs-example-state">{"errors":[]}</pre></section><section id="columns-section"><table></table></section></main>';
      const messages = [];
      Object.defineProperty(window, "parent", { value: { postMessage: (message, origin) => messages.push({ message, origin }) } });
      window.requestAnimationFrame = callback => window.setTimeout(callback, 0);
      window.eval(window.document.querySelector("script[data-docs-embed]").textContent);
      await new Promise(resolve => window.setTimeout(resolve, 10));
      assert.equal(window.document.documentElement.dataset.docsExample || null, expected);
      if (!expected) {
        assert.equal(messages.length, 0);
        assert.equal(window.document.getElementById("docs-example").hidden, true);
        continue;
      }
      assert.equal(window.document.documentElement.dataset.docsTheme, "dark");
      assert.equal(window.document.getElementById("docs-example").hidden, false);
      assert.equal(window.document.querySelectorAll("[data-docs-active]").length, 1);
      assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1))), { message: { type: "vuetable-docs-size", example: "basic", height: 180, ready: true, error: false }, origin: "https://docs.example" });
      window.document.getElementById("docs-example-state").textContent = '{"errors":["Render failed"]}';
      await new Promise(resolve => window.setTimeout(resolve, 10));
      assert.equal(messages.at(-1).message.ready, false);
      assert.equal(messages.at(-1).message.error, true);
    } finally { dom.window.close(); }
  }
});

test("DOCS-R01 factory embeds keep the event log and its containing block visible", async context => {
  const options = fixture(context);
  exportDemos(options);
  const dom = new JSDOM(readFileSync(join(options.outDir, "vue-3/factory/index.html"), "utf8"), {
    url: "https://docs.example/vuetable-next/examples/vue-3/factory/?embed=docs&example=factory", runScripts: "outside-only"
  });
  try {
    const { window } = dom;
    const main = new JSDOM(readFileSync(join(root, "demo/factory.html"), "utf8")).window;
    window.document.body.append(window.document.importNode(main.document.querySelector("main"), true));
    main.close();
    window.requestAnimationFrame = callback => window.setTimeout(callback, 0);
    window.eval(window.document.querySelector("script[data-docs-embed]").textContent);
    await new Promise(resolve => window.setTimeout(resolve, 10));
    for (let element = window.document.getElementById("event-log"); element; element = element.parentElement) {
      assert.notEqual(window.getComputedStyle(element).display, "none", element.outerHTML);
      assert.equal(element.hidden, false);
    }
  } finally { dom.window.close(); }
});

test("DOCS-R02 selected fixture reporters block readiness even with a rendered table", async context => {
  const options = fixture(context);
  exportDemos(options);
  for (const [example, reporter, healthy, failure, section] of [
    ["themes", "themes-result", '{"errors":[]}', '{"errors":["Render failed"]}', 'class="demo-card"'],
    ["drag-and-drop", "dnd-result", '{"errors":[]}', '{"errors":["Render failed"]}', 'class="card"'],
    ["factory", "runtime-status", "Vue 3.5.46 · No runtime errors", "Runtime error: Render failed", 'class="card"'],
    ["columns", "columns-result", '{"errors":[]}', '{"errors":["Render failed"]}', 'id="columns-section"'],
    ["groups", "result", '{"errors":[]}', '{"errors":["Render failed"]}', 'aria-labelledby="layout-title"'],
    ["fixed-columns", "result", '{"errors":[]}', '{"errors":["Render failed"]}', 'aria-labelledby="pinned-title"'],
    ["merged-cells", "spans-status", "Merges enabled · normal header · Vue 3.5.46", "Runtime error: Render failed", 'id="cell-spans"'],
    ["details", "details-result", '{"errors":[]}', '{"errors":["Render failed"]}', 'id="details-section"'],
    ["filtering", "filters-result", '{"errors":[]}', '{"errors":["Render failed"]}', 'id="filters-section"']
  ]) {
    const directory = { themes: "themes/", "drag-and-drop": "dnd/", factory: "factory/" }[example] || "";
    const dom = new JSDOM(readFileSync(join(options.outDir, `vue-3/${directory}index.html`), "utf8"), {
      url: `https://docs.example/vuetable-next/examples/vue-3/${example}/?embed=docs&example=${example}`, runScripts: "outside-only"
    });
    try {
      const { window } = dom;
      window.document.body.innerHTML += `<main><section ${section}><table><tbody><tr><td>Rendered row</td></tr></tbody></table></section><pre id="${reporter}"></pre><pre id="docs-example-state">{"errors":[]}</pre></main>`;
      window.document.getElementById(reporter).textContent = healthy;
      const messages = [];
      Object.defineProperty(window, "parent", { value: { postMessage: message => messages.push(message) } });
      window.requestAnimationFrame = callback => window.setTimeout(callback, 0);
      window.eval(window.document.querySelector("script[data-docs-embed]").textContent);
      await new Promise(resolve => window.setTimeout(resolve, 10));
      assert.equal(messages.at(-1).ready, true, example);
      assert.equal(messages.at(-1).error, false, example);
      window.document.getElementById(reporter).textContent = failure;
      await new Promise(resolve => window.setTimeout(resolve, 10));
      assert.ok(window.document.querySelector("table"));
      assert.equal(messages.at(-1).ready, false, example);
      assert.equal(messages.at(-1).error, true, example);
      window.document.getElementById(reporter).textContent = healthy;
      window.document.getElementById("docs-example-state").textContent = '{"errors":["Unrelated overview failure"]}';
      await new Promise(resolve => window.setTimeout(resolve, 10));
      assert.equal(messages.at(-1).ready, true, example);
      assert.equal(messages.at(-1).error, false, example);
    } finally { dom.window.close(); }
  }
});

test("missing assets and root-only fixtures fail without damaging the previous export", context => {
  const options = fixture(context);
  exportDemos(options);
  const previous = snapshot(options.outDir);
  rmSync(join(options.metadata.consumers[0].directory, "themes.js"));
  assert.throws(() => exportDemos(options), /themes\.js/);
  assert.deepEqual(snapshot(options.outDir), previous);
  for (const consumer of options.metadata.consumers) {
    for (const filename of readdirSync(consumer.directory)) if (filename !== "root-browser.html") rmSync(join(consumer.directory, filename), { recursive: true, force: true });
  }
  assert.throws(() => exportDemos(options), /index\.html/);
  assert.deepEqual(snapshot(options.outDir), previous);
});

test("rejects consumer, asset and manifest symlinks and traversal", context => {
  const options = fixture(context);
  const consumer = options.metadata.consumers[0];
  const original = consumer.directory;
  const alias = join(options.directory, "consumer-alias");
  symlinkSync(original, alias);
  consumer.directory = alias;
  options.save();
  assert.throws(() => exportDemos(options), /symlink/i);
  consumer.directory = `${options.directory}/alias/../vue-2.6`;
  mkdirSync(join(options.directory, "alias"));
  options.save();
  assert.throws(() => exportDemos(options), /traversal/i);
  consumer.directory = original;
  options.save();
  rmSync(join(original, "browser.js"));
  symlinkSync(join(original, "package.json"), join(original, "browser.js"));
  assert.throws(() => exportDemos(options), /symlink/i);
  const linkedManifest = join(options.directory, "linked.json");
  symlinkSync(options.manifestPath, linkedManifest);
  assert.throws(() => exportDemos({ ...options, manifestPath: linkedManifest }), /symlink/i);
});

test("rejects unsafe output directories and preserves unrelated existing files", context => {
  const options = fixture(context);
  for (const outDir of [root, options.directory, options.metadata.consumers[0].directory]) assert.throws(() => exportDemos({ ...options, outDir }), /output/i);
  mkdirSync(dirname(options.outDir), { recursive: true });
  const unrelated = join(options.directory, "unrelated");
  mkdirSync(unrelated);
  symlinkSync(unrelated, options.outDir);
  assert.throws(() => exportDemos(options), /symlink/i);
  assert.throws(() => exportDemos({ ...options, outDir: join(options.outDir, "nested/deeper") }), /symlink/i);
  assert.deepEqual(readdirSync(unrelated), []);
  rmSync(options.outDir);
  mkdirSync(options.outDir);
  writeFileSync(join(options.outDir, "keep.txt"), "do not remove");
  assert.throws(() => exportDemos(options), /output/i);
  assert.equal(readFileSync(join(options.outDir, "keep.txt"), "utf8"), "do not remove");
});

test("rejects unsupported resources, private paths and specific unresolved placeholders", context => {
  const options = fixture(context);
  exportDemos(options);
  const previous = snapshot(options.outDir);
  const filename = join(options.metadata.consumers[0].directory, "index.html");
  const original = readFileSync(filename, "utf8");
  for (const addition of ['<script src="../../private.js"></script>', '<a href="/vue-3/root-browser.html">fixture</a>', '<link href="browser.js.map" rel="preload">', '<img src="file:///Users/private/photo.png">', '<p>/Users/private/project</p>', '<p>{{VUE_VERSION}}</p>', '<p>{{RUNTIME_PATH}}</p>', '<p>{{CURRENT_RUNTIME}}</p>', '<base href="https://other.example/">', '<img srcset="private.png 1x">']) {
    writeFileSync(filename, original.replace("</body>", `${addition}</body>`));
    assert.throws(() => exportDemos(options), /resource|private|placeholder|base|unsupported/i, addition);
    assert.deepEqual(snapshot(options.outDir), previous);
  }
  for (const addition of ["<p>&#46;codex&#47;project-notes&#47;private</p>", "<p>&#123;&#123;VUE_VERSION&#125;&#125;</p>"]) {
    writeFileSync(filename, original.replace("</body>", `${addition}</body>`));
    assert.throws(() => exportDemos(options), /private|placeholder/i);
    assert.deepEqual(snapshot(options.outDir), previous);
  }
  for (const addition of ['<style>@import"../../unowned.css";</style>', '<style>@import/**/"../../unowned.css";</style>', '<style>body { background: u\\72l("../../unowned.png") }</style>', '<link rel="preload" as="image" imagesrcset="../../unowned.png 1x">']) {
    writeFileSync(filename, original.replace("</body>", `${addition}</body>`));
    assert.throws(() => exportDemos(options), /resource|unsupported/i);
    assert.deepEqual(snapshot(options.outDir), previous);
  }
  writeFileSync(filename, original);
  const script = join(options.metadata.consumers[0].directory, "browser.js");
  for (const privateFile of ["/Users/private/project/file.js", "../../.codex/project-notes/private/file.js", "../private/root-browser.html"]) {
    writeFileSync(script, `const privateFile = ${JSON.stringify(privateFile)};`);
    assert.throws(() => exportDemos(options), /private/i);
    assert.deepEqual(snapshot(options.outDir), previous);
  }
});

test("validates Pages base paths and leaves external HTTPS examples intact", context => {
  const options = fixture(context);
  for (const base of ["", "demo/", "/demo", "//host/", "https://host/", "/../demo/", "/demo/../", "/demo/%2e%2e/", "/demo\\path/", "/demo/?query/"]) assert.throws(() => exportDemos({ ...options, base }), /base/i);
  const filename = join(options.metadata.consumers[0].directory, "index.html");
  writeFileSync(filename, readFileSync(filename, "utf8").replace("</body>", '<a href="https://example.com/data.json">Remote example</a></body>'));
  for (const base of ["/", "/custom-project/", "/nested/project/"]) {
    const result = exportDemos({ ...options, base });
    const html = readFileSync(join(options.outDir, result.pages[0]), "utf8");
    assert.ok(html.includes(`${base}examples/vue-3/`));
    assert.ok(html.includes("https://example.com/data.json"));
    for (const page of result.pages) {
      const dom = new JSDOM(readFileSync(join(options.outDir, page), "utf8"));
      try {
        const icons = dom.window.document.head.querySelectorAll('link[rel="icon"]');
        assert.equal(icons.length, 1, page);
        assert.equal(icons[0].getAttribute("href"), `${base}images/vuetable-mark.svg`, page);
        assert.equal(icons[0].getAttribute("type"), "image/svg+xml", page);
      } finally {
        dom.window.close();
      }
    }
  }
});

test("keeps an existing standalone page favicon without adding a duplicate", context => {
  const options = fixture(context);
  const source = join(options.metadata.consumers[0].directory, "index.html");
  writeFileSync(source, readFileSync(source, "utf8").replace("</head>", '<link rel="icon" href="https://example.com/icon.svg"></head>'));
  exportDemos(options);
  const dom = new JSDOM(readFileSync(join(options.outDir, options.metadata.consumers[0].name, "index.html"), "utf8"));
  try {
    const icons = dom.window.document.head.querySelectorAll('link[rel~="icon"]');
    assert.equal(icons.length, 1);
    assert.equal(icons[0].getAttribute("href"), "https://example.com/icon.svg");
  } finally {
    dom.window.close();
  }
});

test("CSS import validation consumes the entire quoted filename", context => {
  const options = fixture(context);
  exportDemos(options);
  const previous = snapshot(options.outDir);
  writeFileSync(join(options.metadata.consumers[0].directory, "themes.css"), '@import "../browser.css\'unowned.css";');
  assert.throws(() => exportDemos(options), /resource/i);
  assert.deepEqual(snapshot(options.outDir), previous);
});

test("CLI reads the root version and accepts no version override", context => {
  const options = fixture(context);
  const script = join(root, "scripts/export-docs-demos.mjs");
  const args = [script, "--manifest", options.manifestPath, "--out-dir", options.outDir, "--base", "/cli/"];
  const result = JSON.parse(execFileSync(process.execPath, args, { encoding: "utf8", cwd: options.directory }));
  assert.equal(result.packageVersion, packageVersion);
  assert.equal(result.files.length, 30);
  const failed = spawnSync(process.execPath, [...args, "--expected-package-version", packageVersion], { encoding: "utf8" });
  assert.notEqual(failed.status, 0);
  assert.match(failed.stderr, /argument|option/i);
  const inherited = spawnSync(process.execPath, [...args, "toString", "ignored"], { encoding: "utf8" });
  assert.notEqual(inherited.status, 0);
  assert.match(inherited.stderr, /argument|option/i);
});
