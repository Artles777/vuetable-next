import { enableAutoUnmount, mount } from "@vue/test-utils";
import { h, nextTick, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import VuetableColumn from "../src/components/VuetableColumn";
import * as library from "../src/index";
import * as lean from "../src/table";

const Checkbox = (library as any).VuetableCheckbox || { name: "MissingCheckbox", render: () => null };
enableAutoUnmount(afterEach);

describe("checkbox declaration", () => {
  it("exports and registers an unmounted fixed-field marker without sorting props", () => {
    expect((library as any).VuetableCheckbox).toBeDefined();
    expect((lean as any).VuetableCheckbox).toBe(Checkbox);
    expect(Checkbox.__vuetableColumn).toBe(true);
    expect(Checkbox.__vuetableColumnField).toBe("__checkbox");
    for (const prop of ["field", "sortable", "sortField"]) expect(Checkbox.props).not.toHaveProperty(prop);
    const component = vi.fn();
    library.install({ component });
    expect(component).toHaveBeenCalledWith("vuetable-checkbox", Checkbox);
  });

  it.each([false, true])("reuses legacy selection and events on displayed pages (fixed=%s)", async fixed => {
    for (const alias of [false, true]) {
      const wrapper = mount(Vuetable, {
        props: { apiMode: false, loadOnStart: false, trackBy: "uuid", tableHeight: fixed ? "200px" : null,
          data: [{ uuid: "first", name: "Ada" }, { uuid: "second", name: "Grace" }] },
        slots: { default: () => [h(alias ? Checkbox : VuetableColumn, alias ? {} : { field: "__checkbox" }), h(VuetableColumn, { field: "name" })] }
      });
      const table = wrapper.vm as any;
      const field = table.tableFields[0].name;
      const row = table.tableData[0];
      await wrapper.find("tbody input[type=checkbox]").setValue(true);
      expect(table.selectedTo).toEqual(["first"]);
      expect(wrapper.emitted("vuetable:checkbox-toggled")).toEqual([[true, field, row]]);
      await wrapper.find("tbody input[type=checkbox]").setValue(false);
      await wrapper.find("thead input[type=checkbox]").setValue(true);
      expect(table.selectedTo).toEqual(["first", "second"]);
      expect(wrapper.emitted("vuetable:checkbox-toggled-all")).toEqual([[true]]);
      await wrapper.setProps({ data: [{ uuid: "third", name: "Lin" }] });
      await wrapper.find("thead input[type=checkbox]").setValue(true);
      expect(table.selectedTo).toEqual(["first", "second", "third"]);
      await wrapper.find("thead input[type=checkbox]").setValue(false);
      expect(table.selectedTo).toEqual(["first", "second"]);
      wrapper.unmount();
    }
  });

  it("inherits layout metadata, ignores hostile sorting attrs, and updates dynamically", async () => {
    const visible = ref(true);
    const active = ref(true);
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, loadOnStart: false, data: [{ id: 1, name: "Ada" }], tableHeight: "200px" },
      slots: { default: () => active.value ? [h(Checkbox, {
        field: "name", sortable: true, sortField: "name", "sort-field": "id", width: "48px", fixed: "left", fixedOrder: 2,
        visible: visible.value, class: "common", headerClass: "heading", cellClass: "cell", headerAttrs: { title: "Select" }
      }), h(VuetableColumn, { field: "name", sortable: true })] : [] }
    });
    const table = wrapper.vm as any;
    expect(table.tableFields[0]).toMatchObject({ $_columnKey: "__checkbox", sortField: null, width: "48px", fixed: "left", fixedOrder: 2, headerAttrs: { title: "Select" } });
    expect(table.tableFields[1].sortField).toBe("name");
    expect(wrapper.find("th.heading").attributes("title")).toBe("Select");
    expect(wrapper.find("th.heading").classes()).toContain("common");
    expect(wrapper.find("td.cell").classes()).toContain("common");
    await wrapper.find("th.heading").trigger("click");
    expect(table.sortOrder).toEqual([]);
    visible.value = false;
    await nextTick();
    expect(wrapper.find("tbody input[type=checkbox]").exists()).toBe(false);
    active.value = false;
    await nextTick();
    expect(table.tableFields).toEqual([]);
    active.value = true;
    visible.value = true;
    await nextTick();
    expect(wrapper.find("tbody input[type=checkbox]").exists()).toBe(true);
  });

  it.each([false, true])("uses the first alias/legacy duplicate (aliasFirst=%s)", aliasFirst => {
    const diagnostic = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const alias = h(Checkbox, { width: "48px" });
      const legacy = h(VuetableColumn, { field: "__checkbox", width: "72px" });
      const wrapper = mount(Vuetable, {
        props: { apiMode: false, loadOnStart: false, data: [{ id: 1 }] },
        slots: { default: () => aliasFirst ? [alias, legacy] : [legacy, alias] }
      });
      expect((wrapper.vm as any).tableFields).toHaveLength(1);
      expect((wrapper.vm as any).tableFields[0].width).toBe(aliasFirst ? "48px" : "72px");
      expect(diagnostic).toHaveBeenCalledWith("Duplicate VuetableColumn field: __checkbox. The first declaration wins.");
    } finally { diagnostic.mockRestore(); }
  });

  it("keeps explicit fields authoritative, including empty arrays", async () => {
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, loadOnStart: false, fields: ["id"], data: [{ id: 1 }] },
      slots: { default: () => h(Checkbox) }
    });
    expect(wrapper.find("tbody input[type=checkbox]").exists()).toBe(false);
    await wrapper.setProps({ fields: [] });
    expect((wrapper.vm as any).tableFields).toEqual([]);
    await wrapper.setProps({ fields: undefined });
    expect(wrapper.find("tbody input[type=checkbox]").exists()).toBe(true);
  });

  it("selects only the data manager's current page using trackBy", async () => {
    const rows = [{ uuid: "first" }, { uuid: "second" }];
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, loadOnStart: false, trackBy: "uuid", perPage: 1,
        dataManager: (_order: unknown, pagination: any) => ({
          data: rows.slice(pagination.current_page - 1, pagination.current_page),
          links: { pagination: { ...pagination, total: 2, last_page: 2 } }
        }) },
      slots: { default: () => h(Checkbox) }
    });
    const table = wrapper.vm as any;
    table.loadData();
    await nextTick();
    await wrapper.find("thead input[type=checkbox]").setValue(true);
    expect(table.selectedTo).toEqual(["first"]);
    table.gotoPage(2);
    await nextTick();
    expect(wrapper.findAll("tbody input[type=checkbox]")).toHaveLength(1);
    await wrapper.find("thead input[type=checkbox]").setValue(true);
    expect(table.selectedTo).toEqual(["first", "second"]);
    await wrapper.find("thead input[type=checkbox]").setValue(false);
    expect(table.selectedTo).toEqual(["first"]);
  });
});
