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

test("PAG-DEMO-001: active pagination controls explicitly retain the accent text color", context => {
  const options = fixture(context);
  exportDemos(options);
  const dom = new JSDOM(readFileSync(join(options.outDir, "vue-3/index.html"), "utf8"));
  try {
    const { document } = dom.window;
    document.documentElement.dataset.docsExample = "pagination";
    document.documentElement.dataset.docsTheme = "dark";
    document.body.innerHTML = '<button class="pagination-toggle" aria-pressed="true">Custom buttons</button><button class="pagination-button" aria-current="page">1</button>';
    const rules = Array.from(document.styleSheets).flatMap(sheet => Array.from(sheet.cssRules));
    for (const control of document.querySelectorAll("button")) {
      const activeRule = rules.find(rule => rule.selectorText?.includes("aria-current") && rule.selectorText.includes("aria-pressed") && control.matches(rule.selectorText));
      assert.ok(activeRule, control.outerHTML);
      assert.equal(activeRule.style.getPropertyValue("color"), "var(--docs-accent)", control.outerHTML);
    }
  } finally {
    dom.window.close();
  }
});

test("documentation glass actions stay still and shine excludes disabled and table controls", context => {
  const options = fixture(context);
  exportDemos(options);
  const dom = new JSDOM(readFileSync(join(options.outDir, "vue-3/index.html"), "utf8"));
  try {
    const css = [...dom.window.document.querySelectorAll("style")].map(style => style.textContent).join("\n");
    const action = 'html[data-docs-example]:not([data-docs-example="themes"]) :is(.actions, .demo-actions) > button';
    assert.ok(css.includes(`${action} { position: relative; overflow: hidden;`));
    assert.ok(css.includes(`${action}::after { content: ""; position: absolute; inset: 0; pointer-events: none;`));
    dom.window.document.documentElement.dataset.docsExample = "columns";
    dom.window.document.body.innerHTML = '<div class="actions"><button id="reorder">Reorder columns</button><button id="disabled" disabled>Disabled</button><button id="aria-disabled" aria-disabled="true">Disabled</button><table><thead><tr><th><button id="header">Sort</button></th></tr></thead><tbody><tr><td><button id="handle">Drag</button></td></tr></tbody></table></div><div class="demo-actions"><button id="theme">Theme</button></div><button class="pagination-button" id="page">1</button>';
    assert.deepEqual([...dom.window.document.querySelectorAll(action)].map(button => button.id), ["reorder", "disabled", "aria-disabled", "theme"]);
    assert.deepEqual([...dom.window.document.querySelectorAll(`${action}:not(:disabled):not([aria-disabled="true"])`)].map(button => button.id), ["reorder", "theme"]);
    assert.match(css, /linear-gradient\(110deg, transparent/);
    assert.ok(css.includes(`${action} { position: relative; overflow: hidden; background-image: linear-gradient(`));
    assert.match(css, /background-image: linear-gradient\([^;]+; box-shadow: inset/);
    assert.ok(css.includes('button[aria-pressed="true"] { background: var(--docs-accent); border-color: var(--docs-accent); color: var(--docs-bg); }'));
    const rules = [...dom.window.document.styleSheets].flatMap(sheet => [...sheet.cssRules]);
    const selected = rules.find(rule => rule.selectorText === `${action}[aria-pressed="true"]`);
    assert.ok(selected, "Selected action buttons need their own muted glass state");
    assert.equal(selected.style.getPropertyValue("background-color"), "var(--docs-soft)");
    assert.equal(selected.style.getPropertyValue("color"), "var(--docs-fg)");
    assert.match(selected.style.getPropertyValue("--docs-action-tint"), /rgb\(.+\/ \.1[0-9]\)/);
    assert.doesNotMatch(selected.style.cssText, /background(?:-color)?: var\(--docs-accent\)/);
    assert.match(css, /linear-gradient\(var\(--docs-action-tint/);
    assert.doesNotMatch(css, /inset 0 0 0 1px/);
    assert.ok(css.includes(`${action}:not(:disabled):not([aria-disabled="true"]):focus-visible::after { animation: docs-button-shine`));
    assert.doesNotMatch(css, /[^{}]*\[aria-pressed="true"\][^{}]*::after\s*\{[^}]*animation:/);
    assert.match(css, /background-image: linear-gradient\(180deg, rgb\(255 255 255 \/ \.07\)/);
    assert.doesNotMatch(css, /translateY\(|scale\(|transition: transform/);
    const hover = css.match(/@media \(hover: hover\) and \(pointer: fine\)\s*\{([\s\S]*?)\n\}/)?.[1];
    assert.ok(hover?.includes(`${action}:not(:disabled):not([aria-disabled="true"]):hover::after { animation: docs-button-shine`));
    const reduced = css.match(/@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\n\}/)?.[0];
    assert.ok(reduced);
    for (const property of ['animation', 'transition', 'transform']) assert.ok(reduced.includes(`${property}: none;`));
    assert.ok(reduced.includes(`${action}::after { opacity: 0; }`));
    assert.doesNotMatch(reduced, /background(?:-image|-color)?:|box-shadow:/);
    for (const rule of css.matchAll(/([^{}]+)\{([^{}]*(?:transform:|animation:|transition:)[^{}]*)\}/g)) {
      if (rule[1].includes('html[data-docs-example]')) assert.ok(rule[1].includes(':is(.actions, .demo-actions) > button'), rule[1]);
    }
  } finally {
    dom.window.close();
  }
});

test("MOTION-001 refined: real Themes embeds exclude new glass and shine in both Tailwind states", context => {
  const options = themesFixture(context);
  for (const runtime of runtimes) {
    const dom = new JSDOM(readFileSync(join(options.outDir, runtime, "themes/index.html"), "utf8"));
    try {
      const { document } = dom.window;
      document.documentElement.dataset.docsExample = "themes";
      document.documentElement.dataset.docsTheme = "dark";
      const surface = document.querySelector("#themes-tailwind-surface");
      const button = document.querySelector("#themes-dark-toggle");
      const rulesIn = rules => [...rules].flatMap(rule => rule.cssRules ? rulesIn(rule.cssRules) : [rule]);
      const effectRules = [...document.styleSheets].flatMap(sheet => rulesIn(sheet.cssRules)).filter(rule => rule.selectorText?.includes("data-docs-example") && /docs-button-shine|background-image|box-shadow/.test(rule.style.cssText));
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
      assert.equal(computed.getPropertyValue("--docs-bg").trim(), theme === "dark" ? "#0c1020" : "#fafbff");
      assert.equal(computed.getPropertyValue("--docs-fg").trim(), theme === "dark" ? "#edf0ff" : "#20243c");
      assert.equal(computed.getPropertyValue("--docs-soft").trim(), theme === "dark" ? "#141a2e" : "#f0f2fa");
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
      document.documentElement.dataset.docsTheme = theme;
      const computed = dom.window.getComputedStyle(document.documentElement);
      const foreground = luminance(computed.getPropertyValue("--docs-accent").trim());
      const background = luminance(computed.getPropertyValue("--docs-soft").trim());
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
    ["details", "details-result", '{"errors":[]}', '{"errors":["Render failed"]}', 'id="details-section"']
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
