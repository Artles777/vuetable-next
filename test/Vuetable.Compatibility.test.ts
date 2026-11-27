import { mount } from "@vue/test-utils";
import { defineComponent, getCurrentInstance, h, inject, nextTick } from "vue";
import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import process from "node:process";
import Vuetable from "../src/components/Vuetable.vue";
import VuetableFieldMixin from "../src/components/VuetableFieldMixin.vue";
import VuetablePagination from "../src/components/VuetablePagination.vue";
import VuetablePaginationDropdown from "../src/components/VuetablePaginationDropdown.vue";
import VuetablePaginationInfo from "../src/components/VuetablePaginationInfo.vue";

describe("Vue runtime and vuetable2 compatibility", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("uses ordinary setup and compiles templates through the Vue 2.6 build path", () => {
    for (const filename of readdirSync("src/components").filter(name => name.endsWith(".vue"))) {
      const source = readFileSync(`src/components/${filename}`, "utf8");
      expect(source, filename).not.toMatch(/<script setup|defineProps|defineExpose|defineOptions|defineSlots|defineEmits/);
    }
    expect(execFileSync(process.execPath, ["scripts/verify-vue2-compiler.mjs"], { encoding: "utf8" }))
      .toContain("Vue 2.6 render compilation");
  });

  it("passes a live legacy table to custom fields, headers, details and slots", async () => {
    const Field = defineComponent({
      mixins: [VuetableFieldMixin],
      render () {
        return h(this.isHeader ? "th" : "td", {}, this.vuetable
          ? `${this.vuetable.tableData?.length}:${this.rowData?.name || this.title}` : "missing-table");
      }
    });
    const Detail = defineComponent({
      props: ["vuetable", "rowData"],
      render () { return h("span", {}, `${this.vuetable?.tableData.length}:${this.rowData.name}`); }
    });
    const wrapper = mount(Vuetable, {
      props: {
        apiMode: false, loadOnStart: false,
        fields: [{ name: Field, title: "Custom" }, "actions"], detailRowComponent: Detail
      },
      slots: { actions: ({ rowData, rowIndex }) => h("b", {}, `${rowIndex}:${rowData.name}`) }
    });
    wrapper.vm.setData([{ id: 1, name: "First" }]);
    await nextTick();
    expect(wrapper.text()).toContain("1:First");
    expect(wrapper.text()).toContain("0:First");
    expect(wrapper.text()).not.toContain("missing-table");
    expect(typeof wrapper.vm.reload).toBe("function");
    expect(typeof wrapper.vm.showDetailRow).toBe("function");
    wrapper.vm.showDetailRow(1);
    await nextTick();
    expect(wrapper.find(".vuetable-detail-row").text()).toBe("1:First");
    wrapper.vm.hideDetailRow(1);
    await nextTick();
    expect(wrapper.find(".vuetable-detail-row").exists()).toBe(false);
    wrapper.vm.fireEvent("checkbox-toggled-custom", true, { id: 1 });
    expect(wrapper.emitted("vuetable:checkbox-toggled-custom")?.[0]).toEqual([true, { id: 1 }]);
    wrapper.vm.selectedTo = [1];
    expect(wrapper.vm.isSelectedRow(1)).toBe(true);
    wrapper.vm.selectedTo = [];
    expect(wrapper.vm.isSelectedRow(1)).toBe(false);
    await wrapper.setProps({ data: [{ id: 2, name: "Second" }], fields: ["name"] });
    expect(wrapper.findAll("col")).toHaveLength(1);
    expect(wrapper.find("tbody").text()).toBe("Second");
    await wrapper.vm.reload();
    expect(wrapper.vm.tableData).toEqual([{ id: 2, name: "Second" }]);
    wrapper.unmount();
  });

  it("preserves the instance-valued vuetable alias and live component context", async () => {
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, loadOnStart: false, fields: ["name"] }
    });
    expect(wrapper.vm.vuetable === wrapper.vm.$.proxy).toBe(true);
    expect(wrapper.vm.tableContext.vuetable === wrapper.vm.$.proxy).toBe(true);
    expect(wrapper.vm.tableContext.$el === wrapper.element).toBe(true);
    wrapper.vm.setData([{ id: 1, name: "First" }]);
    await nextTick();
    expect(wrapper.vm.tableContext.tableData).toEqual([{ id: 1, name: "First" }]);
    expect(wrapper.vm.tableContext.$el.querySelectorAll("thead th")).toHaveLength(1);
    wrapper.unmount();
  });

  it.each(["", "detail-slide"])("supports the LemonAD detail parent lookup through the real '%s' transition", async detailRowTransition => {
    let detailInstance: ReturnType<typeof getCurrentInstance>;
    let detailContext: any;
    let headerCount = 0;
    const warnings: string[] = [];
    const Detail = defineComponent({
      props: ["rowData", "rowIndex", "options", "vuetable"],
      setup () {
        detailInstance = getCurrentInstance();
        detailContext = inject("vuetable");
        return {};
      },
      mounted () {
        headerCount = this.$parent.vuetable.$el.querySelectorAll("thead th").length;
      },
      render () { return h("span", {}, `${this.rowIndex}:${this.rowData.name}:${this.options.label}`); }
    });
    const wrapper = mount(Vuetable, {
      props: {
        apiMode: false, loadOnStart: false, fields: ["name"], detailRowComponent: Detail,
        detailRowTransition, detailRowOptions: { label: "Detail" }
      },
      global: { stubs: { transition: false }, config: { warnHandler: message => warnings.push(message) } }
    });
    wrapper.vm.setData([{ id: 1, name: "First" }]);
    wrapper.vm.showDetailRow(1);
    await nextTick();
    expect(headerCount).toBe(1);
    expect(detailInstance!.proxy!.$parent!.vuetable === wrapper.vm.$.proxy).toBe(true);
    expect(detailContext.vuetable === wrapper.vm.$.proxy).toBe(true);
    expect(detailContext.$el === wrapper.element).toBe(true);
    expect(detailInstance!.proxy!.vuetable === detailContext).toBe(true);
    expect(wrapper.find(".vuetable-detail-row").text()).toBe("0:First:Detail");
    expect(wrapper.findAll("tbody")).toHaveLength(1);
    expect(Array.from(wrapper.find("tbody").element.children, element => element.tagName)).toEqual(["TR", "TR"]);
    expect(wrapper.find(".vuetable-detail-row span").element.parentElement!.tagName).toBe("TD");
    expect(warnings).toEqual([]);
    wrapper.unmount();
  });

  it("sorts the first column repeatedly and renders its internal sort state", async () => {
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, loadOnStart: false, fields: [{ name: "name", sortField: "name" }] }
    });
    const header = wrapper.find("th");
    await header.trigger("click");
    expect(wrapper.vm.getDefaultSortParam()).toBe("name|asc");
    expect(header.classes()).toContain("sorted-asc");
    await header.trigger("click");
    expect(wrapper.vm.getDefaultSortParam()).toBe("name|desc");
    expect(header.classes()).toContain("sorted-desc");
    wrapper.vm.setSortColumnDirection(0, "asc");
    wrapper.vm.removeSortColumn(0);
    wrapper.vm.singleColumnSort(wrapper.vm.tableFields[0]);
    expect(wrapper.vm.getDefaultSortParam()).toBe("name|asc");
    wrapper.unmount();
  });

  it("updates injected built-in checkbox and sequence fields after setData and selection", async () => {
    const wrapper = mount(Vuetable, {
      props: {
        apiMode: false, loadOnStart: false, paginationPath: "pagination", perPage: 10,
        fields: ["__checkbox", "__sequence", "name"]
      }
    });
    wrapper.vm.setData({ data: [{ id: 1, name: "First" }, { id: 2, name: "Second" }], pagination: { from: 11 } });
    await nextTick();
    expect(wrapper.findAll(".vuetable-td-component-sequence").map(row => row.text())).toEqual(["11", "12"]);
    const header = wrapper.find("thead input");
    const rows = wrapper.findAll("tbody input");
    expect(rows).toHaveLength(2);
    await rows[0].setValue(true);
    expect((header.element as HTMLInputElement).indeterminate).toBe(true);
    await rows[1].setValue(true);
    expect((header.element as HTMLInputElement).indeterminate).toBe(false);
    expect((header.element as HTMLInputElement).checked).toBe(true);
    wrapper.vm.selectedTo = [];
    await nextTick();
    expect((rows[0].element as HTMLInputElement).checked).toBe(false);
    wrapper.unmount();
  });

  it("keeps pagination and info props reactive without getter toRef", async () => {
    for (const Component of [VuetablePagination, VuetablePaginationDropdown]) {
      const wrapper = mount(Component, { props: { firstPage: 1, onEachSide: 2 } });
      wrapper.vm.setPaginationData({ current_page: 1, last_page: 4, total: 40 });
      await nextTick();
      await wrapper.setProps({ firstPage: 0, onEachSide: 3 });
      expect(wrapper.vm.windowSize).toBe(7);
      expect(wrapper.vm.firstPage).toBe(0);
      expect(wrapper.vm.isCurrentPage(1)).toBe(true);
      wrapper.unmount();
    }
    const info = mount(VuetablePaginationInfo);
    await info.setProps({ noDataTemplate: "Empty" });
    expect(info.text()).toBe("Empty");
    info.vm.setPaginationData({ from: 1, to: 2, total: 2 });
    await info.setProps({ infoTemplate: "{total} rows" });
    expect(info.text()).toBe("2 rows");
    info.unmount();
  });

  it("ignores delayed scrollbar updates after teardown", async () => {
    vi.useFakeTimers();
    const wrapper = mount(Vuetable, { props: { fields: ["name"], apiMode: false, loadOnStart: false } });
    wrapper.vm.setData({ data: [{ id: 1, name: "First" }] });
    await nextTick();
    wrapper.unmount();
    await vi.runAllTimersAsync();
    await nextTick();
  });
});
