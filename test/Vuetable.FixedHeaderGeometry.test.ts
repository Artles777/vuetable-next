import { mount } from "@vue/test-utils";
import { h, nextTick, reactive } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";

const wrappers: ReturnType<typeof mount>[] = [];

async function settle () {
  await nextTick();
  await vi.runAllTimersAsync();
  await nextTick();
}

function renderTable (extra: Record<string, any> = {}, slots: Record<string, any> = {}) {
  const wrapper = mount(Vuetable, {
    props: {
      apiMode: false, loadOnStart: false, tableHeight: "100px",
      fields: [{ name: "id", group: "G" }, { name: "name", group: "G" }, { name: "total", group: "Other" }],
      data: [{ id: 1, name: "Name", total: 3 }], ...extra
    },
    slots
  });
  wrappers.push(wrapper);
  return wrapper;
}

function headerWidths (wrapper: ReturnType<typeof mount>) {
  return wrapper.findAll(".vuetable-head-wrapper col:not(.vuetable-col-gutter)").map(column => (column.element as HTMLElement).style.width);
}

function mockGeometry () {
  let widths = [80.25, 140.5, 60.125];
  const measure = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this.matches("table")) return { width: 288.875 } as DOMRect;
    const index = (this as HTMLTableCellElement).cellIndex;
    return { width: this.closest("tbody") ? widths[index] : 200 } as DOMRect;
  });
  return { measure, resize: (next: number[]) => { widths = next; } };
}

afterEach(() => {
  wrappers.splice(0).forEach(wrapper => wrapper.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("fixed header geometry without pinned columns", () => {
  it("sizes every grouped header column from the visible body cells", async () => {
    vi.useFakeTimers();
    mockGeometry();
    const wrapper = renderTable({ groupBy: "group" });
    await settle();
    expect(headerWidths(wrapper)).toEqual(["80.25px", "140.5px", "60.125px"]);
    expect(wrapper.findAll(".vuetable-body-wrapper col").map(column => (column.element as HTMLElement).style.width)).toEqual(["", "", ""]);
    expect(wrapper.findAll(".vuetable-header-groups th").map(cell => cell.attributes("colspan"))).toEqual(["2", "1"]);
    expect(wrapper.findAll(".vuetable-fixed-column")).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([15, 0])("uses the body scrollbar track (%spx), excluding wrapper borders", async gutter => {
    vi.useFakeTimers();
    mockGeometry();
    const wrapper = renderTable({ groupBy: "group" });
    const body = wrapper.find(".vuetable-body-wrapper").element as HTMLElement;
    Object.defineProperties(body, {
      offsetWidth: { configurable: true, value: 304 },
      clientWidth: { configurable: true, value: 300 - gutter },
      clientHeight: { configurable: true, value: 100 },
      scrollHeight: { configurable: true, value: 300 }
    });
    body.style.border = "2px solid black";
    (wrapper.vm as any).scrollBarWidth = "17px";
    await settle();
    expect((wrapper.find(".vuetable-col-gutter").element as HTMLElement).style.width).toBe(`${gutter}px`);
    for (const cell of wrapper.findAll(".vuetable-th-gutter")) expect((cell.element as HTMLElement).style.width).toBe(`${gutter}px`);
    expect((wrapper.vm as any).tableContext.tableLayout.scrollBarWidth).toBe(`${gutter}px`);
  });

  it("gives natural unstyled headers an explicit body-authoritative table width including the extra gutter spacing", async () => {
    vi.useFakeTimers();
    mockGeometry();
    const wrapper = renderTable({ unstyled: true });
    const body = wrapper.find(".vuetable-body-wrapper").element as HTMLElement;
    Object.defineProperties(body, {
      offsetWidth: { configurable: true, value: 500 }, clientWidth: { configurable: true, value: 485 },
      clientHeight: { configurable: true, value: 100 }, scrollHeight: { configurable: true, value: 300 }
    });
    const bodyTable = wrapper.find(".vuetable-body-wrapper table").element as HTMLElement;
    bodyTable.style.borderCollapse = "separate";
    bodyTable.style.borderSpacing = "2px";
    await settle();
    const header = wrapper.find(".vuetable-head-wrapper table").element as HTMLElement;
    expect(header.style.width).toBe("305.875px");
    expect(header.style.boxSizing).toBe("border-box");
    expect(headerWidths(wrapper)).toEqual(["80.25px", "140.5px", "60.125px"]);
    expect(bodyTable.style.width).toBe("");
  });

  it("keeps gutter padding and side borders at zero against application important cell styles", async () => {
    vi.useFakeTimers();
    const wrapper = renderTable();
    await settle();
    (wrapper.vm as any).scrollVisible = true;
    await settle();
    const gutter = wrapper.find(".vuetable-th-gutter").element as HTMLElement;
    expect(gutter.style.getPropertyValue("padding")).toBe("0px");
    expect(gutter.style.getPropertyPriority("padding")).toBe("important");
    expect(gutter.style.getPropertyValue("border-left-width")).toBe("0px");
    expect(gutter.style.getPropertyPriority("border-left-width")).toBe("important");
    expect(gutter.style.getPropertyValue("border-right-width")).toBe("0px");
  });

  it("does not treat an empty-result cell as a single data column", async () => {
    vi.useFakeTimers();
    mockGeometry();
    const wrapper = renderTable({ fields: ["id"] });
    await settle();
    expect(headerWidths(wrapper)).toEqual(["80.25px"]);
    await wrapper.setProps({ data: [] });
    await settle();
    expect(headerWidths(wrapper)).toEqual([""]);
    expect((wrapper.find(".vuetable-head-wrapper table").element as HTMLElement).style.width).toBe("");
  });

  it("updates hidden, reordered, resized and empty-to-data columns without observing or scrolling layout", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("ResizeObserver", undefined);
    const geometry = mockGeometry();
    const wrapper = renderTable();
    await settle();
    (wrapper.vm as any).hideField(1);
    await settle();
    expect(headerWidths(wrapper)).toEqual(["80.25px", "140.5px"]);
    await wrapper.setProps({ fields: [{ name: "total" }, { name: "id" }] });
    geometry.resize([90.125, 70.75]);
    await settle();
    expect(headerWidths(wrapper)).toEqual(["90.125px", "70.75px"]);
    const before = geometry.measure.mock.calls.length;
    await wrapper.find(".vuetable-body-wrapper").trigger("scroll");
    expect(geometry.measure).toHaveBeenCalledTimes(before);
    geometry.resize([110.5, 80.25]);
    window.dispatchEvent(new Event("resize"));
    await settle();
    expect(headerWidths(wrapper)).toEqual(["110.5px", "80.25px"]);
    await wrapper.setProps({ data: [] });
    await settle();
    expect(headerWidths(wrapper)).toEqual(["", ""]);
    await wrapper.setProps({ data: [{ total: 4, id: 2 }] });
    await settle();
    expect(headerWidths(wrapper)).toEqual(["110.5px", "80.25px"]);
    await wrapper.setProps({ tableHeight: null });
    await settle();
    expect(wrapper.find(".vuetable-head-wrapper").exists()).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("remeasures in-place body edits through the existing render boundary without ResizeObserver", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("ResizeObserver", undefined);
    const data = reactive([{ id: 1, name: "Name", total: 3 }]);
    const geometry = mockGeometry();
    const wrapper = renderTable({ data });
    await settle();
    geometry.resize([100.5, 120.25, 80.75]);
    data[0].name = "Changed body content";
    await settle();
    expect(headerWidths(wrapper)).toEqual(["100.5px", "120.25px", "80.75px"]);
  });

  it("shares measured columns with custom grouped headers, subheaders and footer without inspecting their text widths", async () => {
    vi.useFakeTimers();
    mockGeometry();
    const wrapper = renderTable({ groupBy: "group" }, {
      tableHeader: (scope: any) => [
        h("tr", scope.groups.map((group: any) => h("th", { colspan: group.colspan }, "Wide custom heading"))),
        h("tr", scope.visibleFields.map((field: any) => h("th", field.name)))
      ],
      afterHeader: (scope: any) => h("tr", [h("th", { colspan: scope.columnCount }, "Subheader")]),
      tableFooter: (scope: any) => h("tr", [h("td", { colspan: scope.columnCount }, "Footer")])
    });
    await settle();
    expect(headerWidths(wrapper)).toEqual(["80.25px", "140.5px", "60.125px"]);
    expect(wrapper.findAll(".vuetable-head-wrapper thead tr")).toHaveLength(3);
    expect(wrapper.find("tfoot td").attributes("colspan")).toBe("3");
  });

  it("keeps Campaign, Clicks, Leads and Revenue groups and totals on the body grid while hiding fields and scrolling vertically", async () => {
    vi.useFakeTimers();
    const geometry = mockGeometry();
    geometry.resize([250.5, 120.25, 100.125, 180.75]);
    const wrapper = renderTable({
      fields: [
        { name: "campaign", group: "Traffic" }, { name: "clicks", group: "Traffic" },
        { name: "leads", group: "Traffic" }, { name: "revenue", group: "Finance" }
      ],
      groupBy: "group",
      data: Array.from({ length: 20 }, (_, index) => ({ id: index, campaign: "Campaign", clicks: 4, leads: 2, revenue: 10 }))
    }, {
      tableFooter: (scope: any) => h("tr", scope.visibleFields.map((field: any) => h("td", { "data-total": field.name }, "Total")))
    });
    const body = wrapper.find(".vuetable-body-wrapper").element as HTMLElement;
    Object.defineProperties(body, {
      offsetWidth: { configurable: true, value: 700 }, clientWidth: { configurable: true, value: 666 },
      clientHeight: { configurable: true, value: 100 }, scrollHeight: { configurable: true, value: 800 }
    });
    await settle();
    expect(headerWidths(wrapper)).toEqual(["250.5px", "120.25px", "100.125px", "180.75px"]);
    expect(wrapper.findAll(".vuetable-header-groups th:not(.vuetable-th-gutter)").map(cell => cell.attributes("colspan"))).toEqual(["3", "1"]);
    expect(wrapper.findAll("tfoot td").map(cell => cell.attributes("data-total"))).toEqual(["campaign", "clicks", "leads", "revenue"]);
    expect((wrapper.find(".vuetable-col-gutter").element as HTMLElement).style.width).toBe("34px");
    const header = wrapper.find(".vuetable-head-wrapper").element as HTMLElement;
    body.scrollLeft = 42;
    body.dispatchEvent(new Event("scroll"));
    const before = geometry.measure.mock.calls.length;
    body.scrollTop = 90;
    body.dispatchEvent(new Event("scroll"));
    body.scrollTop = 150;
    body.dispatchEvent(new Event("scroll"));
    expect(header.scrollLeft).toBe(42);
    expect(geometry.measure).toHaveBeenCalledTimes(before);
    (wrapper.vm as any).hideField(2);
    geometry.resize([260.25, 140.125, 210.75]);
    await settle();
    expect(headerWidths(wrapper)).toEqual(["260.25px", "140.125px", "210.75px"]);
    expect(wrapper.findAll(".vuetable-header-groups th:not(.vuetable-th-gutter)").map(cell => cell.attributes("colspan"))).toEqual(["2", "1"]);
    expect(wrapper.findAll("tfoot td").map(cell => cell.attributes("data-total"))).toEqual(["campaign", "clicks", "revenue"]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("coalesces resize work, reaches stable geometry and cancels pending work on unmount", async () => {
    vi.useFakeTimers();
    let resized: ResizeObserverCallback = () => {};
    const disconnect = vi.fn();
    vi.stubGlobal("ResizeObserver", class {
      constructor (callback: ResizeObserverCallback) { resized = callback; }

      observe () {}

      unobserve () {}

      disconnect = disconnect;
    });
    const geometry = mockGeometry();
    const wrapper = renderTable();
    await settle();
    const before = geometry.measure.mock.calls.length;
    for (let count = 0; count < 10; count++) resized([], {} as ResizeObserver);
    window.dispatchEvent(new Event("resize"));
    await settle();
    expect(geometry.measure.mock.calls.length - before).toBe(4);
    expect(vi.getTimerCount()).toBe(0);
    resized([], {} as ResizeObserver);
    wrappers.splice(wrappers.indexOf(wrapper), 1);
    wrapper.unmount();
    const after = geometry.measure.mock.calls.length;
    resized([], {} as ResizeObserver);
    window.dispatchEvent(new Event("resize"));
    await settle();
    expect(geometry.measure).toHaveBeenCalledTimes(after);
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
