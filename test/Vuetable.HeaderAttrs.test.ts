import { enableAutoUnmount, mount } from "@vue/test-utils";
import { compile, defineComponent, h, nextTick, reactive, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import VuetableColumn from "../src/components/VuetableColumn";

enableAutoUnmount(afterEach);
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const rows = [{ id: 1, name: "Ada", other: "B" }, { id: 2, name: "Lin", other: "C" }];
const ForwardingField = defineComponent({
  inheritAttrs: false,
  props: { isHeader: Boolean, title: String, rowField: Object, vuetable: Object },
  setup (props, { attrs }) {
    return () => h(props.isHeader ? "th" : "td", { ...attrs, "data-custom": "yes" }, props.title || "body");
  }
});

function table (fields: any[], fixed = false, slots: Record<string, any> = {}) {
  return mount(Vuetable, {
    props: { apiMode: false, loadOnStart: false, fields, data: rows, tableHeight: fixed ? "200px" : null },
    slots,
    global: { components: { "vuetable-field-custom": ForwardingField } }
  });
}

describe("native leaf header attributes", () => {
  it.each([false, true])("binds every header branch and preserves component title content (fixed=%s)", fixed => {
    const fields = [
      { name: "name", title: "Name content" },
      { name: "__slot:other", title: "Slot content" },
      { name: "other", title: "Scoped content" },
      { name: "__custom", title: "Custom content" },
      { name: "__checkbox", title: "Checkbox content" },
      { name: "__sequence", title: "Sequence content" },
      { name: "__handle", title: "Handle content" }
    ].map((field, index) => ({ ...field, headerAttrs: { "data-header": index, "aria-hidden": false, title: `Native ${index}` } }));
    fields[1].name = "slot-other";
    const wrapper = table(fields, fixed, { "slot-other": () => "body slot", default: () => h(VuetableColumn, { field: "other" }, { header: () => h("b", "Scoped header") }) });
    const headers = wrapper.findAll("thead th");
    expect(headers).toHaveLength(7);
    headers.forEach((header, index) => {
      expect(header.attributes("data-header")).toBe(String(index));
      expect(header.attributes("aria-hidden")).toBe("false");
      expect(header.attributes("title")).toBe(index === 3 ? undefined : `Native ${index}`);
    });
    expect(headers[0].text()).toBe("Name content");
    expect(headers[1].text()).toBe("Slot content");
    expect(headers[2].text()).toBe("Scoped header");
    expect(headers[3].text()).toBe("Custom content");
    expect(headers[5].text()).toBe("Sequence content");
    expect(headers[6].text()).toBe("Handle content");
    expect(wrapper.findAll("tbody [data-header], tbody [title]")).toHaveLength(0);
  });

  it("only accepts own enumerable properties on plain and null-prototype objects", () => {
    const called = vi.fn();
    const attrs = Object.create(null);
    Object.assign(attrs, { "DATA-qa": false, "ARIA-label": 0, TITLE: "Hint", scope: "col", abbr: "N", headers: "group", role: "columnheader", tabindex: -1, lang: "ru", dir: "rtl" });
    Object.defineProperty(attrs, "data-hidden", { value: "hidden", enumerable: false });
    const invalid = {
      id: "hijacked", class: "bad", style: "display:none", width: 999, height: 999,
      colspan: 2, rowspan: 2, onClick: called, onclick: "bad", innerHTML: "bad", key: "bad", ref: "bad",
      "data-vuetable": "bad", "DATA-VUETABLE-column": "bad", "data-vuetableAnything": "bad",
      "data-": "bad", "data-invalid name": "bad", "aria-invalid\"": "bad", draggable: true,
      "data-object": {}, "data-array": [], "data-function": called, "data-nan": NaN,
      "data-infinite": Infinity, "data-bigint": 1n, "data-symbol": Symbol("bad"), "data-null": null, "data-undefined": undefined
    };
    Object.assign(attrs, invalid);
    const warning = vi.spyOn(console, "warn");
    const wrapper = table([{ name: "name", headerAttrs: attrs }]);
    const header = wrapper.find("th");
    expect(header.attributes()).toMatchObject({ "data-qa": "false", "aria-label": "0", title: "Hint", scope: "col", abbr: "N", headers: "group", role: "columnheader", tabindex: "-1", lang: "ru", dir: "rtl", id: "_name" });
    for (const key of Object.keys(invalid)) {
      if (key === "id" || key === "class" || key === "style" || key.toLowerCase() === "data-vuetable-column") continue;
      expect(header.attributes(key.toLowerCase()), key).toBeUndefined();
    }
    expect(header.classes()).not.toContain("bad");
    expect(header.element.innerHTML).toBe("Name");
    expect(header.attributes("data-hidden")).toBeUndefined();
    expect(called).not.toHaveBeenCalled();
    expect(warning).not.toHaveBeenCalled();
    expect(attrs.TITLE).toBe("Hint");
    expect(attrs["DATA-qa"]).toBe(false);
    warning.mockRestore();
  });

  it.each([null, undefined, "bad", 1, true, [], () => ({}), new Date(), Object.create({ "data-inherited": "bad" })])("ignores invalid containers without invoking them: %s", headerAttrs => {
    const wrapper = table([{ name: "name", headerAttrs }]);
    expect(wrapper.find("th").attributes("data-inherited")).toBeUndefined();
    expect(wrapper.find("th").text()).toBe("Name");
  });

  it("leaves groups, gutter, body, footer and user-owned headers untouched", async () => {
    const wrapper = table([{ name: "name", group: "Group", headerAttrs: { title: "Leaf", "data-leaf": true } }], true, {
      tableFooter: () => h("tr", [h("th", "Footer")])
    });
    await wrapper.setProps({ groupBy: "group" });
    (wrapper.vm as any).scrollVisible = true;
    await nextTick();
    expect(wrapper.find(".vuetable-header-groups th").attributes("title")).toBeUndefined();
    expect(wrapper.find(".vuetable-th-gutter").attributes("title")).toBeUndefined();
    expect(wrapper.findAll("tbody [data-leaf], tfoot [data-leaf]")).toHaveLength(0);
    const custom = table([{ name: "name", headerAttrs: { title: "Leaf" } }], false, { tableHeader: () => h("tr", [h("th", "Owned")]) });
    expect(custom.find("th").attributes("title")).toBeUndefined();
  });

  it.each([false, true])("updates references, existing keys and clearing without resetting column state (fixed=%s)", async fixed => {
    const fields = reactive([{ name: "name", title: "Original", sortField: "name", width: "145px", fixed: "left", headerAttrs: { title: "First", "data-count": 1 } }, { name: "other", headerAttrs: null }]);
    const wrapper = table(fields, fixed);
    const instance = wrapper.vm as any;
    const normalized = instance.tableFields[0];
    const header = wrapper.find("#_name").element;
    instance.hideField(1);
    instance.setColumnOrder(["other", "name"]);
    fields[0].title = "Do not renormalize";
    fields[0].headerAttrs!.title = "Mutated";
    await nextTick();
    expect(wrapper.find("#_name").attributes("title")).toBe("Mutated");
    fields[0].headerAttrs = { title: "Replaced", "data-count": 0 };
    await nextTick();
    expect(wrapper.find("#_name").attributes("title")).toBe("Replaced");
    expect(wrapper.find("#_name").attributes("data-count")).toBe("0");
    expect(instance.tableFields.find((field: any) => field.name === "name")).toBe(normalized);
    expect(wrapper.find("#_name").element).toBe(header);
    expect(wrapper.find("#_name").text()).toBe("Original");
    expect(wrapper.find("#_name").element.style.width).toBe("145px");
    expect(instance.tableFields.find((field: any) => field.name === "other").visible).toBe(false);
    expect(normalized.headerAttrs).toBe(fields[0].headerAttrs);
    await wrapper.find("#_name").trigger("click");
    expect(instance.order[0].direction).toBe("asc");
    fields[0].headerAttrs = null as any;
    await nextTick();
    expect(wrapper.find("#_name").attributes("title")).toBeUndefined();
    expect(wrapper.find("#_name").attributes("data-count")).toBeUndefined();
    expect(normalized.headerAttrs).toBeNull();
  });

  it.each([false, true])("preserves measured pinning offsets, sorting, width and stable DOM (fixed=%s)", async fixed => {
    vi.useFakeTimers();
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const widths = this.closest("tbody") ? [40.25, 55.5, 120, 63.75, 30.125] : [400, 500, 120, 600, 300];
      return { width: widths[Number(this.getAttribute("data-vuetable-column"))] || 0 } as DOMRect;
    });
    const fields = reactive([
      { name: "id", fixed: "left", headerAttrs: { title: "Id hint" } },
      { name: "name", fixed: "left", sortField: "name", width: "145px", headerAttrs: { title: "Name hint", style: "left:999px", width: "999px", "data-vuetable-column": "99" } },
      { name: "middle" }, { name: "total", fixed: "right" }, { name: "other", fixed: "right" }
    ]);
    const wrapper = table(fields, fixed);
    await wrapper.setProps({ fixedMode: "in-place" });
    await nextTick();
    await vi.runAllTimersAsync();
    await nextTick();
    const header = wrapper.find("#_name");
    const element = header.element;
    expect(header.attributes("data-vuetable-column")).toBe("1");
    expect(element.style.left).toBe("40.25px");
    expect(element.style.width).toBe("145px");
    expect(header.classes()).toContain("vuetable-fixed-left");
    const body = wrapper.find("tbody").html();
    await header.trigger("click");
    const order = (wrapper.vm as any).order;
    fields[1].headerAttrs = { ...fields[1].headerAttrs, title: "Updated" };
    await nextTick();
    await vi.runAllTimersAsync();
    await nextTick();
    expect(wrapper.find("#_name").element).toBe(element);
    expect(element.getAttribute("title")).toBe("Updated");
    expect(element.style.left).toBe("40.25px");
    expect(element.style.width).toBe("145px");
    expect((wrapper.vm as any).order).toBe(order);
    expect(order[0].direction).toBe("asc");
    expect(wrapper.find("tbody").html()).toBe(body);
    expect(wrapper.find("#_total").element.style.right).toBe("30.125px");
  });

  it("keeps built-in body cells unchanged while header titles update and clear", async () => {
    const fields = reactive(["__checkbox", "__sequence", "__handle"].map(name => ({ name, title: "Content", headerAttrs: { title: "Hint" } as Record<string, any> | null })));
    const wrapper = table(fields);
    const body = wrapper.find("tbody").html();
    fields.forEach(field => { field.headerAttrs = { TITLE: false }; });
    await nextTick();
    wrapper.findAll("th").forEach(header => expect(header.attributes("title")).toBe("false"));
    expect(wrapper.find("tbody").html()).toBe(body);
    fields.forEach(field => { field.headerAttrs = null; });
    await nextTick();
    wrapper.findAll("th").forEach(header => expect(header.attributes("title")).toBeUndefined());
    expect(wrapper.find("tbody").html()).toBe(body);
  });

  it.each(["headerAttrs", "header-attrs"])("discovers %s on compiled declarative columns and clears omitted metadata", async attribute => {
    const wrapper = mount(defineComponent({
      components: { Vuetable, VuetableColumn },
      data: () => ({ attrs: { title: "Hint", "data-value": false }, active: true, rows }),
      render: compile(`<Vuetable :api-mode="false" :data="rows"><VuetableColumn v-if="active" field="name" :${attribute}="attrs"><template #header="scope"><b>{{ scope.column.name }}</b></template></VuetableColumn><VuetableColumn v-else field="name"><template #header="scope"><b>{{ scope.column.name }}</b></template></VuetableColumn></Vuetable>`)
    }));
    const header = wrapper.find("th").element;
    expect(wrapper.find("th").attributes("title")).toBe("Hint");
    (wrapper.vm as any).attrs = { title: "Next", "data-value": 0 };
    await nextTick();
    expect(wrapper.find("th").attributes("title")).toBe("Next");
    (wrapper.vm as any).attrs.title = "Nested";
    await nextTick();
    expect(wrapper.find("th").attributes("title")).toBe("Nested");
    (wrapper.vm as any).active = false;
    await nextTick();
    expect(wrapper.find("th").attributes("title")).toBeUndefined();
    expect(wrapper.find("th").element).toBe(header);
  });

  it("uses explicit fields over declarative metadata and initializes headerAttrs to null", () => {
    const wrapper = table([{ name: "name", headerAttrs: { title: "Explicit" } }, "other"], false, {
      default: () => h(VuetableColumn, { field: "name", headerAttrs: { title: "Ignored" } }, { header: () => h("b", "Scoped") })
    });
    expect(wrapper.find("#_name").attributes("title")).toBe("Explicit");
    expect((wrapper.vm as any).tableFields[1].headerAttrs).toBeNull();
  });

  it("does not serialize or invoke declarative attribute values", async () => {
    const callback = vi.fn();
    const circular: any = {};
    circular.self = circular;
    const attrs = { title: "Hint", "data-value": callback, "data-circular": circular, toJSON: callback };
    const revision = ref(0);
    const wrapper = mount(defineComponent({ render () {
      return h(Vuetable, { apiMode: false, data: rows }, { default: () => h(VuetableColumn, { field: "name", label: String(revision.value), headerAttrs: attrs }) });
    } }));
    revision.value++;
    await nextTick();
    expect(wrapper.find("th").attributes("title")).toBe("Hint");
    expect(callback).not.toHaveBeenCalled();
  });

  it("tracks equal declarative replacements before mutating the new object and clearing values", async () => {
    const attrs = ref<any>({ title: "Same", "data-value": false });
    const revision = ref(0);
    const wrapper = mount(defineComponent({ render () {
      return h(Vuetable, { apiMode: false, data: rows }, { default: () => h(VuetableColumn, { field: "name", label: String(revision.value), headerAttrs: attrs.value }) });
    } }));
    const header = wrapper.find("th").element;
    attrs.value.title = "Mutated";
    await nextTick();
    expect(wrapper.find("th").attributes("title")).toBe("Mutated");
    attrs.value = { title: "Mutated", "data-value": false };
    await nextTick();
    attrs.value.title = "New object";
    await nextTick();
    expect(wrapper.find("th").attributes("title")).toBe("New object");
    attrs.value.title = null;
    delete attrs.value["data-value"];
    await nextTick();
    expect(wrapper.find("th").attributes("title")).toBeUndefined();
    expect(wrapper.find("th").attributes("data-value")).toBeUndefined();
    expect(wrapper.find("th").element).toBe(header);
  });

  it("keeps fresh inline declaration objects stable across unrelated updates", async () => {
    const revision = ref(0);
    const wrapper = mount(defineComponent({ render () {
      return h(Vuetable, { apiMode: false, data: rows, "data-revision": revision.value }, { default: () => h(VuetableColumn, { field: "name", headerAttrs: { title: "Inline", "aria-hidden": false } }) });
    } }));
    const tableInstance = wrapper.findComponent(Vuetable).vm as any;
    const attrs = tableInstance.tableFields[0].headerAttrs;
    revision.value++;
    await nextTick();
    expect(wrapper.find("th").attributes("title")).toBe("Inline");
    expect(tableInstance.tableFields[0].headerAttrs).toBe(attrs);
  });
});
