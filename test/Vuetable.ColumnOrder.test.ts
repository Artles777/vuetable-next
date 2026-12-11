import { enableAutoUnmount, mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import VuetableColumn from "../src/components/VuetableColumn";
import { useVuetableFixedColumnOrder } from "../src/components/useVuetableFixedColumns";
import type { VuetableFixedField } from "../src/components/useVuetableFixedColumns";

enableAutoUnmount(afterEach);

const namesOf = (table: any) => table.tableFields.map((field: any) => field.name);
const bodyText = (wrapper: ReturnType<typeof mount>) => wrapper.findAll("tbody td").map(cell => cell.text());

describe("columnOrder", () => {
  it("reacts to explicit order replacements and mutations without changing source fields or hidden indices", async () => {
    const fields = ["id", { name: "hidden", visible: false }, "name", "email"];
    const order = ref<string[] | undefined>(["email", "hidden"]);
    const wrapper = mount(defineComponent({ render () {
      return h(Vuetable, { apiMode: false, loadOnStart: false, fields, columnOrder: order.value, data: [{ id: 1, name: "Ada", email: "ada@example.test" }] });
    } }));
    const table = wrapper.findComponent(Vuetable).vm as any;
    const natural = [...table.tableFields].sort((first, second) => first.$_index - second.$_index);
    expect(namesOf(table)).toEqual(["email", "hidden", "id", "name"]);
    expect(bodyText(wrapper)).toEqual(["ada@example.test", "1", "Ada"]);
    order.value = ["name", "id"];
    await nextTick();
    expect(namesOf(table)).toEqual(["name", "id", "hidden", "email"]);
    order.value.reverse();
    await nextTick();
    expect(namesOf(table)).toEqual(["id", "name", "hidden", "email"]);
    order.value = undefined;
    await nextTick();
    expect(namesOf(table)).toEqual(["id", "name", "hidden", "email"]);
    expect(table.tableFields.every((field: any) => field === natural[field.$_index])).toBe(true);
    expect(fields).toEqual(["id", { name: "hidden", visible: false }, "name", "email"]);
  });

  it("reacts to declarative order while retaining stateful cell and header slots through declaration changes", async () => {
    const declarations = ref(["id", "name"]);
    const order = ref<string[] | undefined>(["name"]);
    const revision = ref(0);
    let identities = 0;
    const Stateful = defineComponent({
      props: { label: String },
      data: () => ({ identity: ++identities }),
      render () { return h("span", { "data-identity": this.identity }, this.label); }
    });
    const wrapper = mount(defineComponent({ render () {
      return h(Vuetable, { apiMode: false, loadOnStart: false, columnOrder: order.value, data: [{ id: 1, name: "Ada", email: "ada@example.test" }] }, {
        default: () => declarations.value.map(field => h(VuetableColumn, { key: field, field }, {
          header: () => h(Stateful, { label: `head:${field}:${revision.value}` }),
          default: ({ row }: any) => h(Stateful, { label: `cell:${row[field]}:${revision.value}` })
        }))
      });
    } }));
    const table = wrapper.findComponent(Vuetable).vm as any;
    expect(namesOf(table)).toEqual(["name", "id"]);
    const nameField = table.tableFields[0];
    const nameHeader = wrapper.findAll("thead th")[0].find("span").element;
    const nameCell = wrapper.findAll("tbody td")[0].find("span").element;
    const identityCount = identities;
    order.value = ["id", "name"];
    await nextTick();
    expect(namesOf(table)).toEqual(["id", "name"]);
    expect(wrapper.findAll("thead th")[1].find("span").element).toBe(nameHeader);
    expect(wrapper.findAll("tbody td")[1].find("span").element).toBe(nameCell);
    expect(identities).toBe(identityCount);
    declarations.value = ["email", "name", "id"];
    order.value = ["email", "name"];
    revision.value++;
    await nextTick();
    expect(namesOf(table)).toEqual(["email", "name", "id"]);
    expect(table.tableFields[1]).toBe(nameField);
    expect(table.tableFields[1].$_columnKey).toBe("name");
    expect(wrapper.findAll("thead th")[1].find("span").element).toBe(nameHeader);
    expect(wrapper.findAll("tbody td")[1].find("span").element).toBe(nameCell);
    expect(bodyText(wrapper)).toEqual(["cell:ada@example.test:1", "cell:Ada:1", "cell:1:1"]);
    declarations.value = ["id", "email"];
    await nextTick();
    expect(namesOf(table)).toEqual(["email", "id"]);
    order.value = undefined;
    await nextTick();
    expect(namesOf(table)).toEqual(["email", "id"]);
  });

  it.each([false, true])("retains uncontrolled updates through unrelated renders and new fields (declarative=%s)", async declarative => {
    const fields = ref(["id", "name"]);
    const revision = ref(0);
    const wrapper = mount(defineComponent({ render () {
      return h(Vuetable, { apiMode: false, loadOnStart: false, fields: declarative ? undefined : fields.value, class: `revision-${revision.value}`, data: [{ id: 1, name: "Ada", email: "ada@example.test" }] }, declarative ? {
        default: () => fields.value.map(field => h(VuetableColumn, { key: field, field }, {
          default: ({ row }: any) => h("span", `${row[field]}:${revision.value}`)
        }))
      } : {});
    } }));
    const table = wrapper.findComponent(Vuetable).vm as any;
    const next = ["email", "name"];
    const emitted = JSON.stringify(wrapper.findComponent(Vuetable).emitted());
    expect(table.setColumnOrder(next)).toBe(true);
    expect(JSON.stringify(wrapper.findComponent(Vuetable).emitted())).toBe(emitted);
    expect(next).toEqual(["email", "name"]);
    next.reverse();
    await nextTick();
    expect(namesOf(table)).toEqual(["name", "id"]);
    revision.value++;
    await nextTick();
    expect(namesOf(table)).toEqual(["name", "id"]);
    fields.value = ["id", "email", "name"];
    await nextTick();
    expect(namesOf(table)).toEqual(["email", "name", "id"]);
    if (declarative) expect(bodyText(wrapper)).toEqual(["ada@example.test:1", "Ada:1", "1:1"]);
    expect(table.setColumnOrder(Object.freeze(["id"]) as readonly string[])).toBe(true);
    await nextTick();
    expect(namesOf(table)).toEqual(["id", "email", "name"]);
  });

  it("refuses local changes under empty or populated external control and follows accepted prop changes", async () => {
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, loadOnStart: false, fields: ["id", "name", "email"] }
    });
    const table = wrapper.vm as any;
    expect(table.setColumnOrder(["email"])).toBe(true);
    await nextTick();
    expect(namesOf(table)).toEqual(["email", "id", "name"]);
    const empty: string[] = [];
    await wrapper.setProps({ columnOrder: empty });
    expect(namesOf(table)).toEqual(["id", "name", "email"]);
    expect(table.setColumnOrder(["name"])).toBe(false);
    expect(empty).toEqual([]);
    await nextTick();
    expect(namesOf(table)).toEqual(["id", "name", "email"]);
    const accepted = Object.freeze(["name", "email"]);
    await wrapper.setProps({ columnOrder: accepted as unknown as string[] });
    expect(namesOf(table)).toEqual(["name", "email", "id"]);
    expect(table.setColumnOrder(["id"])).toBe(false);
    expect(accepted).toEqual(["name", "email"]);
    await wrapper.setProps({ columnOrder: [] });
    await wrapper.setProps({ columnOrder: undefined });
    expect(namesOf(table)).toEqual(["id", "name", "email"]);
    expect(table.setColumnOrder(["email"])).toBe(true);
    await nextTick();
    expect(namesOf(table)).toEqual(["email", "id", "name"]);
  });

  it("retains the last synchronous defensive copy when external control is removed after an in-place edit", async () => {
    const controlled = ref(["email", "id"]);
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, loadOnStart: false, fields: ["id", "name", "email"], columnOrder: controlled.value }
    });
    expect(namesOf(wrapper.vm)).toEqual(["email", "id", "name"]);
    controlled.value.splice(0, 2, "name");
    await wrapper.setProps({ columnOrder: undefined });
    expect(namesOf(wrapper.vm)).toEqual(["name", "id", "email"]);
    controlled.value.unshift("email");
    await nextTick();
    expect(namesOf(wrapper.vm)).toEqual(["name", "id", "email"]);
    expect((wrapper.vm as any).setColumnOrder(["id"])).toBe(true);
    await nextTick();
    expect(namesOf(wrapper.vm)).toEqual(["id", "name", "email"]);
  });

  it.each([false, true])("normalizes built-in aliases and ignores unknown or repeated tokens (declarative=%s)", async declarative => {
    const fields = ["id", "__handle", "name", "__sequence"];
    const wrapper = mount(Vuetable, {
      props: {
        apiMode: false, loadOnStart: false, fields: declarative ? undefined : fields,
        columnOrder: ["missing", "__sequence", "vuetable-field-sequence", "name", "name", "__handle"],
        data: [{ id: 1, name: "Ada" }]
      },
      slots: declarative ? { default: () => fields.map(field => h(VuetableColumn, { key: field, field })) } : {}
    });
    expect(namesOf(wrapper.vm)).toEqual(["vuetable-field-sequence", "name", "vuetable-field-handle", "id"]);
    await wrapper.setProps({ columnOrder: ["__handle", "vuetable-field-handle", "id"] });
    expect(namesOf(wrapper.vm)).toEqual(["vuetable-field-handle", "id", "name", "vuetable-field-sequence"]);
    await wrapper.setProps({ columnOrder: [] });
    expect(namesOf(wrapper.vm)).toEqual(["id", "vuetable-field-handle", "name", "vuetable-field-sequence"]);
  });

  it("uses the configured field prefix when resolving aliases", () => {
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, loadOnStart: false, fields: ["id", "__handle", "name"], fieldPrefix: "custom-", columnOrder: ["__handle", "custom-handle", "id"], data: [] }
    });
    expect(namesOf(wrapper.vm)).toEqual(["custom-handle", "id", "name"]);
  });

  it.each(["edges", "in-place"] as const)("keeps the original array identity by default in %s mode", fixedMode => {
    const fields = ref<VuetableFixedField[]>([{ name: "id", visible: true }, { name: "name", visible: true }]);
    const wrapper = mount(defineComponent({ setup () {
      return useVuetableFixedColumnOrder({ fields, mode: ref(fixedMode), warn: vi.fn() });
    }, render: () => null }));
    expect((wrapper.vm as any).orderedFields).toBe(fields.value);
    const table = mount(Vuetable, { props: { apiMode: false, loadOnStart: false, fields: ["id", "name"] } });
    expect(table.props("columnOrder")).toBeUndefined();
  });

  it("orders candidates without mutating source arrays or changing duplicate-name and object-field keys", async () => {
    const componentName = defineComponent({ render: () => null });
    const fields = ref<VuetableFixedField[]>([
      { name: "id", visible: true }, { name: "name", visible: true },
      { name: componentName, visible: true }, { name: "name", visible: true }
    ]);
    const order = ref<string[] | undefined>(["name", "name", "missing"]);
    const wrapper = mount(defineComponent({ setup () {
      return useVuetableFixedColumnOrder({ fields, order, mode: ref("in-place"), warn: vi.fn() });
    }, render: () => null }));
    const instance = wrapper.vm as any;
    const natural = [...fields.value];
    const keys = natural.map(field => instance.getColumnKey(field));
    expect(instance.orderedFields).toEqual([natural[1], natural[3], natural[0], natural[2]]);
    order.value = ["id"];
    await nextTick();
    expect(instance.orderedFields).toEqual(natural);
    expect(fields.value.every((field, index) => field === natural[index])).toBe(true);
    expect(natural.map(field => instance.getColumnKey(field))).toEqual(keys);
    order.value = undefined;
    await nextTick();
    expect(instance.orderedFields).toBe(fields.value);
  });

  it.each([false, true])("keeps natural fixed activation, explicit ranks and right reversal across order updates (declarative=%s)", async declarative => {
    const fields = ref([
      { name: "middle" }, { name: "leftAuto", fixed: "left" }, { name: "leftNext", fixed: "left" }, { name: "leftOne", fixed: "left", fixedOrder: 1 },
      { name: "rightAuto", fixed: "right" }, { name: "rightNext", fixed: "right" }, { name: "rightOne", fixed: "right", fixedOrder: 1 }, { name: "other" }
    ]);
    const order = ref(["other", "leftNext", "leftAuto", "rightNext", "rightAuto", "middle"]);
    const mode = ref("edges");
    const wrapper = mount(defineComponent({ render () {
      return h(Vuetable, { apiMode: false, loadOnStart: false, fields: declarative ? undefined : fields.value, fixedMode: mode.value, columnOrder: order.value, data: [{ id: 1 }] }, declarative ? {
        default: () => fields.value.map(field => h(VuetableColumn, { key: field.name, field: field.name, fixed: field.fixed, fixedOrder: field.fixedOrder }))
      } : {});
    } }));
    const table = wrapper.findComponent(Vuetable).vm as any;
    const expectedEdges = ["leftOne", "leftAuto", "leftNext", "other", "middle", "rightNext", "rightAuto", "rightOne"];
    expect(namesOf(table)).toEqual(expectedEdges);
    const originalFields = new Map(table.tableFields.map((field: any) => [field.name, field]));
    order.value = ["rightAuto", "leftNext", "middle", "other", "rightNext", "leftAuto"];
    await nextTick();
    expect(namesOf(table)).toEqual(["leftOne", "leftAuto", "leftNext", "middle", "other", "rightNext", "rightAuto", "rightOne"]);
    expect(table.tableFields.every((field: any) => field === originalFields.get(field.name))).toBe(true);
    mode.value = "in-place";
    await nextTick();
    expect(namesOf(table)).toEqual(["rightAuto", "leftNext", "middle", "other", "rightNext", "leftAuto", "leftOne", "rightOne"]);
    mode.value = "edges";
    await nextTick();
    expect(namesOf(table)).toEqual(["leftOne", "leftAuto", "leftNext", "middle", "other", "rightNext", "rightAuto", "rightOne"]);
    fields.value[0].fixed = "left";
    await nextTick();
    expect(namesOf(table)).toEqual(["leftOne", "leftAuto", "leftNext", "middle", "other", "rightNext", "rightAuto", "rightOne"]);
    expect(fields.value.map(field => field.name)).toEqual(["middle", "leftAuto", "leftNext", "leftOne", "rightAuto", "rightNext", "rightOne", "other"]);
  });
});
