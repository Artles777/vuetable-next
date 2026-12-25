import assert from "node:assert/strict";
import { closeSync, constants, fstatSync, lstatSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { transformSync } from "esbuild";
import { loadManifest } from "./serve-demo.mjs";
import { installDesignSystem } from "./design-system.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const runtimes = ["vue-2.6", "vue-2.7", "vue-3"];
const origin = "https://docs.invalid";
const layout = runtimes.flatMap(runtime => ["overview", "themes", "dnd", ...(runtime === "vue-3" ? ["factory"] : [])].flatMap(section => {
  const stem = section === "overview" ? "browser" : section === "factory" ? "factory-showcase" : section;
  const directory = section === "overview" ? runtime : `${runtime}/${section}`;
  return [
    { runtime, input: section === "overview" ? "index.html" : `${stem}.html`, output: `${directory}/index.html` },
    { runtime, input: `${stem}.js`, output: `${directory}/${stem}.js` },
    { runtime, input: `${stem}.css`, output: `${directory}/${stem}.css` }
  ];
}));
const allowedFiles = new Set(layout.map(entry => entry.output));
const allowedDirectories = new Set(layout.flatMap(entry => {
  const parts = entry.output.split("/");
  return parts.slice(0, -1).map((part, index) => parts.slice(0, index + 1).join("/"));
}));

function within (parent, child) {
  const location = relative(parent, child);
  return location === "" || (!isAbsolute(location) && location !== ".." && !location.startsWith(`..${sep}`));
}

function checkedPath (path, allowMissing = false) {
  assert.ok(typeof path === "string" && path.length > 0 && !path.includes("\0"), "Invalid filesystem path");
  assert.ok(!path.split(/[\\/]/).includes(".."), `Path traversal is not allowed: ${path}`);
  const absolute = resolve(path);
  for (let current = absolute; current; current = dirname(current)) {
    try {
      assert.ok(!lstatSync(current).isSymbolicLink(), `Symlink path is not allowed: ${current}`);
    } catch (error) {
      if (!(allowMissing && error.code === "ENOENT")) throw error;
    }
    if (dirname(current) === current) break;
  }
  return absolute;
}

function readPlainFile (path, ownedRoot) {
  const absolute = checkedPath(path);
  assert.ok(within(ownedRoot, absolute), `Input outside its owned directory: ${path}`);
  const before = lstatSync(absolute);
  assert.ok(before.isFile(), `Expected a plain file: ${path}`);
  const descriptor = openSync(absolute, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const opened = fstatSync(descriptor);
    assert.ok(opened.isFile() && before.ino === opened.ino && before.dev === opened.dev, `Input changed while opening: ${path}`);
    assert.ok(within(ownedRoot, realpathSync(absolute)), `Input escaped its owned directory: ${path}`);
    const contents = readFileSync(descriptor);
    checkedPath(absolute);
    const after = lstatSync(absolute);
    assert.ok(after.ino === opened.ino && after.dev === opened.dev && within(ownedRoot, realpathSync(absolute)), `Input changed while reading: ${path}`);
    return contents;
  } finally {
    closeSync(descriptor);
  }
}

function validateBase (base) {
  assert.ok(typeof base === "string" && /^\/(?:[A-Za-z0-9_-]+\/)*$/.test(base), "Invalid base: use a root-relative path with a trailing slash");
}

function validateContent (text, filename) {
  assert.ok(!/\{\{\s*(?:VUE_VERSION|RUNTIME_PATH|CURRENT_RUNTIME)\s*\}\}/.test(text), `Unresolved demo placeholder: ${filename}`);
  assert.ok(!/(?:file:\/\/|(?:^|[\s"'`(=>])(?:\/(?:Users|home|private|tmp)\/|\/var\/(?:folders|tmp)\/|[A-Za-z]:[\\/](?:Users|home)[\\/]))/i.test(text), `Private absolute path in ${filename}`);
  assert.ok(!/(?:\.codex[\\/]|project-notes[\\/]|[\\/]\.env(?:\.[\w.-]+)?\b)/i.test(text), `Private path in ${filename}`);
  assert.ok(!/(?:^|[\s"'`(/])(?:root-browser|root-import|[^\s"'`/<>]*fixture[^\s"'`/<>]*|metafile)\.(?:html?|[cm]?js|json)\b/i.test(text), `Private fixture resource in ${filename}`);
}

function validateResource (value, pagePath, base, docsReturn = false) {
  assert.ok(!value.includes("\\") && !Array.from(value).some(character => character.charCodeAt(0) <= 32 || character.charCodeAt(0) === 127), `Unsupported resource URL in ${pagePath}: ${value}`);
  const decoded = decodeURIComponent(value);
  validateContent(decoded, pagePath);
  assert.ok(!decoded.includes("\\") && !decoded.startsWith("//"), `Unsupported resource URL in ${pagePath}: ${value}`);
  if (/^https:\/\//i.test(value)) return;
  assert.ok(!/^[a-z][a-z\d+.-]*:/i.test(value), `Unsupported resource scheme in ${pagePath}: ${value}`);
  const url = new URL(value, `${origin}${base}examples/${pagePath}`);
  if (docsReturn && url.pathname === `${base}demos` && !url.search && !url.hash) return;
  const prefix = `${base}examples/`;
  assert.ok(url.origin === origin && url.pathname.startsWith(prefix), `Unsupported local resource in ${pagePath}: ${value}`);
  let destination = decodeURIComponent(url.pathname.slice(prefix.length));
  if (destination.endsWith("/")) destination += "index.html";
  assert.ok(allowedFiles.has(destination), `Unsupported local resource in ${pagePath}: ${value}`);
}

function validateCss (text, filename, base) {
  const normalized = transformSync(text, { loader: "css", minifyWhitespace: false, legalComments: "none", logLevel: "silent" }).code;
  validateContent(normalized, filename);
  for (const match of normalized.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]*))\s*\)|@import\s+(?:"([^"]*)"|'([^']*)')/gi)) {
    validateResource(match[1] ?? match[2] ?? match[3] ?? match[4] ?? match[5], filename, base);
  }
}

function addHeroEmbed (document) {
  const bootstrap = document.createElement("script");
  bootstrap.setAttribute("data-hero-embed", "");
  bootstrap.textContent = 'if (new URLSearchParams(location.search).get("embed") === "hero") document.documentElement.dataset.heroTheme = new URLSearchParams(location.search).get("theme") === "dark" ? "dark" : "light";';
  document.head.prepend(bootstrap);
  const style = document.createElement("style");
  style.textContent = `
html[data-hero-theme] { color-scheme: light; --hero-bg: #f8fafc; --hero-fg: #233047; --hero-line: #dce3ee; --hero-surface: #edf1f8; }
html[data-hero-theme="dark"] { color-scheme: dark; --hero-bg: #101725; --hero-fg: #d8e2f5; --hero-line: #2b3650; --hero-surface: #1a2539; }
html[data-hero-theme] body { min-width: 0; margin: 0; padding: 8px; background: var(--hero-bg); color: var(--hero-fg); }
html[data-hero-theme] body > :is(header, nav, footer),
html[data-hero-theme] main > section:not([aria-labelledby="orders-title"]) { display: none; }
html[data-hero-theme] main { display: block; width: 100%; max-width: none; margin: 0; padding: 0; }
html[data-hero-theme] main > section { margin: 0; padding: 0; border: 0; border-radius: 0; background: transparent; box-shadow: none; }
html[data-hero-theme] main > section > :is(.top, .actions) { display: none; }
html[data-hero-theme] .top { gap: 8px; align-items: center; }
html[data-hero-theme] #orders-title { margin: 0; font-size: 17px; color: var(--hero-fg); }
html[data-hero-theme] .muted { font-size: 11px; color: var(--hero-fg); opacity: .7; }
html[data-hero-theme] .tag { display: none; }
html[data-hero-theme] :is(button, input):focus-visible { outline: 2px solid #a798ff; outline-offset: 2px; }
html[data-hero-theme] .table-scroll { margin: 0; border: 1px solid var(--hero-line); border-radius: 9px; }
html[data-hero-theme] table { width: 100%; margin: 0; background: transparent; color: var(--hero-fg); }
html[data-hero-theme] :is(th, td) { padding: 12px 10px; border-color: var(--hero-line); background: transparent; color: var(--hero-fg); font-size: 12px; }
html[data-hero-theme] th { background: var(--hero-surface); }
`;
  document.head.append(style);
}

function initializeDocumentationEmbed () {
  const query = new URLSearchParams(location.search);
  const selectors = {
    basic: "#docs-example", sorting: "#docs-example", selection: "#docs-example", pagination: "#docs-example",
    columns: "#columns-section", groups: 'section[aria-labelledby="layout-title"]',
    "fixed-columns": 'section[aria-labelledby="pinned-title"]', "merged-cells": "#cell-spans", details: "#details-section",
    filtering: "#filters-section",
    themes: ":scope > .demo-actions, :scope > section.demo-card",
    "drag-and-drop": ":scope > section.card, :scope > details#dnd-advanced",
    factory: ":scope > section.card, :scope > .columns"
  };
  const example = query.get("example");
  if (query.get("embed") !== "docs" || !Object.hasOwn(selectors, example)) return;
  document.documentElement.dataset.docsExample = example;
  document.documentElement.dataset.docsTheme = query.get("theme") === "dark" ? "dark" : "light";
  function start () {
    const main = document.querySelector("main");
    const targets = main ? [...main.querySelectorAll(selectors[example])] : [];
    for (const target of targets) {
      target.hidden = false;
      target.setAttribute("data-docs-active", "");
      if (example === "themes") continue;
      for (const control of target.querySelectorAll("button, select")) {
        if (!control.closest("table") && !control.matches(".ds-button, .ds-tab, .ds-field")) control.classList.add(...control.matches("select") ? ["ds-field"] : ["ds-button", "ds-compact"]);
      }
    }
    let failed = false;
    let scheduled = false;
    function measure () {
      scheduled = false;
      let fixtureErrors = false;
      const reporter = {
        columns: "columns-result", groups: "result", "fixed-columns": "result", "merged-cells": "spans-status", details: "details-result",
        filtering: "filters-result",
        themes: "themes-result", "drag-and-drop": "dnd-result", factory: "runtime-status"
      }[example] || "docs-example-state";
      const state = document.getElementById(reporter)?.textContent;
      if (state) {
        if (example === "factory" || example === "merged-cells") fixtureErrors = state.startsWith("Runtime error:");
        else {
          try { fixtureErrors = JSON.parse(state).errors.length > 0; } catch { fixtureErrors = true; }
        }
      }
      const ready = targets.some(target => target.querySelector("table")) && !failed && !fixtureErrors;
      if (window.parent !== window) window.parent.postMessage({
        type: "vuetable-docs-size", example, height: Math.max(180, Math.ceil(document.body.getBoundingClientRect().height + 4)),
        ready, error: failed || fixtureErrors || (document.readyState === "complete" && !ready)
      }, location.origin);
    }
    function schedule () {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(measure);
    }
    window.addEventListener("error", () => { failed = true; schedule(); });
    window.addEventListener("unhandledrejection", () => { failed = true; schedule(); });
    window.addEventListener("load", schedule);
    window.addEventListener("resize", schedule);
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(schedule).observe(document.body);
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["hidden", "aria-expanded"] });
    schedule();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
}

export function addDocumentationEmbed (document) {
  const bootstrap = document.createElement("script");
  bootstrap.setAttribute("data-docs-embed", "");
  bootstrap.textContent = `(${initializeDocumentationEmbed.toString()})();`;
  document.head.prepend(bootstrap);
  installDesignSystem(document);
  const style = document.createElement("style");
  style.textContent = `
html[data-docs-example] { --docs-bg: var(--ds-bg); --docs-fg: var(--ds-text); --docs-soft: var(--ds-surface-soft); --docs-line: var(--ds-surface-line); --docs-accent: var(--ds-accent); }
html[data-docs-example], html[data-docs-example] body { height: auto; min-height: 0; }
html[data-docs-example] body { margin: 0; padding: 2px; background: var(--docs-bg); color: var(--docs-fg); font: 14px/1.6 var(--ds-font); }
html[data-docs-example] body > :is(header, nav, footer), html[data-docs-example] main > :not([data-docs-active]) { display: none !important; }
html[data-docs-example] main { display: block; width: 100%; max-width: none; margin: 0; padding: 0; }
html[data-docs-example] [data-docs-active] { margin: 0 0 12px; padding: 12px; border: 0; border-radius: 0; background: transparent; box-shadow: none; }
html[data-docs-example] [data-docs-active] > .top, html[data-docs-example]:not([data-docs-example="themes"]) [data-docs-active] > h2, html[data-docs-example] #dnd-code, html[data-docs-example] #dnd-debug, html[data-docs-example] #themes-result { display: none; }
html[data-docs-example] .actions, html[data-docs-example] .demo-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin: 14px 0; }
html[data-docs-example="themes"] :is(button, select), html[data-docs-example="factory"] td button { border: 1px solid var(--docs-line); border-radius: 8px; background: var(--docs-soft); color: var(--docs-fg); padding: 8px 12px; font: inherit; font-size: 12px; cursor: pointer; }
html[data-docs-example="themes"] button[aria-pressed="true"] { background: var(--docs-accent); border-color: var(--docs-accent); color: var(--docs-bg); }
html[data-docs-example] :is(a, button, input, select):not(.ds-button):not(.ds-tab):not(.ds-field):focus-visible { outline: 2px solid var(--docs-accent); outline-offset: 3px; }
html[data-docs-example] .note, html[data-docs-example] .muted, html[data-docs-example] .demo-note { color: var(--docs-fg); opacity: .8; font-size: 12px; }
html[data-docs-example]:not([data-docs-example="themes"]) table { width: 100%; border-collapse: collapse; color: var(--docs-fg); --vuetable-fixed-header-background: var(--docs-soft); --vuetable-fixed-column-background: var(--docs-bg); }
html[data-docs-example]:not([data-docs-example="themes"]) :is(th, td) { padding: 12px !important; text-align: left !important; border-bottom: 1px solid var(--docs-line); }
html[data-docs-example]:not([data-docs-example="themes"]) thead { background: var(--docs-soft); color: var(--docs-fg); }
html[data-docs-example="themes"] section.demo-card[data-docs-active] { padding: 12px; border: 1px solid var(--docs-line); }
html[data-docs-example="themes"] #themes-default table { width: 100%; border-collapse: collapse; font: inherit; background: var(--docs-bg); color: var(--docs-fg); --vuetable-fixed-background: var(--docs-bg); --vuetable-fixed-header-background: var(--docs-soft); --vuetable-fixed-footer-background: var(--docs-bg); }
html[data-docs-example="themes"] #themes-default :is(th, td) { padding: 12px; text-align: left; border-bottom: 1px solid var(--docs-line); }
html[data-docs-example="themes"] #themes-default thead { background: var(--docs-soft); }
html[data-docs-example="themes"] #themes-default th.sortable:hover { color: var(--docs-accent); }
html[data-docs-example] .docs-table-example > .vuetable-unstyled { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 16px; }
html[data-docs-example] .docs-table-example > .vuetable-unstyled a { padding: 6px 10px; border: 1px solid var(--docs-line); border-radius: 6px; cursor: pointer; }
html[data-docs-example="pagination"] .pagination-toggle { margin-top: 16px; }
html[data-docs-example="pagination"] .pagination-button { min-width: 36px; }
html[data-docs-example] [data-docs-active] > pre, html[data-docs-example] #docs-example-state { display: none; }
html[data-docs-example="factory"] :is(.card, .comparison) { background: var(--docs-bg); color: var(--docs-fg); border-color: var(--docs-line); box-shadow: none; }
html[data-docs-example="factory"] :is(pre, .badge, .tag, .vuetable-detail-row td) { background: var(--docs-soft); color: var(--docs-fg); }
html[data-docs-example="factory"] .comparison tbody tr:hover { background: var(--docs-soft); }
`;
  document.head.append(style);
}

function rewriteHtml (text, filename, base) {
  const dom = new JSDOM(text, { url: `${origin}${base}examples/${filename}` });
  try {
    const document = dom.window.document;
    assert.ok(!document.querySelector("base, [srcset], [imagesrcset], [srcdoc], meta[http-equiv='refresh' i]"), `Unsupported base or resource attribute in ${filename}`);
    if (/^vue-(?:2\.6|2\.7|3)\/index\.html$/.test(filename)) addHeroEmbed(document);
    addDocumentationEmbed(document);
    for (const element of document.querySelectorAll("a[data-demo-runtime], a[data-demo-section]")) {
      const href = element.getAttribute("href");
      assert.ok(typeof href === "string" && /^\/vue-(?:2\.6|2\.7|3)\/(?:themes\/|dnd\/|factory\/)?$/.test(href), `Unsupported demo navigation resource in ${filename}`);
      element.setAttribute("href", `${base}examples${href}`);
    }
    const bar = document.createElement("nav");
    bar.setAttribute("aria-label", "Documentation");
    const link = document.createElement("a");
    link.setAttribute("href", `${base}demos`);
    link.setAttribute("target", "_self");
    link.textContent = "← Documentation demos";
    bar.append(link);
    document.body.prepend(bar);
    for (const element of document.querySelectorAll("[href], [src], [poster], [action], [formaction], object[data], [xlink\\:href]")) {
      for (const attribute of ["href", "src", "poster", "action", "formaction", "data", "xlink:href"]) {
        if (element.hasAttribute(attribute)) validateResource(element.getAttribute(attribute), filename, base, element === link);
      }
    }
    for (const element of document.querySelectorAll("style, [style]")) validateCss(element.tagName === "STYLE" ? element.textContent : element.getAttribute("style"), filename, base);
    if (!document.head.querySelector('link[rel~="icon"]')) {
      const favicon = document.createElement("link");
      favicon.setAttribute("rel", "icon");
      favicon.setAttribute("type", "image/svg+xml");
      favicon.setAttribute("href", `${base}images/vuetable-mark.svg`);
      document.head.append(favicon);
    }
    const serialized = dom.serialize();
    validateContent(serialized, filename);
    return Buffer.from(serialized);
  } finally {
    dom.window.close();
  }
}

function validateOutput (outDir) {
  checkedPath(outDir, true);
  let status;
  try {
    status = lstatSync(outDir);
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
  assert.ok(status.isDirectory(), "Output must be a dedicated directory");
  const visit = (directory, prefix = "") => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const filename = `${prefix}${entry.name}`;
      assert.ok(!entry.isSymbolicLink(), `Symlink output is not allowed: ${filename}`);
      if (entry.isDirectory()) {
        assert.ok(allowedDirectories.has(filename), `Unowned output directory: ${filename}`);
        visit(join(directory, entry.name), `${filename}/`);
      } else {
        assert.ok(entry.isFile() && allowedFiles.has(filename), `Unowned output file: ${filename}`);
      }
    }
  };
  visit(outDir);
  return true;
}

export function exportDemos ({ manifestPath, outDir = join(root, "website/.generated/public/examples"), base = "/vuetable-next/", expectedPackageVersion } = {}) {
  assert.ok(typeof expectedPackageVersion === "string" && expectedPackageVersion.length > 0, "expectedPackageVersion is mandatory");
  const currentVersion = JSON.parse(readPlainFile(join(root, "package.json"), root).toString("utf8")).version;
  assert.equal(expectedPackageVersion, currentVersion, "Expected package version must match the root package version");
  validateBase(base);
  const inputPath = checkedPath(manifestPath);
  const ownedRoot = realpathSync(dirname(inputPath));
  const manifestBytes = readPlainFile(inputPath, ownedRoot);
  const rawManifest = JSON.parse(manifestBytes.toString("utf8"));
  assert.ok(Array.isArray(rawManifest.consumers), "Invalid demo manifest runtimes");
  for (const consumer of rawManifest.consumers) checkedPath(consumer.directory);
  const manifest = loadManifest(inputPath, dirname(inputPath));
  assert.deepEqual(readPlainFile(inputPath, ownedRoot), manifestBytes, "Manifest changed while loading");
  assert.equal(manifest.packageVersion, expectedPackageVersion, "Demo manifest package version is stale");
  const destination = checkedPath(outDir, true);
  for (const source of [root, ownedRoot, ...Array.from(manifest.consumers.values(), consumer => consumer.directory)]) {
    assert.ok(!within(destination, source), "Output must not replace an input, repository root or its ancestors");
  }
  for (const consumer of manifest.consumers.values()) assert.ok(!within(consumer.directory, destination), "Output must not be inside an input consumer");
  const existed = validateOutput(destination);
  const contents = layout.map(entry => {
    const directory = manifest.consumers.get(entry.runtime).directory;
    assert.ok(lstatSync(checkedPath(directory)).isDirectory(), "Consumer must be a plain directory");
    let body = readPlainFile(join(directory, entry.input), directory);
    if (!entry.output.endsWith(".html")) body = Buffer.from(transformSync(body.toString("utf8"), { loader: entry.output.endsWith(".js") ? "js" : "css", minify: true, legalComments: "eof" }).code);
    const text = body.toString("utf8");
    validateContent(text, entry.output);
    if (entry.output.endsWith(".css")) validateCss(text, entry.output, base);
    return { ...entry, body: entry.output.endsWith(".html") ? rewriteHtml(text, entry.output, base) : body };
  });
  mkdirSync(dirname(destination), { recursive: true });
  checkedPath(dirname(destination));
  const staging = mkdtempSync(join(dirname(destination), ".examples-stage-"));
  let backup;
  let installed = false;
  try {
    for (const entry of contents) {
      const filename = join(staging, entry.output);
      mkdirSync(dirname(filename), { recursive: true });
      writeFileSync(filename, entry.body, { flag: "wx" });
    }
    assert.equal(validateOutput(destination), existed, "Output changed during export");
    if (existed) {
      backup = mkdtempSync(join(dirname(destination), ".examples-backup-"));
      renameSync(destination, join(backup, "previous"));
    }
    try {
      renameSync(staging, destination);
      installed = true;
    } catch (error) {
      if (backup) renameSync(join(backup, "previous"), destination);
      throw error;
    }
  } finally {
    if (!installed) rmSync(staging, { recursive: true, force: true });
    if (backup && (installed || !readdirSync(backup).length)) rmSync(backup, { recursive: true, force: true });
  }
  return { packageVersion: manifest.packageVersion, pages: contents.filter(entry => entry.output.endsWith(".html")).map(entry => entry.output), files: contents.map(entry => entry.output) };
}

function run () {
  const options = {};
  const names = { "--manifest": "manifestPath", "--out-dir": "outDir", "--base": "base" };
  const args = process.argv.slice(2);
  for (let index = 0; index < args.length; index += 2) {
    const name = Object.hasOwn(names, args[index]) ? names[args[index]] : undefined;
    assert.ok(name && !(name in options) && typeof args[index + 1] === "string" && !args[index + 1].startsWith("--"), "Use --manifest <path>, --out-dir <path> and --base <path>; no other or duplicate arguments");
    options[name] = args[index + 1];
  }
  const expectedPackageVersion = JSON.parse(readPlainFile(join(root, "package.json"), root).toString("utf8")).version;
  console.log(JSON.stringify(exportDemos({ ...options, expectedPackageVersion })));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    run();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
