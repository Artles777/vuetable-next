import { mount } from "@vue/test-utils";
import { compile, defineComponent, h, markRaw, nextTick, reactive, ref } from "vue";
import Vuetable from "../src/components/Vuetable.vue";

describe("Vuetable transparent row render boundary", () => {
  const wrappers: ReturnType<typeof mount>[] = [];
  const props = { fields: ["name"], apiMode: false, loadOnStart: false };
  const track = (wrapper: ReturnType<typeof mount>) => {
    wrappers.push(wrapper);
    return wrapper;
  };

  afterEach(() => {
    wrappers.splice(0).forEach(wrapper => wrapper.unmount());
    vi.restoreAllMocks();
  });

  it.each(["render", "compiled"])("skips five fresh-inline %s listener updates and calls the latest handlers", async mode => {
    const revision = ref(0);
    const rowClass = vi.fn(() => "row");
    const received = vi.fn();
    const once = vi.fn();
    const rows = reactive([{ id: 1, name: "Alpha" }, { id: 2, name: "Beta" }]);
    const tableProps = { ...props, data: rows, rowClass };
    const render = compile('<component :is="Vuetable" v-bind="tableProps" @vuetable:row-clicked="payload => received(current, payload)" @vuetable:custom-event.once="payload => once(current, payload)" />');
    const parent = track(mount(defineComponent({ setup: () => () => {
      const current = revision.value;
      return mode === "compiled"
        ? render({ Vuetable, tableProps, current, received, once }, [])
        : h(Vuetable, {
          ...tableProps,
          "onVuetable:row-clicked": payload => received(current, payload),
          "onVuetable:customEventOnce": payload => once(current, payload)
        });
    } })));
    await nextTick();
    expect(rowClass).toHaveBeenCalledTimes(2);
    rowClass.mockClear();
    for (let current = 1; current <= 5; current++) {
      revision.value = current;
      await nextTick();
    }
    expect(rowClass).not.toHaveBeenCalled();
    await parent.find("tbody tr").trigger("click");
    expect(received).toHaveBeenCalledTimes(1);
    expect(received.mock.calls[0][0]).toBe(5);
    expect(received.mock.calls[0][1].data).toBe(rows[0]);
    const table = parent.findComponent(Vuetable);
    table.vm.fireEvent("custom-event", rows[0]);
    table.vm.fireEvent("custom-event", rows[1]);
    expect(once).toHaveBeenCalledTimes(1);
    expect(once).toHaveBeenCalledWith(5, rows[0]);
  });

  it("preserves explicit force updates for nonreactive row and formatter callbacks", async () => {
    let suffix = "first";
    const rowClass = () => suffix;
    const wrapper = track(mount(Vuetable, { props: {
      ...props, fields: [{ name: "name", formatter: (name: string) => `${name}:${suffix}` }],
      rowClass, data: [{ id: 1, name: "Alpha" }]
    } }));
    await nextTick();
    suffix = "second";
    wrapper.vm.$forceUpdate();
    await nextTick();
    expect(wrapper.find("tbody tr").classes()).toContain("second");
    expect(wrapper.find("tbody td").text()).toBe("Alpha:second");
  });

  it.each(["force-first", "listener-first"])("refreshes nonreactive callbacks with batched force/listeners: %s", async order => {
    let suffix = "first";
    const revision = ref(0);
    const rows = reactive([{ id: 1, name: "Alpha" }]);
    const fields = [{ name: "name", formatter: (name: string) => `${name}:${suffix}` }];
    const rowClass = () => suffix;
    const received = vi.fn();
    const parent = track(mount(defineComponent({ setup: () => () => {
      const current = revision.value;
      return h(Vuetable, {
        ...props, fields, rowClass, data: rows,
        "onVuetable:row-clicked": payload => received(current, payload)
      });
    } })));
    await nextTick();
    const table = parent.findComponent(Vuetable);
    suffix = "second";
    if (order === "force-first") table.vm.$forceUpdate();
    revision.value++;
    if (order === "listener-first") table.vm.$forceUpdate();
    await nextTick();
    expect(table.find("tbody td").text()).toBe("Alpha:second");
    expect(table.find("tbody tr").classes()).toContain("second");
    await table.find("tbody tr").trigger("click");
    expect(received.mock.calls[0][0]).toBe(1);
    rows[0].name = "Beta";
    await nextTick();
    expect(table.find("tbody td").text()).toBe("Beta:second");
    suffix = "third";
    table.vm.$forceUpdate();
    await nextTick();
    expect(table.find("tbody td").text()).toBe("Beta:third");
  });

  it("updates root attrs/native listeners and dynamic-prefix handlers without touching rows", async () => {
    const owner = reactive({ revision: 0, prefix: "first:" });
    const rowClass = vi.fn(() => "row");
    const rows = [{ id: 1, name: "Alpha" }];
    const received = vi.fn();
    const click = vi.fn();
    const errors: unknown[] = [];
    const syncError = new Error("sync");
    const asyncError = new Error("async");
    const parent = track(mount(defineComponent({ setup: () => () => {
      const current = owner.revision;
      return h(Vuetable, {
        ...props, data: rows, rowClass, eventPrefix: owner.prefix, id: `table-${current}`, class: `class-${current}`,
        onClick: () => click(current),
        [`on${owner.prefix[0].toUpperCase()}${owner.prefix.slice(1)}row-clicked`]: payload => received(current, payload),
        [`on${owner.prefix[0].toUpperCase()}${owner.prefix.slice(1)}sync`]: () => { throw syncError; },
        [`on${owner.prefix[0].toUpperCase()}${owner.prefix.slice(1)}async`]: () => Promise.reject(asyncError)
      });
    } }), { global: { config: { errorHandler: error => errors.push(error) } } }));
    await nextTick();
    rowClass.mockClear();
    owner.revision = 1;
    owner.prefix = "next:";
    await nextTick();
    expect(rowClass).not.toHaveBeenCalled();
    const table = parent.findComponent(Vuetable);
    expect(table.attributes("id")).toBe("table-1");
    expect(table.classes()).toContain("class-1");
    await table.find("tbody tr").trigger("click");
    expect(received).toHaveBeenCalledTimes(1);
    expect(received.mock.calls[0][0]).toBe(1);
    expect(click).toHaveBeenCalledWith(1);
    table.element.dispatchEvent(new Event("next:row-clicked"));
    expect(received).toHaveBeenCalledTimes(1);
    table.vm.fireEvent("sync");
    table.vm.fireEvent("async");
    await Promise.resolve();
    expect(errors).toEqual([syncError, asyncError]);
  });

  it("tracks nested row, formatter state, field visibility and data replacement", async () => {
    const rows = reactive([{ id: 1, profile: { name: "Alpha" } }]);
    const state = reactive({ suffix: "first", rowClass: "first" });
    const wrapper = track(mount(Vuetable, { props: {
      ...props, fields: [{ name: "profile.name", formatter: (name: string) => `${name}:${state.suffix}` }, "id"],
      data: rows, rowClass: () => state.rowClass
    } }));
    await nextTick();
    rows[0].profile.name = "Beta";
    state.suffix = "second";
    state.rowClass = "second";
    await nextTick();
    expect(wrapper.find("tbody td").text()).toBe("Beta:second");
    expect(wrapper.find("tbody tr").classes()).toContain("second");
    wrapper.vm.hideField(1);
    await nextTick();
    expect(wrapper.findAll("tbody td")).toHaveLength(1);
    await wrapper.setProps({ data: [{ id: 2, profile: { name: "Gamma" } }] });
    expect(wrapper.find("tbody td").text()).toBe("Gamma:second");
    await wrapper.setProps({ fields: ["id"] });
    expect(wrapper.find("tbody td").text()).toBe("2");
  });

  it("keeps field/detail public parents, table refs and the single body DOM element", async () => {
    const Field = markRaw(defineComponent({ render () { return h("td", { class: "field" }, "field"); } }));
    const Detail = markRaw(defineComponent({ render () { return h("span", { class: "detail" }, "detail"); } }));
    const tableRef = ref();
    const parent = track(mount(defineComponent({ setup: () => () => h(Vuetable, {
      ...props, ref: tableRef, fields: [{ name: Field }], data: [{ id: 1 }], detailRowComponent: Detail, tableHeight: "120px"
    }) })));
    await nextTick();
    const table = parent.findComponent(Vuetable);
    expect(tableRef.value === table.vm.$.proxy).toBe(true);
    const field = parent.findAllComponents(Field).find(component => component.element.closest("tbody"))!;
    expect(field.vm.$parent === table.vm.$.proxy).toBe(true);
    expect(table.vm.bodyWrapper).toBe(table.find(".vuetable-body-wrapper").element);
    expect(table.vm.$refs.bodyWrapper).toBe(table.vm.bodyWrapper);
    expect(table.element.children).toHaveLength(2);
    table.vm.showDetailRow(1);
    await nextTick();
    expect(parent.findComponent(Detail).vm.$parent.vuetable === table.vm.$.proxy).toBe(true);
  });

  it("refreshes dynamic slot appearance, removal and nested scoped row data", async () => {
    const owner = reactive({ show: false, label: "first" });
    const rows = reactive([{ id: 1, name: "Alpha" }]);
    const fields = ["name", "display"];
    const parent = track(mount(defineComponent({ setup: () => () => h(Vuetable, {
      ...props, fields, data: rows,
      "onVuetable:row-clicked": () => owner.label
    }, owner.show ? {
      display: ({ rowData }: any) => h("strong", `${rowData.name}:${owner.label}`),
      tableHeader: () => h("tr", [h("th", owner.label)]),
      tableFooter: () => h("tr", [h("td", owner.label)])
    } : undefined) })));
    await nextTick();
    expect(parent.find("strong").exists()).toBe(false);
    owner.show = true;
    await nextTick();
    expect(parent.find("strong").text()).toBe("Alpha:first");
    owner.label = "second";
    rows[0].name = "Beta";
    await nextTick();
    expect(parent.find("strong").text()).toBe("Beta:second");
    expect(parent.find("thead").text()).toBe("second");
    expect(parent.find("tfoot").text()).toBe("second");
    owner.show = false;
    await nextTick();
    expect(parent.find("strong").exists()).toBe(false);
    expect(parent.find("thead").text()).toContain("Name");
    expect(parent.find("tfoot").text()).toBe("");
  });

  it("conservatively refreshes compiled dynamic forwarded slots and their captured values", async () => {
    const Relay = defineComponent({
      components: { Vuetable },
      props: ["tableProps"],
      render: compile('<Vuetable v-bind="tableProps"><template v-for="(_, name) in $slots" #[name]="scope"><slot :name="name" v-bind="scope"></slot></template></Vuetable>')
    });
    const owner = reactive({ show: true, label: "first" });
    const rows = reactive([{ id: 1, profile: { name: "Alpha" } }]);
    const tableProps = { ...props, fields: ["display"], data: rows };
    const parent = track(mount(defineComponent({ setup: () => () => {
      const label = owner.label;
      return h(Relay, { tableProps }, owner.show ? {
        display: ({ rowData }: any) => h("strong", `${rowData.profile.name}:${label}`)
      } : undefined);
    } })));
    await nextTick();
    expect(parent.find("strong").text()).toBe("Alpha:first");
    owner.label = "second";
    await nextTick();
    expect(parent.find("strong").text()).toBe("Alpha:second");
    rows[0].profile.name = "Beta";
    await nextTick();
    expect(parent.find("strong").text()).toBe("Beta:second");
    owner.show = false;
    await nextTick();
    expect(parent.find("strong").exists()).toBe(false);
    owner.show = true;
    await nextTick();
    expect(parent.find("strong").text()).toBe("Beta:second");
  });

  it("keeps the fallback header when an external header slot returns no content", () => {
    const wrapper = track(mount(Vuetable, { props, slots: { tableHeader: () => [] } }));
    expect(wrapper.find("thead").text()).toBe("Name");
  });
});
