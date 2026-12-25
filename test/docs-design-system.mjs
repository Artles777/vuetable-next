import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { JSDOM } from "jsdom";
import { transformSync } from "esbuild";
import { designSystemCss, inlineDesignSystem, installDesignSystem } from "../scripts/design-system.mjs";
import { addDocumentationEmbed } from "../scripts/export-docs-demos.mjs";

const postcss = createRequire(import.meta.url)("postcss");
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const theme = "website/.vitepress/theme";
const filteringExamples = ["vue2", "vue3"].map(version => `scripts/stackblitz/examples/${version}/filtering/App.vue`);
const snapshotStylesheet = "scripts/stackblitz/demo.css";
const nativeSelect = /(?:^|[\s>+~(,])select\b/;
const look = /^(?:background(?:-color|-image)?|border(?:-(?:color|radius|width|style))?|box-shadow|color|transition|animation|transform)$/;
const control = /(?:^|[\s>+~(,])button\b|\.ds-(?:button|tab|field)\b|\[aria-(?:pressed|selected|current)|\.example-runtime\b|\.pagination-(?:button|toggle)\b/;
const ownedElsewhere = [
  { file: "scripts/export-docs-demos.mjs", selector: /^html\[data-docs-example="themes"\]/, reason: "the Themes example compares independent styles" },
  { file: "scripts/export-docs-demos.mjs", selector: /^html\[data-docs-example="factory"\] td button$/, reason: "row actions belong to the example table" },
  { file: "demo/dnd.html", selector: /^\.demo-feature-navigation a\[aria-current="page"\]$/, reason: "plain text links, not buttons" }
];

function componentStyles (file) {
  return [...read(file).matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(match => match[1]).join("\n");
}

function documentationStyles () {
  const embed = new JSDOM("<!doctype html><html><head></head><body></body></html>");
  addDocumentationEmbed(embed.window.document);
  const exported = [...embed.window.document.querySelectorAll("style:not([data-design-system])")].map(style => style.textContent).join("\n");
  embed.window.close();
  const components = readdirSync(new URL(`../${theme}`, import.meta.url)).filter(name => name.endsWith(".vue"));
  return new Map([
    [`${theme}/style.css`, read(`${theme}/style.css`)],
    ["demo/dnd.html", read("demo/dnd.html").match(/<style>([\s\S]*?)<\/style>/)[1]],
    ["scripts/export-docs-demos.mjs", exported],
    ...[...components.map(name => `${theme}/${name}`), ...filteringExamples].map(file => [file, componentStyles(file)])
  ]);
}

function redefinitions (file, css) {
  const found = [];
  postcss.parse(css).walkRules(rule => {
    for (const node of rule.nodes) if (node.prop?.startsWith("--ds-")) found.push(`${file}: ${node.prop} is defined outside the design system`);
    if (!rule.nodes.some(node => look.test(node.prop || ""))) return;
    for (const selector of rule.selectors) {
      const shared = control.test(selector) || (filteringExamples.includes(file) && nativeSelect.test(selector));
      if (shared && !ownedElsewhere.some(entry => entry.file === file && entry.selector.test(selector))) found.push(`${file}: ${selector} restyles a shared control`);
    }
  });
  return found;
}

function filteringSnapshot (file) {
  const template = read(file).match(/<template>([\s\S]*)<\/template>/)[1].replace(/<(\/?)template\b/g, "<$1div");
  return { name: file, dom: new JSDOM(`<main id="app">${template}</main>`), styles: [componentStyles(file), designSystemCss(), read(snapshotStylesheet)] };
}

function filteringEmbed () {
  const dom = new JSDOM(read("demo/showcase.html"));
  const { document } = dom.window;
  document.documentElement.dataset.docsExample = "filtering";
  addDocumentationEmbed(document);
  document.querySelector("#filters-table").innerHTML = '<label class="example-filter-choice"><input type="checkbox"><span>New</span></label>';
  return { name: "demo/showcase.html", dom, styles: [...document.querySelectorAll("style")].map(style => style.textContent) };
}

function specificity (selector) {
  const flat = selector.replace(/:where\([^()]*\)/g, "").replace(/:(?:is|not|has)\(([^(),]*)[^()]*\)/g, " $1");
  const count = pattern => (flat.match(pattern) || []).length;
  return count(/#/g) * 10000 + count(/[.[]|:(?!:)/g) * 100 + count(/(?:^|[\s>+~])[a-z]/gi);
}

function withSimulatedFocus (selector) {
  return selector
    .replace(/:has\([^()]*:focus-visible\)/g, "[data-keyboard-within]")
    .replace(/:has\([^()]*:focus\)|:focus-within/g, "[data-focus-within]")
    .replace(/:focus-visible/g, "[data-keyboard]")
    .replace(/:focus(?![\w-])/g, "[data-focus]");
}

function simulateFocus (input, keyboard) {
  input.toggleAttribute("data-focus", true);
  input.toggleAttribute("data-keyboard", keyboard);
  input.toggleAttribute("data-focus-within", true);
  for (let element = input.parentElement; element; element = element.parentElement) {
    element.toggleAttribute("data-focus-within", true);
    element.toggleAttribute("data-keyboard-within", keyboard);
  }
}

function cascaded (element, property, styles) {
  let winner = { weight: -1 };
  for (const css of styles) {
    postcss.parse(css).walkDecls(property, ({ important, parent, value }) => {
      for (const selector of parent.selectors || []) {
        const weight = specificity(selector) + (important ? 1e8 : 0);
        if (weight >= winner.weight && element.matches(withSimulatedFocus(selector))) winner = { weight, value };
      }
    });
  }
  return winner.value;
}

test("site, drag page and exported examples never redefine shared controls or tokens", () => {
  for (const [file, css] of documentationStyles()) {
    assert.deepEqual(redefinitions(file, css), []);
    assert.deepEqual(transformSync(css, { loader: "css", logLevel: "silent" }).warnings.map(warning => warning.text), [], `${file} must stay valid CSS`);
  }
  assert.deepEqual(transformSync(designSystemCss(), { loader: "css", logLevel: "silent" }).warnings, []);
});

test("the duplicate guard recognizes the recipes that previously diverged", () => {
  for (const css of [
    '.example-runtime[aria-pressed="true"] { box-shadow: inset 0 -2px 0 purple; }',
    '.segments button[aria-selected="true"] { color: white; }',
    "html[data-docs-example] :is(button, select) { background: gray; }",
    ".demo-options button { border: 1px solid; }",
    ".toolbar > .ds-button { background-color: purple; }",
    ".demo-options button { transition: transform 180ms ease; }",
    ".example-runtime:hover::after { animation: example-button-shine 650ms ease-out; }",
    ".panel { --ds-accent: purple; }"
  ]) assert.equal(redefinitions("demo/dnd.html", css).length, 1, css);
  assert.deepEqual(redefinitions("demo/dnd.html", ".segments .ds-tab { flex: 1; } .back-to-top { border: 0; }"), []);
});

test("the duplicate guard covers filtering snapshots but leaves their presentation alone", () => {
  for (const file of filteringExamples) {
    for (const css of [
      ".filtering-example :is(.filters-toolbar, .filters-pagination) :is(button, select) { border: 1px solid; }",
      ".filtering-example :is(select, button) { background: gray; }",
      ".filtering-example .filters-toolbar select { border-radius: 4px; }",
      '.filtering-example button[aria-pressed="true"] { background: gray; }',
      ".filtering-example .ds-button:hover { color: gray; }",
      ".filtering-example { --ds-accent: gray; }"
    ]) assert.equal(redefinitions(file, css).length, 1, css);
    for (const css of [
      '.filtering-example .example-filter-choice[data-selected="true"] { border-color: currentColor; }',
      ".filtering-example .vuetable .vuetable-filter-row .vuetable-filter-cell { background: transparent; }",
      ".filtering-example .filters-debug pre { border-radius: 8px; }",
      ".filtering-example .filters-toolbar { display: flex; }"
    ]) assert.deepEqual(redefinitions(file, css), [], css);
  }
});

test("the site loads the shared source once, after the VitePress theme and before its layout", () => {
  const index = read(`${theme}/index.ts`);
  const positions = ['from "vitepress/theme"', 'import "../../design-system/design-system.css";', 'import "./style.css";'].map(text => {
    assert.equal(index.split(text).length, 2, text);
    return index.indexOf(text);
  });
  assert.deepEqual(positions, [...positions].sort((first, second) => first - second));
});

test("every control on documentation pages uses a shared class", () => {
  const dom = new JSDOM(read("demo/dnd.html"));
  const controls = dom.window.document.querySelectorAll("button, select, textarea, a[data-demo-runtime]");
  assert.ok(controls.length > 15);
  for (const element of controls) assert.ok(element.matches(".ds-button, .ds-tab, .ds-field"), element.outerHTML);
  dom.window.close();
  for (const name of ["DemoPlayground", "HeroPreview", "DesignSystemGallery"]) {
    for (const [button] of read(`${theme}/${name}.vue`).matchAll(/<button\b[\s\S]*?type="button"[\s\S]*?>\n/g)) assert.match(button, /\bds-(?:button|tab)\b/, `${name}: ${button}`);
  }
});

test("the shared source is self-contained and delivered without a copy", () => {
  const css = designSystemCss();
  assert.doesNotMatch(css, /url\(|@import|<\/style/i);
  postcss.parse(css).walkRules(rule => {
    if (rule.parent.name === "keyframes") return;
    for (const selector of rule.selectors) assert.match(selector, /\.ds-|^:root|^\.light$|^\.dark$/, `${selector} would leak into tables and other examples`);
  });
  const page = '<html><head><link rel="stylesheet" href="page.css"><link rel="stylesheet" href="../website/design-system/design-system.css" data-design-system><style>.page {}</style></head></html>';
  const inlined = inlineDesignSystem(page);
  assert.ok(inlined.includes(`<style data-design-system>\n${css}\n</style>`));
  assert.doesNotMatch(inlined, /design-system\.css/);
  assert.equal(inlineDesignSystem(inlined), inlined);
  assert.equal(inlineDesignSystem("<html></html>"), "<html></html>");
  assert.throws(() => inlineDesignSystem(page + page), /once/);
  const dom = new JSDOM('<html><head><link rel="stylesheet" href="page.css"><style>.page {}</style></head></html>');
  for (let run = 0; run < 2; run += 1) {
    installDesignSystem(dom.window.document);
    assert.equal(dom.window.document.querySelectorAll("[data-design-system]").length, 1);
    assert.equal(dom.window.document.head.firstElementChild.textContent.trim(), css);
  }
  dom.window.close();
});

test("shared controls keep the original site button recipe", () => {
  const css = postcss.parse(designSystemCss());
  const both = ":is(.ds-button, .ds-tab)";
  const enabled = `${both}:not(:disabled):not([aria-disabled="true"])`;
  const declarations = (selector, media) => {
    const found = [];
    css.walkRules(rule => {
      if (rule.selector === selector && (rule.parent.params || "") === (media || "")) rule.walkDecls(({ prop, value }) => found.push([prop, value]));
    });
    return Object.fromEntries(found);
  };
  const base = declarations(".ds-button, .ds-tab");
  for (const [property, value] of Object.entries({
    display: "inline-flex", "flex-direction": "column", "align-items": "center", "justify-content": "center", "min-height": "44px", padding: "8px 14px",
    font: "inherit", "font-size": "14px", "font-weight": "600", "line-height": "1.3", "text-align": "center", border: "1px solid var(--ds-line)",
    "border-radius": "var(--ds-radius-control)", background: "var(--ds-bg)", "box-shadow": "none", cursor: "pointer", transition: "var(--ds-transition)"
  })) assert.equal(base[property], value, property);
  const root = declarations(":root");
  assert.equal(root["--ds-radius-control"], "8px");
  assert.equal(root["--ds-transition"], ["transform", "box-shadow", "border-color", "background-color", "color"].map(property => `${property} 180ms ease`).join(", "));
  const active = ':is(.ds-button, .ds-tab, a.ds-tab):is([aria-pressed="true"], [aria-selected="true"], [aria-current="page"])';
  assert.deepEqual(declarations(active), { background: "var(--ds-accent-soft)", "border-color": "var(--ds-accent)", color: "var(--ds-accent)" });
  assert.deepEqual(declarations(`${active}:not(:disabled):not([aria-disabled="true"])`, "(forced-colors: active)"), { "border-color": "Highlight" });
  assert.deepEqual(declarations(`${enabled}:hover`, "(hover: hover) and (pointer: fine)"), { transform: "translateY(-2px)", "border-color": "var(--ds-accent)" });
  assert.deepEqual(declarations(`${enabled}:active`), { transform: "translateY(0)" });
  assert.deepEqual(declarations(".ds-compact"), { "min-height": "0", padding: "8px 12px", "font-size": "12px" });
  css.walkRules(/\.ds-(?:button|tab)\b/, rule => rule.walkDecls("box-shadow", ({ value }) => assert.equal(value, "none", `${rule.selector} stays flat`)));
});

test("filtering snapshots take their tokens and color scheme from the shared source", () => {
  const exporter = read("scripts/export-stackblitz.mjs");
  assert.match(exporter, /import\s*\{[^}]*\bdesignSystemCss\b[^}]*\}\s*from\s*["']\.\/design-system\.mjs["']/);
  assert.match(exporter, /\bdesignSystemCss\(\)/);
  const canonical = new Set();
  postcss.parse(designSystemCss()).walkDecls(/^--ds-/, ({ prop }) => canonical.add(prop));
  const mapped = new Map();
  postcss.parse(read(snapshotStylesheet)).walkDecls(/^--/, ({ prop, value }) => mapped.set(prop, value));
  assert.deepEqual([...mapped.keys()].filter(name => name.startsWith("--ds-")), [], "Snapshots must not redefine shared tokens");
  for (const file of filteringExamples) {
    const tokens = new Set([...componentStyles(file).matchAll(/var\(\s*(--(?:docs|ds)-[\w-]+)/g)].map(match => match[1]));
    assert.ok(tokens.size, `${file} must use shared tokens`);
    for (const token of tokens) {
      const resolved = token.startsWith("--ds-") ? token : /^var\(\s*(--ds-[\w-]+)/.exec(mapped.get(token) || "")?.[1];
      assert.ok(canonical.has(resolved), `${file}: ${token} must resolve to a shared token`);
    }
  }
  for (const scheme of ["light", "dark"]) {
    const shell = new JSDOM(read("scripts/stackblitz/index.html"), { url: `http://localhost/example.html?theme=${scheme}`, runScripts: "dangerously" });
    assert.equal(shell.window.document.documentElement.dataset.docsTheme, scheme);
    shell.window.close();
  }
});

test("filtering snapshots use shared controls and surfaces", () => {
  for (const file of filteringExamples) {
    const { dom } = filteringSnapshot(file);
    const { document } = dom.window;
    const controls = document.querySelectorAll("button, select");
    assert.ok(controls.length, file);
    for (const element of controls) assert.ok(element.matches(element.localName === "select" ? ".ds-field" : ".ds-button"), `${file}: ${element.outerHTML}`);
    assert.ok(document.querySelector(".ds-panel, .ds-band"), `${file} must use a shared surface`);
    dom.window.close();
  }
});

test("only the filtering table scrolls, so settings focus rings are not clipped", () => {
  for (const file of filteringExamples) {
    const { dom, styles } = filteringSnapshot(file);
    const { document } = dom.window;
    const overflow = (element, axis) => cascaded(element, new RegExp(`^overflow(?:-${axis})?$`), styles) || "visible";
    const summaries = document.querySelectorAll("summary");
    assert.ok(summaries.length, file);
    for (const summary of summaries) {
      for (let element = summary; element; element = element.parentElement) {
        for (const axis of ["x", "y"]) assert.match(overflow(element, axis), /^visible\b/, `${file}: ${element.localName} "${element.className}" clips "${summary.textContent.trim()}"`);
      }
    }
    const scroller = document.querySelector("vuetable").closest(".filters-table-scroll");
    assert.ok(scroller, `${file} must keep the table in its own scroll container`);
    assert.match(overflow(scroller, "x"), /^(?:auto|scroll)\b/, `${file} must contain horizontal table scrolling`);
    dom.window.close();
  }
});

test("a filter choice draws one keyboard ring and no mouse ring", () => {
  const outline = /^outline(?:-style|-width)?$/;
  const suppressed = /^(?:none|0)/;
  for (const { name, dom, styles } of [...filteringExamples.map(filteringSnapshot), filteringEmbed()]) {
    const input = dom.window.document.querySelector('.example-filter-choice input[type="checkbox"]');
    const choice = input.closest(".example-filter-choice");
    assert.equal(cascaded(choice, "box-sizing", styles), "border-box", `${name}: choice min-height must include padding and border`);
    simulateFocus(input, true);
    assert.doesNotMatch(cascaded(choice, outline, styles) || "none", suppressed, `${name}: keyboard focus must outline the choice`);
    assert.match(cascaded(input, outline, styles) || "auto", suppressed, `${name}: keyboard focus must not outline the nested checkbox`);
    simulateFocus(input, false);
    for (const element of [choice, input]) assert.match(cascaded(element, outline, styles) || "none", suppressed, `${name}: mouse focus must not outline ${element.localName}`);
    dom.window.close();
  }
});

test("the gallery is a localized documentation page linked from the sidebar", () => {
  for (const page of ["website/pages/design-system.md", "website/pages/ru/design-system.md"]) assert.equal(read(page).split("<DesignSystemGallery />").length, 2, page);
  assert.match(read("website/.vitepress/config.mts"), /text: 'Design system', link: '\/design-system'/);
  assert.match(read("website/.vitepress/config.mts"), /'Design system': 'Дизайн-система'/);
  const gallery = read(`${theme}/DesignSystemGallery.vue`);
  for (const state of ["aria-pressed", "aria-selected", 'aria-current="page"', "disabled", 'aria-invalid="true"']) assert.ok(gallery.includes(state), state);
  for (const primitive of ["ds-panel", "ds-band", "ds-toolbar", "ds-button", "ds-tab", "ds-field", "ds-note", "ds-heading"]) assert.ok(gallery.includes(primitive), primitive);
});
