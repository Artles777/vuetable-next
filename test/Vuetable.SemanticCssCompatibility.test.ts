import { readFileSync } from "node:fs";
import { parse } from "@vue/compiler-sfc";
import { enableAutoUnmount, mount } from "@vue/test-utils";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import CssSemanticUI from "../src/components/VuetableCssSemanticUI";

const semanticCss = `
.ui.table {
  width: 100%;
  background: #FFFFFF;
  margin: 1em 0em;
  border: 1px solid rgba(34, 36, 38, 0.15);
  box-shadow: none;
  border-radius: 0.28571429rem;
  text-align: left;
  color: rgba(0, 0, 0, 0.87);
  border-collapse: separate;
  border-spacing: 0px;
}
.ui.blue.table { border-top: 0.2em solid #2185D0; }
.ui.inverted.table {
  background: #333333;
  color: rgba(255, 255, 255, 0.9);
  border: none;
}
.ui.inverted.blue.table {
  background-color: #2185D0 !important;
  color: #FFFFFF !important;
}
i.blue.icon { color: #2185D0 !important; }
i.grey.icon { color: #767676 !important; }
`;
const vuetifyCss = `
.v-application .blue {
  background-color: #2196F3 !important;
  border-color: #2196F3 !important;
}
.v-application .grey {
  background-color: #9e9e9e !important;
  border-color: #9e9e9e !important;
}
`;
const { descriptor } = parse(readFileSync("src/components/Vuetable.vue", "utf8"));
const componentCss = descriptor.styles.map(style => style.content).join("\n");
const hosts: HTMLElement[] = [];
const styles: HTMLStyleElement[] = [];

enableAutoUnmount(afterEach);
afterEach(() => {
  hosts.splice(0).forEach(host => host.remove());
  styles.splice(0).forEach(style => style.remove());
});

function renderTable (css = {}, fixedHeader = false, mixed = true, direction?: "asc" | "desc") {
  const style = document.createElement("style");
  style.textContent = semanticCss + (mixed ? vuetifyCss : "") + componentCss;
  document.head.append(style);
  styles.push(style);
  const host = document.createElement("div");
  host.className = "v-application";
  document.body.append(host);
  hosts.push(host);
  return mount(Vuetable, { attachTo: host, props: {
    apiMode: false,
    loadOnStart: false,
    data: [{ id: 1, name: "Example" }],
    fields: [{ name: "name", sortField: "name" }, "__handle"],
    tableHeight: fixedHeader ? "200px" : null,
    sortOrder: direction ? [{ field: "name", sortField: "name", direction }] : [],
    css
  } });
}

describe("Semantic UI / Vuetify CSS compatibility (upstream #691)", () => {
  it.each([false, true])("keeps the default white table and blue top border (mixed=%s)", mixed => {
    const wrapper = renderTable({}, false, mixed);
    const style = getComputedStyle(wrapper.get("table").element);
    expect(style.backgroundColor).toBe("rgb(255, 255, 255)");
    expect(style.borderTopColor).toBe("rgb(33, 133, 208)");
    expect(style.borderTopStyle).toBe("solid");
    expect(style.borderTopWidth).toBe("0.2em");
    expect(style.borderLeftColor).toBe("rgba(34, 36, 38, 0.15)");
    expect(wrapper.get("table").classes()).toEqual(expect.arrayContaining(CssSemanticUI.table.tableClass.split(" ")));
  });

  it("keeps separate fixed header/body backgrounds and the body top border hidden", () => {
    const wrapper = renderTable({}, true);
    expect(wrapper.findAll("table")).toHaveLength(2);
    const header = getComputedStyle(wrapper.get(".vuetable-head-wrapper table").element);
    const body = getComputedStyle(wrapper.get(".vuetable-body-wrapper table").element);
    expect(header.backgroundColor).toBe("rgb(255, 255, 255)");
    expect(header.borderTopColor).toBe("rgb(33, 133, 208)");
    expect(body.backgroundColor).toBe("rgb(255, 255, 255)");
    const bodyBorderRule = Array.from(styles[0].sheet!.cssRules).find(rule => {
      const styleRule = rule as CSSStyleRule;
      return styleRule.selectorText === ".vuetable-body-wrapper table.vuetable.fixed-header";
    }) as CSSStyleRule;
    expect(wrapper.get(".vuetable-body-wrapper table").element.matches(bodyBorderRule.selectorText)).toBe(true);
    expect(bodyBorderRule.style.getPropertyValue("border-top")).toBe("none");
    expect(bodyBorderRule.style.getPropertyPriority("border-top")).toBe("important");
  });

  it.each([undefined, "asc", "desc"] as const)("keeps %s sort icons and handles colored without utility backgrounds", direction => {
    const wrapper = renderTable({}, false, true, direction);
    const icon = wrapper.get(".sort-icon");
    const style = getComputedStyle(icon.element);
    expect(style.backgroundColor).toBe("rgba(0, 0, 0, 0)");
    expect(style.color).toBe(direction ? "rgb(33, 133, 208)" : "rgb(118, 118, 118)");
    expect(icon.classes()).toContain(direction ? "blue" : "grey");
    expect(icon.classes()).toContain(direction ? "chevron" : "sort");
    if (direction) expect(icon.classes()).toContain(direction === "asc" ? "up" : "down");
    const handle = getComputedStyle(wrapper.get(".handle-icon").element);
    expect(handle.backgroundColor).toBe("rgba(0, 0, 0, 0)");
    expect(handle.color).toBe("rgb(118, 118, 118)");
  });

  it.each(["blue", "ui blue table", "ui inverted blue table"])("does not rewrite an explicit %s table theme", tableClass => {
    const wrapper = renderTable({ tableClass });
    const table = wrapper.get("table");
    expect(table.attributes("class")).toBe(`vuetable ${tableClass} fixed`);
    const reference = document.createElement("table");
    reference.className = `vuetable ${tableClass} fixed`;
    wrapper.element.append(reference);
    expect(getComputedStyle(table.element).backgroundColor).toBe(getComputedStyle(reference).backgroundColor);
    expect(getComputedStyle(table.element).borderTopColor).toBe(getComputedStyle(reference).borderTopColor);
  });

  it("preserves explicit Semantic inverted styling without Vuetify", () => {
    const wrapper = renderTable({ tableClass: "ui inverted blue table" }, false, false);
    expect(getComputedStyle(wrapper.get("table").element).backgroundColor).toBe("rgb(33, 133, 208)");
  });

  it("preserves explicit icon classes, including user-provided blue utilities", () => {
    const wrapper = renderTable({ ascendingIcon: "custom blue chevron up icon", handleIcon: "custom blue sidebar icon" }, false, true, "asc");
    expect(wrapper.get(".sort-icon").attributes("class")).toBe("sort-icon custom blue chevron up icon");
    expect(wrapper.get(".handle-icon").attributes("class")).toBe("handle-icon custom blue sidebar icon");
    expect(getComputedStyle(wrapper.get(".sort-icon").element).backgroundColor).toBe("rgb(33, 150, 243)");
  });

  it("reactively marks only an omitted tableClass, even when an override equals the built-in default", async () => {
    const wrapper = renderTable();
    expect(wrapper.get("table").classes()).toContain("vuetable-semantic-table");
    await wrapper.setProps({ css: { tableClass: CssSemanticUI.table.tableClass } });
    expect(wrapper.get("table").classes()).not.toContain("vuetable-semantic-table");
    expect(getComputedStyle(wrapper.get("table").element).backgroundColor).toBe("rgb(33, 150, 243)");
    await wrapper.setProps({ css: {} });
    expect(wrapper.get("table").classes()).toContain("vuetable-semantic-table");
    expect(getComputedStyle(wrapper.get("table").element).backgroundColor).toBe("rgb(255, 255, 255)");
  });

  it.each([
    ["sortableIcon", undefined, ".sort-icon"],
    ["ascendingIcon", "asc", ".sort-icon"],
    ["descendingIcon", "desc", ".sort-icon"],
    ["handleIcon", undefined, ".handle-icon"]
  ] as const)("reactively preserves an explicit %s, then restores its default marker", async (key, direction, selector) => {
    const wrapper = renderTable({}, false, true, direction);
    expect(wrapper.get(selector).classes()).toContain("vuetable-semantic-icon");
    await wrapper.setProps({ css: { [key]: CssSemanticUI.table[key] } });
    expect(wrapper.get(selector).classes()).not.toContain("vuetable-semantic-icon");
    expect(wrapper.get(selector).attributes("class")).toBe(`${selector.slice(1)} ${CssSemanticUI.table[key]}`);
    expect(getComputedStyle(wrapper.get(selector).element).backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    await wrapper.setProps({ css: {} });
    expect(wrapper.get(selector).classes()).toContain("vuetable-semantic-icon");
    expect(getComputedStyle(wrapper.get(selector).element).backgroundColor).toBe("rgba(0, 0, 0, 0)");
  });

  it.each([false, true])("does not alter default styles outside a Vuetify application (Semantic stylesheet=%s)", withSemantic => {
    const wrapper = renderTable({}, false, false);
    hosts[0].className = "";
    styles[0].textContent = (withSemantic ? semanticCss : "") + componentCss;
    const reference = document.createElement("table");
    reference.className = `vuetable ${CssSemanticUI.table.tableClass} fixed`;
    wrapper.element.append(reference);
    const tableStyle = getComputedStyle(wrapper.get("table").element);
    const referenceStyle = getComputedStyle(reference);
    expect(tableStyle.backgroundColor).toBe(referenceStyle.backgroundColor);
    expect(tableStyle.borderTop).toBe(referenceStyle.borderTop);
    expect(tableStyle.borderLeftColor).toBe(referenceStyle.borderLeftColor);
    const referenceIcon = document.createElement("i");
    referenceIcon.className = CssSemanticUI.table.sortableIcon;
    wrapper.element.append(referenceIcon);
    expect(getComputedStyle(wrapper.get(".sort-icon").element).backgroundColor).toBe(getComputedStyle(referenceIcon).backgroundColor);
  });

  it.each([false, true])("resolves default and explicit theme markers without browser globals (custom=%s)", async custom => {
    vi.stubGlobal("document", undefined);
    vi.stubGlobal("window", undefined);
    try {
      const html = await renderToString(createSSRApp(Vuetable, {
        apiMode: false,
        loadOnStart: false,
        fields: ["name"],
        css: custom ? { tableClass: "custom blue" } : {}
      }));
      if (custom) {
        expect(html).toContain("vuetable custom blue fixed");
        expect(html).not.toContain("vuetable-semantic-table");
      } else {
        expect(html).toContain(`${CssSemanticUI.table.tableClass} vuetable-semantic-table`);
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
