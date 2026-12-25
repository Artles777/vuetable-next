import { afterEach, describe, expect, it, vi } from "vitest";
import { enableAutoUnmount, mount } from "@vue/test-utils";
import type { VueWrapper } from "@vue/test-utils";
import { defineComponent, h, isRef, markRaw, nextTick, reactive, ref } from "vue-demi";
import type { PropType } from "vue-demi";
import Vuetable from "../src/components/Vuetable.vue";
import VuetableFilterMixin from "../src/components/VuetableFilterMixin.vue";
import { useVuetableFilter } from "../src/components/useVuetableFilter";
import type { VuetableFilterResult } from "../src/components/useVuetableFilter";
import type { VuetableFilteringScope, VuetableFilterScope, VuetableFilterValue } from "../src/components/VuetablePublicTypes";

enableAutoUnmount(afterEach);
afterEach(() => {
  vi.restoreAllMocks();
});

const options = Object.freeze([
  Object.freeze({ value: "new", label: "New" }),
  Object.freeze({ value: "confirmed", label: "Confirmed" })
]);
const rows = Object.freeze([
  Object.freeze({ id: 1, status: "new" }),
  Object.freeze({ id: 2, status: "other" }),
  Object.freeze({ id: 3, status: "confirmed" })
]);
const stateNames = ["filterAvailable", "filterActive", "filterValue", "filterOptions", "filterDisabled", "filterDisabledReason"];
const actionNames = ["setFilterValue", "clearFilter"];
const unavailable = {
  filterAvailable: false,
  filterActive: false,
  filterValue: [],
  filterOptions: [],
  filterDisabled: true,
  filterDisabledReason: null
};

const ComposableConsumer = defineComponent({
  inheritAttrs: false,
  props: {
    fieldName: { type: String, required: true },
    filtering: { type: Object as PropType<VuetableFilteringScope | null> }
  },
  setup (props) {
    return useVuetableFilter(props);
  },
  render () {
    return h("span");
  }
});
const MixinConsumer = defineComponent({
  mixins: [VuetableFilterMixin],
  inheritAttrs: false,
  render () {
    return h("span");
  }
});
const consumers: Record<string, any> = { composable: ComposableConsumer, mixin: MixinConsumer };

function createScope (overrides: Partial<VuetableFilterScope> = {}) {
  return {
    field: { name: "status" },
    value: Object.freeze(["new"]) as readonly VuetableFilterValue[],
    options,
    disabled: false,
    disabledReason: null as string | null,
    labels: { unavailable: "Unavailable" },
    ...overrides,
    setValue: vi.fn((values: readonly VuetableFilterValue[]) => Array.isArray(values)),
    clear: vi.fn(() => true)
  };
}

function createFiltering (scopes: Record<string, VuetableFilterScope | undefined>) {
  return markRaw({
    state: {},
    activeFilters: [],
    error: null,
    getFilter: vi.fn((name: string) => scopes[name]),
    setColumnFilter: vi.fn(() => false),
    clearColumnFilters: vi.fn(() => false)
  });
}

function mountFilter (variant: string, props: Record<string, unknown>, context?: object): VueWrapper<any> {
  return mount(consumers[variant], {
    props,
    global: { provide: context ? { vuetable: context } : {} }
  }) as VueWrapper<any>;
}

function snapshot (wrapper: VueWrapper<any>) {
  return Object.fromEntries(stateNames.map(name => [name, wrapper.vm[name]]));
}

function mountTable (variant: string, props: Record<string, unknown> = {}) {
  const Host = markRaw(defineComponent({
    inheritAttrs: false,
    render: () => h(consumers[variant], { fieldName: "status" })
  }));
  const table = mount(Vuetable as any, {
    props: {
      apiMode: false,
      data: rows,
      fields: [{ name: "status", filter: { options } }, { name: Host }],
      ...props
    }
  }) as VueWrapper<any>;
  return {
    table,
    filter: () => table.findComponent(consumers[variant]) as VueWrapper<any>,
    ids: () => table.vm.tableData?.map((row: any) => row.id)
  };
}

describe.each(["composable", "mixin"])("%s filter bindings", variant => {
  it("exposes frozen unavailable fallbacks without a provider", () => {
    const wrapper = mountFilter(variant, { fieldName: "status" });
    expect(snapshot(wrapper)).toEqual(unavailable);
    expect(Object.isFrozen(wrapper.vm.filterValue)).toBe(true);
    expect(Object.isFrozen(wrapper.vm.filterOptions)).toBe(true);
    expect(wrapper.vm.setFilterValue(["new"])).toBe(false);
    expect(wrapper.vm.clearFilter()).toBe(false);
  });

  it.each([undefined, "", "missing", " status "])("reports explicit field %j as unavailable without falling through to the provider", fieldName => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const provided = createScope();
    const provider = createFiltering({ undefined: provided, "": provided, missing: provided, " status ": provided });
    const filtering = createFiltering({ status: createScope() });
    const wrapper = mountFilter(variant, { fieldName, filtering }, { filtering: provider });
    expect(snapshot(wrapper)).toEqual(unavailable);
    expect(wrapper.vm.setFilterValue(["new"])).toBe(false);
    expect(wrapper.vm.clearFilter()).toBe(false);
    if (fieldName) expect(filtering.getFilter).toHaveBeenCalledWith(fieldName);
    else expect(filtering.getFilter).not.toHaveBeenCalled();
    expect(provider.getFilter).not.toHaveBeenCalled();
    expect(provided.setValue).not.toHaveBeenCalled();
    expect(provided.clear).not.toHaveBeenCalled();
  });

  it("preserves typed values, callback returns and receivers without optimistic state", () => {
    const values = Object.freeze([0, false, "", 1, "1"]) as readonly VuetableFilterValue[];
    const proposal = Object.freeze(["1", 1, "", false, 0]) as readonly VuetableFilterValue[];
    const scope = createScope({ value: values });
    const filtering = createFiltering({ status: scope });
    const wrapper = mountFilter(variant, { fieldName: "status", filtering });
    expect(snapshot(wrapper)).toEqual({
      filterAvailable: true,
      filterActive: true,
      filterValue: [0, false, "", 1, "1"],
      filterOptions: options,
      filterDisabled: false,
      filterDisabledReason: null
    });
    expect(wrapper.vm.filterValue).toBe(values);
    expect(wrapper.vm.filterOptions).toBe(options);
    for (const result of [true, false]) {
      scope.setValue.mockReturnValueOnce(result);
      scope.clear.mockReturnValueOnce(result);
      expect(wrapper.vm.setFilterValue(proposal)).toBe(result);
      expect(wrapper.vm.clearFilter()).toBe(result);
    }
    expect(scope.setValue).toHaveBeenCalledTimes(2);
    expect(scope.setValue.mock.calls[0][0]).toBe(proposal);
    expect(scope.setValue.mock.contexts.every(receiver => receiver === scope)).toBe(true);
    expect(scope.clear).toHaveBeenCalledTimes(2);
    expect(scope.clear.mock.contexts.every(receiver => receiver === scope)).toBe(true);
    expect(filtering.getFilter.mock.contexts.every(receiver => receiver === filtering)).toBe(true);
    expect(wrapper.vm.filterValue).toBe(values);
  });

  it("reports an available but inactive filter for an empty selection", () => {
    const filtering = createFiltering({ status: createScope({ value: Object.freeze([]) }) });
    const wrapper = mountFilter(variant, { fieldName: "status", filtering });
    expect(wrapper.vm.filterAvailable).toBe(true);
    expect(wrapper.vm.filterActive).toBe(false);
  });

  it("blocks setting but still clears a disabled filter", () => {
    const scope = createScope({ disabled: true, disabledReason: "Unsupported" });
    const wrapper = mountFilter(variant, { fieldName: "status" }, { filtering: createFiltering({ status: scope }) });
    expect(wrapper.vm.filterAvailable).toBe(true);
    expect(wrapper.vm.filterActive).toBe(true);
    expect(wrapper.vm.filterDisabled).toBe(true);
    expect(wrapper.vm.filterDisabledReason).toBe("Unsupported");
    expect(wrapper.vm.setFilterValue(["confirmed"])).toBe(false);
    expect(scope.setValue).not.toHaveBeenCalled();
    expect(wrapper.vm.clearFilter()).toBe(true);
    expect(scope.clear).toHaveBeenCalledTimes(1);
    expect(scope.clear.mock.contexts[0]).toBe(scope);
  });

  it("resolves the latest snapshot when an action runs", () => {
    const first = createScope();
    const next = createScope({ value: ["confirmed"] });
    const disabled = createScope({ disabled: true });
    const scopes: Record<string, VuetableFilterScope | undefined> = { status: first };
    const wrapper = mountFilter(variant, { fieldName: "status", filtering: createFiltering(scopes) });
    expect(wrapper.vm.filterValue).toEqual(["new"]);
    scopes.status = next;
    expect(wrapper.vm.setFilterValue(["new"])).toBe(true);
    expect(wrapper.vm.clearFilter()).toBe(true);
    expect(next.setValue).toHaveBeenCalledWith(["new"]);
    expect(next.clear).toHaveBeenCalledTimes(1);
    expect(first.setValue).not.toHaveBeenCalled();
    expect(first.clear).not.toHaveBeenCalled();
    scopes.status = disabled;
    expect(wrapper.vm.setFilterValue(["new"])).toBe(false);
    expect(disabled.setValue).not.toHaveBeenCalled();
    scopes.status = undefined;
    expect(wrapper.vm.clearFilter()).toBe(false);
  });

  it("follows field and context replacements with nullish provider fallback", async () => {
    const explicit = createFiltering({ status: createScope({ value: ["explicit"] }) });
    const region = createScope({ value: ["eu"] });
    const replacement = createScope({ value: ["us"] });
    const context: { filtering: VuetableFilteringScope | null } = reactive({
      filtering: createFiltering({ status: createScope(), region }) as VuetableFilteringScope | null
    });
    const wrapper = mountFilter(variant, { fieldName: "status", filtering: explicit }, context);
    expect(wrapper.vm.filterValue).toEqual(["explicit"]);
    await wrapper.setProps({ filtering: null });
    expect(wrapper.vm.filterValue).toEqual(["new"]);
    await wrapper.setProps({ filtering: explicit });
    expect(wrapper.vm.filterValue).toEqual(["explicit"]);
    await wrapper.setProps({ filtering: undefined });
    expect(wrapper.vm.filterValue).toEqual(["new"]);
    await wrapper.setProps({ fieldName: "region" });
    expect(wrapper.vm.filterValue).toEqual(["eu"]);
    expect(wrapper.vm.clearFilter()).toBe(true);
    expect(region.clear).toHaveBeenCalledTimes(1);
    context.filtering = createFiltering({ region: replacement });
    await nextTick();
    expect(wrapper.vm.filterValue).toEqual(["us"]);
    expect(wrapper.vm.setFilterValue(["eu"])).toBe(true);
    expect(replacement.setValue).toHaveBeenCalledWith(["eu"]);
    expect(region.setValue).not.toHaveBeenCalled();
    context.filtering = null;
    await nextTick();
    expect(snapshot(wrapper)).toEqual(unavailable);
  });

  it("uses the nearest provided table context", () => {
    const far = createFiltering({ status: createScope({ value: ["far"] }) });
    const near = createFiltering({ status: createScope({ value: ["near"] }) });
    const Host = defineComponent({
      provide: { vuetable: { filtering: near } },
      render: () => h(consumers[variant], { fieldName: "status" })
    });
    const wrapper = mount(Host, { global: { provide: { vuetable: { filtering: far } } } });
    const consumer = wrapper.findComponent(consumers[variant]) as VueWrapper<any>;
    expect(consumer.vm.filterValue).toEqual(["near"]);
    expect(far.getFilter).not.toHaveBeenCalled();
  });

  it("sets and clears a real table filter through injection", async () => {
    const { table, filter, ids } = mountTable(variant);
    await nextTick();
    expect(filter().vm.filterAvailable).toBe(true);
    expect(filter().vm.filterActive).toBe(false);
    expect(filter().vm.filterOptions).toEqual(options);
    expect(filter().vm.setFilterValue(["new"])).toBe(true);
    await nextTick();
    expect(table.vm.columnFilters).toEqual({ status: ["new"] });
    expect(filter().vm.filterValue).toEqual(["new"]);
    expect(filter().vm.filterActive).toBe(true);
    expect(ids()).toEqual([1]);
    expect(filter().vm.clearFilter()).toBe(true);
    await nextTick();
    expect(filter().vm.filterValue).toEqual([]);
    expect(ids()).toEqual([1, 2, 3]);
  });

  it("keeps the accepted value until a controlled parent accepts the proposal", async () => {
    const { table, filter, ids } = mountTable(variant, { columnFilters: Object.freeze({}) });
    await nextTick();
    expect(filter().vm.setFilterValue(["new"])).toBe(true);
    await nextTick();
    expect(table.emitted("update:columnFilters")).toEqual([[{ status: ["new"] }]]);
    expect(filter().vm.filterValue).toEqual([]);
    expect(filter().vm.filterActive).toBe(false);
    expect(ids()).toEqual([1, 2, 3]);
    await table.setProps({ columnFilters: Object.freeze({ status: Object.freeze(["new"]) }) });
    expect(filter().vm.filterValue).toEqual(["new"]);
    expect(ids()).toEqual([1]);
  });

  it("resets a real filter disabled by the data mode", async () => {
    const { table, filter } = mountTable(variant, {
      dataManager: vi.fn(() => []),
      initialColumnFilters: { status: ["new"] }
    });
    await nextTick();
    expect(filter().vm.filterDisabled).toBe(true);
    expect(filter().vm.filterDisabledReason).toBe(table.vm.tableContext.filtering.getFilter("status").disabledReason);
    expect(filter().vm.setFilterValue(["confirmed"])).toBe(false);
    expect(table.vm.columnFilters).toEqual({ status: ["new"] });
    expect(filter().vm.clearFilter()).toBe(true);
    await nextTick();
    expect(table.vm.columnFilters).toEqual({});
    expect(filter().vm.filterValue).toEqual([]);
  });
});

describe("filter helper surfaces", () => {
  it("returns only the documented computed refs and actions from the composable", () => {
    let bindings!: VuetableFilterResult;
    mount(defineComponent({
      setup () {
        bindings = useVuetableFilter({ fieldName: "status" });
        return () => h("span");
      }
    }));
    const exposed = bindings as unknown as Record<string, unknown>;
    expect(Object.keys(exposed).sort()).toEqual([...stateNames, ...actionNames].sort());
    stateNames.forEach(name => expect(isRef(exposed[name])).toBe(true));
    actionNames.forEach(name => expect(exposed[name]).toBeTypeOf("function"));
  });

  it("keeps a reactive composable props object live", () => {
    const props = reactive({
      fieldName: "status",
      filtering: createFiltering({ status: createScope(), region: createScope({ value: ["eu"] }) })
    });
    let bindings!: VuetableFilterResult;
    mount(defineComponent({
      setup () {
        bindings = useVuetableFilter(props);
        return () => h("span");
      }
    }));
    expect(bindings.filterValue.value).toEqual(["new"]);
    props.fieldName = "region";
    expect(bindings.filterValue.value).toEqual(["eu"]);
  });

  it("defines the same mixin bindings without setup, data or watchers", () => {
    const mixin = VuetableFilterMixin as any;
    expect(Object.keys(mixin.computed).sort()).toEqual([...stateNames].sort());
    expect(Object.keys(mixin.methods).sort()).toEqual([...actionNames].sort());
    expect(mixin.setup).toBeUndefined();
    expect(mixin.data).toBeUndefined();
    expect(mixin.watch).toBeUndefined();
  });

  it("coexists with a consumer-owned setup function", async () => {
    const scope = createScope();
    const label = ref("Status");
    const Consumer = defineComponent({
      mixins: [VuetableFilterMixin],
      setup () {
        return { label };
      },
      render (this: any) {
        return h("button", { onClick: () => this.setFilterValue(["confirmed"]) }, `${this.label}:${this.filterValue.join()}`);
      }
    });
    const wrapper = mount(Consumer as any, {
      props: { fieldName: "status" },
      global: { provide: { vuetable: { filtering: createFiltering({ status: scope }) } } }
    });
    expect(wrapper.text()).toBe("Status:new");
    label.value = "State";
    await nextTick();
    expect(wrapper.text()).toBe("State:new");
    await wrapper.trigger("click");
    expect(scope.setValue).toHaveBeenCalledWith(["confirmed"]);
    expect(wrapper.text()).toBe("State:new");
  });
});
