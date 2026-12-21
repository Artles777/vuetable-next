import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h, reactive, readonly } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";

enableAutoUnmount(afterEach);

const fields = [{ name: "name", sortField: "name" }, { name: "rank", sortField: "rank" }];
const sort = (field: string, direction: "asc" | "desc") => ({ field, sortField: field, direction });

function setup (props: Record<string, any> = {}) {
  return mount(Vuetable, { props: { fields, apiMode: false, loadOnStart: false, ...props } });
}

describe("optional tri-state header sorting", () => {
  it("keeps the built-in icon for custom header components", () => {
    const Header = defineComponent({
      props: { title: String },
      setup: props => () => h("th", { innerHTML: props.title })
    });
    const wrapper = mount(Vuetable, {
      props: { fields: [{ name: Header, sortField: "name" }], apiMode: false, loadOnStart: false, data: [{ name: "Ada" }] },
      slots: { "sort-icon": () => h("span", { class: "custom-sort-icon" }, "custom") }
    });

    expect(wrapper.find(".sort-icon").exists()).toBe(true);
    expect(wrapper.find(".custom-sort-icon").exists()).toBe(false);
  });

  it("renders scoped sort-icon slots with the current field state", async () => {
    const wrapper = mount(Vuetable, {
      props: { fields, apiMode: false, loadOnStart: false, data: [{ name: "Ada", rank: 1 }] },
      slots: {
        "sort-icon": ({ field, direction, sorted }) => h("span", { class: "custom-sort-icon" }, `${field.name}:${direction ?? "none"}:${sorted}`)
      }
    });

    expect(wrapper.find(".custom-sort-icon").text()).toBe("name:none:false");
    await wrapper.find("th").trigger("click");
    expect(wrapper.find(".custom-sort-icon").text()).toBe("name:asc:true");
    await wrapper.findAll("th")[1].trigger("click");
    expect(wrapper.findAll(".custom-sort-icon")[1].text()).toBe("rank:asc:true");
  });

  it("prefers field-specific slots and renders them with named cell slots", () => {
    const wrapper = mount(Vuetable, {
      props: {
        fields: [{ name: "name", sortField: "name" }, { name: "status" }],
        apiMode: false,
        loadOnStart: false,
        data: [{ name: "Ada", status: "ready" }]
      },
      slots: {
        name: ({ rowData }) => h("span", rowData.name),
        "sort-icon": () => h("span", { class: "shared-sort-icon" }, "shared"),
        "sort-icon-name": ({ field }) => h("span", { class: "field-sort-icon" }, field.name)
      }
    });

    expect(wrapper.find(".field-sort-icon").text()).toBe("name");
    expect(wrapper.find(".shared-sort-icon").exists()).toBe(false);
    expect(wrapper.findAll(".field-sort-icon")).toHaveLength(1);
  });

  it("does not render sort-icon slots for unsortable fields", () => {
    const wrapper = mount(Vuetable, {
      props: {
        fields: [{ name: "name", sortField: "name" }, { name: "status" }],
        apiMode: false,
        loadOnStart: false,
        data: [{ name: "Ada", status: "ready" }]
      },
      slots: {
        "sort-icon": () => h("span", { class: "custom-sort-icon" }, "icon")
      }
    });

    expect(wrapper.findAll(".custom-sort-icon")).toHaveLength(1);
    expect(wrapper.findAll("th")[1].find(".custom-sort-icon").exists()).toBe(false);
  });

  it.each([undefined, false])("preserves the two-state cycle when sortReset=%s", async sortReset => {
    const wrapper = setup(sortReset === undefined ? {} : { sortReset });
    expect(wrapper.props("sortReset")).toBe(false);
    for (const direction of ["asc", "desc", "asc", "desc"]) {
      await wrapper.find("th").trigger("click");
      expect(wrapper.vm.order).toEqual([sort("name", direction as "asc" | "desc")]);
    }
  });

  it("cycles ascending, descending, unsorted and ascending with matching header indicators", async () => {
    const wrapper = setup({ sortReset: true });
    const header = wrapper.find("th");
    for (const direction of ["asc", "desc", undefined, "asc"] as const) {
      await header.trigger("click");
      expect(wrapper.vm.order).toEqual(direction ? [sort("name", direction)] : []);
      expect(header.classes().includes("sorted-asc")).toBe(direction === "asc");
      expect(header.classes().includes("sorted-desc")).toBe(direction === "desc");
      expect(header.find(".sort-icon").classes()).toContain(direction === "asc" ? "up" : direction === "desc" ? "down" : "grey");
    }
  });

  it.each(["asc", "desc"] as const)("discards secondary sorting before advancing a %s primary", async direction => {
    const wrapper = setup({ sortReset: true, multiSort: true, sortOrder: [sort("name", direction), sort("rank", "desc")] });
    await wrapper.find("th").trigger("click");
    expect(wrapper.vm.order).toEqual(direction === "asc" ? [sort("name", "desc")] : []);
  });

  it("starts another field ascending and discards secondary columns", async () => {
    const wrapper = setup({ sortReset: true, sortOrder: [sort("name", "desc"), sort("rank", "desc")] });
    await wrapper.findAll("th")[1].trigger("click");
    expect(wrapper.vm.order).toEqual([sort("rank", "asc")]);
  });

  it("empties the mutable owner array in place and reuses it on the next click", async () => {
    const input = reactive([sort("name", "desc"), sort("rank", "asc")]);
    const wrapper = setup({ sortReset: true, sortOrder: input });
    await wrapper.find("th").trigger("click");
    expect(input).toEqual([]);
    expect(wrapper.vm.order).toBe(input);
    await wrapper.find("th").trigger("click");
    expect(input).toEqual([sort("name", "asc")]);
    expect(wrapper.vm.order).toBe(input);
  });

  it.each([
    { name: "frozen", wrap: (input: any[]) => Object.freeze(input.map(Object.freeze)) },
    { name: "readonly", wrap: (input: any[]) => readonly(input) }
  ])("safely cycles a $name input without mutating it", async ({ wrap }) => {
    const input = wrap([sort("name", "desc")]);
    const wrapper = setup({ sortReset: true, sortOrder: input });
    await wrapper.find("th").trigger("click");
    expect(wrapper.vm.order).toEqual([]);
    expect(input).toEqual([sort("name", "desc")]);
    await wrapper.find("th").trigger("click");
    expect(wrapper.vm.order).toEqual([sort("name", "asc")]);
    expect(input).toEqual([sort("name", "desc")]);
  });

  it.each([false, true])("preserves modifier multi-sort with sortReset=%s", async sortReset => {
    const wrapper = setup({ sortReset, multiSort: true, sortOrder: [sort("name", "asc")] });
    const header = wrapper.findAll("th")[1];
    for (const direction of ["asc", "desc", undefined] as const) {
      await header.trigger("click", { altKey: true });
      expect(wrapper.vm.order).toEqual(direction ? [sort("name", "asc"), sort("rank", direction)] : [sort("name", "asc")]);
    }
  });

  it.each([false, true])("resets the page and requests once with empty sorting (custom sortParams=%s)", async custom => {
    const sortParams = vi.fn((order: any[]) => order.length ? "sorted" : "unsorted");
    const httpFetch = vi.fn((_url: string, options: any) => Promise.resolve({ data: {
      data: [{ id: 1, name: "Original" }],
      pagination: { current_page: options.params.page, last_page: 5, per_page: 10, total: 50 }
    } }));
    const wrapper = setup({
      sortReset: true, apiMode: true, apiUrl: "/rows", initialPage: 3,
      paginationPath: "pagination", sortOrder: [sort("name", "desc")], httpFetch,
      ...(custom ? { sortParams } : {})
    });
    await wrapper.find("th").trigger("click");
    await flushPromises();
    expect(wrapper.vm.order).toEqual([]);
    expect(wrapper.vm.currentPage).toBe(1);
    expect(httpFetch).toHaveBeenCalledTimes(1);
    expect(httpFetch.mock.calls[0][1].params).toMatchObject({ sort: custom ? "unsorted" : "", page: 1 });
    if (custom) {
      expect(sortParams).toHaveBeenCalledTimes(1);
      expect(sortParams).toHaveBeenCalledWith([]);
    }
    expect(wrapper.find("tbody").text()).toContain("Original");
  });
});
