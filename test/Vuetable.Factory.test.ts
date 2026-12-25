import { readFileSync } from "node:fs";
import { mount } from "@vue/test-utils";
import { compile, defineComponent, h, markRaw, nextTick, reactive, ref } from "vue";
import * as Vue from "vue";
import { createVuetable, Vuetable } from "../src/index";
import verifyFactory from "./consumers/factory.cjs";

describe("Vue 3 fixed-event factory", () => {
  const wrappers: ReturnType<typeof mount>[] = [];
  const props = { fields: ["name"], apiMode: false, loadOnStart: false };
  const listen = (name: string) => `on${name[0].toUpperCase()}${name.slice(1)}`;
  const renderTable = (component: any, extra: any = {}, attrs: any = {}, global: any = {}) => {
    const wrapper = mount(component, { props: { ...props, ...extra }, attrs, global });
    wrappers.push(wrapper);
    return wrapper;
  };
  afterEach(() => {
    wrappers.splice(0).forEach(wrapper => wrapper.unmount());
    vi.restoreAllMocks();
  });

  it("QR001 runs the packed-consumer listener assertions against source", async () => {
    const result = await verifyFactory(Vue, { createVuetable, Vuetable });
    expect(result.rootListeners).toBe(true);
    expect(result.legacyCheckbox).toBe(true);
  });

  it("clones compiled options without install or shared mutations and declares every literal built-in", () => {
    const original = { ...Vuetable };
    const first = createVuetable();
    const second = createVuetable({ eventPrefix: "audit/", events: ["custom", "custom", "row-clicked"] });
    expect(first).not.toBe(second);
    expect(first.props).not.toBe(Vuetable.props);
    expect(first.props.eventPrefix).not.toBe(Vuetable.props.eventPrefix);
    for (const key of ["setup", "render", "components", "__scopeId"]) expect(first[key]).toBe(Vuetable[key]);
    expect(first).not.toHaveProperty("extends");
    expect(first).not.toHaveProperty("install");
    expect(Vuetable).toEqual(original);
    const source = readFileSync("src/components/Vuetable.vue", "utf8");
    const literalBuiltin = [...new Set([...source.matchAll(/fireEvent\("([^"]+)"/g)].map(match => match[1]))];
    expect(literalBuiltin).toHaveLength(21);
    const builtin = [...literalBuiltin, "checkbox-toggled-custom"];
    expect(builtin).toHaveLength(22);
    expect(first.emits).toEqual(expect.arrayContaining(builtin.map(name => `vuetable:${name}`)));
    expect(second.emits).toEqual(expect.arrayContaining([...builtin.map(name => `audit/${name}`), "audit/custom"]));
    expect(new Set(first.emits).size).toBe(first.emits.length);
    expect(new Set(second.emits).size).toBe(second.emits.length);
    expect(second.props.eventPrefix.default).toBe("audit/");
  });

  it.each(["auditTable:", "audit-table-", ""])("OpusR2-001 skips compiled listener churn with prefix %j", async prefix => {
    const warnings = vi.spyOn(console, "warn").mockImplementation(() => {});
    const Table = createVuetable({ eventPrefix: prefix, events: ["custom-event", "custom-event", "customEvent"] });
    const render = compile(`<component :is="Table" v-bind="tableProps" @${prefix}row-clicked="payload => received(current, payload)" @${prefix}custom-event.once="payload => once(current, payload)" />`);
    const revision = ref(0);
    const rowClass = vi.fn(() => "row");
    const received = vi.fn();
    const once = vi.fn();
    const rows = reactive([{ id: 1, name: "Alpha" }, { id: 2, name: "Beta" }]);
    const tableProps = { ...props, data: rows, rowClass };
    const Parent = defineComponent({ setup: () => () => render({ Table, tableProps, current: revision.value, received, once }, []) });
    const parent = mount(Parent);
    wrappers.push(parent);
    await nextTick();
    expect(rowClass).toHaveBeenCalledTimes(2);
    rowClass.mockClear();
    for (let index = 1; index <= 5; index++) {
      revision.value = index;
      await nextTick();
    }
    expect(rowClass).not.toHaveBeenCalled();
    await parent.find("tbody tr").trigger("click");
    expect(received).toHaveBeenCalledTimes(1);
    expect(received.mock.calls[0][0]).toBe(5);
    expect(received.mock.calls[0][1].data).toBe(rows[0]);
    const table = parent.findComponent(Table);
    table.vm.fireEvent("custom-event", rows[0]);
    table.vm.fireEvent("custom-event", rows[1]);
    expect(once).toHaveBeenCalledTimes(1);
    expect(once).toHaveBeenCalledWith(5, rows[0]);
    expect(table.emitted(`${prefix}custom-event`)?.[0][0]).toBe(rows[0]);
    expect(new Set(Table.emits).size).toBe(Table.emits.length);
    expect(warnings).not.toHaveBeenCalled();
  });

  it("OpusR2-003 retains the default legacy custom checkbox event without listener churn or warnings", async () => {
    const warnings = vi.spyOn(console, "warn").mockImplementation(() => {});
    const Table = createVuetable();
    const revision = ref(0);
    const rowClass = vi.fn(() => "row");
    const received = vi.fn();
    const rows = reactive([{ id: 1, name: "Alpha" }, { id: 2, name: "Beta" }]);
    const tableProps = { ...props, data: rows, rowClass };
    const Parent = defineComponent({ setup: () => () => {
      const current = revision.value;
      return h(Table, { ...tableProps, "onVuetable:checkboxToggledCustom": (...payload: unknown[]) => received(current, ...payload) });
    } });
    const parent = mount(Parent);
    wrappers.push(parent);
    await nextTick();
    rowClass.mockClear();
    for (let index = 1; index <= 5; index++) {
      revision.value = index;
      await nextTick();
    }
    expect(rowClass).not.toHaveBeenCalled();
    const table = parent.findComponent(Table);
    table.vm.fireEvent("checkbox-toggled-custom", true, "selection", rows[0]);
    expect(received).toHaveBeenCalledTimes(1);
    expect(received).toHaveBeenCalledWith(5, true, "selection", rows[0]);
    expect(table.emitted("vuetable:checkbox-toggled-custom")).toEqual([[true, "selection", rows[0]]]);
    expect(received.mock.calls[0][3]).toBe(rows[0]);
    expect(warnings).not.toHaveBeenCalled();
  });

  it("skips two-row renders for five inline callback updates but calls the latest handler", async () => {
    const Table = createVuetable();
    const revision = ref(0);
    const rowClass = vi.fn(() => "row");
    const received: number[] = [];
    const rows = reactive([{ id: 1, name: "Alpha" }, { id: 2, name: "Beta" }]);
    const fields = ["name"];
    const Parent = defineComponent({ setup: () => () => {
      const current = revision.value;
      return h(Table, { ...props, fields, data: rows, rowClass, "onVuetable:row-clicked": () => received.push(current) });
    } });
    const parent = mount(Parent);
    wrappers.push(parent);
    await nextTick();
    expect(rowClass).toHaveBeenCalledTimes(2);
    rowClass.mockClear();
    for (let index = 1; index <= 5; index++) {
      revision.value = index;
      await nextTick();
    }
    expect(rowClass).not.toHaveBeenCalled();
    await parent.find("tbody tr").trigger("click");
    expect(received).toEqual([5]);
    rows[0].name = "Updated";
    await nextTick();
    expect(parent.text()).toContain("Updated");
    expect(rowClass).toHaveBeenCalledTimes(2);
  });

  it("retains data and field updates, slots, refs and field/detail table ancestry", async () => {
    let fieldParent: any;
    let detailParent: any;
    const Field = markRaw(defineComponent({ mounted () { fieldParent = this.$parent; }, render: () => h("span", "Field") }));
    const Detail = markRaw(defineComponent({ mounted () { detailParent = this.$parent.vuetable; }, render: () => h("span", "Detail") }));
    const wrapper = renderTable(createVuetable(), {
      fields: [{ name: Field }, { name: "name" }], data: [{ id: 1, name: "Alpha" }], detailRowComponent: Detail
    });
    await nextTick();
    expect(fieldParent).toBe(wrapper.vm.$.proxy);
    expect(wrapper.vm.$refs.bodyWrapper).toBe(wrapper.vm.bodyWrapper);
    expect(wrapper.vm.bodyWrapper).toBeInstanceOf(HTMLElement);
    wrapper.vm.showDetailRow(1);
    await nextTick();
    expect(detailParent).toBe(wrapper.vm.$.proxy);
    expect(wrapper.text()).toContain("Detail");
    await wrapper.setProps({ data: [{ id: 2, name: "Beta", code: "B" }] });
    expect(wrapper.text()).toContain("Beta");
    await wrapper.setProps({ fields: ["code"] });
    expect(wrapper.find("tbody").text()).toBe("B");
    const slotted = mount(createVuetable(), { props: { ...props, fields: [{ name: "name", title: "Title" }], data: [{ id: 1, name: "Slot" }] }, slots: { tableFooter: () => h("tr", [h("td", "Footer")]) } });
    wrappers.push(slotted);
    expect(slotted.find("tfoot").text()).toBe("Footer");
  });

  it.each(["vuetable:", "audit-table/", ""])("uses native emits with prefix %j, custom names, once and unchanged payloads", prefix => {
    const payload = { id: 1 };
    const callback = vi.fn();
    const once = vi.fn();
    const wrapper = renderTable(createVuetable({ eventPrefix: prefix, events: ["custom"] }), {}, {
      [listen(`${prefix}custom`)]: callback, [listen(`${prefix}custom`) + "Once"]: once
    });
    wrapper.vm.fireEvent("custom", payload, 42);
    wrapper.vm.fireEvent("custom", payload, 43);
    expect(callback).toHaveBeenCalledTimes(2);
    expect(callback.mock.calls[0][0]).toBe(payload);
    expect(once).toHaveBeenCalledTimes(1);
    expect(wrapper.emitted(`${prefix}custom`)?.[0]).toEqual([payload, 42]);
    expect(wrapper.emitted(`${prefix}custom`)?.[0][0]).toBe(payload);
    const row = { id: 3, name: "Row" };
    const event = new MouseEvent("click");
    wrapper.vm.onRowClicked(row, 2, event);
    const emitted = wrapper.emitted(`${prefix}row-clicked`)?.[0][0] as any;
    expect(emitted.data).toBe(row);
    expect(emitted.event).toBe(event);
    expect(emitted.index).toBe(2);
    wrapper.vm.onFieldEvent("action", payload);
    const relay = wrapper.emitted(`${prefix}field-event`)?.[0];
    expect(relay?.[1]).toBe(payload);
    expect(relay?.[2]).toBe(wrapper.vm.$.proxy);
  });

  it("routes thrown and rejected listeners through Vue errorHandler while recording emissions", async () => {
    const thrown = new Error("sync listener");
    const rejected = new Error("async listener");
    const errors: unknown[] = [];
    const wrapper = renderTable(createVuetable({ events: ["sync", "async"] }), {}, {
      "onVuetable:sync": () => { throw thrown; },
      "onVuetable:async": () => Promise.reject(rejected)
    }, { config: { errorHandler: (error: unknown) => errors.push(error) } });
    wrapper.vm.fireEvent("sync", 1);
    wrapper.vm.fireEvent("async", 2);
    await Promise.resolve();
    expect(errors).toEqual([thrown, rejected]);
    expect(wrapper.emitted("vuetable:sync")).toEqual([[1]]);
    expect(wrapper.emitted("vuetable:async")).toEqual([[2]]);
  });

  it("tracks nested reactive row values in normal fields and scoped field slots", async () => {
    const rows = reactive([{ id: 1, profile: { name: "Nested" } }]);
    const wrapper = mount(createVuetable(), {
      props: { ...props, fields: ["profile.name", "display"], data: rows },
      slots: { display: ({ rowData }: any) => h("strong", rowData.profile.name) }
    });
    wrappers.push(wrapper);
    expect(wrapper.find("strong").text()).toBe("Nested");
    rows[0].profile.name = "Nested changed";
    await nextTick();
    expect(wrapper.find("tbody td").text()).toBe("Nested changed");
    expect(wrapper.find("strong").text()).toBe("Nested changed");
  });

  it("warns about undeclared factory events and prefix overrides, leaving generic dynamic events warning-free", () => {
    const warnings = vi.spyOn(console, "warn").mockImplementation(() => {});
    const wrapper = renderTable(createVuetable());
    wrapper.vm.fireEvent("unknown");
    expect(warnings.mock.calls.flat().join(" ")).toContain("neither declared");
    warnings.mockClear();
    renderTable(createVuetable(), { eventPrefix: "unsupported:" });
    expect(warnings.mock.calls.flat().join(" ")).toContain("eventPrefix");
    warnings.mockClear();
    const generic = renderTable(Vuetable, { eventPrefix: "dynamic:" });
    generic.vm.fireEvent("unknown");
    expect(warnings).not.toHaveBeenCalled();
  });

  it("forwards ordinary root attrs and undeclared native clicks", async () => {
    const click = vi.fn();
    const wrapper = renderTable(createVuetable(), {}, { id: "table", title: "Title", "data-test": "root", class: "extra", onClick: click });
    expect(wrapper.attributes()).toMatchObject({ id: "table", title: "Title", "data-test": "root" });
    expect(wrapper.classes()).toContain("extra");
    await wrapper.trigger("click");
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("does not forward a declared empty-prefix click listener to the DOM", async () => {
    const click = vi.fn();
    const wrapper = renderTable(createVuetable({ eventPrefix: "", events: ["click"] }), {}, { onClick: click });
    await wrapper.trigger("click");
    expect(click).not.toHaveBeenCalled();
    wrapper.vm.fireEvent("click", "payload");
    expect(click).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledWith("payload");
    expect(wrapper.emitted("click")).toEqual([["payload"]]);
  });

  it.each([
    ["click", "onClick", "click"],
    ["key", "onKeydownCapture", "keydown"],
    ["mouse", "onMouseover", "mouseover"],
    ["", "onFocusin", "focusin"],
    ["", "onFocusout", "focusout"],
    ["", "onTransitionend", "transitionend"],
    ["", "onFocusinOnceCapture", "focusin"],
    ["custom", "on:custom-event", "custom-event"]
  ])("QR001 forwards undeclared factory DOM listener %s/%s unchanged", (eventPrefix, name, type) => {
    const callback = vi.fn();
    const wrapper = renderTable(createVuetable({ eventPrefix }), {}, { [name]: callback });
    expect(wrapper.vm.getRootAttrs()[name]).toBe(callback);
    const child = wrapper.element.querySelector("table")!;
    const event = new Event(type, { bubbles: !name.includes("Capture") });
    child.dispatchEvent(event);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith(event);
    child.dispatchEvent(new Event(type, { bubbles: !name.includes("Capture") }));
    expect(callback).toHaveBeenCalledTimes(name.includes("Once") ? 1 : 2);
  });

  it("QR001 keeps declared empty-prefix custom and click listeners component-only", () => {
    const custom = vi.fn();
    const click = vi.fn();
    const wrapper = renderTable(createVuetable({ eventPrefix: "", events: ["custom", "click"] }), {}, { onCustom: custom, onClick: click });
    wrapper.element.dispatchEvent(new Event("custom"));
    wrapper.element.dispatchEvent(new Event("click"));
    expect(custom).not.toHaveBeenCalled();
    expect(click).not.toHaveBeenCalled();
    const payload = { id: 42 };
    wrapper.vm.fireEvent("custom", payload);
    wrapper.vm.fireEvent("click", payload);
    expect(custom).toHaveBeenCalledTimes(1);
    expect(custom.mock.calls[0][0]).toBe(payload);
    expect(click).toHaveBeenCalledTimes(1);
    expect(click.mock.calls[0][0]).toBe(payload);
  });

  it.each([undefined, "", "custom:"])("supports compiled column filter models independently of prefix %s", async eventPrefix => {
    for (const component of [Vuetable, createVuetable({ eventPrefix })]) {
      const state = ref<any>({});
      const updates = vi.fn();
      const wrapper = mount(defineComponent({
        components: { ModelTable: component },
        setup: () => ({ state, updates, eventPrefix, fields: [{ name: "status", filter: { options: [{ value: "new", label: "New" }] } }] }),
        render: compile('<ModelTable ref="table" :fields="fields" :api-mode="false" :data="[]" :event-prefix="eventPrefix" v-model:column-filters="state" @update:columnFilters="updates" />')
      }));
      wrappers.push(wrapper);
      const table = wrapper.findComponent(component);
      table.vm.setColumnFilter("status", ["new"]);
      await nextTick();
      expect(state.value).toEqual({ status: ["new"] });
      expect(updates).toHaveBeenCalledTimes(1);
      table.vm.clearColumnFilters();
      await nextTick();
      expect(state.value).toEqual({});
      expect(updates).toHaveBeenCalledTimes(2);
    }
  });

  it("declares raw model aliases only on the factory and excludes generic model listeners from root attrs", () => {
    expect((Vuetable as any).emits).toBeUndefined();
    for (const eventPrefix of [undefined, "", "custom:"]) {
      const Table = createVuetable({ eventPrefix });
      expect(Table.emits).toContain("update:columnFilters");
      expect(Table.emits).toContain("update:column-filters");
      expect(new Set(Table.emits).size).toBe(Table.emits.length);
    }
    const listener = vi.fn();
    const wrapper = renderTable(Vuetable, {}, {
      "onUpdate:columnFilters": listener, "onUpdate:columnFiltersOnce": listener,
      "onUpdate:column-filters": listener, "onUpdate:column-filtersOnce": listener,
      "onUpdate:unrelated": listener
    });
    const rootAttrs = wrapper.vm.getRootAttrs();
    expect(Object.keys(rootAttrs)).toEqual(["onUpdate:unrelated"]);
  });

  it.each([undefined, "", "custom:"])("keeps model listeners component-only with canonical once listeners and prefix %s", async eventPrefix => {
    for (const component of [Vuetable, createVuetable({ eventPrefix })]) {
      const received = vi.fn();
      const once = vi.fn();
      const wrapper = renderTable(component, {
        ...(eventPrefix === undefined ? {} : { eventPrefix }),
        fields: [{ name: "name", filter: { options: [{ value: "Alpha", label: "Alpha" }] } }],
        data: [{ id: 1, name: "Alpha" }]
      }, { "onUpdate:columnFilters": received, "onUpdate:columnFiltersOnce": once });
      wrapper.vm.setColumnFilter("name", ["Alpha"]);
      await nextTick();
      wrapper.vm.clearColumnFilters();
      await nextTick();
      expect(received).toHaveBeenCalledTimes(2);
      expect(once).toHaveBeenCalledTimes(1);
      wrapper.element.dispatchEvent(new CustomEvent("update:column-filters"));
      expect(received).toHaveBeenCalledTimes(2);
      expect(once).toHaveBeenCalledTimes(1);
    }
  });

  it("does not rerender factory rows when only compiled model handlers change", async () => {
    const ModelTable = markRaw(createVuetable({ eventPrefix: "custom:" }));
    const revision = ref(0);
    const rowClass = vi.fn(() => "row");
    const received = vi.fn();
    const render = compile('<component :is="ModelTable" v-bind="tableProps" @update:columnFilters="next => received(current, next)" />');
    const tableProps = { ...props, data: [{ id: 1, name: "Alpha" }], rowClass };
    const wrapper = mount(defineComponent({ setup: () => () => render({ ModelTable, tableProps, received, current: revision.value }, []) }));
    wrappers.push(wrapper);
    await nextTick();
    expect(rowClass).toHaveBeenCalledTimes(1);
    rowClass.mockClear();
    revision.value++;
    await nextTick();
    expect(rowClass).not.toHaveBeenCalled();
  });
});
