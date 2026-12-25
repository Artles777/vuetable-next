import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { createApp, defineComponent, h, nextTick, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import VuetableColumn from "../src/components/VuetableColumn";
import { createVuetable } from "../src/components/createVuetable";

enableAutoUnmount(afterEach);
const options = [{ value: "new", label: "New" }, { value: "confirmed", label: "Confirmed" }];
const fields = [{ name: "status", filter: { options } }, { name: "id", sortField: "id" }];
const rows = Object.freeze([Object.freeze({ id: 1, status: "new" }), Object.freeze({ id: 2, status: "other" }), Object.freeze({ id: 3, status: "confirmed" })]);
const ids = (wrapper: { vm: any }) => wrapper.vm.tableData?.map((row: any) => row.id);
const response = (data: any[] = []) => ({ data: { data, links: { pagination: { current_page: 1 } } } });
function table (props: Record<string, any> = {}) {
  return mount(Vuetable, { props: { apiMode: false, data: rows, fields, ...props } });
}
function pending () {
  let resolve!: (value: any) => void;
  const promise = new Promise<any>(done => { resolve = done; });
  return { promise, resolve };
}

describe("unconfigured filtering compatibility", () => {
  it("preserves legacy API query names, append precedence, sort and pagination without filter params", async () => {
    const filterParams = vi.fn(() => ({ unexpected: true }));
    const httpFetch = vi.fn(() => Promise.resolve({ data: { data: [...rows], last_page: 8, current_page: 3 } }));
    const wrapper = table({ apiMode: true, data: null, fields: ["status", { name: "id", sortField: "id" }],
      httpFetch, filterParams, initialPage: 3, perPage: 7, paginationPath: "", queryParams: { sort: "order", page: "p", perPage: "limit" },
      appendParams: { account: 42, limit: 9 }, sortOrder: [{ field: "id", sortField: "id", direction: "desc" }]
    });
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledTimes(1);
    expect(httpFetch.mock.calls[0][1].params).toEqual({ order: "id|desc", p: 3, limit: 9, account: 42 });
    expect(filterParams).not.toHaveBeenCalled();
    wrapper.vm.gotoPage(4);
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledTimes(2);
    expect(httpFetch.mock.calls[1][1].params).toEqual({ order: "id|desc", p: 4, limit: 9, account: 42 });
    expect(wrapper.find(".vuetable-filter-row, .vuetable-filter-summary").exists()).toBe(false);
  });

  it("retains the two-argument manager contract and does not project its page", async () => {
    const dataManager = vi.fn(() => ({ data: [...rows], links: { pagination: { current_page: 3, per_page: 7, last_page: 8 } } }));
    const wrapper = table({ data: null, fields: ["status", "id"], dataManager, initialPage: 3, perPage: 7,
      sortOrder: [{ field: "id", sortField: "id", direction: "desc" }]
    });
    await flushPromises();
    expect(dataManager).toHaveBeenCalledTimes(1);
    expect(dataManager.mock.calls[0]).toHaveLength(2);
    expect(dataManager.mock.calls[0][0]).toEqual([{ field: "id", sortField: "id", direction: "desc" }]);
    expect(dataManager.mock.calls[0][1]).toMatchObject({ current_page: 3, per_page: 7 });
    expect(ids(wrapper)).toEqual([1, 2, 3]);
    wrapper.vm.gotoPage(4);
    await flushPromises();
    expect(dataManager).toHaveBeenCalledTimes(2);
    expect(dataManager.mock.calls[1]).toHaveLength(2);
    expect(dataManager.mock.calls[1][1]).toMatchObject({ current_page: 4 });
  });
});

describe("accepted column filters", () => {
  it.each([undefined, "", "custom:"])("proposes raw model updates before diagnostic events with prefix %s", async eventPrefix => {
    const order: string[] = [];
    const prefix = eventPrefix ?? "vuetable:";
    const diagnosticEvent = `${prefix}filter-change`;
    const wrapper = table({ initialColumnFilters: { status: ["new"] }, ...(eventPrefix === undefined ? {} : { eventPrefix }),
      "onUpdate:columnFilters": () => order.push("model"),
      [`on${diagnosticEvent[0].toUpperCase()}${diagnosticEvent.slice(1)}`]: () => order.push("diagnostic")
    });
    expect(wrapper.emitted("update:columnFilters")).toBeUndefined();
    await wrapper.setProps({ initialColumnFilters: { status: ["confirmed"] } });
    expect(wrapper.vm.columnFilters).toEqual({ status: ["new"] });
    expect(wrapper.vm.setColumnFilter("status", ["new"])).toBe(false);
    expect(wrapper.vm.setColumnFilter("missing", ["new"])).toBe(false);
    expect(wrapper.vm.setColumnFilter("status", [null] as any)).toBe(false);
    expect(wrapper.emitted("update:columnFilters")).toBeUndefined();
    wrapper.vm.setColumnFilter("status", ["confirmed"]);
    await nextTick();
    const proposed = wrapper.emitted("update:columnFilters")![0][0];
    expect(proposed).toEqual({ status: ["confirmed"] });
    expect(Object.isFrozen(proposed)).toBe(true);
    expect(Object.isFrozen((proposed as any).status)).toBe(true);
    expect(order).toEqual(["model", "diagnostic"]);
    wrapper.vm.clearColumnFilters("status");
    await nextTick();
    expect(wrapper.emitted("update:columnFilters")).toHaveLength(2);
    expect(wrapper.emitted("update:columnFilters")![1]).toEqual([{}]);
    expect(wrapper.emitted("update:column-filters")).toBeUndefined();
  });

  it.each(["generic", "factory"])("keeps %s model acceptance and both synchronous refresh handlers inside one gate", async kind => {
    const component = kind === "factory" ? createVuetable({ eventPrefix: "custom:" }) : Vuetable;
    const state = ref<any>({});
    const model = vi.fn((next: any) => { state.value = next; instance.refresh(); });
    const diagnostic = vi.fn(() => instance.refresh());
    const httpFetch = vi.fn(() => Promise.resolve(response()));
    let instance: any;
    const wrapper = mount(defineComponent({ setup: () => () => h(component, {
      ref: (value: any) => { instance = value; }, fields, loadOnStart: false, initialPage: 3,
      columnFilters: state.value, httpFetch, eventPrefix: "custom:",
      "onUpdate:columnFilters": model, "onCustom:filter-change": diagnostic
    }) }));
    expect(model).not.toHaveBeenCalled();
    instance.setColumnFilter("status", ["new"]);
    await nextTick();
    await flushPromises();
    expect(model).toHaveBeenCalledTimes(1);
    expect(diagnostic).toHaveBeenCalledTimes(1);
    expect(httpFetch).toHaveBeenCalledTimes(1);
    expect(httpFetch.mock.calls[0][1].params.status).toEqual(["new"]);
    expect(instance.currentPage).toBe(1);
    state.value = {};
    await nextTick();
    await flushPromises();
    expect(model).toHaveBeenCalledTimes(1);
    expect(httpFetch).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  it("proposes configuration cleanup once without echoing external acceptance", async () => {
    const wrapper = table({ columnFilters: { status: ["new"] } });
    await wrapper.setProps({ columnFilters: { status: ["confirmed"] } });
    expect(wrapper.emitted("update:columnFilters")).toBeUndefined();
    await wrapper.setProps({ fields: ["status"] });
    expect(wrapper.emitted("update:columnFilters")).toEqual([[{}]]);
    expect(wrapper.vm.columnFilters).toEqual({ status: ["confirmed"] });
    await wrapper.setProps({ columnFilters: {} });
    expect(wrapper.emitted("update:columnFilters")).toHaveLength(1);
  });

  it("exposes Vue 2 accepted filters through a readonly descriptor without a setup prop collision", async () => {
    const beforeMount: Array<() => void> = [];
    const proxy: Record<string, any> = { $scopedSlots: {} };
    vi.resetModules();
    vi.doMock("vue-demi", async () => {
      const actual = await vi.importActual<Record<string, unknown>>("vue-demi");
      return {
        ...actual, isVue2: true,
        getCurrentInstance: () => ({ proxy }),
        onBeforeMount: (callback: () => void) => beforeMount.push(callback),
        onBeforeUpdate: () => {}, onBeforeUnmount: () => {}, onMounted: () => {}, onUpdated: () => {}, provide: () => {}
      };
    });
    const { effectScope, reactive } = await import("vue");
    const scope = effectScope();
    try {
      const { default: LegacyTable } = await import("../src/components/Vuetable.vue");
      const defaults = Object.fromEntries(Object.entries(LegacyTable.props).map(([name, configuration]: [string, any]) => [name, typeof configuration.default === "function" && configuration.type !== Function ? configuration.default() : configuration.default]));
      const props = reactive({ ...defaults, fields, apiMode: false, data: rows, initialColumnFilters: { status: ["new"] } });
      const bindings = scope.run(() => (LegacyTable.setup as any)(props, { emit: vi.fn(), slots: {}, attrs: {} }));
      expect(Object.prototype.hasOwnProperty.call(bindings, "columnFilters")).toBe(false);
      for (const callback of beforeMount) callback();
      const descriptor = Object.getOwnPropertyDescriptor(proxy, "columnFilters");
      expect(descriptor?.get).toBeTypeOf("function");
      expect(descriptor?.set).toBeUndefined();
      expect(proxy.columnFilters).toEqual({ status: ["new"] });
      expect(Object.isFrozen(proxy.columnFilters)).toBe(true);
      bindings.setColumnFilter("status", ["confirmed"]);
      expect(proxy.columnFilters).toEqual({ status: ["confirmed"] });
      props.columnFilters = { status: ["new"] };
      await nextTick();
      expect(proxy.columnFilters).toEqual({ status: ["new"] });
      bindings.setColumnFilter("status", ["confirmed"]);
      expect(proxy.columnFilters).toEqual({ status: ["new"] });
    } finally {
      scope.stop();
      vi.doUnmock("vue-demi");
      vi.resetModules();
    }
  });

  it("projects before sorting without mutation or local pagination", async () => {
    const wrapper = table({ localSort: true, perPage: 1, sortOrder: [{ field: "id", sortField: "id", direction: "desc" }] });
    expect(wrapper.vm.setColumnFilter("status", ["new", "confirmed"])).toBe(true);
    await nextTick();
    expect(ids(wrapper)).toEqual([3, 1]);
    expect(wrapper.vm.tableData[0]).toBe(rows[2]);
    await wrapper.setProps({ localSort: false });
    expect(ids(wrapper)).toEqual([1, 3]);
    wrapper.vm.clearColumnFilters();
    await nextTick();
    expect(ids(wrapper)).toEqual([1, 2, 3]);
    expect(rows.map(row => row.id)).toEqual([1, 2, 3]);
  });

  it("keeps controlled proposals separate from accepted state without echo", async () => {
    const wrapper = table({ columnFilters: Object.freeze({}), initialColumnFilters: { status: ["other"] } });
    expect(wrapper.vm.setColumnFilter("status", ["new"])).toBe(true);
    await nextTick();
    expect(ids(wrapper)).toEqual([1, 2, 3]);
    expect(wrapper.emitted("vuetable:filter-change")).toHaveLength(1);
    expect(wrapper.emitted("update:columnFilters")).toEqual([[{ status: ["new"] }]]);
    await wrapper.setProps({ columnFilters: Object.freeze({ status: Object.freeze(["new"]) }) });
    expect(ids(wrapper)).toEqual([1]);
    expect(wrapper.vm.columnFilters).toEqual({ status: ["new"] });
    expect(wrapper.emitted("vuetable:filter-change")).toHaveLength(1);
    expect(wrapper.emitted("update:columnFilters")).toHaveLength(1);
    await wrapper.setProps({ columnFilters: undefined, initialColumnFilters: { status: ["confirmed"] } });
    expect(wrapper.vm.columnFilters).toEqual({ status: ["new"] });
    wrapper.vm.clearColumnFilters();
    await nextTick();
    expect(ids(wrapper)).toEqual([1, 2, 3]);
  });

  it("preserves unavailable option values but prunes removed filter configuration once", async () => {
    const wrapper = table({ initialColumnFilters: { status: ["new"] } });
    await wrapper.setProps({ fields: [{ name: "status", filter: { options: [] } }] });
    expect(wrapper.vm.columnFilters).toEqual({ status: ["new"] });
    expect(ids(wrapper)).toEqual([1]);
    await wrapper.setProps({ fields: ["status"] });
    await nextTick();
    expect(wrapper.vm.columnFilters).toEqual({});
    expect(ids(wrapper)).toEqual([1, 2, 3]);
    expect(wrapper.emitted("vuetable:filter-change")?.[0]?.[1]).toMatchObject({ reason: "configuration" });
  });

  it("waits for declarative discovery and respects authoritative empty fields", async () => {
    const declaration = () => h(VuetableColumn, { field: "status", filter: { options } });
    const wrapper = mount(Vuetable, { props: { apiMode: false, data: rows, initialColumnFilters: { status: ["new"] } }, slots: { default: declaration } });
    await nextTick();
    expect(ids(wrapper)).toEqual([1]);
    expect(wrapper.emitted("vuetable:filter-change")).toBeUndefined();
    const explicit = mount(Vuetable, { props: { fields: [], apiMode: false, data: rows, initialColumnFilters: { status: ["new"] } }, slots: { default: declaration } });
    await nextTick();
    expect(ids(explicit)).toEqual([1, 2, 3]);
    expect(explicit.vm.columnFilters).toEqual({});
  });

  it("keeps the successful view on invalid state and predicate failure", async () => {
    const wrapper = table({ columnFilters: { status: ["new"] } });
    await wrapper.setProps({ columnFilters: { status: [null] } });
    expect(ids(wrapper)).toEqual([1]);
    expect(wrapper.vm.tableContext.filtering.error.code).toBe("invalid-state");
    await wrapper.setProps({ columnFilters: { status: ["confirmed"] } });
    expect(ids(wrapper)).toEqual([3]);
    await wrapper.setProps({ fields: [{ name: "status", filter: { options, predicate: () => { throw Error("private row"); } } }] });
    expect(ids(wrapper)).toEqual([3]);
    expect(wrapper.vm.tableContext.filtering.error.code).toBe("predicate-error");
    expect(JSON.stringify(wrapper.emitted("vuetable:filter-error"))).not.toContain("private row");
  });

  it("retains old array precedence with a manager and disables filtering", async () => {
    const dataManager = vi.fn(() => []);
    const wrapper = table({ dataManager, initialColumnFilters: { status: ["new"] } });
    expect(ids(wrapper)).toEqual([1, 2, 3]);
    expect(dataManager).not.toHaveBeenCalled();
    expect(wrapper.vm.tableContext.filtering.getFilter("status").disabled).toBe(true);
    expect(wrapper.vm.setColumnFilter("status", ["confirmed"])).toBe(false);
    expect(wrapper.vm.clearColumnFilters()).toBe(true);
    await nextTick();
    expect(wrapper.vm.columnFilters).toEqual({});
  });

  it("passes manager-owned filtering only when configured and does not project the page", async () => {
    const dataManager = vi.fn(() => rows);
    const wrapper = table({ data: null, dataManager, initialColumnFilters: { status: ["new"] } });
    expect(dataManager.mock.calls[0]).toHaveLength(3);
    expect(dataManager.mock.calls[0][2]).toEqual({ columnFilters: { status: ["new"] } });
    expect(ids(wrapper)).toEqual([1, 2, 3]);
    wrapper.vm.setColumnFilter("status", ["confirmed"]);
    await nextTick();
    expect(dataManager).toHaveBeenCalledTimes(2);
    table({ data: null, fields: ["status"], dataManager });
    expect(dataManager.mock.calls.at(-1)).toHaveLength(2);
  });

  it("reevaluates replaced filter metadata without reloading on options-only updates", async () => {
    const httpFetch = vi.fn(() => Promise.resolve(response()));
    const wrapper = table({ apiMode: true, data: null, httpFetch, initialColumnFilters: { status: ["new"] } });
    await wrapper.setProps({ fields: [{ ...fields[0], filter: { options: [], param: "other" } }] });
    await nextTick();
    expect(httpFetch.mock.calls.at(-1)?.[1].params.other).toEqual(["new"]);
    const calls = httpFetch.mock.calls.length;
    await wrapper.setProps({ fields: [{ ...fields[0], filter: { options, param: "other" } }] });
    await nextTick();
    expect(httpFetch).toHaveBeenCalledTimes(calls);
  });

  it("publishes nested reactive source changes, preserving selected and open detail identities", async () => {
    const source = [{ id: 1, status: "new" }, { id: 2, status: "other" }];
    const wrapper = table({ data: source, detailRowComponent: { template: "<div />" } });
    wrapper.vm.selectId(2);
    wrapper.vm.showDetailRow(2);
    wrapper.vm.setColumnFilter("status", ["new"]);
    await nextTick();
    expect(wrapper.vm.selectedTo).toContain(2);
    expect(wrapper.vm.visibleDetailRows).toContain(2);
    await wrapper.setProps({ data: [{ id: 1, status: "new" }] });
    expect(wrapper.vm.visibleDetailRows).not.toContain(2);
  });

  it("does not resurrect a projection invalidated synchronously by its predicate", async () => {
    let invalidate = false;
    const predicate = () => {
      if (invalidate) { invalidate = false; instance.resetData(); }
      return true;
    };
    const wrapper = table({ fields: [{ name: "status", filter: { options, predicate } }] });
    const instance = wrapper.vm;
    invalidate = true;
    instance.setColumnFilter("status", ["new"]);
    await nextTick();
    expect(instance.tableData).toBeNull();
  });

  it("updates a same-object field filter replacement", async () => {
    const config = ref<any>({ name: "status", filter: { options } });
    const wrapper = mount(defineComponent({ setup: () => () => h(Vuetable, { apiMode: false, data: rows, fields: [config.value], initialColumnFilters: { status: ["new"] } }) }));
    expect(ids(wrapper.findComponent(Vuetable))).toEqual([1]);
    config.value.filter = { options, predicate: () => false };
    await nextTick();
    expect(ids(wrapper.findComponent(Vuetable))).toEqual([]);
  });

  it("reacts to raw row changes and uses the latest full source after setData", async () => {
    const source = ref([{ id: 1, status: "new" }, { id: 2, status: "other" }]);
    const wrapper = mount(defineComponent({ setup: () => () => h(Vuetable, { apiMode: false, data: source.value, fields, initialColumnFilters: { status: ["new"] } }) }));
    const child = wrapper.findComponent(Vuetable);
    expect(ids(child)).toEqual([1]);
    source.value[1].status = "new";
    await nextTick();
    expect(ids(child)).toEqual([1, 2]);
    child.vm.setData([{ id: 7, status: "new" }, { id: 8, status: "other" }]);
    expect(ids(child)).toEqual([7]);
    child.vm.clearColumnFilters();
    await nextTick();
    expect(ids(child)).toEqual([7, 8]);
  });

  it("reports unsupported object-page filtering without filtering the ready page", () => {
    const wrapper = table({ data: response([...rows]).data, initialColumnFilters: { status: ["new"] } });
    expect(ids(wrapper)).toEqual([1, 2, 3]);
    expect(wrapper.vm.tableContext.filtering.getFilter("status").disabled).toBe(true);
    expect(wrapper.emitted("vuetable:filter-error")?.at(-1)?.[0]).toMatchObject({ code: "unsupported-data-mode" });
  });
});

describe("filter request gate", () => {
  it.each(["api", "manager"])("GPT-001 keeps the accepted %s request current after rejecting an invalid setter proposal", async mode => {
    const request = pending();
    const httpFetch = vi.fn(() => request.promise);
    const dataManager = vi.fn(() => request.promise);
    const wrapper = table({ apiMode: mode === "api", data: null, columnFilters: Object.freeze({}), initialPage: 4,
      httpFetch, dataManager: mode === "manager" ? dataManager : null });
    const load = mode === "api" ? httpFetch : dataManager;
    const accepted = wrapper.vm.columnFilters;
    expect(load).toHaveBeenCalledTimes(1);
    expect(wrapper.vm.tableData).toBeNull();
    expect(wrapper.vm.setColumnFilter("status", [null] as any)).toBe(false);
    await flushPromises();
    expect(wrapper.vm.columnFilters).toBe(accepted);
    expect(wrapper.vm.columnFilters).toEqual({});
    expect(wrapper.vm.currentPage).toBe(4);
    expect(load).toHaveBeenCalledTimes(1);
    expect(wrapper.emitted("update:columnFilters")).toBeUndefined();
    expect(wrapper.emitted("vuetable:filter-change")).toBeUndefined();
    expect(wrapper.emitted("vuetable:filter-error")).toHaveLength(1);
    expect(wrapper.emitted("vuetable:filter-error")![0][0]).toMatchObject({ code: "invalid-state", field: "status" });
    const result = response([{ id: 7, status: "new" }]);
    request.resolve(mode === "api" ? result : result.data);
    await flushPromises();
    expect(ids(wrapper)).toEqual([7]);
    expect(wrapper.vm.currentPage).toBe(4);
    expect(wrapper.vm.columnFilters).toBe(accepted);
    expect(load).toHaveBeenCalledTimes(1);
    expect(wrapper.emitted("vuetable:loaded")).toHaveLength(1);
    expect(wrapper.emitted("vuetable:pagination-data")).toHaveLength(1);
  });

  it.each(["api", "manager"])("GPT-001 still invalidates pending %s responses for invalid accepted state or configuration", async mode => {
    for (const invalid of ["state", "configuration"]) {
      const request = pending();
      const httpFetch = vi.fn(() => request.promise);
      const dataManager = vi.fn(() => request.promise);
      const wrapper = table({ apiMode: mode === "api", data: null, columnFilters: {}, initialPage: 4,
        httpFetch, dataManager: mode === "manager" ? dataManager : null });
      const load = mode === "api" ? httpFetch : dataManager;
      expect(load).toHaveBeenCalledTimes(1);
      if (invalid === "state") await wrapper.setProps({ columnFilters: { status: [null] } as any });
      else await wrapper.setProps({ fields: [{ name: "status", filter: { options: [options[0], options[0]] } }] });
      const result = response([{ id: 7, status: "new" }]);
      request.resolve(mode === "api" ? result : result.data);
      await flushPromises();
      expect(wrapper.vm.tableData).toBeNull();
      expect(wrapper.vm.currentPage).toBe(4);
      expect(wrapper.vm.columnFilters).toEqual({});
      expect(load).toHaveBeenCalledTimes(1);
      expect(wrapper.vm.tableContext.filtering.error?.code).toBe(invalid === "state" ? "invalid-state" : "invalid-field-filter");
      expect(wrapper.emitted("vuetable:load-success")).toBeUndefined();
      expect(wrapper.emitted("vuetable:loaded")).toBeUndefined();
      wrapper.unmount();
    }
  });

  it.each(["api", "manager"])("FILTER-001 reevaluates active filters after prop-driven local to %s transition", async mode => {
    const httpFetch = vi.fn(() => Promise.resolve(response([rows[0]])));
    const dataManager = vi.fn(() => [rows[0]]);
    const wrapper = table({ initialColumnFilters: { status: ["new"] }, httpFetch });
    expect(ids(wrapper)).toEqual([1]);
    expect(httpFetch).not.toHaveBeenCalled();
    await wrapper.setProps(mode === "api" ? { apiMode: true, data: null } : { data: {}, dataManager });
    await flushPromises();
    expect(mode === "api" ? httpFetch : dataManager).toHaveBeenCalledTimes(1);
    expect(ids(wrapper)).toEqual([1]);
    expect(wrapper.vm.columnFilters).toEqual({ status: ["new"] });
    if (mode === "api") expect(httpFetch.mock.calls[0][1].params.status).toEqual(["new"]);
    else expect(dataManager.mock.calls[0][2]).toEqual({ columnFilters: { status: ["new"] } });
  });

  it.each(["api", "manager"])("FILTER-002 resumes the blocked initial %s load when empty-state configuration recovers", async mode => {
    const httpFetch = vi.fn(() => Promise.resolve(response([...rows])));
    const dataManager = vi.fn(() => [...rows]);
    const invalidFields = [{ name: "status", filter: { options: [options[0], options[0]] } }];
    const wrapper = table({ apiMode: mode === "api", data: null, httpFetch, dataManager: mode === "manager" ? dataManager : null, fields: invalidFields, initialPage: 5 });
    expect(httpFetch).not.toHaveBeenCalled();
    expect(dataManager).not.toHaveBeenCalled();
    expect(wrapper.vm.tableContext.filtering.error?.code).toBe("invalid-field-filter");
    await wrapper.setProps({ fields });
    await flushPromises();
    expect(mode === "api" ? httpFetch : dataManager).toHaveBeenCalledTimes(1);
    expect(ids(wrapper)).toEqual([1, 2, 3]);
    expect(wrapper.vm.currentPage).toBe(5);
    expect(wrapper.vm.tableContext.filtering.error).toBeNull();
  });

  it.each(["loadOnStart=false", "setData", "resetData", "unmount"])("FILTER-002 does not resume a missing or explicitly cancelled blocked load (%s)", async cancellation => {
    const httpFetch = vi.fn(() => Promise.resolve(response()));
    const wrapper = table({ apiMode: true, data: null, httpFetch, loadOnStart: cancellation !== "loadOnStart=false", fields: [{ name: "status", filter: { options: [options[0], options[0]] } }] });
    if (cancellation === "setData") wrapper.vm.setData([{ id: 8, status: "new" }]);
    else if (cancellation === "resetData") wrapper.vm.resetData();
    else if (cancellation === "unmount") wrapper.unmount();
    if (cancellation !== "unmount") await wrapper.setProps({ fields });
    await flushPromises();
    expect(httpFetch).not.toHaveBeenCalled();
    if (cancellation !== "unmount") {
      await wrapper.vm.reload();
      expect(httpFetch).toHaveBeenCalledTimes(1);
    }
  });

  it("FILTER-002 retains the latest explicitly blocked request callbacks without duplicating recovery", async () => {
    const httpFetch = vi.fn(() => Promise.resolve(response([...rows])));
    const first = vi.fn();
    const last = vi.fn();
    const wrapper = table({ apiMode: true, data: null, httpFetch, loadOnStart: false, fields: [{ name: "status", filter: { options: [options[0], options[0]] } }] });
    await wrapper.vm.loadData(first);
    await wrapper.vm.loadData(last);
    await wrapper.setProps({ fields });
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    expect(last).toHaveBeenCalledTimes(1);
  });

  it.each(["api", "manager"])("FILTER-003 does not reload %s for presentation-only reorder, pinning or visibility", async mode => {
    const bothFields = [{ name: "status", filter: { options } }, { name: "region", filter: { options: [{ value: "eu", label: "Europe" }] } }];
    const dataManager = vi.fn(() => []);
    const httpFetch = vi.fn(() => Promise.resolve(response()));
    const wrapper = table({ apiMode: mode === "api", data: null, fields: bothFields, initialColumnFilters: { status: ["new"], region: ["eu"] }, httpFetch, dataManager: mode === "manager" ? dataManager : null });
    await flushPromises();
    const load = mode === "api" ? httpFetch : dataManager;
    expect(load).toHaveBeenCalledTimes(1);
    wrapper.vm.setColumnOrder(["region", "status"]);
    await nextTick();
    expect(wrapper.vm.tableFields.map((field: any) => field.name)).toEqual(["region", "status"]);
    expect(load).toHaveBeenCalledTimes(1);
    await wrapper.setProps({ fields: [{ ...bothFields[0], fixed: "left" }, { ...bothFields[1], visible: false }] });
    await flushPromises();
    expect(load).toHaveBeenCalledTimes(1);
    expect(wrapper.vm.columnFilters).toEqual({ status: ["new"], region: ["eu"] });
    await wrapper.setProps({ fields: [{ ...bothFields[0], filter: { options, param: "status_values" } }, bothFields[1]] });
    await flushPromises();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("builds legacy request parameter names without Object.fromEntries when filtering is inactive", () => {
    const wrapper = table({ apiMode: true, loadOnStart: false, data: null, fields: ["id"], initialPage: 3, perPage: 7, queryParams: { sort: "__proto__", page: "constructor", perPage: "limit" }, sortOrder: [{ field: "id", sortField: "id", direction: "desc" }] });
    const descriptor = Object.getOwnPropertyDescriptor(Object, "fromEntries")!;
    let params: Record<string, unknown>;
    try {
      Object.defineProperty(Object, "fromEntries", { ...descriptor, value: undefined });
      params = wrapper.vm.getAllQueryParams();
    } finally {
      Object.defineProperty(Object, "fromEntries", descriptor);
    }
    expect(Object.getPrototypeOf(params)).toBe(Object.prototype);
    expect(Object.keys(params)).toEqual(["__proto__", "constructor", "limit"]);
    expect(params.__proto__).toBe("id|desc");
    expect(params.constructor).toBe(3);
    expect(params.limit).toBe(7);
  });

  it.each([false, true])("initializes and dispatches without Object.fromEntries (filters=%s)", async enabled => {
    const descriptor = Object.getOwnPropertyDescriptor(Object, "fromEntries")!;
    const httpFetch = vi.fn(() => Promise.resolve(response()));
    const application = createApp(Vuetable, { apiMode: true, loadOnStart: false, fields: enabled ? fields : ["id"], initialColumnFilters: enabled ? { status: ["new"] } : undefined, httpFetch });
    const target = document.createElement("div");
    document.body.appendChild(target);
    try {
      Object.defineProperty(Object, "fromEntries", { ...descriptor, value: undefined });
      const instance = application.mount(target) as any;
      await instance.reload();
    } finally {
      Object.defineProperty(Object, "fromEntries", descriptor);
      application.unmount();
      target.remove();
    }
    expect(httpFetch).toHaveBeenCalledTimes(1);
    expect(httpFetch.mock.calls[0][1].params).toEqual(enabled ? { sort: "", page: 1, per_page: 10, status: ["new"] } : { sort: "", page: 1, per_page: 10 });
  });

  it.each([0, 1])("preserves initialPage then resets accepted changes to firstPage=%s", async firstPage => {
    const httpFetch = vi.fn(() => Promise.resolve(response()));
    const wrapper = table({ apiMode: true, data: null, httpFetch, initialPage: 5, firstPage, initialColumnFilters: { status: ["new"] }, sortOrder: [{ field: "id", sortField: "id", direction: "desc" }] });
    expect(httpFetch.mock.calls[0][1].params).toMatchObject({ page: 5, status: ["new"], sort: "id|desc" });
    wrapper.vm.setColumnFilter("status", ["confirmed"]);
    await nextTick();
    expect(httpFetch).toHaveBeenCalledTimes(2);
    expect(httpFetch.mock.calls[1][1].params).toMatchObject({ page: firstPage, status: ["confirmed"], sort: "id|desc" });
  });

  it("does not load initial filters with loadOnStart=false and batches multiple accepted changes", async () => {
    const httpFetch = vi.fn(() => Promise.resolve(response()));
    const wrapper = table({ apiMode: true, data: null, httpFetch, loadOnStart: false, initialColumnFilters: { status: ["new"] } });
    expect(httpFetch).not.toHaveBeenCalled();
    wrapper.vm.setColumnFilter("status", ["confirmed"]);
    wrapper.vm.setColumnFilter("status", ["new", "confirmed"]);
    await nextTick();
    expect(httpFetch).toHaveBeenCalledTimes(1);
    expect(httpFetch.mock.calls[0][1].params.status).toEqual(["new", "confirmed"]);
  });

  it("invalidates an old manager result before applying the latest accepted state", async () => {
    const first = pending();
    const second = pending();
    const dataManager = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const wrapper = table({ data: null, dataManager, initialColumnFilters: { status: ["new"] } });
    wrapper.vm.setColumnFilter("status", ["confirmed"]);
    await nextTick();
    second.resolve([{ id: 4, status: "new" }]);
    await flushPromises();
    expect(ids(wrapper)).toEqual([4]);
    first.resolve([{ id: 9, status: "confirmed" }]);
    await flushPromises();
    expect(ids(wrapper)).toEqual([4]);
  });
  it.each([true, false])("joins controlled prop delivery with synchronous refresh (accept=%s)", async accept => {
    const state = ref<any>({});
    const httpFetch = vi.fn(() => Promise.resolve(response()));
    let instance: any;
    const wrapper = mount(defineComponent({ setup: () => () => h(Vuetable, {
      ref: (value: any) => { instance = value; }, fields, apiUrl: "/rows", loadOnStart: false,
      columnFilters: state.value, httpFetch,
      "onVuetable:filter-change": (next: any) => { if (accept) state.value = next; instance.refresh(); }
    }) }));
    instance.setColumnFilter("status", ["new"]);
    await nextTick();
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledTimes(1);
    expect(httpFetch.mock.calls[0][1].params.status).toEqual(accept ? ["new"] : undefined);
    wrapper.unmount();
  });

  it("does not load a rejected proposal or a semantic no-op", async () => {
    const mapper = vi.fn(() => ({ status: ["new"] }));
    const httpFetch = vi.fn(() => Promise.resolve(response()));
    const wrapper = table({ apiMode: true, loadOnStart: false, columnFilters: {}, filterParams: mapper, httpFetch });
    wrapper.vm.setColumnFilter("status", ["new"]);
    await nextTick();
    expect(httpFetch).not.toHaveBeenCalled();
    await wrapper.setProps({ columnFilters: { status: ["new", "confirmed"] } });
    await nextTick();
    const calls = httpFetch.mock.calls.length;
    await wrapper.setProps({ columnFilters: { status: ["confirmed", "new"] } });
    await nextTick();
    expect(httpFetch).toHaveBeenCalledTimes(calls);
    expect(mapper).toHaveBeenCalledTimes(calls);
  });

  it("invalidates an older response before fail-closed collision", async () => {
    const stale = pending();
    const httpFetch = vi.fn(() => stale.promise);
    const wrapper = table({ apiMode: true, data: null, httpFetch, appendParams: { status: "existing" } });
    expect(httpFetch).toHaveBeenCalledTimes(1);
    wrapper.vm.setColumnFilter("status", ["new"]);
    await nextTick();
    expect(httpFetch).toHaveBeenCalledTimes(1);
    expect(wrapper.vm.tableContext.filtering.error.code).toBe("filter-param-collision");
    stale.resolve(response([{ id: 9 }]));
    await flushPromises();
    expect(wrapper.vm.tableData).toBeNull();
    expect(wrapper.vm.tableContext.filtering.error.code).toBe("filter-param-collision");
  });

  it("loads once when controlled configuration removal deactivates accepted filters", async () => {
    const httpFetch = vi.fn(() => Promise.resolve(response()));
    const wrapper = table({ apiMode: true, data: null, httpFetch, columnFilters: { status: ["new"] } });
    await wrapper.setProps({ fields: ["status"] });
    await nextTick();
    expect(httpFetch).toHaveBeenCalledTimes(2);
    expect(httpFetch.mock.calls[1][1].params.status).toBeUndefined();
    expect(wrapper.vm.columnFilters).toEqual({ status: ["new"] });
    expect(wrapper.vm.tableContext.filtering.state).toEqual({});
    expect(wrapper.emitted("vuetable:filter-change")).toHaveLength(1);
  });

  it("blocks invalid initial state and recovers without silently issuing an unfiltered request", async () => {
    const httpFetch = vi.fn(() => Promise.resolve(response()));
    const wrapper = table({ apiMode: true, data: null, httpFetch, columnFilters: { status: [null] } });
    expect(httpFetch).not.toHaveBeenCalled();
    await wrapper.setProps({ columnFilters: {} });
    await nextTick();
    expect(httpFetch).toHaveBeenCalledTimes(1);
  });

  it("preserves latest explicit callbacks and resolves superseded gate promises", async () => {
    const httpFetch = vi.fn(() => Promise.resolve(response()));
    const first = vi.fn(() => "first");
    const last = vi.fn(() => "last");
    const wrapper = table({ apiMode: true, data: null, httpFetch, loadOnStart: false });
    wrapper.vm.setColumnFilter("status", ["new"]);
    const superseded = wrapper.vm.loadData(first);
    const final = wrapper.vm.loadData(last);
    expect(await superseded).toBeUndefined();
    expect(await final).toBe("last");
    expect(first).not.toHaveBeenCalled();
    expect(last).toHaveBeenCalledTimes(1);
    expect(httpFetch).toHaveBeenCalledTimes(1);
    await Promise.all([wrapper.vm.loadData(), wrapper.vm.loadData()]);
    expect(httpFetch).toHaveBeenCalledTimes(3);
  });

  it.each(["resetData", "setData", "unmount"])("keeps %s cancellation sticky across later controlled acceptance", async action => {
    const state = ref<any>({});
    const httpFetch = vi.fn(() => Promise.resolve(response()));
    let instance: any;
    const wrapper = mount(defineComponent({ setup: () => () => h(Vuetable, {
      ref: (value: any) => { instance = value; }, fields, loadOnStart: false, columnFilters: state.value, httpFetch,
      "onVuetable:filter-change": (next: any) => {
        state.value = next;
        if (action === "unmount") wrapper.unmount();
        else if (action === "setData") instance.setData([{ id: 99, status: "new" }]);
        else instance.resetData();
      }
    }) }));
    const tableInstance = instance;
    tableInstance.setColumnFilter("status", ["new"]);
    await nextTick();
    await flushPromises();
    expect(httpFetch).not.toHaveBeenCalled();
    if (action !== "unmount") {
      expect(tableInstance.columnFilters).toEqual({ status: ["new"] });
      await tableInstance.reload();
      expect(httpFetch).toHaveBeenCalledTimes(1);
    }
  });
});
