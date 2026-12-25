import { enableAutoUnmount, mount } from "@vue/test-utils";
import { compile, defineComponent, h, nextTick, ref, Fragment } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import * as library from "../src/index";
import { useVuetableColumns } from "../src/components/useVuetableColumns";

const Column = (library as any).VuetableColumn || { name: "MissingColumn", render: () => null };
enableAutoUnmount(afterEach);

describe("declarative columns", () => {
  it.each(["ordinary", "service", "invalid-param", "invalid-options"])("stabilizes regenerated %s predicates within one declaration-input epoch", scenario => {
    const fields = ref<any[]>([]);
    const columns = useVuetableColumns({ fields, normalize: field => ({ ...field }), warn: vi.fn() });
    const option = { value: "new", label: "New" };
    const options = scenario === "invalid-options" ? [option, option] : [option];
    const epoch = {};
    const declare = (inputEpoch: object, title: string, wanted: string, label = "New") => {
      const predicate = (value: unknown) => value === wanted;
      columns.discover([h(Column, { field: scenario === "service" ? "__sequence" : "status", label: title,
        filter: { options: options.map(item => ({ ...item, label })), predicate, ...(scenario === "invalid-param" ? { param: "" } : {}) } })], inputEpoch);
      columns.reconcile();
      return predicate;
    };
    const initialPredicate = declare(epoch, "Before", "new");
    const originalFields = fields.value;
    const field = fields.value[0];
    const initialFilter = field.filter;
    declare(epoch, "After", "new");
    expect(field.title).toBe("After");
    expect(field.filter).toBe(initialFilter);
    expect(field.filter.predicate).toBe(initialPredicate);
    declare(epoch, "After", "new", "Renamed");
    expect(field.filter.options[0].label).toBe("Renamed");
    expect(field.filter.options).toHaveLength(options.length);
    if (scenario === "invalid-param") expect(field.filter.param).toBe("");
    const changedPredicate = declare({}, "After", "old", "Renamed");
    expect(field.filter.predicate).toBe(changedPredicate);
    expect(field.filter.predicate("old")).toBe(true);
    expect(fields.value).toBe(originalFields);
    expect(fields.value[0]).toBe(field);
  });
  it.each([false, true])("reports only newly introduced marker diagnostics across renders (silent=%s)", async silent => {
    const diagnostic = vi.spyOn(console, "error").mockImplementation(() => {});
    const markers = ref(["name", "name", "name", "", ""]);
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, fields: ["id"], data: [{ id: 1 }], loadOnStart: false, silent },
      slots: { default: () => markers.value.map(field => h(Column, { field })) }
    });
    const expected = silent ? [] : ["Duplicate VuetableColumn field: name. The first declaration wins.", "VuetableColumn requires a non-empty field."];
    try {
      await nextTick();
      expect(diagnostic.mock.calls.map(([message]) => message)).toEqual(expected);
      for (let revision = 0; revision < 3; revision++) {
        wrapper.vm.$forceUpdate();
        await nextTick();
      }
      expect(diagnostic.mock.calls.map(([message]) => message)).toEqual(expected);
      markers.value = [...markers.value, "id", "id"];
      await nextTick();
      expect(diagnostic.mock.calls.map(([message]) => message)).toEqual(silent ? [] : [...expected, "Duplicate VuetableColumn field: id. The first declaration wins."]);
      markers.value = [];
      await nextTick();
      diagnostic.mockClear();
      markers.value = ["name", "name", ""];
      await nextTick();
      expect(diagnostic.mock.calls.map(([message]) => message)).toEqual(expected);
    } finally { wrapper.unmount(); diagnostic.mockRestore(); }
  });

  it.each([[false, false], [false, true], [true, false], [true, true]])("adopts the first matching declaration on stable fields (fixed=%s, conditional=%s)", async (fixed, conditional) => {
    const declaration = `<VuetableColumn ${conditional ? "" : 'v-if="active"'} field="name"><template #header><b class="transition-header">head:{{ revision }}</b></template><template #default><b class="transition-cell">cell:{{ revision }}</b></template></VuetableColumn>`;
    const wrapper = mount(defineComponent({
      components: { Vuetable, VuetableColumn: Column },
      data: () => ({ fields: ["name", "other"], rows: [{ id: 1, name: "Ada", other: "B" }], active: false, revision: 0, fixed }),
      render: compile(`<Vuetable :api-mode="false" :fields="fields" :data="rows" :table-height="fixed ? '200px' : null">${conditional ? `<template v-if="active" #default>${declaration}</template>` : declaration}</Vuetable>`)
    }));
    const tableFields = (wrapper.findComponent(Vuetable).vm as any).tableFields;
    expect(wrapper.find("th").text()).toBe("Name");
    (wrapper.vm as any).active = true;
    await nextTick();
    expect(wrapper.find(".transition-header").text()).toBe("head:0");
    expect(wrapper.find(".transition-cell").text()).toBe("cell:0");
    expect((wrapper.findComponent(Vuetable).vm as any).tableFields).toBe(tableFields);
    (wrapper.vm as any).revision++;
    await nextTick();
    expect(wrapper.find(".transition-header").text()).toBe("head:1");
    (wrapper.vm as any).active = false;
    await nextTick();
    expect(wrapper.find("th").text()).toBe("Name");
    expect(wrapper.find("td").text()).toBe("Ada");
  });

  it.each([false, true])("keeps stateful component-field headers when columns reorder (fixed=%s)", async fixed => {
    const reverse = ref(false);
    let identities = 0;
    const CustomField = defineComponent({
      props: { isHeader: Boolean },
      data: () => ({ identity: ++identities }),
      render () { return h(this.isHeader ? "th" : "td", { "data-custom": "yes" }, String(this.identity)); }
    });
    const wrapper = mount(defineComponent({ render () {
      return h(Vuetable, { apiMode: false, data: [{ id: 1, other: "B" }], tableHeight: fixed ? "200px" : null }, {
        default: () => (reverse.value ? ["other", "__custom"] : ["__custom", "other"]).map(field => h(Column, { key: field, field }))
      });
    } }), { global: { components: { "vuetable-field-custom": CustomField } } });
    const header = wrapper.find('th[data-custom="yes"]').element;
    const body = wrapper.find('td[data-custom="yes"]').element;
    reverse.value = true;
    await nextTick();
    expect(wrapper.find('td[data-custom="yes"]').element).toBe(body);
    expect(wrapper.find('th[data-custom="yes"]').element).toBe(header);
    expect(identities).toBe(2);
  });

  it("discovers markers without mounting them and renders scoped templates", () => {
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, data: [{ id: 1, name: "Ada" }] },
      slots: { default: () => h(Column, { field: "name", label: "Customer", sortable: "", width: "180px", class: "shared", headerClass: "heading", cellClass: "cell" }, {
        header: ({ column, index }: any) => h("strong", `${column.title}:${index}`),
        default: ({ row, index, column }: any) => h("b", `${row.name}:${index}:${column.name}`)
      }) }
    });
    expect(wrapper.find("th strong").text()).toBe("Customer:0");
    expect(wrapper.find("td b").text()).toBe("Ada:0:name");
    expect(wrapper.find("th").classes()).toEqual(expect.arrayContaining(["shared", "heading", "sortable"]));
    expect(wrapper.find("td").classes()).toEqual(expect.arrayContaining(["shared", "cell"]));
    expect(wrapper.find("col").attributes("style")).toContain("180px");
    expect(wrapper.findComponent(Column).exists()).toBe(false);
  });

  it("keeps explicit fields authoritative, including empty arrays", async () => {
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, data: [{ name: "Ada", id: 1 }], fields: [{ name: "name", title: "Explicit" }] },
      slots: { default: () => [h(Column, { field: "id" }), h(Column, { field: "name", label: "Ignored" }, { default: ({ row }: any) => row.name + "!" })] }
    });
    expect(wrapper.find("th").text()).toBe("Explicit");
    expect(wrapper.find("td").text()).toBe("Ada!");
    await wrapper.setProps({ fields: [] });
    expect(wrapper.findAll("td")).toHaveLength(0);
    await wrapper.setProps({ fields: undefined });
    expect(wrapper.findAll("td").map(cell => cell.text())).toEqual(["1", "Ada!"]);
  });

  it("updates fragments, keyed order and captured closures while retaining imperative visibility", async () => {
    const suffix = ref("one");
    const reverse = ref(false);
    const visible = ref(true);
    const wrapper = mount(defineComponent({ render () {
      const captured = suffix.value;
      const names = reverse.value ? ["other", "name"] : ["name", "other"];
      return h(Vuetable, { apiMode: false, data: [{ id: 1, name: "Ada", other: "B" }], tableHeight: "200px" }, {
        default: () => h(Fragment, names.map(field => h(Column, { key: field, field, label: captured, visible: visible.value }, {
          header: () => captured,
          default: ({ row }: any) => row[field] + captured
        })))
      });
    } }));
    expect(wrapper.find("td").text()).toBe("Adaone");
    (wrapper.findComponent(Vuetable).vm as any).hideField(0);
    await nextTick();
    suffix.value = "two";
    reverse.value = true;
    await nextTick();
    expect(wrapper.findAll("td").map(cell => cell.text())).toEqual(["Btwo"]);
    expect(wrapper.find("th").text()).toBe("two");
    visible.value = false;
    await nextTick();
    visible.value = true;
    await nextTick();
    expect(wrapper.findAll("td").map(cell => cell.text())).toEqual(["Btwo", "Adatwo"]);
  });

  it("uses first duplicate, empty templates and named-slot priority", async () => {
    const diagnostic = vi.spyOn(console, "error").mockImplementation(() => {});
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, data: [{ id: 1, name: "Ada" }] },
      slots: {
        default: () => [h(Column, { field: "id" }, { default: () => [] }), h(Column, { field: "name", label: "First" }, { default: () => "declaration" }), h(Column, { field: "name", label: "Second" })],
        name: () => "legacy"
      }
    });
    expect(wrapper.findAll("td").map(cell => cell.text())).toEqual(["", "legacy"]);
    expect(wrapper.findAll("th")[1].text()).toBe("First");
    expect(diagnostic).toHaveBeenCalled();
    await nextTick();
    diagnostic.mockRestore();
  });

  it.each([false, true])("refreshes captured header and body templates with identical metadata (fixed=%s)", async fixed => {
    const revision = ref(0);
    const wrapper = mount(defineComponent({ render () {
      const captured = revision.value;
      return h(Vuetable, { apiMode: false, data: [{ id: 1 }], tableHeight: fixed ? "200px" : null }, {
        default: () => h(Column, { field: "id" }, { header: () => `head:${captured}`, default: () => `body:${captured}` })
      });
    } }));
    await nextTick();
    const field = (wrapper.findComponent(Vuetable).vm as any).tableFields[0];
    revision.value++;
    await nextTick();
    expect(wrapper.find("th").text()).toBe("head:1");
    expect(wrapper.find("td").text()).toBe("body:1");
    expect((wrapper.findComponent(Vuetable).vm as any).tableFields[0]).toBe(field);
  });

  it("preserves keyed stateful cells across reorders and ignores DOM/component wrappers", async () => {
    const reverse = ref(false);
    let mounted = 0;
    const Cell = defineComponent({ props: ["value"], data: () => ({ identity: ++mounted }), render () { return h("b", `${this.value}:${this.identity}`); } });
    const wrapper = mount(defineComponent({ render () {
      const names = reverse.value ? ["other", "name"] : ["name", "other"];
      return h(Vuetable, { apiMode: false, data: [{ id: 1, name: "Ada", other: "B" }] }, {
        default: () => [names.map(field => h(Column, { key: field, field }, { default: ({ row }: any) => h(Cell, { value: row[field] }) })), h("div", [h(Column, { field: "ignored" })])]
      });
    } }));
    await nextTick();
    const original = wrapper.findAll("b").map(cell => cell.element);
    reverse.value = true;
    await nextTick();
    expect(wrapper.findAll("b").map(cell => cell.element)).toEqual(original.reverse());
    expect(mounted).toBe(2);
    expect(wrapper.findAll("td").map(cell => cell.text())).toEqual(["B:2", "Ada:1"]);
  });

  it("supports custom table headers, component priority and the standard factory", () => {
    const ComponentField = defineComponent({ props: ["isHeader"], render () { return h(this.isHeader ? "th" : "td", "component"); } });
    const Factory = library.createVuetable();
    const wrapper = mount(Factory, {
      props: { apiMode: false, data: [{ id: 1, name: "Ada" }], fields: [{ name: ComponentField }, "name"] },
      slots: {
        tableHeader: () => h("tr", [h("th", "custom")]),
        default: () => h(Column, { field: "name" }, { header: () => "ignored", default: ({ row }: any) => row.name })
      }
    });
    expect(wrapper.find("th").text()).toBe("custom");
    expect(wrapper.findAll("td").map(cell => cell.text())).toEqual(["component", "Ada"]);
  });

  it("keeps sorting and active icons when a custom header replaces the title", async () => {
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, data: [{ id: 1 }], css: { sortableIcon: "" } },
      slots: { default: () => h(Column, { field: "id", sortable: true }, { header: () => "Custom" }) }
    });
    expect(wrapper.find("th .sort-icon").exists()).toBe(false);
    await wrapper.find("th").trigger("click");
    expect(wrapper.find("th").text()).toBe("Custom");
    expect(wrapper.find("th").classes()).toContain("sorted-asc");
    expect(wrapper.find("th .sort-icon").exists()).toBe(true);
  });

  it("uses sort-field only for sortable declarations and normalizes bare Boolean props", () => {
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, data: [{ id: 1, name: "Ada" }] },
      slots: { default: () => [
        h(Column, { field: "id", "sort-field": "identifier", sortable: "sortable", visible: "visible" }),
        h(Column, { field: "name", "sort-field": "customer", sortable: false })
      ] }
    });
    const fields = (wrapper.vm as any).tableFields;
    expect(fields[0].sortField).toBe("identifier");
    expect(fields[0].visible).toBe(true);
    expect(fields[1].sortField).toBe(null);
    expect(wrapper.findAll("th")[1].classes()).not.toContain("sortable");
  });
});
