import { readFileSync } from "node:fs";
import { enableAutoUnmount, mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, reactive, ref } from "vue";
import { afterEach, describe, expect, it } from "vitest";
import Vuetable, { VuetablePagination, VuetablePaginationDropdown, VuetablePaginationInfo, VuetablePaginationMixin, VuetablePaginationInfoMixin, createVuetable } from "../src";
import CssSemanticUI from "../src/components/VuetableCssSemanticUI";
import { useVuetablePagination } from "../src/components/useVuetablePagination";
import { useVuetablePaginationInfo } from "../src/components/useVuetablePaginationInfo";

const tableProps = {
  apiMode: false,
  loadOnStart: false,
  fields: [{ name: "name", sortField: "name" }, "__handle"],
  data: [{ id: 1, name: "Alpha" }]
};
const elements: HTMLElement[] = [];

enableAutoUnmount(afterEach);
afterEach(() => elements.splice(0).forEach(element => element.remove()));

function attachStyles () {
  const style = document.createElement("style");
  style.textContent = ["structure", "semantic"].map(name => readFileSync(`src/styles/${name}.css`, "utf8")).join("\n");
  document.head.append(style);
  elements.push(style);
  const host = document.createElement("div");
  document.body.append(host);
  elements.push(host);
  return host;
}

describe("instance and app-local unstyled configuration", () => {
  it("preserves defaults and explicitly owned class/icon overrides", () => {
    const wrapper = mount(Vuetable, { props: tableProps });
    expect(wrapper.get("table").classes()).toContain("ui");
    expect(wrapper.get("table").classes()).toContain("vuetable-semantic-table");
    expect(wrapper.get(".sort-icon").classes()).toContain("vuetable-semantic-icon");
    const custom = mount(Vuetable, { props: { ...tableProps, css: { tableClass: "custom", sortableIcon: "custom-sort" } } });
    expect(custom.get("table").classes()).toContain("custom");
    expect(custom.get("table").classes()).not.toContain("vuetable-semantic-table");
    expect(custom.get(".sort-icon").classes()).not.toContain("vuetable-semantic-icon");
  });

  it("removes default classes and empty sort/handle icons, including sorted columns", () => {
    const wrapper = mount(Vuetable, { props: { ...tableProps, unstyled: true, sortOrder: [{ field: "name", sortField: "name", direction: "asc" }] } });
    expect(wrapper.get("table").classes()).not.toContain("ui");
    expect(wrapper.find(".sort-icon").exists()).toBe(false);
    expect(wrapper.find(".handle-icon").exists()).toBe(false);
    expect(wrapper.classes()).toContain("vuetable-unstyled");
  });

  it("keeps null CSS compatible with omitted defaults", () => {
    const wrapper = mount(Vuetable, { props: { ...tableProps, css: null } });
    expect(wrapper.get("table").classes()).toContain("vuetable-semantic-table");
    expect(wrapper.get(".sort-icon").classes()).toContain("vuetable-semantic-icon");
  });

  it("copies plugin defaults, isolates apps, and allows explicit false", () => {
    const options = { unstyled: true };
    const configured = mount(Vuetable, { props: tableProps, global: { plugins: [[Vuetable, options]] } });
    options.unstyled = false;
    expect(configured.get("table").classes()).not.toContain("ui");
    const defaultApp = mount(Vuetable, { props: tableProps });
    expect(defaultApp.get("table").classes()).toContain("ui");
    const explicit = mount(Vuetable, { props: { ...tableProps, unstyled: false }, global: { plugins: [[Vuetable, { unstyled: true }]] } });
    expect(explicit.get("table").classes()).toContain("ui");
  });

  it("preserves explicit renderIcon callbacks without requiring a default icon font", () => {
    const wrapper = mount(Vuetable, { props: { ...tableProps, unstyled: true, css: {
      renderIcon: (classes: string[]) => `<span class="${classes.join(" ")}">Custom icon</span>`
    } } });
    expect(wrapper.get(".sort-icon").text()).toBe("Custom icon");
    expect(wrapper.get(".handle-icon").text()).toBe("Custom icon");
    expect(wrapper.find("i").exists()).toBe(false);
  });

  it.each([true, false])("does not inherit the outer table mode (%s)", outerUnstyled => {
    const wrapper = mount(defineComponent({ render: () => h(Vuetable, { ...tableProps, unstyled: outerUnstyled }, {
      tableFooter: () => h("tr", [h("td", [h(Vuetable, { ...tableProps, unstyled: !outerUnstyled })])])
    }) }));
    const tables = wrapper.findAll("table");
    expect(tables[0].classes().includes("ui")).toBe(!outerUnstyled);
    expect(tables[1].classes().includes("ui")).toBe(outerUnstyled);
  });

  it("invalidates the cached body when toggling mode and custom CSS", async () => {
    const wrapper = mount(createVuetable(), { props: { ...tableProps, tableHeight: "160px" } });
    await wrapper.setProps({ unstyled: true });
    expect(wrapper.findAll("table").every(table => !table.classes().includes("ui"))).toBe(true);
    expect(wrapper.findAll("i")).toHaveLength(0);
    await wrapper.setProps({ css: { tableClass: "custom-table", handleIcon: "custom-handle", sortableIcon: "custom-sort" } });
    expect(wrapper.findAll("table").every(table => table.classes().includes("custom-table"))).toBe(true);
    expect(wrapper.get(".handle-icon").classes()).toContain("custom-handle");
    await wrapper.setProps({ unstyled: false, css: {} });
    expect(wrapper.findAll("table").every(table => table.classes().includes("ui"))).toBe(true);
    expect(wrapper.get(".handle-icon").classes()).toContain("sidebar");
  });

  it("keeps pinned geometry without forcing a background or sortable hover color", () => {
    const wrapper = mount(Vuetable, { attachTo: attachStyles(), props: { ...tableProps, unstyled: true, fields: [{ name: "name", fixed: "left", width: "120px", sortField: "name" }] } });
    const cell = wrapper.get("tbody td");
    expect((cell.element as HTMLElement).style.position).toBe("sticky");
    expect((cell.element as HTMLElement).style.left).toBe("0px");
    expect(getComputedStyle(cell.element).backgroundColor).toBe("rgba(0, 0, 0, 0)");
    expect(getComputedStyle(cell.element).zIndex).not.toBe("");
  });

  it.each([true, false])("isolates decorative pinned defaults in nested mode %s", outerUnstyled => {
    const fields = [{ name: "name", fixed: "left", width: "100px" }];
    const wrapper = mount(defineComponent({ render: () => h(Vuetable, { ...tableProps, fields, unstyled: outerUnstyled }, {
      tableFooter: () => h("tr", [h("td", [h(Vuetable, { ...tableProps, fields, unstyled: !outerUnstyled })])])
    }) }), { attachTo: attachStyles() });
    const tables = wrapper.findAll("table");
    const outerCell = tables[0].get(":scope > tbody > tr > td");
    const innerCell = tables[1].get(":scope > tbody > tr > td");
    expect(getComputedStyle(outerCell.element).background.includes("--vuetable-fixed-background")).toBe(!outerUnstyled);
    expect(getComputedStyle(innerCell.element).background.includes("--vuetable-fixed-background")).toBe(outerUnstyled);
  });
});

describe("pagination unstyled and manual CSS merging", () => {
  it.each([VuetablePagination, VuetablePaginationDropdown, VuetablePaginationInfo])("resolves component defaults per app and supports reactive explicit overrides", async component => {
    const wrapper = mount(component, { global: { plugins: [[Vuetable, { unstyled: true }]] } });
    expect(wrapper.classes()).not.toContain("ui");
    expect(wrapper.classes()).toContain("vuetable-unstyled");
    await wrapper.setProps({ unstyled: false });
    expect(wrapper.classes()).toContain(component === VuetablePaginationInfo ? "column" : "ui");
    await wrapper.setProps({ unstyled: true, css: component === VuetablePaginationInfo ? { infoClass: "own-info" } : { wrapperClass: "own-pagination" } });
    expect(wrapper.classes()).toContain(component === VuetablePaginationInfo ? "own-info" : "own-pagination");
  });

  it.each([VuetablePagination, VuetablePaginationDropdown])("provides readable navigation without icon fonts or a deep icons merge", async component => {
    const wrapper = mount(component, { props: { unstyled: true } });
    wrapper.vm.setPaginationData({ current_page: 2, last_page: 3 });
    await nextTick();
    expect(wrapper.findAll("i")).toHaveLength(0);
    expect(wrapper.text()).toContain("Previous");
    expect(wrapper.text()).toContain("Next");
    expect(wrapper.get('[aria-label="Previous page"]').text()).toBe("Previous");
    expect(wrapper.get('[aria-label="Next page"]').text()).toBe("Next");
    await wrapper.setProps({ unstyled: false, css: { icons: { next: "my-next" } } });
    expect(wrapper.findAll("i")).toHaveLength(1);
    expect(wrapper.get("i").classes()).toContain("my-next");
    expect(wrapper.text()).toContain("Previous");
  });

  it("does not theme marked pagination wrappers when legacy CSS is present", () => {
    const host = attachStyles();
    const wrapper = mount(VuetablePagination, { attachTo: host, props: { unstyled: true }, attrs: { class: "vuetable-pagination" } });
    expect(getComputedStyle(wrapper.element).backgroundColor).toBe("rgba(0, 0, 0, 0)");
    const themed = mount(VuetablePagination, { attachTo: host, attrs: { class: "vuetable-pagination" } });
    expect(getComputedStyle(themed.element).backgroundColor).toBe("rgb(249, 250, 251)");
  });

  it.each([useVuetablePagination, useVuetablePaginationInfo])("keeps standalone composables explicit and mergeCss manual", composable => {
    const unstyled = ref(true);
    const css = ref({ icons: { next: "next-only" }, infoClass: "own-info" });
    const result = composable({ unstyled, css });
    expect(result.customCss.value.wrapperClass || "").toBe("");
    expect(result.customCss.value.icons).toEqual({ next: "next-only" });
    unstyled.value = false;
    expect(result.customCss.value.wrapperClass || "").toBe("");
    result.mergeCss();
    expect(result.customCss.value.infoClass || result.customCss.value.wrapperClass).not.toBe("");
    expect(result.customCss.value.icons).toEqual({ next: "next-only" });
    const standalone = composable();
    expect(standalone.customCss.value).toEqual(composable === useVuetablePagination ? CssSemanticUI.pagination : CssSemanticUI.paginationInfo);
  });

  it.each([VuetablePaginationMixin, VuetablePaginationInfoMixin])("applies app defaults to legacy mixins but keeps CSS changes manual", async mixin => {
    const css = reactive({ wrapperClass: "first", infoClass: "first" });
    const wrapper = mount(defineComponent({ mixins: [mixin], render () { return h("div"); } }), {
      props: { css }, global: { plugins: [[Vuetable, { unstyled: true }]] }
    });
    expect(wrapper.vm.customCss.pageClass || "").toBe("");
    css.wrapperClass = "second";
    css.infoClass = "second";
    await nextTick();
    expect(wrapper.vm.customCss.infoClass || wrapper.vm.customCss.wrapperClass).toBe("first");
    wrapper.vm.mergeCss();
    expect(wrapper.vm.customCss.infoClass || wrapper.vm.customCss.wrapperClass).toBe("second");
    await wrapper.setProps({ unstyled: false });
    if (mixin === VuetablePaginationMixin) expect(wrapper.vm.customCss.pageClass).toBe("item");
  });
});
