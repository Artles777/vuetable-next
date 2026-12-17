import { enableAutoUnmount, mount } from "@vue/test-utils";
import { defineComponent, h, markRaw, nextTick, reactive } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";

enableAutoUnmount(afterEach);

const detail = markRaw(defineComponent({
  props: { rowData: Object },
  render () { return h("span", { class: "detail-content" }, `Detail ${this.rowData!.id}`); }
}));
const rows = [{ id: 1, name: "Ada" }, { id: 2, name: "Lin" }, { id: 3, name: "Kay" }];

function setup (props: Record<string, any> = {}) {
  return mount(Vuetable, {
    props: { apiMode: false, fields: ["name"], data: rows, detailRowComponent: detail, ...props }
  });
}

const details = (wrapper: ReturnType<typeof setup>) => wrapper.findAll(".detail-content").map(element => element.text());

describe("detail row mode", () => {
  it("keeps the default multiple-open behavior", async () => {
    const wrapper = setup();
    expect(wrapper.props("detailRowMode")).toBe("multiple");
    wrapper.vm.showDetailRow(1);
    wrapper.vm.toggleDetailRow(2);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([1, 2]);
    expect(details(wrapper)).toEqual(["Detail 1", "Detail 2"]);
  });

  it("keeps at most one open detail through showDetailRow and toggleDetailRow", async () => {
    const wrapper = setup({ detailRowMode: "accordion" });
    const openRows = wrapper.vm.visibleDetailRows;
    wrapper.vm.showDetailRow(1);
    await nextTick();
    expect(details(wrapper)).toEqual(["Detail 1"]);
    wrapper.vm.toggleDetailRow(2);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([2]);
    expect(details(wrapper)).toEqual(["Detail 2"]);
    wrapper.vm.showDetailRow(2);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([2]);
    wrapper.vm.toggleDetailRow(2);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([]);
    expect(details(wrapper)).toEqual([]);
    expect(wrapper.vm.visibleDetailRows).toBe(openRows);
  });

  it("treats hideDetailRow for another record as a no-op", async () => {
    const wrapper = setup({ detailRowMode: "accordion" });
    wrapper.vm.showDetailRow(3);
    wrapper.vm.hideDetailRow(1);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([3]);
    wrapper.vm.hideDetailRow(3);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([]);
  });

  it("opens details from row clicks through the same accordion path", async () => {
    const wrapper = mount(defineComponent({
      setup () {
        return () => h(Vuetable as any, {
          apiMode: false, fields: ["name"], data: rows, detailRowComponent: detail, detailRowMode: "accordion", ref: "table",
          "onVuetable:row-clicked": ({ data }: any) => (wrapperTable() as any).toggleDetailRow(data.id)
        });
      }
    }));
    const wrapperTable = () => wrapper.findComponent(Vuetable).vm;
    const bodyRows = () => wrapper.findAll("tbody tr:not(.vuetable-detail-row)");
    await bodyRows()[0].trigger("click");
    await bodyRows()[1].trigger("click");
    expect(wrapperTable().visibleDetailRows).toEqual([2]);
    expect(wrapper.findAll(".detail-content").map(element => element.text())).toEqual(["Detail 2"]);
  });

  it("collapses to the last opened detail when switching from multiple to accordion", async () => {
    const wrapper = setup();
    wrapper.vm.showDetailRow(3);
    wrapper.vm.showDetailRow(1);
    await nextTick();
    await wrapper.setProps({ detailRowMode: "accordion" });
    expect(wrapper.vm.visibleDetailRows).toEqual([1]);
    expect(details(wrapper)).toEqual(["Detail 1"]);
    await wrapper.setProps({ detailRowMode: "multiple" });
    expect(wrapper.vm.visibleDetailRows).toEqual([1]);
    wrapper.vm.showDetailRow(2);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([1, 2]);
  });

  it("collapses direct pushes to visibleDetailRows in accordion mode", async () => {
    const wrapper = setup({ detailRowMode: "accordion" });
    wrapper.vm.visibleDetailRows.push(1, 2);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([2]);
  });

  it("follows record identity across data replacement without opening another record", async () => {
    const wrapper = setup({ detailRowMode: "accordion" });
    wrapper.vm.showDetailRow(2);
    await nextTick();
    await wrapper.setProps({ data: [{ id: 3, name: "Kay" }, { id: 2, name: "Lin" }] });
    expect(details(wrapper)).toEqual(["Detail 2"]);
    await wrapper.setProps({ data: [{ id: 4, name: "Max" }] });
    expect(wrapper.vm.visibleDetailRows).toEqual([]);
    expect(wrapper.vm.isVisibleDetailRow(2)).toBe(false);
    expect(details(wrapper)).toEqual([]);
    wrapper.vm.showDetailRow(4);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([4]);
  });

  it("removes stale details from multiple mode without collapsing valid records", async () => {
    const wrapper = setup();
    wrapper.vm.showDetailRow(1);
    wrapper.vm.showDetailRow(2);
    await nextTick();
    await wrapper.setProps({ data: [{ id: 2, name: "Lin" }, { id: 3, name: "Kay" }] });
    expect(wrapper.vm.visibleDetailRows).toEqual([2]);
    expect(wrapper.vm.isVisibleDetailRow(1)).toBe(false);
    expect(wrapper.vm.isVisibleDetailRow(2)).toBe(true);
  });

  it("keeps nested tables independent", async () => {
    const inner = markRaw(defineComponent({
      props: { rowData: Object },
      render () {
        return h(Vuetable as any, { apiMode: false, fields: ["name"], data: rows, detailRowComponent: detail, class: "inner" });
      }
    }));
    const wrapper = setup({ detailRowMode: "accordion", detailRowComponent: inner });
    wrapper.vm.showDetailRow(1);
    await nextTick();
    const nested = wrapper.findAllComponents(Vuetable).find(component => component.classes("inner"))!;
    expect(nested.props("detailRowMode")).toBe("multiple");
    nested.vm.showDetailRow(1);
    nested.vm.showDetailRow(2);
    await nextTick();
    expect(nested.vm.visibleDetailRows).toEqual([1, 2]);
    expect(wrapper.vm.visibleDetailRows).toEqual([1]);
  });

  it("rejects unknown modes with a validator warning and falls back to multiple behavior", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    const wrapper = setup({ detailRowMode: "single" });
    expect(warning.mock.calls.flat().join(" ")).toMatch(/detailRowMode/);
    warning.mockRestore();
    wrapper.vm.showDetailRow(1);
    wrapper.vm.showDetailRow(2);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([1, 2]);
  });

  it("works with reactive owner data and selection", async () => {
    const data = reactive(rows.map(row => ({ ...row })));
    const wrapper = setup({ detailRowMode: "accordion", data });
    wrapper.vm.selectId(1);
    wrapper.vm.showDetailRow(1);
    wrapper.vm.showDetailRow(3);
    await nextTick();
    expect(wrapper.vm.selectedTo).toEqual([1]);
    expect(details(wrapper)).toEqual(["Detail 3"]);
  });
});
