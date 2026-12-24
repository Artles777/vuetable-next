import { enableAutoUnmount, mount } from "@vue/test-utils";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { nextTick } from "vue";
import Vuetable from "../src/components/Vuetable.vue";
import { VuetablePagination, VuetablePaginationInfo } from "../src";

enableAutoUnmount(afterEach);

const demoCss = readFileSync("demo/tailwind-utilities.css", "utf8");

function demoRules () {
  const style = document.createElement("style");
  style.textContent = demoCss;
  document.head.append(style);
  const rules = Array.from(style.sheet!.cssRules) as CSSStyleRule[];
  style.remove();
  return rules;
}

function specificity (selector: string) {
  const plain = selector.replace(/\\./g, "_").replace(/:is\(([^)]*)\)/g, " $1");
  const conditions = /\.[\w-]+|:[\w-]+|\[[^\]]*\]/g;
  return (plain.match(conditions)?.length ?? 0) * 1000 + (plain.replace(conditions, " ").match(/[a-z][\w-]*/gi)?.length ?? 0);
}

function cascaded (element: Element, property: string, rules: CSSStyleRule[]) {
  let winner = { weight: -1, value: "" };
  for (const rule of rules) {
    const value = rule.style.getPropertyValue(property);
    if (!value || !element.matches(rule.selectorText)) continue;
    const weight = specificity(rule.selectorText);
    if (weight >= winner.weight) winner = { weight, value };
  }
  return winner.value;
}

function cascadedColor (element: Element, property: "color" | "background-color", rules: CSSStyleRule[]) {
  const opacity = property === "color" ? "--tw-text-opacity" : "--tw-bg-opacity";
  const value = cascaded(element, property, rules).replace(/\s/g, "");
  const channels = cascaded(element, property, rules).match(/\d+/g)!.slice(0, 3).map(Number);
  expect(value).toContain(`var(${opacity},1)`);
  expect(cascaded(element, opacity, rules)).toBe("1");
  return channels;
}

function contrast (foreground: number[], background: number[]) {
  const [lighter, darker] = [foreground, background].map(channels => {
    const [red, green, blue] = channels.map(channel => channel / 255).map(channel =>
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  }).sort((left, right) => right - left);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("optional Tailwind class preset", () => {
  it("exports matching default and named plain class maps", async () => {
    const preset = await import("../src/themes/tailwind");
    expect(preset.default).toBe(preset.tailwind);
    expect(Object.keys(preset.tailwind)).toEqual(["table", "pagination", "paginationInfo"]);
    expect(preset.tailwind.table.tableClass).toContain("dark:");
    expect(preset.tailwind.table.tableClass).toContain("[&>tbody>tr>.vuetable-fixed-column]:bg-white");
    expect(preset.tailwind.table.tableClass).toContain("dark:[&>tbody>tr>.vuetable-fixed-column]:bg-slate-900");
  });

  it("uses existing table and pagination CSS contracts without Semantic icon classes", async () => {
    const { tailwind } = await import("../src/themes/tailwind");
    const table = mount(Vuetable, { props: {
      unstyled: true, css: tailwind.table, apiMode: false, loadOnStart: false,
      fields: [{ name: "name", fixed: "left", sortField: "name", width: "120px" }, "__handle"],
      data: [{ id: 1, name: "Alpha" }]
    } });
    expect(table.get("table").classes()).toContain("w-full");
    expect(table.get("table").classes()).toContain("bg-white");
    expect(table.get("table").classes()).toContain("dark:bg-slate-900");
    expect(table.get("table").classes()).not.toContain("ui");
    expect(table.get("tbody td").attributes("style")).not.toContain("background");
    expect(table.findAll("i")).toHaveLength(0);
    const pagination = mount(VuetablePagination, { props: { unstyled: true, css: tailwind.pagination } });
    expect(pagination.classes()).toContain("flex");
    expect(pagination.text()).toContain("Previous");
    const info = mount(VuetablePaginationInfo, { props: { unstyled: true, css: tailwind.paginationInfo } });
    expect(info.classes()).toContain("dark:text-slate-300");
  });

  it("calculates the WCAG reference and reported contrast ratios", () => {
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(contrast([226, 232, 240], [59, 130, 246])).toBeCloseTo(2.9834, 3);
    expect(contrast([255, 255, 255], [37, 99, 235])).toBeCloseTo(5.17, 2);
  });

  it.each(["light", "dark"])("keeps the active page readable through the %s demo CSS cascade", async scheme => {
    const { tailwind } = await import("../src/themes/tailwind");
    const surface = document.createElement("div");
    surface.className = scheme;
    const pagination = mount(VuetablePagination, { attachTo: surface, props: { unstyled: true, css: tailwind.pagination } });
    (pagination.vm as any).setPaginationData({ current_page: 2, last_page: 3 });
    await nextTick();
    const active = pagination.get('[aria-current="page"]').element;
    const rules = demoRules();
    expect(contrast(cascadedColor(active, "color", rules), cascadedColor(active, "background-color", rules))).toBeGreaterThanOrEqual(4.5);
  });

  it("ships demo CSS for exactly the utilities extracted from the preset", async () => {
    const { tailwind } = await import("../src/themes/tailwind");
    const values = Object.values(tailwind).flatMap(section => Object.values(section)).filter(value => typeof value === "string");
    const utilities = new Set(values.join(" ").split(/\s+/).filter(Boolean));
    const generated = new Set(demoRules().map(rule => rule.selectorText.match(/^\.((?:\\.|[\w-])+)/)![1].replace(/\\(.)/g, "$1")));
    expect([...utilities].filter(utility => !generated.has(utility))).toEqual([]);
    const source = readFileSync("src/themes/tailwind.ts", "utf8");
    expect([...generated].filter(utility => !source.includes(utility))).toEqual([]);
  });
});
