import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import process from "node:process";
import { runInNewContext } from "node:vm";
import { JSDOM } from "jsdom";
import { execFileSync } from "node:child_process";
import { createDemoHandler, loadManifest, parsePort } from "../scripts/serve-demo.mjs";
import { designSystemCss, inlineDesignSystem } from "../scripts/design-system.mjs";

const dndPage = () => inlineDesignSystem(readFileSync(new URL("dnd.html", import.meta.url), "utf8"));

function fixture (context) {
  const root = mkdtempSync(join(tmpdir(), "vuetable-demo-test-"));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const consumers = [
    { name: "vue-2.6", version: "2.6.14" },
    { name: "vue-2.7", version: "2.7.16" },
    { name: "vue-3", version: "3.5.46" }
  ].map(consumer => {
    const directory = join(root, consumer.name);
    mkdirSync(directory);
    for (const asset of ["index.html", "browser.js", "browser.css", "factory-showcase.html", "factory-showcase.js", "factory-showcase.css"]) {
      writeFileSync(join(directory, asset), `${consumer.name}:${asset}`);
    }
    writeFileSync(join(directory, "package.json"), "PRIVATE");
    return { ...consumer, directory };
  });
  const manifest = join(root, "consumers.json");
  const metadata = { schemaVersion: 1, packageVersion: "1.0.10", consumers };
  writeFileSync(manifest, JSON.stringify(metadata));
  return { root, manifest, metadata };
}

test("drag playground exposes native component icons without changing the existing class toggle", context => {
  const dom = new JSDOM(readFileSync(new URL("dnd.html", import.meta.url), "utf8"));
  context.after(() => dom.window.close());
  const document = dom.window.document;
  assert.ok(document.querySelector("#dnd-icons"));
  const components = document.querySelector("#dnd-componentIcons");
  assert.ok(components);
  assert.equal(components.getAttribute("aria-pressed"), "false");
  assert.match(components.textContent, /SVG component icons/);
});

test("drag playground SVG grips do not inherit inline text baseline spacing", context => {
  const dom = new JSDOM(readFileSync(new URL("dnd.html", import.meta.url), "utf8"));
  context.after(() => dom.window.close());
  for (const className of ["vuetable-drag-handle", "vuetable-column-drag-handle"]) {
    const button = dom.window.document.createElement("button");
    button.className = className;
    button.innerHTML = '<span><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18"></svg></span>';
    dom.window.document.body.append(button);
    assert.equal(dom.window.getComputedStyle(button.querySelector("svg")).display, "block");
  }
});

async function request (handler, url, method = "GET") {
  const response = { status: 200, headers: {}, body: "" };
  await handler({ url, method }, {
    writeHead (status, headers = {}) {
      response.status = status;
      response.headers = headers;
    },
    end (body = "") { response.body = String(body); }
  });
  return response;
}

for (const template of ["showcase.html", "themes.html", "factory.html", "dnd.html"]) {
  test(`${template} retains runtime and feature navigation`, context => {
    const dom = new JSDOM(readFileSync(new URL(template, import.meta.url), "utf8"));
    context.after(() => dom.window.close());
    const document = dom.window.document;
    const runtimeNavigation = document.querySelector('nav[aria-label="Vue runtime"]');
    assert.ok(runtimeNavigation, "Missing Vue runtime navigation");
    assert.deepEqual([...runtimeNavigation.querySelectorAll("a")].map(link => link.textContent.trim()), ["Vue 2.6", "Vue 2.7", "Vue 3"]);
    const featureNavigation = document.querySelector('nav[aria-label="Demo section"]');
    assert.ok(featureNavigation, "Missing demo section navigation");
    assert.deepEqual([...featureNavigation.querySelectorAll("a")].map(link => link.textContent.trim()), ["Overview", "Unstyled + Tailwind", "Drag-and-drop", "Factory playground"]);
    assert.ok(runtimeNavigation.textContent.includes("Vue runtime"), "Runtime choices need a visible group label");
    assert.ok(featureNavigation.classList.contains("demo-feature-navigation"), "Feature links must be visually separate from runtime tabs");
    assert.equal(featureNavigation.classList.contains("demo-navigation"), false);
    assert.ok(featureNavigation.textContent.includes("Feature demos"), "Feature links need an explicit purpose");
    assert.equal(document.querySelector("header nav"), runtimeNavigation);
    for (const link of document.querySelectorAll("nav a")) assert.equal(link.hasAttribute("target"), false);
  });
}

test("drag playground starts with one table and accessible in-page example tabs", context => {
  const dom = new JSDOM(readFileSync(new URL("dnd.html", import.meta.url), "utf8"));
  context.after(() => dom.window.close());
  const document = dom.window.document;
  const tabs = [...document.querySelectorAll('[role="tablist"] button[data-dnd-example]')];
  assert.deepEqual(tabs.map(tab => tab.dataset.dndExample), ["wrapper", "composable", "declarative"]);
  assert.equal(document.querySelectorAll('[role="tabpanel"]:not([hidden])').length, 1);
  for (const tab of tabs) {
    const name = tab.dataset.dndExample;
    const panel = document.getElementById(tab.getAttribute("aria-controls"));
    assert.ok(panel?.querySelector(`[data-dnd-demo="${name}"] #dnd-${name}`));
    assert.equal(panel.getAttribute("role"), "tabpanel");
    assert.equal(panel.getAttribute("aria-labelledby"), tab.id);
    assert.equal(panel.hidden, name !== "wrapper");
    assert.equal(tab.getAttribute("aria-selected"), String(name === "wrapper"));
    assert.equal(tab.hasAttribute("onclick"), false);
  }
  assert.ok(document.querySelector('[data-dnd-summary] [data-dnd-row-order]'));
  assert.ok(document.querySelector('[data-dnd-summary] [data-dnd-column-order]'));
  assert.equal(document.querySelector('[data-dnd-status]').getAttribute("role"), "status");
  assert.match(document.getElementById("dnd-instructions").textContent, /Campaign text/);
  assert.match(document.getElementById("dnd-instructions").textContent, /Details move with their campaign/);
  assert.match(document.getElementById("dnd-instructions").textContent, /not independently draggable/);
});

test("drag playground keeps advanced controls and real runtime examples discoverable but collapsed", context => {
  const dom = new JSDOM(readFileSync(new URL("dnd.html", import.meta.url), "utf8"));
  context.after(() => dom.window.close());
  const document = dom.window.document;
  for (const name of ["disabled", "loading", "controlled", "reject", "fixed", "constraints", "icons", "grip-right"]) {
    const control = document.getElementById(`dnd-${name}`);
    assert.ok(control);
    assert.equal(control.closest("details").open, false);
  }
  assert.ok(document.getElementById("dnd-reset"));
  assert.equal(document.getElementById("dnd-result").closest("details").open, false);
  const vue2 = document.querySelector('[data-dnd-code="vue2"]');
  const vue3 = document.querySelector('[data-dnd-code="vue3"]');
  assert.match(vue2.textContent, /:rows\.sync="rows"/);
  assert.match(vue2.textContent, /:column-order\.sync="columnOrder"/);
  assert.match(vue2.textContent, /import 'vuetable-next\/style\.css'/);
  assert.doesNotMatch(vue2.textContent, /vuetable-next\/structure\.css/);
  assert.match(vue3.textContent, /v-model:rows="rows"/);
  assert.match(vue3.textContent, /v-model:column-order="columnOrder"/);
  assert.equal(vue2.closest("details").open, false);
  assert.equal(vue3.closest("details").open, false);
  assert.equal(document.getElementById("dnd-constraints").getAttribute("aria-pressed"), "false");
  assert.equal(document.getElementById("dnd-icons").getAttribute("aria-pressed"), "true");
  assert.equal(document.getElementById("dnd-grip-right").getAttribute("aria-pressed"), "false");
  assert.match(document.querySelector("style").textContent, /data-column-drag-position="left"/);
  assert.match(document.querySelector("style").textContent, /data-column-drag-position="right"/);
  for (const icon of ["neutral", "asc", "desc"]) assert.match(document.querySelector("style").textContent, new RegExp(`demo-sort-${icon}::before`));
  assert.ok(document.querySelector("[data-dnd-constraints]"));
  assert.match(vue2.textContent, /handleIcon: 'demo-row-icon'/);
  assert.match(vue3.textContent, /columnDragIcon: 'demo-column-icon'/);
  assert.doesNotMatch(document.querySelector("style").textContent, /font-size:\s*0|\.vuetable-(?:column-)?drag-handle::before/);
  assert.match(document.querySelector("style").textContent, /\[hidden\]\s*\{\s*display:\s*none\s*!important/);
});

test("DND-DEMO-FOOTER-01 fixed footer cells retain the complete footer background", context => {
  const dom = new JSDOM(readFileSync(new URL("dnd.html", import.meta.url), "utf8"));
  context.after(() => dom.window.close());
  const document = dom.window.document;
  const table = document.createElement("table");
  table.innerHTML = '<tfoot><tr><td class="vuetable-fixed-column vuetable-fixed-left vuetable-fixed-footer" colspan="2">Total</td><td>—</td><td class="vuetable-fixed-column vuetable-fixed-right vuetable-fixed-footer">4500</td></tr></tfoot>';
  document.body.appendChild(table);
  const footerRule = [...document.styleSheets[0].cssRules].find(rule => rule.selectorText?.split(",").some(selector => selector.includes("tfoot") && selector.includes(".vuetable-fixed-column")));
  assert.ok(footerRule, "Footer fill explicitly overrides the more specific white fixed-column class");
  assert.equal(footerRule.style.background, "var(--ds-surface-soft)");
  for (const cell of table.querySelectorAll("td")) {
    assert.equal(dom.window.getComputedStyle(cell).background, "var(--ds-surface-soft)", "Every footer cell, including sticky service spans, has the footer fill");
  }
});

function styleRules (rules, supports = false) {
  return [...rules].flatMap(rule => rule.cssRules
    ? styleRules(rule.cssRules, supports || /backdrop-filter/.test(rule.conditionText))
    : [{ selector: rule.selectorText, style: rule.style, supports }]);
}

function themeTokens (rules, supports = false) {
  const root = rules.find(rule => rule.selector === ":root, .light, .dark" && rule.supports === supports);
  assert.ok(root, "Missing :root theme tokens");
  return Object.fromEntries(Array.from(root.style).filter(name => name.startsWith("--")).map(name => {
    const value = root.style.getPropertyValue(name);
    const pair = /^var\(--ds-if-light, (.+?)\) var\(--ds-if-dark, (.+)\)$/.exec(value);
    assert.ok(pair, `${name} must define both color schemes`);
    const [, light, dark] = pair;
    return [name.slice("--ds-".length), { light, dark }];
  }));
}

function themeSwitches (css) {
  const pattern = /(@media [^{}]+ )?(?:\{ )?([^{}]+?) \{ color-scheme: (light|dark); --ds-if-(light|dark): ; --ds-if-(light|dark): initial; \}/g;
  return [...css.replace(/\s+/g, " ").matchAll(pattern)].map(([, media = "", selector, scheme, inactive, active]) => {
    assert.equal(active, scheme, `${selector}: active palette must match its color-scheme`);
    assert.notEqual(inactive, active, `${selector}: exactly one palette can be active`);
    return [media.trim(), selector.trim(), scheme];
  });
}

function hexChannels (color) {
  assert.match(color, /^#(?:[\da-f]{3}|[\da-f]{6})$/i, `${color} must be opaque`);
  const digits = color.length === 4 ? [...color.slice(1)].map(digit => digit + digit).join("") : color.slice(1);
  return [0, 2, 4].map(offset => parseInt(digits.slice(offset, offset + 2), 16));
}

function contrast (first, second) {
  const [lighter, darker] = [first, second].map(color => {
    const [red, green, blue] = hexChannels(color).map(channel => {
      const value = channel / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  }).sort((left, right) => right - left);
  return (lighter + 0.05) / (darker + 0.05);
}

function overlay (tint, base) {
  const [red, green, blue, alpha] = tint.match(/[\d.]+/g).map(Number);
  return `#${hexChannels(base).map((channel, index) => Math.round([red, green, blue][index] * alpha + channel * (1 - alpha)).toString(16).padStart(2, "0")).join("")}`;
}

test("DND-DEMO-THEME-01 drag playground, site and exported examples read one palette with clear scheme precedence", context => {
  const source = readFileSync(new URL("dnd.html", import.meta.url), "utf8");
  const dom = new JSDOM(source);
  context.after(() => dom.window.close());
  const document = dom.window.document;
  const link = document.querySelectorAll("link[data-design-system]");
  assert.equal(link.length, 1);
  assert.equal(new URL(link[0].getAttribute("href"), import.meta.url).pathname, new URL("../website/design-system/design-system.css", import.meta.url).pathname);
  assert.ok(link[0].compareDocumentPosition(document.querySelector("style")) & 4, "Page layout must follow the shared stylesheet");
  assert.equal(document.documentElement.dataset.dsScheme, "auto", "A standalone page follows the system preference");
  const shared = designSystemCss();
  const page = document.querySelector("style").textContent;
  const rendered = new JSDOM(dndPage());
  context.after(() => rendered.window.close());
  assert.equal(rendered.window.document.querySelector("style[data-design-system]").textContent.trim(), shared, "Packed pages carry the source itself, not a copy");
  assert.equal(rendered.window.document.querySelector("link[data-design-system]"), null);
  const tokens = themeTokens(styleRules(rendered.window.document.styleSheets[0].cssRules));
  const site = readFileSync(new URL("../website/.vitepress/theme/style.css", import.meta.url), "utf8");
  const exporter = readFileSync(new URL("../scripts/export-docs-demos.mjs", import.meta.url), "utf8");
  for (const [consumer, token, variable] of [
    [site, "bg", "--vp-c-bg"], [site, "surface-soft", "--vp-c-bg-soft"], [site, "text", "--vp-c-text-1"], [site, "muted", "--vp-c-text-2"], [site, "accent", "--vp-c-brand-1"], [site, "accent-soft", "--vp-c-brand-soft"], [site, "line", "--vp-c-divider"],
    [site, "orbit-violet", "--site-orbit-violet"], [site, "orbit-cyan", "--site-orbit-cyan"], [site, "grid-line", "--site-grid-color"], [site, "star", "--site-star-color"],
    [site, "glow-violet", "--site-glow-violet"], [site, "glow-cyan", "--site-glow-cyan"], [site, "shadow", "--site-card-shadow"],
    [exporter, "bg", "--docs-bg"], [exporter, "text", "--docs-fg"], [exporter, "surface-soft", "--docs-soft"], [exporter, "surface-line", "--docs-line"], [exporter, "accent", "--docs-accent"]
  ]) {
    assert.ok(tokens[token], `Missing --ds-${token}`);
    assert.deepEqual([...consumer.matchAll(new RegExp(`${variable}: ([^;]+);`, "g"))].map(match => match[1]), [`var(--ds-${token})`], `${variable} must alias the shared token once`);
  }
  assert.deepEqual(themeSwitches(shared), [
    ["", ":root", "light"],
    ["@media (prefers-color-scheme: dark)", ':root:where([data-ds-scheme="auto"])', "dark"],
    ["", '.light, :root[data-docs-theme="light"]', "light"],
    ["", '.dark, :root[data-docs-theme="dark"]', "dark"]
  ], "Light is the default, the system preference is opt-in, and explicit themes override both");
  assert.equal(shared.match(/color-scheme: (?:light|dark);/g).length, 4, "Every color-scheme change must switch the palette with it");
  for (const [color] of shared.matchAll(/#[\da-f]{3,8}\b/gi)) {
    const [red, green, blue] = hexChannels(color);
    assert.ok(green <= Math.max(red, blue), `${color} reintroduces the legacy green palette`);
  }
  assert.doesNotMatch(page, /#[\da-f]{3,8}\b|rgba?\(|--ds-[\w-]+:|color-scheme/i, "The page must not define its own colors or schemes");
  for (const [, token] of `${shared}${page}`.matchAll(/var\(--([\w-]+)/g)) assert.ok(shared.includes(`--${token}:`), `Undefined shared token --${token}`);
});

test("DND-DEMO-BACKDROP-01 orbital background stays decorative, uses the site motion and stays out of documentation embeds", context => {
  const dom = new JSDOM(readFileSync(new URL("dnd.html", import.meta.url), "utf8"));
  context.after(() => dom.window.close());
  const document = dom.window.document;
  const backdrop = document.querySelector(".site-backdrop");
  assert.equal(backdrop.parentElement, document.body);
  assert.equal(backdrop.getAttribute("aria-hidden"), "true");
  assert.equal(backdrop.textContent.trim(), "");
  assert.equal(backdrop.querySelector("a, button, input, [tabindex], [id], [href]"), null, "Decoration must not add focus targets or page hooks");
  for (const drawing of backdrop.querySelectorAll("svg")) assert.equal(drawing.getAttribute("focusable"), "false");
  const style = dom.window.getComputedStyle(backdrop);
  assert.equal(style.position, "fixed");
  assert.equal(style.pointerEvents, "none");
  assert.equal(style.zIndex, "-1", "Decoration paints behind the page content");
  document.documentElement.dataset.docsExample = "drag-and-drop";
  assert.equal(dom.window.getComputedStyle(backdrop).display, "none", "The documentation page already draws this background");
  assert.ok(backdrop.querySelector(".site-globe").classList.contains("ds-motion-orbit"));
  assert.ok(backdrop.querySelector(".site-constellations").classList.contains("ds-motion-drift"));
  const site = readFileSync(new URL("../website/.vitepress/theme/SiteBackdrop.vue", import.meta.url), "utf8");
  for (const motion of ["ds-motion-orbit", "ds-motion-drift"]) assert.ok(site.includes(motion), `The site backdrop shares ${motion}`);
  assert.doesNotMatch(document.querySelector("style").textContent, /@keyframes|animation|transition|url\(/, "Effects come from the shared stylesheet, never from this page");
});

test("DND-DEMO-MOTION-01 shared effects reach drag controls, respect reduced motion and never move a table", context => {
  const dom = new JSDOM(dndPage());
  context.after(() => dom.window.close());
  const document = dom.window.document;
  const [shared] = document.styleSheets;
  const css = designSystemCss();
  const declarations = pattern => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , body]) => pattern.test(body)).map(([, selector, body]) => ({ selector: selector.trim(), body }));
  assert.match(css, /--ds-transition: transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease, background-color 180ms ease, color 180ms ease;/);
  assert.match(css, /:is\(:hover, :focus-visible\)::before \{ animation: ds-button-shine 650ms ease-out; \}/);
  const moved = declarations(/transform: translateY/);
  assert.deepEqual(moved.map(rule => rule.body.match(/translateY\([^)]*\)/)[0]), ["translateY(-2px)", "translateY(0)"], "Controls lift on hover and settle back when pressed");
  for (const [index, state] of [":hover", ":active"].entries()) assert.ok(moved[index].selector.endsWith(`:not(:disabled):not([aria-disabled="true"])${state}`), "Disabled controls give no feedback");
  for (const control of document.querySelectorAll("button, a[data-demo-runtime]")) {
    assert.ok(control.matches(".ds-button, .ds-tab"), control.outerHTML);
    assert.equal(dom.window.getComputedStyle(control).transition, "var(--ds-transition)", control.outerHTML);
  }
  const reduced = [...shared.cssRules].filter(rule => rule.conditionText === "(prefers-reduced-motion: reduce)");
  assert.equal(reduced.length, 1);
  const stopped = property => [...reduced[0].cssRules].filter(rule => rule.style.getPropertyValue(property) === "none" && rule.style.getPropertyPriority(property) === "important").flatMap(rule => rule.selectorText.split(",").map(selector => selector.trim()));
  for (const [properties, pattern] of [[["animation", "transition"], /(?:^|[\s;])(?:animation|transition): (?!none)/], [["transform"], /transform: translateY/]]) {
    for (const { selector } of declarations(pattern).filter(rule => rule.selector.startsWith(".") || rule.selector.startsWith(":is"))) {
      const suffix = selector.endsWith("::before") ? "::before" : "";
      const classes = selector.match(/\.ds-[\w-]+/g);
      assert.ok(classes, selector);
      for (const property of properties) for (const name of classes) assert.ok(stopped(property).includes(name + suffix), `Reduced motion must stop ${property} on ${name}${suffix}`);
    }
  }
  for (const frames of [...shared.cssRules].filter(rule => rule.name)) {
    for (const frame of frames.cssRules) for (const property of Array.from(frame.style)) assert.ok(["transform", "opacity"].includes(property), `${frames.name} animates ${property} and would relayout the page`);
  }
  for (const mount of document.querySelectorAll("[data-dnd-demo] > div")) {
    assert.equal(mount.closest(".ds-button, .ds-tab, .ds-field, .ds-band, .ds-heading-mark, .ds-motion-orbit, .ds-motion-drift"), null, "Tables stay outside every blurred or moving element");
  }
});

test("DND-DEMO-GLASS-01 glass has an opaque fallback and never blurs an ancestor of a table", context => {
  const dom = new JSDOM(dndPage());
  context.after(() => dom.window.close());
  const document = dom.window.document;
  const rules = [...document.styleSheets].flatMap(sheet => styleRules(sheet.cssRules));
  const fallback = themeTokens(rules).glass;
  const glass = themeTokens(rules, true).glass;
  for (const scheme of ["light", "dark"]) {
    hexChannels(fallback[scheme]);
    assert.match(glass[scheme], /^rgba\(\d+, \d+, \d+, \.\d+\)$/, `${scheme}: supported glass is translucent`);
  }
  const blurred = rules.filter(rule => rule.style.getPropertyValue("backdrop-filter"));
  assert.ok(blurred.length > 0);
  for (const rule of blurred) assert.equal(rule.supports, true, `${rule.selector}: blur must stay behind @supports`);
  const mounts = document.querySelectorAll("[data-dnd-demo] > div");
  assert.equal(mounts.length, 3);
  for (const rule of rules) {
    if (!rule.selector || !["backdrop-filter", "-webkit-backdrop-filter", "filter", "transform", "perspective", "contain", "will-change", "animation"].some(name => rule.style.getPropertyValue(name))) continue;
    for (const mount of mounts) assert.equal(mount.closest(rule.selector.replace(/::(?:before|after)/g, "")), null, `${rule.selector}: a containing block would offset fixed-position drag previews`);
  }
});

test("DND-DEMO-CONTRAST-01 table and control text stays readable on opaque surfaces in both schemes", context => {
  const dom = new JSDOM(dndPage());
  context.after(() => dom.window.close());
  const tokens = themeTokens(styleRules(dom.window.document.styleSheets[0].cssRules));
  for (const scheme of ["light", "dark"]) {
    for (const surface of ["bg", "glass", "surface", "surface-soft", "surface-hover", "surface-active"]) {
      for (const foreground of ["text", "muted", "accent"]) {
        const ratio = contrast(tokens[foreground][scheme], tokens[surface][scheme]);
        assert.ok(ratio >= 4.5, `${scheme}: ${foreground} on ${surface} is ${ratio.toFixed(2)}:1`);
      }
    }
    assert.ok(contrast(tokens.warning[scheme], tokens.glass[scheme]) >= 4.5, `${scheme}: rejected status`);
    for (const surface of ["bg", "glass", "surface-soft"]) {
      assert.ok(contrast(tokens.accent[scheme], overlay(tokens["accent-soft"][scheme], tokens[surface][scheme])) >= 4.5, `${scheme}: selected control on ${surface}`);
    }
  }
});

test("DND-DEMO-FALLBACK-01 tables and controls stay themed, opaque and readable without light-dark() support", context => {
  const dom = new JSDOM(dndPage());
  context.after(() => dom.window.close());
  const css = [...dom.window.document.querySelectorAll("style")].map(style => style.textContent).join("\n");
  assert.doesNotMatch(css, /light-dark\(|color-mix\(|okl(?:ab|ch)\(|\brgb\(/, "Unsupported color syntax would invalidate the whole palette in older browsers");
  const rules = [...dom.window.document.styleSheets].flatMap(sheet => styleRules(sheet.cssRules)).filter(rule => !rule.supports);
  const tokens = themeTokens(rules);
  const declared = (selector, property) => rules.find(rule => rule.selector === selector)?.style.getPropertyValue(property);
  for (const scheme of ["light", "dark"]) {
    const resolve = value => value.replace(/var\(--ds-([\w-]+)\)/g, (reference, token) => tokens[token][scheme]);
    for (const [token, pair] of Object.entries(tokens)) {
      assert.match(pair[scheme], /^(?:#[\da-f]{3}|#[\da-f]{6}|rgba\(\d+, \d+, \d+, \.\d+\))$/i, `${scheme}: --ds-${token} needs a widely supported color`);
    }
    for (const selector of [".ds-button, .ds-tab", ".ds-field", ".table-stage, table", "th", ".vuetable-fixed-column", "th.vuetable-fixed-column", "tbody tr:hover > td", ".vuetable-detail-row td", "tfoot td, tfoot td.vuetable-fixed-column"]) {
      const background = declared(selector, "background") || declared(selector, "background-color");
      assert.ok(background, `${selector} needs a background outside @supports`);
      const color = declared(selector, "color") || declared(".ds-page", "color");
      assert.ok(contrast(resolve(color), resolve(background)) >= 4.5, `${scheme}: ${selector} must stay opaque and readable`);
    }
  }
});

test("ST3-FOOTER-01 fixed-header demos release the stage minimum width to the body scroller", context => {
  const dom = new JSDOM(readFileSync(new URL("dnd.html", import.meta.url), "utf8"));
  context.after(() => dom.window.close());
  const document = dom.window.document;
  const stage = document.createElement("div");
  stage.className = "table-stage";
  stage.innerHTML = '<div data-dnd-demo="scroll-contract"><div class="vuetable-root"><div class="vuetable-head-wrapper"><table class="vuetable"></table></div><div class="vuetable-body-wrapper"><table class="vuetable"></table></div></div></div>';
  document.body.appendChild(stage);
  const demo = stage.querySelector("[data-dnd-demo]");
  const body = stage.querySelector(".vuetable-body-wrapper");
  const tables = stage.querySelectorAll("table.vuetable");
  assert.equal(dom.window.getComputedStyle(demo).minWidth, "680px", "Nonfixed demo retains the existing outer-stage scrolling contract");
  body.classList.add("fixed-header");
  for (const table of tables) table.classList.add("fixed-header");
  assert.equal(dom.window.getComputedStyle(demo).minWidth, "0", "Fixed-header body scroller must fit inside the available stage width");
  for (const table of tables) {
    assert.equal(dom.window.getComputedStyle(table).minWidth, "680px", "Both fixed-header tables must retain wide columns inside their constrained wrappers");
  }
  body.classList.remove("fixed-header");
  for (const table of tables) table.classList.remove("fixed-header");
  assert.equal(dom.window.getComputedStyle(demo).minWidth, "680px", "Switching fixed headers off restores the original minimum width");
  for (const table of tables) {
    assert.notEqual(dom.window.getComputedStyle(table).minWidth, "680px", "Nonfixed tables retain their existing sizing rules");
  }
});

test("DND-DEMO-GLYPH-01 sort states reserve equal inline glyph space", context => {
  const dom = new JSDOM(readFileSync(new URL("dnd.html", import.meta.url), "utf8"));
  context.after(() => dom.window.close());
  const icon = dom.window.document.createElement("i");
  dom.window.document.body.appendChild(icon);
  for (const state of ["neutral", "asc", "desc"]) {
    icon.className = `sort-icon demo-sort-${state}`;
    const css = dom.window.getComputedStyle(icon);
    assert.equal(css.inlineSize, "1em", `${state}: glyph slot has a fixed inline size`);
    assert.equal(css.flexShrink, "0", `${state}: glyph slot does not shrink`);
    assert.equal(css.textAlign, "center");
  }
});

test("packed drag demo preserves per-tab sorting but reset and visible clear sorting restore row handles", {
  skip: !process.env.VUETABLE_DND_MANIFEST && "Set VUETABLE_DND_MANIFEST to existing packed consumers"
}, async context => {
  const manifest = process.env.VUETABLE_DND_MANIFEST;
  const metadata = loadManifest(manifest, dirname(manifest));
  for (const consumer of metadata.consumers.values()) {
    await context.test(consumer.name, async runtimeContext => {
      runtimeContext.diagnostic(execFileSync(process.execPath, [fileURLToPath(new URL("../test/consumers/dnd-demo-sorting.cjs", import.meta.url)), consumer.directory], { encoding: "utf8", timeout: 10000 }));
    });
  }
});

test("drag fixture cancels before switching, retains committed state and offers a safe copy fallback", async context => {
  const dom = new JSDOM(readFileSync(new URL("dnd.html", import.meta.url), "utf8"));
  context.after(() => dom.window.close());
  const document = dom.window.document;
  const cancelled = [];
  const renders = [];
  const clipboard = {};
  const controller = () => ({ cancel: () => cancelled.push(document.getElementById("dnd-panel-wrapper").hidden), refresh () {} });
  const composition = {
    install () {}, reactive: value => value, markRaw: value => value, ref: value => ({ value }), computed: getter => ({ get value () { return getter(); } }), defineComponent: value => value, watch () {},
    h: (component, props, slots) => ({ component, props, slots }),
    nextTick: callback => Promise.resolve().then(callback)
  };
  const Vue = { version: "3.fixture-stub", h: (component, props, slots) => ({ component, props, slots }), createApp: component => ({ config: {}, mount: () => renders.push(component.setup()) }) };
  const modules = {
    vue: Vue, "vue-demi": composition, "vuetable-next": { VuetableCheckbox: { name: "VuetableCheckbox" } }, "vuetable-next/structure.css": {},
    "vuetable-dnd": { useRowDrag: controller, useColumnDrag: controller }
  };
  const source = readFileSync(new URL("../test/consumers/dnd-browser.cjs", import.meta.url), "utf8");
  const fixture = runInNewContext(`${source}\n({ selectExample, reordered, tableRefs, datasets, columns, state, report });`, {
    require: name => { assert.ok(Object.hasOwn(modules, name), name); return modules[name]; },
    document, navigator: clipboard, window: dom.window
  });
  for (const tableRef of Object.values(fixture.tableRefs)) {
    tableRef.value = { ...controller(), columns: controller(), tableFields: [{ name: "name", title: "Campaign" }] };
  }
  for (const render of renders) {
    assert.ok(Array.isArray(render().props.sortOrder), "Manual-on-drop demo owns a defined sortOrder binding");
    assert.equal(Object.hasOwn(render().props, "dataManager"), false, "Demo sorting must not disable row controllers through dataManager");
    for (const serviceNames of [["__handle", "__checkbox"], ["vuetable-field-handle", "vuetable-field-checkbox"], ["vuetable-field-checkbox", "vuetable-field-handle"], ["__checkbox"], []]) {
      const visibleFields = [...serviceNames, "revenue", "name", "clicks", "leads"].map(name => ({ name }));
      const spanCalls = [];
      const scope = {
        visibleFields,
        getCellProps: (field, region) => { assert.equal(region, "footer"); return { class: [field.name], style: {} }; },
        getSpanProps: (fields, region) => { assert.equal(region, "footer"); spanCalls.push(fields); return { class: ["footer-span"], style: { left: "0px" } }; }
      };
      const cells = render().slots.tableFooter(scope)[0].props;
      assert.equal(cells.length, 4 + Number(serviceNames.length > 0));
      assert.deepEqual(Array.from(cells.slice(-4), cell => cell.props["data-dnd-footer"]), ["revenue", "name", "clicks", "leads"]);
      assert.deepEqual(Array.from(cells.slice(-4), cell => cell.slots), ["4500", "—", "828", "108"]);
      assert.equal(spanCalls.length, Number(serviceNames.length > 0));
      if (serviceNames.length) {
        assert.deepEqual(Array.from(spanCalls[0], field => field.name), serviceNames, "Only leading service fields are merged, never numeric columns");
        assert.equal(cells[0].props.colspan, serviceNames.length);
        assert.equal(cells[0].props["data-dnd-footer"], serviceNames[0]);
        assert.equal(cells[0].slots, "Total");
        assert.equal(cells[0].props.style.left, "0px");
      }
      assert.equal(render().slots.tableFooter({ ...scope, visibleFields: [] })[0].props.length, 0);
    }
  }
  for (const [index, name] of ["wrapper", "composable", "declarative"].entries()) {
    const toggled = [];
    fixture.tableRefs[name].value.toggleDetailRow = id => toggled.push(id);
    const rowClicked = renders[index]().props["onVuetable:row-clicked"];
    const row = document.createElement("tr");
    row.innerHTML = '<td class="vuetable-td-name"><strong>Campaign 1</strong><input type="checkbox"><label>Selection</label><button><span>Handle</span></button><a href="#campaign">Link</a><select><option>Option</option></select><textarea></textarea><span role="button">Action</span><span class="vuetable-drag-handle">Drag</span><span class="vuetable-column-drag-handle">Column</span></td><td class="vuetable-td-clicks">100</td>';
    for (const target of row.querySelectorAll('input, label, button span, a, select, textarea, [role="button"], .vuetable-drag-handle, .vuetable-column-drag-handle, .vuetable-td-clicks')) {
      rowClicked({ data: { id: 1 }, event: { target } });
      assert.deepEqual(toggled, [], `${name}: ${target.outerHTML} must not toggle details`);
    }
    rowClicked({ data: { id: 1 }, event: { target: row.querySelector("strong") } });
    assert.deepEqual(toggled, [1], `${name}: plain Campaign text toggles its details`);
    rowClicked({ data: { id: 1 }, event: { target: row.firstElementChild } });
    assert.deepEqual(toggled, [1, 1], `${name}: Campaign cell can close details`);
  }
  await Promise.resolve();
  const read = () => JSON.parse(document.getElementById("dnd-result").textContent);
  fixture.reordered("wrapper", [...fixture.datasets.wrapper.value].reverse());
  await Promise.resolve();
  assert.equal(read().counters.wrapper.rows, 1);
  await fixture.selectExample("composable");
  assert.deepEqual(cancelled, [false, false, false, false, false, false]);
  assert.equal(document.getElementById("dnd-panel-wrapper").hidden, true);
  assert.equal(document.getElementById("dnd-panel-composable").hidden, false);
  assert.equal(read().activeExample, "composable");
  assert.deepEqual(read().wrapper, [8, 7, 6, 5, 4, 3, 2, 1]);
  assert.equal(document.querySelector("[data-dnd-counter]").textContent, "Rows: 0 · Columns: 0");
  await fixture.selectExample("wrapper");
  assert.equal(document.querySelector("[data-dnd-counter]").textContent, "Rows: 1 · Columns: 0");
  await document.getElementById("dnd-reject").onclick();
  fixture.reordered("wrapper", [...fixture.datasets.wrapper.value].reverse());
  await Promise.resolve();
  assert.deepEqual(read().wrapper, [8, 7, 6, 5, 4, 3, 2, 1]);
  assert.equal(read().counters.wrapper.rows, 1);
  assert.equal(read().events.at(-1).accepted, false);
  assert.match(document.querySelector("[data-dnd-status]").textContent, /rejected/);
  const copy = document.querySelector('[data-dnd-copy="vue2"]');
  await copy.onclick();
  assert.match(copy.textContent, /Selected/);
  assert.equal(dom.window.getSelection().toString(), document.querySelector('[data-dnd-code="vue2"]').textContent);
  let copied = "";
  clipboard.clipboard = { writeText: async text => { copied = text; } };
  await copy.onclick();
  assert.match(copied, /:rows\.sync/);
  assert.equal(copy.textContent, "Copied");
  await document.getElementById("dnd-reset").onclick();
  assert.deepEqual(read().wrapper, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(read().counters.wrapper.rows, 0);
  for (const [name, tableRef] of Object.entries(fixture.tableRefs)) {
    tableRef.value.tableFields = [
      { name: "vuetable-field-handle", title: "" },
      { name: "vuetable-field-checkbox", title: "" },
      { name: "name", title: "Campaign" }
    ];
    await fixture.selectExample(name);
    fixture.report();
    assert.equal(document.querySelector("[data-dnd-column-order]").textContent, "Row handle · Selection · Campaign", name);
  }
  const rowsBeforeConstraints = Object.fromEntries(Object.entries(fixture.datasets).map(([name, rows]) => [name, rows.value]));
  const business = fields => fields.filter(field => !field.name.startsWith("__"));
  assert.equal(fixture.state.constraints, false);
  for (const [name, fields] of Object.entries(fixture.columns)) {
    assert.deepEqual(Array.from(business(fields.value), field => field.name), ["name", "clicks", "leads", "revenue"], name);
    assert.ok(business(fields.value).every(field => !field.fixed && !field.group), name);
    assert.ok(fields.value.slice(0, 2).every(field => field.fixed === "left"), name);
    assert.ok(business(fields.value).every(field => field.sortField === field.name), name);
  }
  assert.equal(renders[0]().props.groupBy, null);
  assert.equal(renders[0]().props.css.handleIcon, "demo-row-icon");
  assert.equal(renders[0]().props.css.columnDragIcon, "demo-column-icon");
  const canonical = Array.from(fixture.columns.wrapper.value, field => field.name);
  fixture.columns.wrapper.value = [...fixture.columns.wrapper.value].reverse();
  await document.getElementById("dnd-constraints").onclick();
  assert.equal(fixture.state.constraints, true);
  assert.equal(renders[0]().props.groupBy, "group");
  for (const [name, fields] of Object.entries(fixture.columns)) {
    assert.deepEqual(Array.from(fields.value, field => field.name), canonical, name);
    assert.equal(fields.value.find(field => field.name === "clicks").group, "Traffic", name);
    assert.equal(fields.value.find(field => field.name === "leads").group, "Traffic", name);
    assert.equal(fields.value.find(field => field.name === "name").group, undefined, name);
    assert.equal(fields.value.find(field => field.name === "revenue").fixed, "right", name);
    assert.equal(fixture.datasets[name].value, rowsBeforeConstraints[name], name);
  }
  assert.match(document.querySelector("[data-dnd-constraints]").textContent, /Traffic|Clicks/);
  const declarations = renders[2]().slots.default();
  assert.equal(declarations.find(column => column.props.field === "clicks").props.group, "Traffic");
  assert.equal(typeof declarations.find(column => column.props.field === "name").slots.default, "function");
  await document.getElementById("dnd-constraints").onclick();
  assert.equal(fixture.state.constraints, false);
  assert.ok(Object.values(fixture.columns).every(fields => business(fields.value).every(field => !field.fixed && !field.group)));
  assert.ok(renders[2]().slots.default().filter(column => column.props.field && !column.props.field.startsWith("__")).every(column => !column.props.group && !column.props.fixed));
  await document.getElementById("dnd-icons").onclick();
  const css = renders[0]().props.css;
  assert.equal(css.handleIcon, undefined);
  assert.equal(css.columnDragIcon, undefined);
  assert.equal(css.sortableIcon, "demo-sort-neutral");
  assert.equal(css.ascendingIcon, "demo-sort-asc");
  assert.equal(css.descendingIcon, "demo-sort-desc");
  assert.equal(css.columnDragPosition, "left");
  assert.ok(renders[2]().slots.default().filter(column => column.props.field && !column.props.field.startsWith("__")).every(column => column.props.sortable));
  await document.getElementById("dnd-grip-right").onclick();
  assert.equal(document.getElementById("dnd-grip-right").getAttribute("aria-pressed"), "true");
  assert.ok(renders.every(render => render().props.css.columnDragPosition === "right"));
  await document.getElementById("dnd-grip-right").onclick();
  assert.ok(renders.every(render => render().props.css.columnDragPosition === "left"));
  assert.equal(document.getElementById("dnd-icons").getAttribute("aria-pressed"), "false");
});

test("theme controls identify their scope and stay with the affected preview", context => {
  const dom = new JSDOM(readFileSync(new URL("themes.html", import.meta.url), "utf8"));
  context.after(() => dom.window.close());
  const document = dom.window.document;
  const rawCard = document.querySelector("#themes-raw").closest(".demo-card");
  const tailwindCard = document.querySelector("#themes-tailwind-surface");
  assert.equal(document.querySelector("#themes-unstyled-toggle").closest(".demo-card"), rawCard);
  assert.equal(document.querySelector("#themes-dark-toggle").closest(".demo-card"), tailwindCard);
  const globalControls = document.querySelector('[role="group"][aria-label="All tables"]');
  assert.ok(globalControls, "Shared controls need an All tables label");
  assert.ok(globalControls.textContent.includes("All tables"));
  assert.ok(globalControls.contains(document.querySelector("#themes-fixed-toggle")));
  assert.ok(globalControls.contains(document.querySelector("#themes-many-toggle")));
  assert.equal(globalControls.querySelectorAll("button").length, 2);
});

test("drag-and-drop routes only expose their three explicit assets for all runtimes", async context => {
  const { manifest, metadata } = fixture(context);
  for (const consumer of metadata.consumers) {
    for (const asset of ["dnd.html", "dnd.js", "dnd.css"]) writeFileSync(join(consumer.directory, asset), asset);
  }
  const handler = createDemoHandler(() => loadManifest(manifest, dirname(manifest)));
  for (const runtime of ["vue-2.6", "vue-2.7", "vue-3"]) {
    assert.equal((await request(handler, `/${runtime}/dnd/`)).body, "dnd.html");
    assert.equal((await request(handler, `/${runtime}/dnd/dnd.js`)).status, 200);
    assert.equal((await request(handler, `/${runtime}/dnd/dnd.css`)).status, 200);
    assert.equal((await request(handler, `/${runtime}/dnd/package.json`)).status, 404);
  }
});

test("dark preview keeps the Tailwind card and explanatory copy readable without changing raw tables", context => {
  const dom = new JSDOM(readFileSync(new URL("themes.html", import.meta.url), "utf8"));
  context.after(() => dom.window.close());
  const document = dom.window.document;
  const card = document.querySelector("#themes-tailwind-surface");
  const rawCard = document.querySelector("#themes-raw").closest(".demo-card");
  const rawBackground = dom.window.getComputedStyle(rawCard).backgroundColor;
  card.classList.add("dark");
  assert.equal(dom.window.getComputedStyle(card).backgroundColor, "rgb(15, 23, 42)");
  assert.equal(dom.window.getComputedStyle(card).color, "rgb(226, 232, 240)");
  assert.equal(dom.window.getComputedStyle(card.querySelector(".demo-note")).color, "rgb(203, 213, 225)");
  assert.equal(dom.window.getComputedStyle(rawCard).backgroundColor, rawBackground);
});

test("generated demo navigation preserves runtimes, sections and same-tab routes", {
  skip: !process.env.VUETABLE_NAV_MANIFEST && "Set VUETABLE_NAV_MANIFEST to verified consumer output"
}, async context => {
  const manifest = process.env.VUETABLE_NAV_MANIFEST;
  const metadata = loadManifest(manifest, dirname(manifest));
  const handler = createDemoHandler(() => metadata);
  for (const runtime of ["vue-2.6", "vue-2.7", "vue-3"]) {
    for (const section of runtime === "vue-3" ? ["", "themes/", "dnd/", "factory/"] : ["", "themes/", "dnd/"]) {
      const path = `/${runtime}/${section}`;
      const response = await request(handler, path);
      assert.equal(response.status, 200, path);
      const dom = new JSDOM(response.body, { url: `http://localhost${path}` });
      context.after(() => dom.window.close());
      const document = dom.window.document;
      const runtimeNavigation = document.querySelector('nav[aria-label="Vue runtime"]');
      const featureNavigation = document.querySelector('nav[aria-label="Demo section"]');
      assert.ok(runtimeNavigation, path);
      assert.ok(featureNavigation, path);
      const expectedSection = ["themes/", "dnd/"].includes(section) ? section : "";
      assert.deepEqual([...runtimeNavigation.querySelectorAll("a")].map(link => link.getAttribute("href")), [
        `/vue-2.6/${expectedSection}`, `/vue-2.7/${expectedSection}`, `/vue-3/${section}`
      ], path);
      assert.equal(runtimeNavigation.querySelectorAll('[aria-current="page"]').length, 1, path);
      assert.equal(runtimeNavigation.querySelector('[aria-current="page"]').getAttribute("data-demo-runtime"), runtime, path);
      assert.deepEqual([...featureNavigation.querySelectorAll("a")].map(link => link.getAttribute("href")), [
        `/${runtime}/`, `/${runtime}/themes/`, `/${runtime}/dnd/`, ...(runtime === "vue-3" ? ["/vue-3/factory/"] : [])
      ], path);
      assert.equal(featureNavigation.querySelectorAll('[aria-current="page"]').length, 1, path);
      assert.equal(featureNavigation.querySelector('[aria-current="page"]').getAttribute("href"), path, path);
      for (const link of document.querySelectorAll("nav a")) {
        assert.equal(link.hasAttribute("target"), false, path);
        assert.equal((await request(handler, link.getAttribute("href"))).status, 200, link.href);
      }
    }
  }
});

test("theme routes serve each verified runtime and reject unrelated files", async context => {
  const { root, manifest, metadata } = fixture(context);
  for (const consumer of metadata.consumers) {
    for (const asset of ["themes.html", "themes.js", "themes.css"]) {
      writeFileSync(join(consumer.directory, asset), `${consumer.name}:${asset}`);
    }
  }
  const handler = createDemoHandler(() => loadManifest(manifest, root));
  for (const consumer of metadata.consumers) {
    assert.equal((await request(handler, `/${consumer.name}/themes`)).headers.Location, `/${consumer.name}/themes/`);
    assert.equal((await request(handler, `/${consumer.name}/themes/`)).body, `${consumer.name}:themes.html`);
    assert.equal((await request(handler, `/${consumer.name}/themes/themes.js`)).status, 200);
    assert.equal((await request(handler, `/${consumer.name}/themes/themes.css`)).status, 200);
    assert.equal((await request(handler, `/${consumer.name}/themes/package.json`)).status, 404);
  }
});

test("ports accept CLI overrides and reject invalid or ambiguous options", () => {
  assert.equal(parsePort([], {}), 8000);
  assert.equal(parsePort([], { PORT: "8123" }), 8123);
  assert.equal(parsePort(["--port", "8001"], { PORT: "8123" }), 8001);
  assert.equal(parsePort(["--port=8001"], {}), 8001);
  for (const value of ["", "0", "65536", "-1", "1.5", "8000oops"]) {
    assert.throws(() => parsePort([], { PORT: value }), /port/i);
  }
  for (const args of [["--port"], ["--host", "0.0.0.0"], ["--port", "8001", "--port=8002"]]) {
    assert.throws(() => parsePort(args, {}), /port|argument/i);
  }
});

test("factory routes expose only Vue 3 showcase assets with the same file guards", async context => {
  const { root, manifest, metadata } = fixture(context);
  const handler = createDemoHandler(() => loadManifest(manifest, root));
  assert.equal((await request(handler, "/vue-3/factory")).headers.Location, "/vue-3/factory/");
  for (const [path, asset, type] of [["", "factory-showcase.html", "html"], ["index.html", "factory-showcase.html", "html"], ["factory-showcase.js", "factory-showcase.js", "javascript"], ["factory-showcase.css", "factory-showcase.css", "css"]]) {
    const response = await request(handler, `/vue-3/factory/${path}?cache=1`);
    assert.equal(response.status, 200);
    assert.equal(response.body, `vue-3:${asset}`);
    assert.ok(response.headers["Content-Type"].includes(type));
    assert.equal(response.headers["X-Content-Type-Options"], "nosniff");
  }
  assert.equal((await request(handler, "/vue-3/factory/", "HEAD")).body, "");
  assert.equal((await request(handler, "/vue-3/factory/", "POST")).status, 405);
  for (const path of ["/vue-2.6/factory/", "/vue-2.7/factory/", "/vue-3/factory/package.json", "/vue-3/factory/../package.json", "/vue-3/factory/%2e%2e/browser.js", "/vue-3/factory/factory.html"]) {
    assert.equal((await request(handler, path)).status, 404, path);
  }
  const bundle = join(metadata.consumers[2].directory, "factory-showcase.js");
  rmSync(bundle);
  symlinkSync(join(metadata.consumers[2].directory, "package.json"), bundle);
  assert.equal((await request(handler, "/vue-3/factory/factory-showcase.js")).status, 404);
});

test("fresh packed interactive factory supports controls and measured listener comparison", {
  skip: !process.env.VUETABLE_FACTORY_CONSUMER && "Run through verify-consumers.mjs for the fresh packed UI smoke check"
}, async context => {
  const directory = process.env.VUETABLE_FACTORY_CONSUMER;
  const dom = new JSDOM(readFileSync(join(directory, "factory-showcase.html"), "utf8"), { runScripts: "outside-only", pretendToBeVisual: true, url: "http://localhost/vue-3/factory/" });
  context.after(() => dom.window.close());
  const errors = [];
  dom.window.addEventListener("error", event => errors.push(event.error));
  dom.window.eval(readFileSync(join(directory, "factory-showcase.js"), "utf8"));
  const document = dom.window.document;
  const settle = () => new Promise(resolve => setTimeout(resolve, 20));
  const click = async selector => { const control = document.querySelector(selector); assert.ok(control, selector); control.click(); await settle(); };
  await settle();
  assert.equal(document.querySelectorAll("#orders tbody tr").length, 4);
  assert.match(document.querySelector("#page-summary").textContent, /1–4 of 12/);
  await click('#orders tbody input[type="checkbox"]');
  assert.match(document.querySelector("#selection-summary").textContent, /1 selected/);
  assert.equal(document.querySelector('#orders tbody input[type="checkbox"]').checked, true);
  assert.equal(document.querySelector('#orders thead input[type="checkbox"]').indeterminate, true);
  await click('#orders thead input[type="checkbox"]');
  assert.match(document.querySelector("#selection-summary").textContent, /4 selected/);
  assert.ok([...document.querySelectorAll('#orders tbody input[type="checkbox"]')].every(input => input.checked));
  await click("#clear-selection");
  assert.match(document.querySelector("#selection-summary").textContent, /0 selected/);
  await click("#next-page");
  assert.match(document.querySelector("#page-summary").textContent, /5–8 of 12/);
  await click("#previous-page");
  const select = document.querySelector("#per-page");
  select.value = "6";
  select.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
  await settle();
  assert.equal(document.querySelectorAll("#orders tbody tr").length, 6);
  await click("#orders th.sortable");
  assert.match(document.querySelector("#sort-summary").textContent, /asc/);
  assert.match(document.querySelector("#orders tbody tr").textContent, /Amelia Brooks/);
  await click("#orders th.sortable");
  assert.match(document.querySelector("#sort-summary").textContent, /desc/);
  assert.match(document.querySelector("#orders tbody tr").textContent, /Sophia Martin/);
  await click('#orders button[data-action="detail"]');
  assert.match(document.querySelector("#orders .vuetable-detail-row").textContent, /Table ref connected/);
  await click('#orders button[data-action="custom"]');
  assert.match(document.querySelector("#event-log").textContent, /orders:row-action/);
  await click("#run-comparison");
  assert.equal(document.querySelector("#factory-delta").textContent, "0");
  assert.equal(document.querySelector("#generic-delta").textContent, "0");
  await click("#generic-comparison tbody tr");
  assert.match(document.querySelector("#latest-handler").textContent, /Generic listener revision 5/);
  await click("#factory-comparison tbody tr");
  assert.match(document.querySelector("#latest-handler").textContent, /5/);
  await click("#run-comparison");
  assert.equal(document.querySelector("#generic-delta").textContent, "0");
  assert.equal(document.querySelector("#factory-delta").textContent, "0");
  await click("#generic-comparison tbody tr");
  assert.match(document.querySelector("#latest-handler").textContent, /Generic listener revision 10/);
  await click("#factory-comparison tbody tr");
  assert.match(document.querySelector("#latest-handler").textContent, /10/);
  assert.match(document.querySelector("#runtime-status").textContent, /No runtime errors/);
  assert.ok(document.querySelectorAll("#event-log li").length <= 12);
  assert.match(document.querySelector("#ref-status").textContent, /Public ref verified/);
  assert.deepEqual(errors, []);
  for (const runtime of ["vue-2.6", "vue-2.7", "vue-3"]) assert.ok(document.querySelector(`a[href="/${runtime}/"]`));
});

test("manifest requires exactly three unique runtimes inside its owned root", context => {
  const { root, manifest, metadata } = fixture(context);
  const loaded = loadManifest(manifest, root);
  assert.equal(loaded.packageVersion, "1.0.10");
  assert.equal(loaded.consumers.size, 3);
  for (const consumers of [metadata.consumers.slice(0, 2), [...metadata.consumers.slice(0, 2), metadata.consumers[0]]]) {
    writeFileSync(manifest, JSON.stringify({ ...metadata, consumers }));
    assert.throws(() => loadManifest(manifest, root), /manifest/i);
  }
  metadata.consumers[0].directory = tmpdir();
  writeFileSync(manifest, JSON.stringify(metadata));
  assert.throws(() => loadManifest(manifest, root), /directory/i);
});

test("manifest rejects directories symlinked outside its owned root", context => {
  const { root, manifest, metadata } = fixture(context);
  const directory = join(root, "outside");
  symlinkSync(tmpdir(), directory);
  metadata.consumers[0].directory = directory;
  writeFileSync(manifest, JSON.stringify(metadata));
  assert.throws(() => loadManifest(manifest, root), /directory/i);
});

test("known routes serve only the HTML, browser bundle and CSS", async context => {
  const { root, manifest } = fixture(context);
  const handler = createDemoHandler(() => loadManifest(manifest, root));
  assert.equal((await request(handler, "/")).headers.Location, "/vue-3/");
  assert.equal((await request(handler, "/vue-2.6")).headers.Location, "/vue-2.6/");
  for (const runtime of ["vue-2.6", "vue-2.7", "vue-3"]) {
    for (const [path, asset] of [["", "index.html"], ["index.html", "index.html"], ["browser.js", "browser.js"], ["browser.css", "browser.css"]]) {
      const response = await request(handler, `/${runtime}/${path}?cache=1`);
      assert.equal(response.status, 200);
      assert.equal(response.body, `${runtime}:${asset}`);
      assert.equal(response.headers["X-Content-Type-Options"], "nosniff");
    }
  }
  assert.match((await request(handler, "/vue-3/browser.js")).headers["Content-Type"], /javascript/);
  assert.equal((await request(handler, "/vue-3/browser.css", "HEAD")).body, "");
  const denied = await request(handler, "/vue-3/", "POST");
  assert.equal(denied.status, 405);
  assert.equal(denied.headers.Allow, "GET, HEAD");
});

test("server denies traversal, unknown assets, directories and symlinks", async context => {
  const { root, manifest, metadata } = fixture(context);
  const handler = createDemoHandler(() => loadManifest(manifest, root));
  for (const path of ["/consumers.json", "/vue-3/package.json", "/vue-3/node_modules/", "/vue-3/../consumers.json", "/vue-3/%2e%2e/consumers.json", "/vue-3/%2f..%2fpackage.json", "/vue-3/%5c..%5cpackage.json", "/vue-3/%00", "/vue-3/%ZZ", "http://localhost/vue-3/"]) {
    assert.equal((await request(handler, path)).status, 404, path);
  }
  const css = join(metadata.consumers[2].directory, "browser.css");
  rmSync(css);
  symlinkSync(join(metadata.consumers[2].directory, "package.json"), css);
  assert.equal((await request(handler, "/vue-3/browser.css")).status, 404);
  rmSync(css);
  mkdirSync(css);
  assert.equal((await request(handler, "/vue-3/browser.css")).status, 404);
  rmSync(css, { recursive: true });
  assert.equal((await request(handler, "/vue-3/browser.css")).status, 404);
});

test("reserved port reports preparation until consumers finish verification", async () => {
  const response = await request(createDemoHandler(() => null), "/vue-3/");
  assert.equal(response.status, 503);
  assert.match(response.body, /prepar/i);
});

test("showcase preserves fixture controls, runtime placeholders and navigation", () => {
  const html = readFileSync(new URL("./showcase.html", import.meta.url), "utf8");
  for (const id of ["table", "status", "result", "replace", "select", "clear", "reload", "detail"]) {
    assert.equal(html.split(`id="${id}"`).length, 2, `${id} must appear exactly once`);
  }
  for (const runtime of ["vue-2.6", "vue-2.7", "vue-3"]) {
    assert.ok(html.includes(`href="/${runtime}/"`));
  }
  assert.ok(html.includes("{{VUE_VERSION}}"));
  assert.ok(html.includes('{{RUNTIME_PATH}}/browser.css'));
  assert.ok(html.includes('{{RUNTIME_PATH}}/browser.js'));
  assert.match(html, /example styles/);
  assert.match(html, /name="viewport"/);
});
