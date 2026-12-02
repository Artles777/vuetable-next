import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, reactive } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import VuetableColumn from "../src/components/VuetableColumn";

const wrappers: ReturnType<typeof mount>[] = [];

function renderTable (fields: any[], extra: any = {}) {
  const wrapper = mount(Vuetable, { props: { apiMode: false, loadOnStart: false, fields, data: [{ id: 1 }], ...extra } });
  wrappers.push(wrapper);
  return wrapper;
}

async function settle () {
  await nextTick();
  await vi.runAllTimersAsync();
  await nextTick();
}

afterEach(() => {
  wrappers.splice(0).forEach(wrapper => wrapper.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("fixed columns", () => {
  it("uses fractional measured body widths for multiple sides without changing field order", async () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const widths = this.closest("tbody") ? [40.25, 55.5, 120, 63.75, 30.125] : [400, 500, 120, 600, 300];
      return { width: widths[Number(this.getAttribute("data-vuetable-column"))] || 0 } as DOMRect;
    });
    const wrapper = renderTable([
      { name: "id", fixed: "left", width: "999px" }, { name: "name", fixed: "left" }, { name: "middle" },
      { name: "total", fixed: "right" }, { name: "action", fixed: "right" }
    ], { fixedMode: "in-place" });
    await settle();
    const cells = wrapper.findAll("tbody td");
    expect(cells).toHaveLength(5);
    expect(cells[1].attributes("style")).toContain("left: 40.25px");
    expect(cells[3].attributes("style")).toContain("right: 30.125px");
    expect(wrapper.findAll("thead th")[1].attributes("style")).toContain("left: 40.25px");
    expect(cells[2].classes()).not.toContain("vuetable-fixed-column");
    expect((wrapper.vm as any).tableFields.map((field: any) => field.name)).toEqual(["id", "name", "middle", "total", "action"]);
  });

  it("exposes semantic groups and split headerGroups with contiguous span helpers", async () => {
    vi.useFakeTimers();
    const wrapper = renderTable([
      { name: "id", fixed: "left", group: "same" }, { name: "name", fixed: "left", group: "same" },
      { name: "middle", group: "same" }, { name: "total", fixed: "right", group: "same" }
    ], { groupBy: "group" });
    await settle();
    const layout = (wrapper.vm as any).tableContext.tableLayout;
    expect(layout.groups.map((group: any) => group.colspan)).toEqual([4]);
    expect(layout.headerGroups.map((group: any) => [group.colspan, group.fixed])).toEqual([[2, "left"], [1, undefined], [1, "right"]]);
    expect(wrapper.findAll(".vuetable-header-groups th").map(cell => cell.attributes("colspan"))).toEqual(["2", "1", "1"]);
    expect(wrapper.findAll("colgroup").map(group => group.findAll("col").length)).toEqual([2, 1, 1]);
    expect(layout.getSpanProps(layout.visibleFields.slice(0, 2)).class).toContain("vuetable-fixed-left");
    expect(layout.getSpanProps(layout.visibleFields.slice(1, 3)).class).toEqual([]);
    expect(layout.getSpanProps([layout.visibleFields[0], layout.visibleFields[3]]).class).toEqual([]);
    expect(layout.getCellProps(layout.visibleFields[0]).class).toContain("vuetable-fixed-body");
  });

  it("supports declarative metadata and custom footer markup helpers", async () => {
    vi.useFakeTimers();
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, loadOnStart: false, data: [{ id: 1 }] },
      slots: {
        default: () => [h(VuetableColumn, { field: "id", fixed: "right" })],
        tableFooter: (scope: any) => h("tr", [h("td", scope.getSpanProps(scope.visibleFields, "footer"), "Total")])
      }
    });
    wrappers.push(wrapper);
    await settle();
    expect(wrapper.find("tbody td").classes()).toContain("vuetable-fixed-right");
    expect(wrapper.find("tfoot td").classes()).toContain("vuetable-fixed-footer");
  });

  it("uses header measurements without data and adds the gutter only to fixed-header right cells", async () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains("vuetable-th-gutter")) return { width: 17 } as DOMRect;
      return { width: this.getAttribute("data-vuetable-column") === "2" ? 26.75 : 40.5 } as DOMRect;
    });
    const wrapper = renderTable([{ name: "id", fixed: "left" }, { name: "total", fixed: "right" }, { name: "action", fixed: "right" }], { tableHeight: "100px", data: [] });
    await settle();
    const instance = wrapper.vm as any;
    instance.scrollVisible = true;
    instance.scrollBarWidth = "17px";
    await settle();
    expect(wrapper.findAll("thead th")[1].attributes("style")).toContain("right: 43.75px");
    expect(instance.tableContext.tableLayout.getCellProps(instance.tableFields[1], "footer").style.right).toBe("26.75px");
    await wrapper.setProps({ tableHeight: null });
    await settle();
    expect(wrapper.findAll("thead th")[1].attributes("style")).toContain("right: 26.75px");
  });

  it("updates offsets for hide, reorder and side changes without parsing declared widths", async () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return { width: this.textContent?.trim() === "1" ? 31.25 : 52.75 } as DOMRect;
    });
    const wrapper = renderTable([{ name: "id", fixed: "left" }, { name: "name", fixed: "left" }], { fixedMode: "in-place" });
    await settle();
    const instance = wrapper.vm as any;
    instance.hideField(0);
    await settle();
    expect(wrapper.find("tbody td").attributes("style")).toContain("left: 0px");
    await wrapper.setProps({ fields: [{ name: "name", fixed: "right" }, { name: "id", fixed: "right" }] });
    await settle();
    expect(wrapper.findAll("tbody td")[0].attributes("style")).toContain("right: 31.25px");
    expect(wrapper.findAll("tbody td")[1].text()).toBe("1");
    await wrapper.setProps({ fields: ["id", "name"] });
    await settle();
    expect(wrapper.findAll("[data-vuetable-column]")).toHaveLength(0);
    expect(wrapper.findAll(".vuetable-fixed-column")).toHaveLength(0);
    expect(wrapper.classes()).not.toContain("vuetable-fixed-columns");
  });

  it("forwards classes, styles and measurement attributes to built-in root cells", async () => {
    vi.useFakeTimers();
    const wrapper = renderTable([
      { name: "__checkbox", fixed: "left" }, { name: "__sequence", fixed: "left" }, { name: "__handle", fixed: "right" }
    ]);
    await settle();
    for (const selector of ["thead th", "tbody td"]) {
      const cells = wrapper.findAll(selector);
      expect(cells).toHaveLength(3);
      cells.forEach((cell, index) => {
        expect(cell.classes()).toContain("vuetable-fixed-column");
        expect(cell.attributes("data-vuetable-column")).toBe(String(index));
        expect(cell.attributes("style")).toContain("position: sticky");
      });
    }
  });

  it("batches observer and resize measurements, avoids scroll reads and cleans pending work", async () => {
    vi.useFakeTimers();
    let resized: ResizeObserverCallback = () => {};
    const observe = vi.fn();
    const unobserve = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal("ResizeObserver", class {
      constructor (callback: ResizeObserverCallback) { resized = callback; }

      observe = observe;

      unobserve = unobserve;

      disconnect = disconnect;
    });
    let width = 25.25;
    const measure = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({ width }) as DOMRect);
    const wrapper = renderTable([{ name: "id", fixed: "left" }, { name: "name", fixed: "left" }]);
    await settle();
    expect(observe).toHaveBeenCalled();
    const before = measure.mock.calls.length;
    await wrapper.find(".vuetable-body-wrapper").trigger("scroll");
    expect(measure).toHaveBeenCalledTimes(before);
    width = 37.125;
    for (let count = 0; count < 10; count++) resized([], {} as ResizeObserver);
    window.dispatchEvent(new Event("resize"));
    await vi.advanceTimersToNextFrame();
    await nextTick();
    expect(wrapper.findAll("tbody td")[1].attributes("style")).toContain("left: 37.125px");
    expect(measure.mock.calls.length - before).toBe(2);
    resized([], {} as ResizeObserver);
    wrappers.splice(wrappers.indexOf(wrapper), 1);
    wrapper.unmount();
    const after = measure.mock.calls.length;
    window.dispatchEvent(new Event("resize"));
    resized([], {} as ResizeObserver);
    await vi.runAllTimersAsync();
    expect(measure).toHaveBeenCalledTimes(after);
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it("retains object-field precedence over matching declarations", async () => {
    vi.useFakeTimers();
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, loadOnStart: false, fields: [{ name: "id", fixed: "left" }], data: [{ id: 1 }] },
      slots: { default: () => h(VuetableColumn, { field: "id", fixed: "right" }) }
    });
    wrappers.push(wrapper);
    await settle();
    expect(wrapper.find("tbody td").classes()).toContain("vuetable-fixed-left");
    expect(wrapper.find("tbody td").classes()).not.toContain("vuetable-fixed-right");
  });

  it("falls back to updates and window resize without ResizeObserver or animation frames", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("ResizeObserver", undefined);
    vi.stubGlobal("requestAnimationFrame", undefined);
    let width = 21.625;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({ width }) as DOMRect);
    const wrapper = renderTable([{ name: "id", fixed: "left" }, { name: "name", fixed: "left" }]);
    await settle();
    expect(wrapper.findAll("tbody td")[1].attributes("style")).toContain("left: 21.625px");
    width = 48.125;
    window.dispatchEvent(new Event("resize"));
    await settle();
    expect(wrapper.findAll("tbody td")[1].attributes("style")).toContain("left: 48.125px");
    width = 62.375;
    await wrapper.setProps({ data: [{ id: 2, name: "Changed" }] });
    await settle();
    expect(wrapper.findAll("tbody td")[1].attributes("style")).toContain("left: 62.375px");
  });

  it("observes shared geometry and only one measurable leaf per pinned column, not every row", async () => {
    vi.useFakeTimers();
    const observe = vi.fn();
    const unobserve = vi.fn();
    vi.stubGlobal("ResizeObserver", class {
      observe = observe;

      unobserve = unobserve;

      disconnect () {}
    });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({ width: 40.25 }) as DOMRect);
    const wrapper = renderTable([{ name: "id", fixed: "left" }, { name: "name", fixed: "left" }, { name: "other" }], {
      data: Array.from({ length: 20 }, (_, index) => ({ id: index, name: "Row", other: "Other" }))
    });
    await settle();
    const leaves = observe.mock.calls.map(([element]) => element as HTMLElement).filter(element => element.matches("th, td"));
    expect(leaves).toHaveLength(2);
    expect(leaves.every(cell => cell.parentElement === wrapper.find("tbody tr").element)).toBe(true);
    expect(observe).toHaveBeenCalledTimes(5);
    await wrapper.setProps({ fields: ["id", "name", "other"] });
    await settle();
    expect(unobserve).toHaveBeenCalledTimes(5);
  });

  it("FIX001 pins the header gutter above scrolled cells only when right columns are pinned", async () => {
    vi.useFakeTimers();
    const wrapper = renderTable([{ name: "id", fixed: "right", group: "G" }], { tableHeight: "100px", groupBy: "group" });
    await settle();
    const instance = wrapper.vm as any;
    instance.scrollVisible = true;
    instance.scrollBarWidth = "17px";
    await settle();
    const gutters = wrapper.findAll(".vuetable-th-gutter");
    expect(gutters).toHaveLength(2);
    for (const gutter of gutters) {
      expect(gutter.attributes("style")).toContain("position: sticky");
      expect(gutter.attributes("style")).toContain("right: 0px");
      expect(gutter.attributes("style")).toContain("width: 17px");
      expect(gutter.classes()).toContain("vuetable-fixed-header");
    }
    await wrapper.setProps({ fields: [{ name: "id", fixed: "left", group: "G" }] });
    await settle();
    for (const gutter of wrapper.findAll(".vuetable-th-gutter")) {
      expect(gutter.attributes("style")).not.toContain("sticky");
      expect(gutter.classes()).not.toContain("vuetable-fixed-header");
    }
  });

  it("FIX002 bounds measurement queries to pinned leaves instead of scanning a large grid", async () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({ width: 40.25 }) as DOMRect);
    const fields = Array.from({ length: 12 }, (_, index) => ({ name: `field${index}`, fixed: index < 2 ? "left" : index > 9 ? "right" : undefined }));
    const wrapper = renderTable(fields, { data: Array.from({ length: 200 }, (_, index) => ({ id: index })) });
    const scan = vi.spyOn(wrapper.element, "querySelectorAll");
    const lookup = vi.spyOn(wrapper.element, "querySelector");
    await settle();
    const bulkLeafQueries = scan.mock.calls.filter(([selector]) => selector.includes("data-vuetable-column"));
    const leafQueries = lookup.mock.calls.filter(([selector]) => selector.includes("data-vuetable-column"));
    expect(bulkLeafQueries).toHaveLength(0);
    expect(leafQueries.length).toBeGreaterThan(0);
    expect(leafQueries.length).toBeLessThanOrEqual(8);
    expect(wrapper.findAll("tbody [data-vuetable-column]")).toHaveLength(800);
    expect(wrapper.findAll("thead [data-vuetable-column]")).toHaveLength(4);
  });

  it.each([false, true])("FIX003 avoids field array searches for repeated leaf helpers (pinned=%s)", async pinned => {
    vi.useFakeTimers();
    const wrapper = renderTable([{ name: "id", fixed: pinned ? "left" : undefined }, { name: "name" }]);
    await settle();
    const instance = wrapper.vm as any;
    const search = vi.spyOn(instance.tableFields, "indexOf");
    const { getCellProps } = instance.tableContext.tableLayout;
    for (let count = 0; count < 100; count++) {
      getCellProps(instance.tableFields[0]);
      getCellProps(instance.tableFields[1]);
    }
    expect(search.mock.calls.length).toBe(0);
  });

  it.each([null, "100px"])("FIX004 marks visual fragment boundaries only at semantic group edges (height=%s)", async tableHeight => {
    vi.useFakeTimers();
    const wrapper = renderTable([
      { name: "id", fixed: "left", group: "G" }, { name: "name", group: "G" },
      { name: "total", fixed: "right", group: "G" }, { name: "other", group: "Other" }
    ], { groupBy: "group", tableHeight, fixedMode: "in-place" });
    await settle();
    const layout = (wrapper.vm as any).tableContext.tableLayout;
    expect(layout.groups.map((group: any) => group.colspan)).toEqual([3, 1]);
    expect(layout.headerGroups.map((group: any) => [group.isGroupStart, group.isGroupEnd])).toEqual([[true, false], [false, false], [false, true], [true, true]]);
    expect(wrapper.findAll(".vuetable-header-groups th").map(cell => [cell.classes().includes("vuetable-group-start"), cell.classes().includes("vuetable-group-end")])).toEqual([[true, false], [false, false], [false, true], [true, true]]);
  });

  it("T4FIXED001 measures body-boundary in-place edits without ResizeObserver", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("ResizeObserver", undefined);
    let width = 25;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({ width }) as DOMRect);
    const data = reactive([{ id: "short", other: "other" }]);
    const wrapper = renderTable([{ name: "id", fixed: "left" }, { name: "other", fixed: "left" }], { data });
    await settle();
    expect((wrapper.findAll("tbody td")[1].element as HTMLElement).style.left).toBe("25px");
    width = 75;
    data[0].id = "much longer content";
    await settle();
    expect(wrapper.find("tbody td").text()).toBe("much longer content");
    expect((wrapper.findAll("tbody td")[1].element as HTMLElement).style.left).toBe("75px");
  });

  it("T4FIXED002 excludes nested Vuetable geometry and observed containers", async () => {
    vi.useFakeTimers();
    const observations: Element[][] = [];
    vi.stubGlobal("ResizeObserver", class {
      targets: Element[] = [];

      constructor () { observations.push(this.targets); }

      observe (target: Element) { this.targets.push(target); }

      unobserve () {}

      disconnect () {}
    });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const nested = this.closest("table")?.classList.contains("nested-geometry");
      const index = Number(this.getAttribute("data-vuetable-column"));
      return { width: nested ? [11, 12, 13][index] : [100, 200, 300][index] } as DOMRect;
    });
    const fields = [{ name: "id", fixed: "left" }, { name: "other", fixed: "left" }, { name: "third", fixed: "left" }];
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, loadOnStart: false, fields, data: [{ id: 1, other: 2, third: 3 }] },
      slots: { id: () => h(Vuetable, { apiMode: false, loadOnStart: false, fields, css: { tableClass: "nested-geometry" }, data: [{ id: 1, other: 2, third: 3 }] }) }
    });
    wrappers.push(wrapper);
    await settle();
    const body = wrapper.element.querySelector(":scope > .vuetable-body-wrapper")!;
    const table = body.querySelector(":scope > table")!;
    const cells = Array.from(table.querySelector(":scope > tbody > tr")!.children) as HTMLElement[];
    expect(cells[2].style.left).toBe("300px");
    expect(new Set(observations[observations.length - 1])).toEqual(new Set([wrapper.element, body, table, ...cells]));
  });

  it("uses body-authoritative fractional header col widths without declared widths", async () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const index = (this as HTMLTableCellElement).cellIndex;
      return { width: this.tagName === "TD" ? [80.25, 140.5, 60.125][index] : [120, 100, 60][index] } as DOMRect;
    });
    const wrapper = renderTable([{ name: "id", fixed: "left" }, { name: "name" }, { name: "total", fixed: "right" }], { tableHeight: "100px" });
    await settle();
    expect(wrapper.findAll(".vuetable-head-wrapper col").map(column => (column.element as HTMLElement).style.width)).toEqual(["80.25px", "140.5px", "60.125px"]);
    expect(wrapper.findAll(".vuetable-body-wrapper col").map(column => (column.element as HTMLElement).style.width)).toEqual(["", "", ""]);
  });

  it("measures the nonzero body scrollbar track excluding borders instead of configured width", async () => {
    vi.useFakeTimers();
    const wrapper = renderTable([{ name: "id", fixed: "right" }], { tableHeight: "100px" });
    await settle();
    const body = wrapper.find(".vuetable-body-wrapper").element as HTMLElement;
    Object.defineProperties(body, { offsetWidth: { configurable: true, value: 204 }, clientWidth: { configurable: true, value: 185 } });
    body.style.borderLeft = "2px solid black";
    body.style.borderRight = "2px solid black";
    const instance = wrapper.vm as any;
    instance.scrollVisible = true;
    instance.scrollBarWidth = "17px";
    window.dispatchEvent(new Event("resize"));
    await settle();
    expect((wrapper.find(".vuetable-head-wrapper col.vuetable-col-gutter").element as HTMLElement).style.width).toBe("15px");
    expect((wrapper.find(".vuetable-th-gutter").element as HTMLElement).style.width).toBe("15px");
    expect(instance.tableContext.tableLayout.getCellProps(instance.tableFields[0], "header").style.right).toBe("15px");
  });

  it("uses the actual fractional rendered gutter width for right-header offsets", async () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return { width: this.classList.contains("vuetable-th-gutter") ? 19.5 : 40.25 } as DOMRect;
    });
    const wrapper = renderTable([{ name: "id", fixed: "right" }], { tableHeight: "100px" });
    await settle();
    const instance = wrapper.vm as any;
    instance.scrollVisible = true;
    instance.scrollBarWidth = "17px";
    await settle();
    expect(instance.tableContext.tableLayout.getCellProps(instance.tableFields[0], "header").style.right).toBe("19.5px");
  });

  it("partitions all fields stably by default without mutating caller metadata and groups actual visible order", async () => {
    vi.useFakeTimers();
    const fields = Object.freeze([
      { name: "middle", group: "G" }, { name: "right", fixed: "right", group: "G" },
      { name: "left", fixed: "left", group: "G" }, { name: "other", group: "Other" },
      { name: "hidden", fixed: "left", visible: false, group: "G" }
    ].map(field => Object.freeze(field)));
    const before = JSON.stringify(fields);
    const wrapper = renderTable(fields as any, { groupBy: "group", data: [{ id: 1, middle: "middle", right: "right", left: "left", other: "other" }] });
    await settle();
    const instance = wrapper.vm as any;
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(["left", "hidden", "middle", "other", "right"]);
    expect(instance.tableFields.map((field: any) => field.$_index)).toEqual([2, 4, 0, 3, 1]);
    expect(wrapper.findAll("tbody td").map(cell => cell.text())).toEqual(["left", "middle", "other", "right"]);
    expect(wrapper.findAll("col").map(column => column.classes().find(name => /^(left|middle|other|right)-\d$/.test(name)))).toEqual(["left-2", "middle-0", "other-3", "right-1"]);
    const layout = instance.tableContext.tableLayout;
    expect(layout.fields).toBe(instance.tableFields);
    expect(layout.groups.map((group: any) => [group.value, group.colspan])).toEqual([["G", 2], ["Other", 1], ["G", 1]]);
    expect(JSON.stringify(fields)).toBe(before);
    expect(fields.map(field => field.name)).toEqual(["middle", "right", "left", "other", "hidden"]);
  });

  it.each([null, "100px"])("toggles display order without remounting object-field cells or losing sticky styles (height=%s)", async tableHeight => {
    vi.useFakeTimers();
    const fields = [{ name: "middle" }, { name: "right", fixed: "right" }, { name: "left", fixed: "left" }, { name: "leftTwo", fixed: "left" }];
    const wrapper = renderTable(fields, { tableHeight, data: [{ id: 1, middle: "middle", right: "right", left: "left", leftTwo: "leftTwo" }] });
    await settle();
    const instance = wrapper.vm as any;
    const identities = new Map(wrapper.findAll("tbody td").map(cell => [cell.text(), cell.element]));
    const metadata = new Map(instance.tableFields.map((field: any) => [field.name, field]));
    for (const fixedMode of ["in-place", "edges", "in-place", "edges"]) {
      await wrapper.setProps({ fixedMode });
      await settle();
      const expected = fixedMode === "edges" ? ["left", "leftTwo", "middle", "right"] : ["middle", "right", "left", "leftTwo"];
      expect(instance.tableFields.map((field: any) => field.name)).toEqual(expected);
      const cells = wrapper.findAll("tbody td");
      expect(cells.map(cell => cell.text())).toEqual(expected);
      cells.forEach(cell => expect(cell.element).toBe(identities.get(cell.text())));
      instance.tableFields.forEach((field: any) => expect(field).toBe(metadata.get(field.name)));
      expect(wrapper.findAll("thead th").map(cell => cell.attributes("id"))).toEqual(expected.map(name => `_${name}`));
      expect(cells.find(cell => cell.text() === "right")!.classes()).toContain("vuetable-fixed-right");
      expect(cells.find(cell => cell.text() === "left")!.classes()).toContain("vuetable-fixed-left");
      expect(vi.getTimerCount()).toBe(0);
    }
    expect(fields.map(field => field.name)).toEqual(["middle", "right", "left", "leftTwo"]);
  });

  it("repartitions reactive side changes and restores hidden columns in their stable section", async () => {
    vi.useFakeTimers();
    const fields = [{ name: "middle" }, { name: "right", fixed: "right" }, { name: "left", fixed: "left" }, { name: "hidden", fixed: "left", visible: false }];
    const wrapper = renderTable(fields, { data: [{ id: 1, middle: "middle", right: "right", left: "left", hidden: "hidden" }] });
    await settle();
    const instance = wrapper.vm as any;
    const right = instance.tableFields.find((field: any) => field.name === "right");
    const hidden = instance.tableFields.find((field: any) => field.name === "hidden");
    right.fixed = "left";
    await settle();
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(["left", "hidden", "right", "middle"]);
    instance.showField(hidden.$_index);
    await settle();
    expect(wrapper.findAll("tbody td").map(cell => cell.text())).toEqual(["left", "hidden", "right", "middle"]);
    instance.hideField(right.$_index);
    await settle();
    right.fixed = "right";
    await settle();
    instance.showField(right.$_index);
    await settle();
    expect(wrapper.findAll("tbody td").map(cell => cell.text())).toEqual(["left", "hidden", "middle", "right"]);
    expect(fields[1].fixed).toBe("right");
    expect(fields[3].visible).toBe(false);
    await wrapper.setProps({ fixedMode: "in-place" });
    await settle();
    expect(wrapper.findAll("tbody td").map(cell => cell.text())).toEqual(["middle", "right", "left", "hidden"]);
  });

  it("preserves declarative keys and stateful cell/header instances through order and side changes", async () => {
    vi.useFakeTimers();
    let identity = 0;
    const Stateful = defineComponent({
      props: { label: String },
      setup (props) {
        const instance = ++identity;
        return () => h("span", { class: "stateful", "data-instance": instance }, props.label);
      }
    });
    const state = reactive({ mode: "edges", side: "left", reverse: false });
    const names = ["middle", "right", "left"];
    const declarations = vi.fn(() => (state.reverse ? [...names].reverse() : names).map(name => h(VuetableColumn, {
      key: name, field: name, fixed: name === "left" ? state.side : name === "right" ? "right" : undefined
    }, {
      default: () => h(Stateful, { label: name }),
      header: () => h(Stateful, { label: `head-${name}` })
    })));
    const wrapper = mount(defineComponent({ render: () => h(Vuetable, { apiMode: false, loadOnStart: false, fixedMode: state.mode, data: [{ id: 1 }] }, { default: declarations }) }));
    wrappers.push(wrapper);
    await settle();
    const instance = wrapper.findComponent(Vuetable).vm as any;
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(["left", "middle", "right"]);
    const identities = new Map(wrapper.findAll(".stateful").map(cell => [cell.text(), cell.attributes("data-instance")]));
    for (const mode of ["in-place", "edges"]) {
      state.mode = mode;
      await settle();
      expect(instance.tableFields.map((field: any) => field.name)).toEqual(mode === "edges" ? ["left", "middle", "right"] : names);
    }
    state.side = "right";
    await settle();
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(["middle", "left", "right"]);
    state.reverse = true;
    await settle();
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(["middle", "left", "right"]);
    expect(instance.tableFields.map((field: any) => field.$_columnKey)).toEqual(["middle", "left", "right"]);
    wrapper.findAll(".stateful").forEach(cell => expect(cell.attributes("data-instance")).toBe(identities.get(cell.text())));
    expect(identity).toBe(6);
    expect(declarations.mock.calls.length).toBeLessThan(20);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("reserves explicit per-side ranks, fills free slots by activation and puts right rank one nearest its edge", async () => {
    vi.useFakeTimers();
    const fields = Object.freeze([
      { name: "middle" }, { name: "leftThree", fixed: "left", fixedOrder: 3 }, { name: "leftOne", fixed: "left", fixedOrder: 1 }, { name: "leftAuto", fixed: "left" },
      { name: "rightThree", fixed: "right", fixedOrder: 3 }, { name: "rightOne", fixed: "right", fixedOrder: 1 }, { name: "rightAuto", fixed: "right" }
    ].map(field => Object.freeze(field)));
    const before = JSON.stringify(fields);
    const wrapper = renderTable(fields as any);
    await settle();
    const instance = wrapper.vm as any;
    expect(instance.$props.fixedMode).toBe("edges");
    expect("reorderFixedColumns" in (Vuetable as any).props).toBe(false);
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(["leftOne", "leftAuto", "leftThree", "middle", "rightThree", "rightAuto", "rightOne"]);
    expect(JSON.stringify(fields)).toBe(before);
    expect(instance.tableFields.find((field: any) => field.name === "leftAuto").fixedOrder).toBeUndefined();
    await wrapper.setProps({ fixedMode: "in-place" });
    await settle();
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(fields.map(field => field.name));
    expect(wrapper.findAll(".vuetable-fixed-column").length).toBeGreaterThan(0);
  });

  it("keeps automatic activation order across live pins, source reorder and same-name replacements", async () => {
    vi.useFakeTimers();
    const fields = reactive<any[]>([{ name: "middle" }, { name: "a" }, { name: "b" }, { name: "c" }]);
    const wrapper = renderTable(fields);
    await settle();
    const instance = wrapper.vm as any;
    const names = () => instance.tableFields.map((field: any) => field.name);
    for (const index of [2, 1, 3]) {
      fields[index].fixed = "left";
      await settle();
    }
    expect(names()).toEqual(["b", "a", "c", "middle"]);
    const replacement = [...fields].reverse().map(field => ({ ...field }));
    await wrapper.setProps({ fields: replacement });
    await settle();
    expect(names()).toEqual(["b", "a", "c", "middle"]);
    await wrapper.setProps({ fields: replacement.map(field => ({ ...field, title: "Changed title" })) });
    await settle();
    expect(names()).toEqual(["b", "a", "c", "middle"]);
    await wrapper.setProps({ fixedMode: "in-place" });
    await settle();
    expect(names()).toEqual(["c", "b", "a", "middle"]);
  });

  it("keeps hidden activations, appends re-pins and starts new activation on a changed side", async () => {
    vi.useFakeTimers();
    const wrapper = renderTable([{ name: "a", fixed: "left" }, { name: "b", fixed: "left" }, { name: "c", fixed: "right" }]);
    await settle();
    const instance = wrapper.vm as any;
    const find = (name: string) => instance.tableFields.find((field: any) => field.name === name);
    find("a").visible = false;
    await settle();
    find("a").visible = true;
    await settle();
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(["a", "b", "c"]);
    find("a").fixed = undefined;
    await settle();
    find("a").fixed = "left";
    await settle();
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(["b", "a", "c"]);
    find("b").fixed = "right";
    await settle();
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(["a", "b", "c"]);
    expect(instance.tableFields.filter((field: any) => field.fixed === "right").map((field: any) => field.name)).toEqual(["b", "c"]);
  });

  it("uses deterministic activation ties for duplicate explicit ranks and updates numeric declaration ranks", async () => {
    vi.useFakeTimers();
    const state = reactive({ firstOrder: 1, reverse: false });
    const columns = ["leftA", "leftB", "leftAuto", "rightA", "rightB", "rightAuto"];
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, loadOnStart: false, data: [{ id: 1 }] },
      slots: { default: () => (state.reverse ? [...columns].reverse() : columns).map(name => h(VuetableColumn, {
        key: name, field: name, fixed: name.startsWith("left") ? "left" : "right",
        "fixed-order": name.endsWith("Auto") ? undefined : name === "leftA" ? state.firstOrder : 1
      })) }
    });
    wrappers.push(wrapper);
    await settle();
    const instance = wrapper.vm as any;
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(["leftA", "leftB", "leftAuto", "rightAuto", "rightB", "rightA"]);
    state.reverse = true;
    await settle();
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(["leftA", "leftB", "leftAuto", "rightAuto", "rightB", "rightA"]);
    state.firstOrder = 3;
    await settle();
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(["leftB", "leftAuto", "leftA", "rightAuto", "rightB", "rightA"]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([0, -1, 1.5, NaN, Infinity, "2", null])("warns once and treats invalid fixedOrder %s as automatic", async fixedOrder => {
    vi.useFakeTimers();
    const warning = vi.spyOn(console, "error").mockImplementation(() => {});
    const wrapper = renderTable([{ name: "invalid", fixed: "left", fixedOrder }, { name: "one", fixed: "left", fixedOrder: 1 }]);
    await settle();
    const instance = wrapper.vm as any;
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(["one", "invalid"]);
    expect(warning.mock.calls.length).toBe(1);
    expect(String(warning.mock.calls[0][0])).toContain("fixedOrder");
    for (let count = 0; count < 3; count++) {
      wrapper.vm.$forceUpdate();
      await settle();
    }
    expect(warning.mock.calls.length).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("orders sparse very large explicit ranks with work bounded by the column count", async () => {
    vi.useFakeTimers();
    const wrapper = renderTable([
      { name: "leftFar", fixed: "left", fixedOrder: 1e12 }, { name: "leftAuto", fixed: "left" }, { name: "leftOne", fixed: "left", fixedOrder: 1 },
      { name: "rightFar", fixed: "right", fixedOrder: 1e12 }, { name: "rightAuto", fixed: "right" }, { name: "rightOne", fixed: "right", fixedOrder: 1 }
    ]);
    await settle();
    expect((wrapper.vm as any).tableFields.map((field: any) => field.name)).toEqual(["leftOne", "leftAuto", "leftFar", "rightFar", "rightAuto", "rightOne"]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("retains stateful object-field cells and activation flow through same-key replacements and source reorder", async () => {
    vi.useFakeTimers();
    let identity = 0;
    const Stateful = defineComponent({ props: { label: String }, setup (props) {
      const instance = ++identity;
      return () => h("span", { class: "object-stateful", "data-instance": instance }, props.label);
    } });
    const fields = [{ name: "a", fixed: "left" }, { name: "b", fixed: "left" }, { name: "middle" }];
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, loadOnStart: false, fields, data: [{ id: 1 }] },
      slots: Object.fromEntries(fields.map(field => [field.name, () => h(Stateful, { label: field.name })]))
    });
    wrappers.push(wrapper);
    await settle();
    const identities = new Map(wrapper.findAll(".object-stateful").map(cell => [cell.text(), cell.attributes("data-instance")]));
    await wrapper.setProps({ fields: [...fields].reverse().map(field => ({ ...field })) });
    await settle();
    const instance = wrapper.vm as any;
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(["a", "b", "middle"]);
    wrapper.findAll(".object-stateful").forEach(cell => expect(cell.attributes("data-instance")).toBe(identities.get(cell.text())));
    await wrapper.setProps({ fixedMode: "in-place" });
    await settle();
    expect(wrapper.findAll(".object-stateful").map(cell => cell.text())).toEqual(["middle", "b", "a"]);
    wrapper.findAll(".object-stateful").forEach(cell => expect(cell.attributes("data-instance")).toBe(identities.get(cell.text())));
    expect(identity).toBe(3);
  });

  it.each(["reverse", "sort", "splice"])("T4-ORDER-003 preserves stateful cells and activation after public tableFields %s", async mutation => {
    vi.useFakeTimers();
    let identity = 0;
    const Stateful = defineComponent({ props: { label: String }, setup (props) {
      const instance = ++identity;
      return () => h("span", { class: "mutation-stateful", "data-instance": instance }, props.label);
    } });
    const fields = ["a", "b", "c"].map(name => ({ name, fixed: "left" }));
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, loadOnStart: false, fixedMode: "in-place", fields, data: [{ id: 1 }] },
      slots: Object.fromEntries(fields.map(field => [field.name, () => h(Stateful, { label: field.name })]))
    });
    wrappers.push(wrapper);
    await settle();
    const instance = wrapper.vm as any;
    const identities = new Map(wrapper.findAll(".mutation-stateful").map(cell => [cell.text(), cell.attributes("data-instance")]));
    if (mutation === "reverse") instance.tableFields.reverse();
    else if (mutation === "sort") instance.tableFields.sort((first: any, second: any) => second.name.localeCompare(first.name));
    else instance.tableFields.splice(0, 3, ...[...instance.tableFields].reverse());
    await settle();
    expect(wrapper.findAll(".mutation-stateful").map(cell => cell.text())).toEqual(["c", "b", "a"]);
    wrapper.findAll(".mutation-stateful").forEach(cell => expect(cell.attributes("data-instance")).toBe(identities.get(cell.text())));
    expect(identity).toBe(3);
    await wrapper.setProps({ fixedMode: "edges" });
    await settle();
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(["a", "b", "c"]);
    wrapper.findAll(".mutation-stateful").forEach(cell => expect(cell.attributes("data-instance")).toBe(identities.get(cell.text())));
    expect(identity).toBe(3);
    const first = instance.tableFields.find((field: any) => field.name === "a");
    first.fixed = undefined;
    first.fixed = "left";
    await settle();
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(["b", "c", "a"]);
    const second = instance.tableFields.find((field: any) => field.name === "b");
    second.fixed = "right";
    second.fixed = "left";
    await settle();
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(["c", "a", "b"]);
    wrapper.findAll(".mutation-stateful").forEach(cell => expect(cell.attributes("data-instance")).toBe(identities.get(cell.text())));
    expect(identity).toBe(3);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(["edges", "in-place"])("OPUS-ORDER-001 keeps source indices for visibility methods in %s mode", async fixedMode => {
    vi.useFakeTimers();
    const fields = [{ name: "middle" }, { name: "right", fixed: "right" }, { name: "left", fixed: "left" }];
    const wrapper = renderTable(fields, { fixedMode, data: [{ id: 1, middle: "middle", right: "right", left: "left" }] });
    await settle();
    const instance = wrapper.vm as any;
    const field = (name: string) => instance.tableFields.find((column: any) => column.name === name);
    const visible = () => wrapper.findAll("tbody td").map(cell => cell.text());
    instance.hideField(0);
    await settle();
    expect(field("middle").visible).toBe(false);
    expect(field("left").visible).toBe(true);
    expect(visible()).toEqual(fixedMode === "edges" ? ["left", "right"] : ["right", "left"]);
    instance.showField(0);
    await settle();
    expect(field("middle").visible).toBe(true);
    instance.toggleField(1);
    await settle();
    expect(field("right").visible).toBe(false);
    expect(field("left").visible).toBe(true);
    instance.toggleField(1);
    instance.hideField(2);
    await settle();
    expect(visible()).toEqual(["middle", "right"]);
    instance.showField(2);
    await settle();
    expect(visible()).toEqual(fixedMode === "edges" ? ["left", "middle", "right"] : ["middle", "right", "left"]);
    expect(fields.every(column => !("visible" in column))).toBe(true);
  });

  it.each(["edges", "in-place"])("OPUS-ORDER-002 preserves public tableFields push and splice without pins in %s mode", async fixedMode => {
    vi.useFakeTimers();
    const wrapper = renderTable(["id"], { fixedMode, data: [{ id: 1, extra: "extra" }] });
    await settle();
    const instance = wrapper.vm as any;
    const fields = instance.tableFields;
    fields.push(instance.newField("extra", 1));
    await settle();
    expect(instance.tableFields).toBe(fields);
    expect(instance.tableContext.tableLayout.visibleFields.map((field: any) => field.name)).toEqual(["id", "extra"]);
    expect(wrapper.findAll("tbody td").map(cell => cell.text())).toEqual(["1", "extra"]);
    fields.splice(0, 1);
    await settle();
    expect(instance.tableFields).toBe(fields);
    expect(wrapper.findAll("tbody td").map(cell => cell.text())).toEqual(["extra"]);
    expect(wrapper.findAll("thead th").map(cell => cell.attributes("id"))).toEqual(["_extra"]);
    expect(wrapper.findAll("col")).toHaveLength(1);
  });

  it.each(["edges", "in-place"])("OPUS-ORDER-002 keeps public tableFields assignment writable without pins in %s mode", async fixedMode => {
    vi.useFakeTimers();
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    const wrapper = renderTable(["id"], { fixedMode, data: [{ id: 1, extra: "extra" }] });
    await settle();
    const instance = wrapper.vm as any;
    instance.tableFields = [instance.newField("extra", 0)];
    await settle();
    expect(instance.tableFields.map((field: any) => field.name)).toEqual(["extra"]);
    expect(wrapper.find("tbody td").text()).toBe("extra");
    expect(instance.tableContext.tableFields).toBe(instance.tableFields);
    expect(instance.tableContext.tableLayout.fields).toBe(instance.tableFields);
    expect(warning.mock.calls.length).toBe(0);
  });
});
