import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = new URL("../website/design-system/design-system.css", import.meta.url);
const sourceLink = /<link\b[^>]*\sdata-design-system\b[^>]*>/g;

export function designSystemCss () {
  const css = readFileSync(source, "utf8").trim();
  assert.ok(!/<\/style|@import|url\(/i.test(css), "The design system must stay self-contained: no imports, URLs or closing style tags");
  return css;
}

export function inlineDesignSystem (html) {
  assert.ok((html.match(sourceLink) || []).length <= 1, "Link the design system once per page");
  return html.replace(sourceLink, () => `<style data-design-system>\n${designSystemCss()}\n</style>`);
}

export function installDesignSystem (document) {
  const existing = document.querySelectorAll("[data-design-system]");
  assert.ok(existing.length <= 1, "Include the design system once per page");
  const style = document.createElement("style");
  style.setAttribute("data-design-system", "");
  style.textContent = `\n${designSystemCss()}\n`;
  if (existing.length) existing[0].replaceWith(style);
  else document.head.insertBefore(style, document.head.querySelector('link[rel~="stylesheet"], style'));
}
