import { enableAutoUnmount, mount } from "@vue/test-utils";
import { createSSRApp, defineComponent, h, nextTick, ref } from "vue";
import { renderToString } from "vue/server-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import VuetableColumn from "../src/components/VuetableColumn";
import Pagination from "../src/components/VuetablePagination.vue";
import Dropdown from "../src/components/VuetablePaginationDropdown.vue";
import Info from "../src/components/VuetablePaginationInfo.vue";
import { tailwind } from "../src/themes/tailwind";

enableAutoUnmount(afterEach);

const rows = [{ id: 1, amount: 12 }, { id: 2, amount: -5 }];
const sortFields = [{ name: "amount", title: "<em>Amount</em>", sortField: "amount" }, { name: "id", sortField: "id" }];
const pageEvent = "vuetable-pagination:change-page";
const table = (extra: Record<string, any> = {}, slots: Record<string, any> = {}) => mount(Vuetable, {
  props: { apiMode: false, loadOnStart: false, data: rows, fields: sortFields, ...extra }, slots
});

describe("rendering and accessibility contracts", () => {
  it.each([null, false, "", ["canonical", [null, false, undefined, { nested: true }]]])("uses explicit canonical classes %j without invoking legacy callbacks", canonical => {
    const legacy = vi.fn(() => "legacy");
    const wrapper = table({ fields: [{ name: "amount", cellClass: canonical, dataClass: legacy }] });
    expect(legacy).not.toHaveBeenCalled();
    expect(wrapper.find("tbody td").classes()).not.toContain("legacy");
    if (canonical) expect(wrapper.find("tbody td").classes()).toEqual(expect.arrayContaining(["canonical", "nested"]));
  });

  it("retains legacy callbacks and formatter positional arguments with raw values", () => {
    const legacy = vi.fn((value, row, index, field) => ["legacy", [value < 0 && "negative", row.id === 1 && "first", field.name, String(index)]]);
    const formatter = vi.fn((value, instance, row, field) => `${value}:${row.id}:${field.name}:${instance.tableData.length}`);
    const wrapper = table({ fields: [{ name: "amount", cellClass: undefined, dataClass: legacy, formatter }] });
    expect(wrapper.find("tbody td").text()).toBe("12:1:amount:2");
    expect(legacy.mock.calls[0]).toEqual([12, rows[0], 0, expect.objectContaining({ name: "amount" })]);
    expect(formatter.mock.calls[0]).toEqual([12, expect.any(Object), rows[0], expect.objectContaining({ name: "amount" })]);
    expect(wrapper.findAll("tbody td")[1].classes()).toContain("negative");
  });

  it("composes declarative common classes with canonical nested classes", () => {
    const wrapper = mount(defineComponent({ render: () => h(Vuetable, { apiMode: false, loadOnStart: false, data: rows }, {
      default: () => h(VuetableColumn, { field: "amount", class: "common", cellClass: (value: number) => ["canonical", [value < 0 && "negative"]] })
    }) }));
    expect(wrapper.find("thead th").classes()).toContain("common");
    expect(wrapper.findAll("tbody td")[1].classes()).toEqual(expect.arrayContaining(["common", "canonical", "negative"]));
    const field = (wrapper.findComponent(Vuetable).vm as any).tableFields[0];
    expect(field.cellClass).toBe(field.dataClass);
  });

  it.each(["callback", "common", "both"])("FULL-001 refreshes declarative %s classes without unstable rerenders", async change => {
    const originalCallback = (value: number) => ["old-callback", [null, false, undefined, { negative: value < 0 }]];
    const replacementCallback = (value: number) => ["new-callback", [null, false, undefined, { negative: value < 0 }]];
    const cellClass = ref(originalCallback);
    const commonClass = ref(["old-common", [null, false, { shared: true }]]);
    const renderColumn = vi.fn(() => h(VuetableColumn, { field: "amount", class: commonClass.value, cellClass: cellClass.value }));
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    const diagnostic = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const wrapper = mount(defineComponent({ render: () => h(Vuetable, { apiMode: false, loadOnStart: false, data: rows }, { default: renderColumn }) }));
      await nextTick();
      const table = wrapper.findComponent(Vuetable);
      const fields = (table.vm as any).tableFields;
      const field = fields[0];
      const originalComposed = field.cellClass;
      expect(wrapper.find("tbody td").classes()).toEqual(expect.arrayContaining(["old-common", "shared", "old-callback"]));
      if (change !== "common") cellClass.value = replacementCallback;
      if (change !== "callback") commonClass.value = ["new-common", [null, false, { shared: true }]];
      await nextTick();
      const expectedCommon = change === "callback" ? "old-common" : "new-common";
      const expectedCallback = change === "common" ? "old-callback" : "new-callback";
      expect(wrapper.find("thead th").classes()).toEqual(expect.arrayContaining([expectedCommon, "shared"]));
      for (const cell of wrapper.findAll("tbody td")) {
        expect(cell.classes()).toEqual(expect.arrayContaining([expectedCommon, "shared", expectedCallback]));
        if (change !== "callback") expect(cell.classes()).not.toContain("old-common");
        if (change !== "common") expect(cell.classes()).not.toContain("old-callback");
      }
      expect(wrapper.findAll("tbody td")[1].classes()).toContain("negative");
      expect(field.cellClass).not.toBe(originalComposed);
      expect(field.cellClass).toBe(field.dataClass);
      const composed = field.cellClass;
      for (let revision = 0; revision < 3; revision++) {
        const renders = renderColumn.mock.calls.length;
        table.vm.$forceUpdate();
        await nextTick();
        expect(renderColumn.mock.calls.length - renders).toBeLessThanOrEqual(2);
        expect((table.vm as any).tableFields).toBe(fields);
        expect((table.vm as any).tableFields[0]).toBe(field);
        expect(field.cellClass).toBe(composed);
        expect(field.dataClass).toBe(composed);
      }
      const renders = renderColumn.mock.calls.length;
      await nextTick();
      await nextTick();
      expect(renderColumn).toHaveBeenCalledTimes(renders);
      expect(warning).not.toHaveBeenCalled();
      expect(diagnostic).not.toHaveBeenCalled();
    } finally {
      warning.mockRestore();
      diagnostic.mockRestore();
    }
  });

  it("retains component-field null values and never calls their losing callback", () => {
    const canonical = vi.fn(() => ["component", [false, null, "nested"]]);
    const legacy = vi.fn(() => "legacy");
    const wrapper = table({ fields: [{ name: "__checkbox", cellClass: canonical, dataClass: legacy }] });
    expect(canonical.mock.calls[0]).toEqual([null, rows[0], 0, expect.any(Object)]);
    expect(legacy).not.toHaveBeenCalled();
    expect(wrapper.find("tbody td").classes()).toEqual(expect.arrayContaining(["component", "nested"]));
  });

  it("keeps controls in declarative header slots outside the owned sort button", async () => {
    const wrapper = mount(defineComponent({ render: () => h(Vuetable, { apiMode: false, loadOnStart: false, data: rows }, {
      default: () => h(VuetableColumn, { field: "amount", sortable: true, label: "Amount" }, {
        header: () => h("a", { href: "#sort", class: "header-link" }, [h("span", "Custom")])
      })
    }) }));
    await wrapper.find("a span").trigger("click");
    expect(wrapper.find("th").attributes("aria-sort")).toBeUndefined();
    expect(wrapper.find("button").find("a").exists()).toBe(false);
    await wrapper.find("button").trigger("click");
    expect(wrapper.find("th").attributes("aria-sort")).toBe("ascending");
  });

  it("owns a separate named native button, primary aria-sort, and additive sort indices", async () => {
    const scopes: any[] = [];
    const wrapper = table({ multiSort: true, headerAttrs: {}, fields: sortFields.map(field => ({ ...field, headerAttrs: { "aria-sort": "other", "aria-describedby": "hint" } })) }, {
      "sort-icon": (scope: any) => { scopes.push(scope); return h("b", "icon"); }
    });
    const headers = wrapper.findAll("thead th");
    expect(headers[0].attributes("scope")).toBe("col");
    expect(headers[0].attributes("aria-sort")).toBeUndefined();
    expect(headers[0].attributes("aria-describedby")).toBe("hint");
    const button = headers[0].find("button.vuetable-sort-button");
    expect(button.attributes("type")).toBe("button");
    expect(button.attributes("aria-label")).toBe("Sort by Amount");
    expect(button.find("b").exists()).toBe(false);
    expect(headers[0].find("em").exists()).toBe(true);
    await button.trigger("click");
    expect(headers[0].attributes("aria-sort")).toBe("ascending");
    await headers[1].find("button").trigger("click", { altKey: true });
    expect(headers[1].attributes("aria-sort")).toBeUndefined();
    expect(scopes.at(-1)).toMatchObject({ index: 1, sortIndex: 1, sorted: true });
    await button.trigger("click");
    expect(headers[0].attributes("aria-sort")).toBe("descending");
    expect(scopes.at(-1)).toMatchObject({ index: false, sortIndex: false, sorted: false });
  });

  it("does not sort nested interactive title or icon content, but sorts plain headers", async () => {
    const wrapper = table({ fields: [{ name: "amount", sortField: "amount", title: '<a href="#link"><span>Amount</span></a><input aria-label="Filter" />' }] }, {
      "sort-icon": () => h("button", { class: "custom-control" }, [h("span", "custom")])
    });
    await wrapper.find("a span").trigger("click");
    await wrapper.find("input").trigger("click");
    await wrapper.find(".custom-control span").trigger("click");
    expect((wrapper.vm as any).sortOrder).toEqual([]);
    await wrapper.find("th").trigger("click");
    expect(wrapper.find("th").attributes("aria-sort")).toBe("ascending");
  });

  it("honors cancelled header clicks", async () => {
    const wrapper = table();
    const event = new MouseEvent("click", { bubbles: true, cancelable: true });
    event.preventDefault();
    wrapper.find("th").element.dispatchEvent(event);
    await nextTick();
    expect((wrapper.vm as any).sortOrder).toEqual([]);
  });

  it("extracts plain sort names during SSR without browser globals", async () => {
    vi.stubGlobal("document", undefined);
    try {
      const html = await renderToString(createSSRApp(Vuetable, { apiMode: false, loadOnStart: false, fields: [{ name: "amount", sortField: "amount", title: '<em data-title="a > b">Amount &amp; &#x20ac;</em>' }] }));
      expect(html).toContain('aria-label="Sort by Amount &amp; €"');
      expect(html).toContain('class="vuetable-sort-button"');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("uses native keyboard activation without duplicate key handlers and keeps header text unchanged", async () => {
    const wrapper = table({ ariaLabels: { sortColumn: (column: string) => `Order ${column}` } });
    const button = wrapper.find(".vuetable-sort-button");
    expect(wrapper.find("th").text()).toBe("Amount");
    expect(button.attributes("aria-label")).toBe("Order Amount");
    await button.trigger("keydown", { key: "Enter" });
    expect((wrapper.vm as any).sortOrder).toEqual([]);
    await button.trigger("click");
    expect(wrapper.find("th").attributes("aria-sort")).toBe("ascending");
  });

  it("defaults select-all to the actual current-page scope", () => {
    expect(table({ fields: ["__checkbox"] }).find("thead input").attributes("aria-label")).toBe("Select all rows on this page");
  });

  it("names native checkboxes and preserves mixed selection without row ARIA", async () => {
    const wrapper = table({ fields: ["__checkbox", "amount"], ariaLabels: { selectAllRows: "Select visible", selectRow: (rowNumber: number) => `Choose ${rowNumber}` } });
    const checkboxes = wrapper.findAll('input[type="checkbox"]');
    expect(checkboxes.map(input => input.attributes("aria-label"))).toEqual(["Select visible", "Choose 1", "Choose 2"]);
    await checkboxes[1].setValue(true);
    expect((checkboxes[0].element as HTMLInputElement).indeterminate).toBe(true);
    expect(wrapper.emitted("vuetable:checkbox-toggled")).toBeTruthy();
    expect(wrapper.find("tbody tr").attributes("aria-selected")).toBeUndefined();
    expect(wrapper.find("table").attributes("aria-busy")).toBeUndefined();
  });

  it.each([Pagination, Dropdown])("names standalone pagers and guards disabled click and keyboard activation", async Component => {
    const wrapper = mount(Component, { props: { firstPage: 0, ariaLabels: { pagination: "Pages", previousPage: "Back", nextPage: "Forward", pageSelect: "Choose page", page: (pageNumber: number) => `Page ${pageNumber}` } } });
    (wrapper.vm as any).setPaginationData({ current_page: 0, last_page: 2 });
    await nextTick();
    expect(wrapper.attributes("role")).toBe("navigation");
    expect(wrapper.attributes("aria-label")).toBe("Pages");
    const previous = wrapper.find('[aria-label="Back"]');
    expect(previous.attributes("role")).toBe("button");
    expect(previous.attributes("aria-disabled")).toBe("true");
    expect(previous.attributes("tabindex")).toBe("-1");
    await previous.trigger("click");
    await previous.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted(pageEvent)).toBeUndefined();
    const next = wrapper.find('[aria-label="Forward"]');
    await next.trigger("keydown", { key: "Enter" });
    await next.trigger("keydown", { key: " " });
    await next.trigger("keydown", { key: "Enter", repeat: true });
    expect(wrapper.emitted(pageEvent)).toEqual([["next"], ["next"]]);
    if (Component === Pagination) expect(wrapper.find('[aria-current="page"]').attributes("aria-label")).toBe("Page 1");
    else expect(wrapper.find("select").attributes("aria-label")).toBe("Choose page");
    (wrapper.vm as any).setPaginationData({ current_page: 2, last_page: 2 });
    await nextTick();
    expect(next.attributes("aria-disabled")).toBe("true");
    await next.trigger("click");
    await next.trigger("keydown", { key: " " });
    expect(wrapper.emitted(pageEvent)).toHaveLength(2);
    await wrapper.setProps({ ariaLabels: { nextPage: "Next localized" } });
    expect(next.attributes("aria-label")).toBe("Next localized");
    (wrapper.vm as any).resetData();
    await nextTick();
    await next.trigger("click");
    expect(wrapper.emitted(pageEvent)).toHaveLength(2);
  });

  it("BROWSER001 preserves the dropdown emitter API and pagination event", async () => {
    const wrapper = mount(Dropdown);
    const emitter = (wrapper.vm as any).emitter;
    const pagination = { current_page: 2, last_page: 3 };
    const listener = vi.fn();
    emitter.on("vuetable:pagination-data", listener);
    emitter.emit("vuetable:pagination-data", pagination);
    await nextTick();
    expect(listener).toHaveBeenCalledWith(pagination);
    expect(wrapper.find("select").element.value).toBe("2");
    await wrapper.find("select").setValue("3");
    expect(wrapper.emitted(pageEvent)).toEqual([[3]]);
    emitter.off("vuetable:pagination-data", listener);
    emitter.emit("vuetable:pagination-data", { current_page: 1, last_page: 3 });
    await nextTick();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(wrapper.find("select").element.value).toBe("1");
  });

  it("guards the dropdown selection after reset and preserves absolute zero-based pages", async () => {
    const wrapper = mount(Dropdown, { props: { firstPage: 0 } });
    expect(wrapper.find("select").attributes("disabled")).toBeDefined();
    (wrapper.vm as any).setPaginationData({ current_page: 0, last_page: 3 });
    await nextTick();
    await wrapper.find("select").setValue("2");
    expect(wrapper.emitted(pageEvent)).toEqual([[2]]);
    (wrapper.vm as any).resetData();
    await nextTick();
    await wrapper.find("select").trigger("change");
    expect(wrapper.emitted(pageEvent)).toEqual([[2]]);
  });

  describe.each([
    { theme: "default", props: {}, disabledClasses: ["disabled"] },
    { theme: "Tailwind", props: { unstyled: true, css: tailwind.pagination }, disabledClasses: ["pointer-events-none", "opacity-50"] },
    { theme: "custom", props: { css: { disabledClass: "is-off is-muted" } }, disabledClasses: ["is-off", "is-muted"] },
    { theme: "unstyled", props: { unstyled: true }, disabledClasses: [] }
  ].flatMap(item => [
    { ...item, pagerName: "pagination", Component: Pagination },
    { ...item, pagerName: "dropdown", Component: Dropdown }
  ]))("disabled $pagerName controls with $theme classes", ({ theme, props, disabledClasses, Component }) => {
    it.each([
      { state: "in range", firstPage: 1, current: 2, last: 3, onFirst: false, onLast: false },
      { state: "on the first page", firstPage: 1, current: 1, last: 3, onFirst: true, onLast: false },
      { state: "on the last page", firstPage: 1, current: 3, last: 3, onFirst: false, onLast: true },
      { state: "above the last page", firstPage: 1, current: 5, last: 3, onFirst: false, onLast: true },
      { state: "above the last page as strings", firstPage: 1, current: "10", last: "9", onFirst: false, onLast: true },
      { state: "below the first page", firstPage: 1, current: 0, last: 3, onFirst: true, onLast: false },
      { state: "below the first page as strings", firstPage: 1, current: "0", last: "3", onFirst: true, onLast: false },
      { state: "above the zero-based last page", firstPage: 0, current: "4", last: 2, onFirst: false, onLast: true },
      { state: "below the zero-based first page", firstPage: 0, current: -1, last: "2", onFirst: true, onLast: false },
      { state: "before data", firstPage: 1, current: undefined, last: undefined, onFirst: true, onLast: true },
      { state: "after reset", firstPage: 1, current: null, last: null, onFirst: true, onLast: true }
    ])("matches ARIA and activation $state", async ({ firstPage, current, last, onFirst, onLast }) => {
      const wrapper = mount(Component as typeof Pagination, { props: { ...props, firstPage } });
      const pager = wrapper.vm as any;
      if (current !== undefined) pager.setPaginationData({ current_page: current ?? 2, last_page: last ?? 3 });
      await nextTick();
      if (current === null) pager.resetData();
      await nextTick();
      const hasData = current != null;
      expect([pager.isOnFirstPage, pager.isOnLastPage]).toEqual([hasData && Number(current) === firstPage, hasData && Number(current) === Number(last)]);

      const controls = [
        { label: "First page", disabled: onFirst, payload: firstPage },
        { label: "Previous page", disabled: onFirst, payload: "prev" },
        { label: "Next page", disabled: onLast, payload: "next" },
        { label: "Last page", disabled: onLast, payload: last }
      ].filter(({ label }) => Component === Pagination || !/First|Last/.test(label));
      const expected: unknown[][] = [];
      for (const { label, disabled, payload } of controls) {
        const control = wrapper.get(`[aria-label="${label}"]`);
        expect(control.attributes("aria-disabled"), label).toBe(String(disabled));
        expect(control.attributes("tabindex"), label).toBe(disabled ? "-1" : "0");
        expect(disabledClasses.map(name => control.classes(name)), label).toEqual(disabledClasses.map(() => disabled));
        if (theme === "unstyled") expect(control.classes(), label).toEqual(Component === Pagination ? ["btn-nav"] : []);
        await control.trigger("click");
        await control.trigger("keydown", { key: "Enter" });
        await control.trigger("keydown", { key: " " });
        if (!disabled) expected.push([payload], [payload], [payload]);
      }
      expect(wrapper.emitted(pageEvent) ?? []).toEqual(expected);
    });
  });

  it("keeps a stable, atomic pagination status", async () => {
    const wrapper = mount(Info);
    const element = wrapper.element;
    expect(wrapper.attributes("role")).toBe("status");
    expect(wrapper.attributes("aria-atomic")).toBe("true");
    (wrapper.vm as any).setPaginationData({ from: 1, to: 2, total: 2 });
    await nextTick();
    expect(wrapper.element).toBe(element);
    expect(wrapper.text()).toContain("2");
  });
});
