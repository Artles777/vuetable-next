import { enableAutoUnmount, mount } from "@vue/test-utils";
import { defineComponent, h, markRaw, nextTick, reactive, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import VuetableColumn from "../src/components/VuetableColumn";
import { createVuetable } from "../src/components/createVuetable";

enableAutoUnmount(afterEach);
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const rows = () => [
  { id: 1, name: "Alpha", total: 10 },
  { id: 2, name: "Beta", total: 20 },
  { id: 3, name: "Gamma", total: 30 }
];
const renderTable = (props: Record<string, any> = {}, slots: Record<string, any> = {}, component: any = Vuetable) => mount(component, {
  props: { apiMode: false, loadOnStart: false, fields: ["id", "name", "total"], data: rows(), ...props }, slots
});
const bodyRows = (wrapper: ReturnType<typeof mount>) => wrapper.findAll("tbody > tr[item-index]");
const cellCounts = (wrapper: ReturnType<typeof mount>) => bodyRows(wrapper).map(row => row.findAll("td").length);
const rectangle = ({ rowIndex, columnIndex }: any) => rowIndex === 0 && columnIndex === 0 ? { rowspan: 2, colspan: 2 } : null;

describe("body cell spans", () => {
  it.each([Vuetable, createVuetable()])("renders rectangular anchors and skips covered callbacks with %s", component => {
    const callback = vi.fn(rectangle);
    const wrapper = renderTable({ cellSpan: callback }, {}, component);
    expect(cellCounts(wrapper)).toEqual([2, 1, 3]);
    expect(bodyRows(wrapper)[0].find("td").attributes()).toMatchObject({ rowspan: "2", colspan: "2" });
    expect(callback.mock.calls.map(([context]) => [context.rowIndex, context.columnIndex])).toEqual([[0, 0], [0, 2], [1, 2], [2, 0], [2, 1], [2, 2]]);
    expect(wrapper.vm.bodySpansActive).toBe(true);
    expect(wrapper.vm.tableContext.bodySpansActive).toBe(true);
  });

  it("preserves no-span DOM and false bridge for missing, null and singleton callbacks", () => {
    const plain = renderTable();
    for (const cellSpan of [undefined, () => null, () => undefined, () => ({}), () => ({ rowspan: 1, colspan: 1 })]) {
      const wrapper = renderTable({ cellSpan });
      expect(wrapper.html()).toBe(plain.html());
      expect(wrapper.vm.bodySpansActive).toBe(false);
      expect(wrapper.vm.tableContext.bodySpansActive).toBe(false);
      expect(wrapper.findAll("tbody td[rowspan], tbody td[colspan]")).toHaveLength(0);
    }
  });

  it.each(["named", "declarative", "normal"])("covers %s owned td branches and preserves slot scope", mode => {
    const slots = mode === "named" ? { id: ({ rowData }: any) => `named:${rowData.id}` }
      : mode === "declarative" ? { default: () => ["id", "name", "total"].map(field => h(VuetableColumn, { field }, { default: ({ row }: any) => `column:${row[field]}` })) } : {};
    const wrapper = renderTable({ cellSpan: rectangle, ...(mode === "declarative" ? { fields: undefined } : {}) }, slots);
    expect(cellCounts(wrapper)).toEqual([2, 1, 3]);
    const anchor = bodyRows(wrapper)[0].find("td");
    expect(anchor.attributes("colspan")).toBe("2");
    expect(anchor.text()).toBe(mode === "named" ? "named:1" : mode === "declarative" ? "column:1" : "1");
  });

  it("publishes displayed rows and effective visible columns after order/hide changes", async () => {
    const callback = vi.fn(() => null);
    const wrapper = renderTable({ cellSpan: callback, columnOrder: ["total", "id", "name"] });
    expect(callback.mock.calls[0][0]).toMatchObject({ rowIndex: 0, columnIndex: 0, row: rows()[0], field: { name: "total" } });
    expect(callback.mock.calls[0][0].rows).toEqual(rows());
    expect(callback.mock.calls[0][0].visibleFields.map((field: any) => field.name)).toEqual(["total", "id", "name"]);
    callback.mockClear();
    wrapper.vm.hideField(0);
    await nextTick();
    expect(callback.mock.calls[0][0].visibleFields.map((field: any) => field.name)).toEqual(["total", "name"]);
    expect(callback.mock.calls.every(([context]) => context.field.name !== "id")).toBe(true);
  });

  it.each([0, -1, 1.5, NaN, Infinity, "2", null])("rejects invalid extent %s as a whole request", invalid => {
    const diagnostic = vi.spyOn(console, "error").mockImplementation(() => {});
    const wrapper = renderTable({ cellSpan: ({ rowIndex, columnIndex }: any) => rowIndex === 0 && columnIndex === 0 ? { rowspan: invalid, colspan: 2 } : null });
    expect(cellCounts(wrapper)).toEqual([3, 3, 3]);
    expect(wrapper.vm.bodySpansActive).toBe(false);
    expect(diagnostic).toHaveBeenCalledWith(expect.stringContaining("cellSpan"));
  });

  it.each([false, true])("catches callback exceptions through the existing silent channel (%s)", silent => {
    const diagnostic = vi.spyOn(console, "error").mockImplementation(() => {});
    const wrapper = renderTable({ silent, cellSpan: () => { throw new Error("bad callback"); } });
    expect(cellCounts(wrapper)).toEqual([3, 3, 3]);
    expect(wrapper.vm.bodySpansActive).toBe(false);
    expect(diagnostic.mock.calls.length > 0).toBe(!silent);
  });

  it("clamps both axes to the current displayed page", () => {
    const wrapper = renderTable({ cellSpan: () => ({ rowspan: 100, colspan: 100 }) });
    expect(cellCounts(wrapper)).toEqual([1, 0, 0]);
    expect(bodyRows(wrapper)[0].find("td").attributes()).toMatchObject({ rowspan: "3", colspan: "3" });
  });

  it("rejects overlapping rectangles without overwriting existing coverage", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const callback = vi.fn(({ rowIndex, columnIndex }: any) => {
      if (rowIndex === 0 && columnIndex === 1) return { rowspan: 3 };
      if (rowIndex === 1 && columnIndex === 0) return { rowspan: 2, colspan: 3 };
      return null;
    });
    const wrapper = renderTable({ cellSpan: callback });
    expect(cellCounts(wrapper)).toEqual([3, 2, 2]);
    expect(bodyRows(wrapper)[1].find("td").attributes("colspan")).toBeUndefined();
    expect(callback.mock.calls.some(([context]) => context.rowIndex === 2 && context.columnIndex === 0)).toBe(true);
  });

  it("clamps horizontal spans to contiguous group runs and fixed sides", () => {
    const wrapper = renderTable({
      fixedMode: "in-place", groupBy: "group",
      fields: [
        { name: "id", fixed: "left", group: "A" }, { name: "name", fixed: "left", group: "A" },
        { name: "total", group: "A" }, { name: "other", group: "B" }, { name: "last", group: "A" }
      ], cellSpan: () => ({ colspan: 100 })
    });
    expect(cellCounts(wrapper)).toEqual([4, 4, 4]);
    const cells = bodyRows(wrapper)[0].findAll("td");
    expect(cells[0].attributes("colspan")).toBe("2");
    expect(cells[0].classes()).toContain("vuetable-fixed-left");
    expect(cells.slice(1).every(cell => cell.attributes("colspan") === undefined)).toBe(true);
  });

  it("treats object and service components as singleton barriers", () => {
    const CustomCell = markRaw(defineComponent({ inheritAttrs: false, setup: () => () => h("td", "custom") }));
    const callback = vi.fn(() => ({ colspan: 100, rowspan: 2 }));
    const wrapper = renderTable({ fields: ["id", { name: CustomCell }, "__sequence", "name", "total"], cellSpan: callback });
    expect(cellCounts(wrapper)).toEqual([4, 2, 4]);
    expect(bodyRows(wrapper)[0].findAll("td").map(cell => cell.attributes("colspan"))).toEqual([undefined, undefined, undefined, "2"]);
    expect(callback.mock.calls.some(([context]) => typeof context.field.name !== "string" || context.field.name.includes("sequence"))).toBe(false);
  });

  it("ends vertical spans before an open rendered detail row and recomputes when it closes", async () => {
    const detail = markRaw(defineComponent({ setup: () => () => h("div", "detail") }));
    const wrapper = renderTable({ detailRowComponent: detail, cellSpan: ({ columnIndex }: any) => columnIndex === 0 ? { rowspan: 99 } : null });
    expect(bodyRows(wrapper)[0].find("td").attributes("rowspan")).toBe("3");
    wrapper.vm.showDetailRow(2);
    await nextTick();
    expect(bodyRows(wrapper)[0].find("td").attributes("rowspan")).toBe("2");
    expect(bodyRows(wrapper)[2].find("td").attributes("rowspan")).toBeUndefined();
    wrapper.vm.showDetailRow(1);
    await nextTick();
    expect(bodyRows(wrapper)[0].find("td").attributes("rowspan")).toBeUndefined();
    wrapper.vm.hideDetailRow(1);
    wrapper.vm.hideDetailRow(2);
    await nextTick();
    expect(bodyRows(wrapper)[0].find("td").attributes("rowspan")).toBe("3");
    await wrapper.setProps({ detailRowComponent: undefined });
    wrapper.vm.showDetailRow(1);
    await nextTick();
    expect(bodyRows(wrapper)[0].find("td").attributes("rowspan")).toBe("3");
  });

  it("tracks external callback dependencies, data, field visibility/order and callback replacement", async () => {
    const merge = ref(false);
    const data = reactive(rows());
    const callback = ({ rowIndex, columnIndex, row }: any) => merge.value && row.id === 1 && rowIndex === 0 && columnIndex === 0 ? { colspan: 2 } : null;
    const wrapper = renderTable({ data, cellSpan: callback });
    expect(cellCounts(wrapper)).toEqual([3, 3, 3]);
    merge.value = true;
    expect(wrapper.vm.bodySpansActive).toBe(true);
    expect(wrapper.vm.tableContext.bodySpansActive).toBe(true);
    await nextTick();
    expect(cellCounts(wrapper)).toEqual([2, 3, 3]);
    data[0].id = 4;
    expect(wrapper.vm.tableContext.bodySpansActive).toBe(false);
    await nextTick();
    expect(cellCounts(wrapper)).toEqual([3, 3, 3]);
    data[0].id = 1;
    data.reverse();
    await nextTick();
    expect(cellCounts(wrapper)).toEqual([3, 3, 3]);
    await wrapper.setProps({ data: rows(), cellSpan: rectangle });
    expect(cellCounts(wrapper)).toEqual([2, 1, 3]);
    wrapper.vm.hideField(1);
    await nextTick();
    expect(cellCounts(wrapper)).toEqual([1, 0, 2]);
    wrapper.vm.showField(1);
    wrapper.vm.setColumnOrder(["total", "id", "name"]);
    await nextTick();
    expect(bodyRows(wrapper)[0].find("td").text()).toBe("10");
    await wrapper.setProps({ cellSpan: undefined });
    expect(cellCounts(wrapper)).toEqual([3, 3, 3]);
    expect(wrapper.vm.bodySpansActive).toBe(false);
  });

  it("uses body span fixed offsets and does not apply the anchor's single width", () => {
    const wrapper = renderTable({
      fields: [{ name: "id", width: "40px", fixed: "right" }, { name: "name", width: "80px", fixed: "right" }, { name: "total" }],
      cellSpan: ({ columnIndex }: any) => columnIndex === 1 ? { colspan: 2 } : null
    });
    const anchor = bodyRows(wrapper)[0].findAll("td")[1];
    expect(anchor.attributes("colspan")).toBe("2");
    expect((anchor.element as HTMLElement).style.width).toBe("");
    expect(anchor.classes()).toContain("vuetable-fixed-body");
    expect((anchor.element as HTMLElement).style.right).toBe("0px");
  });

  it("never renders covered named slots or declarative cell slots", () => {
    const named = vi.fn(() => "covered named");
    const column = vi.fn(() => "covered column");
    renderTable({ cellSpan: rectangle }, { name: named });
    expect(named).toHaveBeenCalledTimes(1);
    renderTable({ fields: undefined, cellSpan: rectangle }, {
      default: () => [h(VuetableColumn, { field: "id" }), h(VuetableColumn, { field: "name" }, { default: column }), h(VuetableColumn, { field: "total" })]
    });
    expect(column).toHaveBeenCalledTimes(1);
  });

  it("reacts to declarative hide/reorder and dynamic group/fixed boundaries", async () => {
    const fields = reactive([
      { name: "id", group: "A", fixed: undefined as string | undefined },
      { name: "name", group: "A", fixed: undefined as string | undefined },
      { name: "total", group: "B", fixed: undefined as string | undefined }
    ]);
    const wrapper = renderTable({ fields, groupBy: "group", fixedMode: "in-place", cellSpan: () => ({ colspan: 99 }) });
    expect(cellCounts(wrapper)).toEqual([2, 2, 2]);
    fields[1] = { ...fields[1], group: "B" };
    await nextTick();
    expect(bodyRows(wrapper)[0].find("td").attributes("colspan")).toBeUndefined();
    expect(bodyRows(wrapper)[0].findAll("td")[1].attributes("colspan")).toBe("2");
    fields[1].fixed = "left";
    await nextTick();
    expect(cellCounts(wrapper)).toEqual([3, 3, 3]);
    const show = ref(true);
    const reverse = ref(false);
    const declarative = renderTable({ fields: undefined, cellSpan: () => ({ colspan: 99 }) }, {
      default: () => (reverse.value ? ["total", "id", "name"] : ["id", "name", "total"])
        .filter(field => show.value || field !== "name").map(field => h(VuetableColumn, { field }))
    });
    expect(bodyRows(declarative)[0].find("td").attributes("colspan")).toBe("3");
    show.value = false;
    reverse.value = true;
    await nextTick();
    expect(bodyRows(declarative)[0].find("td").attributes("colspan")).toBe("2");
    expect(bodyRows(declarative)[0].find("td").text()).toBe("10");
  });

  it("replans against dataManager's displayed sorted page and replacement data", async () => {
    const callback = vi.fn(rectangle);
    const displayed = rows().reverse().slice(0, 2);
    const wrapper = renderTable({ data: null, loadOnStart: true, dataManager: () => displayed, cellSpan: callback });
    await nextTick();
    expect(callback.mock.calls.at(-1)?.[0].rows).toEqual(displayed);
    expect(bodyRows(wrapper)[0].find("td").text()).toBe("3");
    wrapper.vm.setData([rows()[1]]);
    await nextTick();
    expect(cellCounts(wrapper)).toEqual([2]);
    expect(bodyRows(wrapper)[0].find("td").attributes("rowspan")).toBeUndefined();
    expect(callback.mock.calls.at(-1)?.[0].rows).toEqual([rows()[1]]);
  });

  it("keeps body span state readonly through the instance and injected context", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const wrapper = renderTable({ cellSpan: rectangle });
    Reflect.set(wrapper.vm, "bodySpansActive", false);
    Reflect.set(wrapper.vm.tableContext, "bodySpansActive", false);
    expect(wrapper.vm.bodySpansActive).toBe(true);
    expect(wrapper.vm.tableContext.bodySpansActive).toBe(true);
  });

  it("retains declared widths and header fallback when every body row is merged", async () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return { width: this.matches("td[colspan]") ? 900 : 40 } as DOMRect;
    });
    const wrapper = renderTable({
      tableHeight: "100px",
      fields: [{ name: "id", fixed: "left", width: "40px" }, { name: "name", fixed: "left", width: "60px" }, { name: "total", fixed: "left", width: "80px" }],
      cellSpan: () => ({ colspan: 2 })
    });
    await nextTick();
    await vi.runAllTimersAsync();
    await nextTick();
    expect(wrapper.findAll(".vuetable-head-wrapper col").map(column => (column.element as HTMLElement).style.width)).toEqual(["40px", "60px", "80px"]);
    expect((bodyRows(wrapper)[0].findAll("td")[1].element as HTMLElement).style.left).toBe("80px");
  });

  it("measures a complete unmerged body row, never a merged cell's positional width", async () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.matches("td")) return { width: (this as HTMLTableCellElement).colSpan > 1 ? 900 : [41, 82, 123][(this as HTMLTableCellElement).cellIndex] } as DOMRect;
      return { width: 246 } as DOMRect;
    });
    const wrapper = renderTable({ tableHeight: "100px", cellSpan: ({ rowIndex, columnIndex }: any) => rowIndex === 0 && columnIndex === 0 ? { colspan: 2 } : null });
    await nextTick();
    await vi.runAllTimersAsync();
    await nextTick();
    expect(wrapper.findAll(".vuetable-head-wrapper col").map(column => (column.element as HTMLElement).style.width)).toEqual(["41px", "82px", "123px"]);
  });

  it("SPAN-FIXED-01 measures a complete single-column row even when every anchor spans all rows", async () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.matches("td")) return { width: [41, 82, 123][(this as HTMLTableCellElement).cellIndex] } as DOMRect;
      return { width: 246 } as DOMRect;
    });
    const wrapper = renderTable({ tableHeight: "100px", cellSpan: () => ({ rowspan: 3 }) });
    await nextTick();
    await vi.runAllTimersAsync();
    await nextTick();
    expect(cellCounts(wrapper)).toEqual([3, 0, 0]);
    expect(wrapper.findAll(".vuetable-head-wrapper col").map(column => (column.element as HTMLElement).style.width)).toEqual(["41px", "82px", "123px"]);
  });

  it("SPAN-BOUNDS-01 leaves the 1001st column rendered beyond the native colspan limit", () => {
    const fields = Array.from({ length: 1001 }, (_, index) => `column${index}`);
    const wrapper = renderTable({ fields, data: [{ id: 1 }], cellSpan: ({ columnIndex }: any) => columnIndex === 0 ? { colspan: 1001 } : null });
    const cells = bodyRows(wrapper)[0].findAll("td");
    expect(cells).toHaveLength(2);
    expect((cells[0].element as HTMLTableCellElement).colSpan).toBe(1000);
    expect(cells[1].classes()).toContain("vuetable-td-column1000");
  });
});
