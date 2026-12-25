import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h, markRaw, nextTick, ref, watch } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import VuetableColumn from "../src/components/VuetableColumn";
import { mergeColumnFilterParams } from "../src/components/vuetableFilterParams";

enableAutoUnmount(afterEach);

const options = [{ value: "new", label: "New" }, { value: "eu", label: "Europe" }];
const status = { name: "status", filter: { options } };
const region = { name: "region", filter: { options } };
const invalidStatus = { name: "status", filter: { options: [options[0], options[0]] } };
const rows = [
  { id: 1, status: "new", region: "eu" },
  { id: 2, status: "new", region: "us" },
  { id: 3, status: "old", region: "eu" }
];
const response = (data: any[] = []) => ({ data: { data, links: { pagination: { current_page: 1 } } } });
const ids = (instance: any) => instance.tableData?.map((row: any) => row.id);
const events = (wrapper: any, name: string): any[][] => wrapper.emitted(`vuetable:${name}`) ?? [];
const transport = () => vi.fn((_url: string, _options: any) => {
  void _url;
  void _options;
  return Promise.resolve(response([...rows]));
});

function table (props: Record<string, any> = {}) {
  const wrapper = mount(Vuetable, { props: { apiMode: false, data: rows, fields: [status, region, { name: "id" }], ...props } as any });
  return { wrapper, instance: wrapper.vm as any };
}

function host (props: () => Record<string, any>, slots?: Record<string, any>) {
  const parent = mount(defineComponent({ setup: () => () => h(Vuetable as any, props(), slots) }));
  const wrapper = parent.findComponent(Vuetable);
  return { wrapper, instance: wrapper.vm as any };
}

function pending () {
  let resolve!: (value: any) => void;
  const promise = new Promise<any>(done => { resolve = done; });
  return { promise, resolve };
}

describe("reviewed filter compatibility regressions", () => {
  const component = markRaw(defineComponent({ render: () => h("td") }));
  const cases = [
    { key: "component", fields: [{ name: component, filter: { options } }], target: "status" },
    { key: "sequence", fields: [{ name: "__sequence", filter: { options } }], target: "vuetable-field-sequence" },
    { key: "sequence shorthand", fields: [{ name: "__sequence", filter: { options } }], target: "__sequence" },
    { key: "duplicate", fields: [status, { name: "status" }], target: "status" }
  ];
  it.each(cases)("loads unfiltered API and manager data with $key metadata", async ({ fields }) => {
    for (const apiMode of [true, false]) {
      const load = vi.fn(() => Promise.resolve(apiMode ? response(rows) : response(rows).data));
      const { instance } = table({ apiMode, data: null, fields, ...(apiMode ? { httpFetch: load } : { dataManager: load }) });
      await flushPromises();
      expect(load).toHaveBeenCalledTimes(1);
      if (!apiMode) expect(load.mock.calls[0]).toHaveLength(2);
      expect(ids(instance)).toEqual([1, 2, 3]);
    }
  });
  it.each(cases.filter(item => item.key !== "component"))("blocks initial state before pruning $key metadata", async ({ fields, target }) => {
    for (const apiMode of [true, false]) {
      const load = vi.fn();
      const { wrapper, instance } = table({ apiMode, data: null, fields, initialColumnFilters: { [target]: ["new"] }, ...(apiMode ? { httpFetch: load } : { dataManager: load }) });
      await flushPromises();
      expect(load).not.toHaveBeenCalled();
      expect(instance.columnFilters).toEqual({ [target]: ["new"] });
      expect(events(wrapper, "filter-error")[0][0].code).toBe("invalid-field-filter");
      expect(events(wrapper, "filter-change")).toHaveLength(0);
      instance.clearColumnFilters();
      await flushPromises();
      expect(load).toHaveBeenCalledTimes(1);
    }
  });
  it.each(cases.filter(item => item.key !== "component"))("blocks newly accepted state before pruning $key metadata", async ({ fields, target }) => {
    for (const apiMode of [true, false]) {
      const request = pending();
      const load = vi.fn(() => request.promise);
      const { wrapper, instance } = table({ apiMode, data: null, fields, columnFilters: {}, ...(apiMode ? { httpFetch: load } : { dataManager: load }) });
      expect(load).toHaveBeenCalledTimes(1);
      await wrapper.setProps({ columnFilters: { [target]: ["new"] } } as any);
      request.resolve(apiMode ? response(rows) : response(rows).data);
      await flushPromises();
      expect(instance.tableData).toBeNull();
      expect(instance.columnFilters).toEqual({ [target]: ["new"] });
      expect(events(wrapper, "filter-change")).toHaveLength(0);
      expect(events(wrapper, "filter-error")[0][0].code).toBe("invalid-field-filter");
      expect(instance.setColumnFilter(target, ["old"])).toBe(false);
    }
  });
  it("does not republish the unfiltered local source after entering API mode", async () => {
    let reject!: (error: Error) => void;
    const httpFetch = vi.fn(() => new Promise((_resolve, failed) => { reject = failed; }));
    const { wrapper, instance } = table({ initialColumnFilters: { status: ["new"] }, httpFetch });
    expect(ids(instance)).toEqual([1, 2]);
    await wrapper.setProps({ apiMode: true } as any);
    void instance.refresh();
    await flushPromises();
    expect(ids(instance)).toEqual([1, 2]);
    reject(new Error("Offline"));
    await flushPromises();
    expect(ids(instance)).toEqual([1, 2]);
    instance.setData([rows[2]]);
    expect(ids(instance)).toEqual([3]);
  });
  it.each([null, undefined])("accepts early local criteria before rows arrive (%s)", async data => {
    const { wrapper, instance } = table({ data });
    expect(instance.setColumnFilter("status", ["new"])).toBe(true);
    await flushPromises();
    expect(instance.columnFilters).toEqual({ status: ["new"] });
    await wrapper.setProps({ data: rows } as any);
    expect(ids(instance)).toEqual([1, 2]);
    expect(events(wrapper, "filter-error")).toHaveLength(0);
  });
  it("retains initial criteria while local data is pending", async () => {
    const { wrapper, instance } = table({ data: null, initialColumnFilters: { status: ["new"] } });
    await flushPromises();
    expect(events(wrapper, "filter-error")).toHaveLength(0);
    await wrapper.setProps({ data: rows } as any);
    expect(ids(instance)).toEqual([1, 2]);
  });
  it.each([{}, { data: rows }])("still refuses unsupported local object pages (%j)", data => {
    const { instance } = table({ data });
    expect(instance.setColumnFilter("status", ["new"])).toBe(false);
  });
  it("still refuses mixed local arrays and a manager", () => {
    const { instance } = table({ dataManager: vi.fn() });
    expect(instance.setColumnFilter("status", ["new"])).toBe(false);
  });
  it("retains native header scope when custom header attributes are disabled", async () => {
    const headerAttrs = { "data-testid": "status-header", title: "Status hint", "aria-label": "Status", scope: "col" };
    const sortableStatus = { ...status, sortField: "status", title: "Status" };
    const { wrapper } = table({ fields: [{ ...sortableStatus, headerAttrs }] });
    const header = wrapper.get('th[data-testid="status-header"]');
    await wrapper.setProps({ fields: [{ ...sortableStatus, headerAttrs: null }] } as any);
    expect(header.attributes("scope")).toBe("col");
    expect(header.attributes("data-testid")).toBeUndefined();
    expect(header.attributes("title")).toBeUndefined();
    expect(header.attributes("aria-label")).toBeUndefined();
    expect(header.get(".vuetable-sort-button").attributes("aria-label")).toBe("Sort by Status");
  });
});

describe("atomic parent updates", () => {
  it("accepts fields and filters replaced together without proposing cleanup", async () => {
    const state = ref<any>({ fields: [status], filters: { status: ["new"] } });
    const proposed = vi.fn();
    const failed = vi.fn();
    const httpFetch = transport();
    const { instance } = host(() => ({
      fields: state.value.fields, columnFilters: state.value.filters, httpFetch,
      "onUpdate:columnFilters": proposed, "onVuetable:filter-error": failed
    }));
    await flushPromises();
    state.value = { fields: [region], filters: { region: ["eu"] } };
    await flushPromises();
    expect(proposed).not.toHaveBeenCalled();
    expect(failed).not.toHaveBeenCalled();
    expect(instance.columnFilters).toEqual({ region: ["eu"] });
    expect(httpFetch).toHaveBeenCalledTimes(2);
    expect(httpFetch.mock.calls[1][1].params.region).toEqual(["eu"]);
    expect(httpFetch.mock.calls[1][1].params.status).toBeUndefined();
  });

  it("waits for declarative discovery when columns and filters change together", async () => {
    const state = ref<any>({ field: "status", filters: { status: ["new"] } });
    const filter = { options };
    const proposed = vi.fn();
    const { instance } = host(() => ({
      apiMode: false, data: rows, columnFilters: state.value.filters, "onUpdate:columnFilters": proposed
    }), { default: () => [h(VuetableColumn as any, { field: state.value.field, filter })] });
    await nextTick();
    expect(ids(instance)).toEqual([1, 2]);
    state.value = { field: "region", filters: { region: ["eu"] } };
    await flushPromises();
    expect(proposed).not.toHaveBeenCalled();
    expect(instance.columnFilters).toEqual({ region: ["eu"] });
    expect(ids(instance)).toEqual([1, 3]);
  });
});

describe("proposal ownership", () => {
  it("accumulates controlled setters called in the same tick", async () => {
    const state = ref<any>({});
    const proposed = vi.fn((next: any) => { state.value = next; });
    const { instance } = host(() => ({
      apiMode: false, data: rows, fields: [status, region], columnFilters: state.value, "onUpdate:columnFilters": proposed
    }));
    expect(instance.setColumnFilter("status", ["new"])).toBe(true);
    expect(instance.setColumnFilter("region", ["eu"])).toBe(true);
    expect(instance.setColumnFilter("region", ["eu"])).toBe(false);
    expect(proposed.mock.calls.map(call => call[0])).toEqual([{ status: ["new"] }, { status: ["new"], region: ["eu"] }]);
    await nextTick();
    expect(instance.columnFilters).toEqual({ status: ["new"], region: ["eu"] });
    expect(ids(instance)).toEqual([1]);
    instance.setColumnFilter("status", ["old"]);
    instance.clearColumnFilters();
    await nextTick();
    expect(instance.columnFilters).toEqual({});
  });

  it("does not carry a refused proposal into a later tick", async () => {
    const proposed = vi.fn();
    const { instance } = host(() => ({
      apiMode: false, data: rows, fields: [status, region], columnFilters: {}, "onUpdate:columnFilters": proposed
    }));
    instance.setColumnFilter("status", ["new"]);
    await nextTick();
    expect(instance.columnFilters).toEqual({});
    expect(ids(instance)).toEqual([1, 2, 3]);
    instance.setColumnFilter("region", ["eu"]);
    expect(proposed.mock.calls.map(call => call[0])).toEqual([{ status: ["new"] }, { region: ["eu"] }]);
  });

  it("keeps an uncontrolled setter nested in filter-change", async () => {
    const context = host(() => ({
      apiMode: false, data: rows, fields: [status, region],
      "onVuetable:filter-change": (_next: any, meta: any) => { if (meta.field === "status") instance.setColumnFilter("region", ["eu"]); }
    }));
    const { instance } = context;
    instance.setColumnFilter("status", ["new"]);
    expect(instance.columnFilters).toEqual({ status: ["new"], region: ["eu"] });
    await nextTick();
    expect(ids(instance)).toEqual([1]);
    expect(events(context.wrapper, "filter-change")).toHaveLength(2);
  });
});

describe("legacy request parameters", () => {
  it.each([null, undefined])("requests data with appendParams=%s and no filters", async appendParams => {
    const httpFetch = transport();
    const { wrapper, instance } = table({ apiMode: true, data: null, fields: ["id"], appendParams, httpFetch });
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledTimes(1);
    expect(httpFetch.mock.calls[0][1].params).toEqual({ sort: "", page: 1, per_page: 10 });
    expect(ids(instance)).toEqual([1, 2, 3]);
    expect(events(wrapper, "filter-error")).toHaveLength(0);
  });

  it.each([undefined, { status: ["new"] }])("passes loose append values by reference with filters %j", async initialColumnFilters => {
    const tags = ["a"];
    const nested = { from: 1 };
    const appendParams = Object.assign(Object.create({ tenant: 7 }), { tags, nested, missing: undefined });
    const httpFetch = transport();
    host(() => ({ fields: [status], appendParams, httpFetch, initialColumnFilters }));
    await flushPromises();
    const params = httpFetch.mock.calls[0][1].params;
    expect(params.tags).toBe(tags);
    expect(params.nested).toBe(nested);
    expect(params.tenant).toBe(7);
    expect(Object.prototype.hasOwnProperty.call(params, "missing")).toBe(true);
    expect(params.status).toEqual(initialColumnFilters?.status);
  });

  it("still rejects collisions and clones only filter-owned arrays", () => {
    const selected = Object.freeze(["new"]);
    const merged: Record<string, any> = mergeColumnFilterParams({ page: 1 }, { status: selected });
    expect(merged).toEqual({ page: 1, status: ["new"] });
    expect(merged.status).not.toBe(selected);
    expect(() => mergeColumnFilterParams({ status: undefined }, { status: selected })).toThrow();
  });
});

describe("inline filter functions", () => {
  it.each(["api", "manager"])("does not reload %s data when only function identities change", async mode => {
    const revision = ref(0);
    const load = vi.fn((): any => mode === "api" ? Promise.resolve(response([...rows])) : [...rows]);
    const { instance } = host(() => ({
      fields: [{ name: "status", filter: { options, predicate: () => true } }],
      initialColumnFilters: { status: ["new"] }, apiMode: mode === "api", "data-revision": revision.value,
      filterParams: (filters: any) => ({ status: filters.status }),
      ...(mode === "api" ? { httpFetch: load } : { dataManager: load }),
      "onVuetable:loaded": () => { if (revision.value < 5) revision.value++; }
    }));
    await flushPromises();
    revision.value++;
    await flushPromises();
    expect(load).toHaveBeenCalledTimes(1);
    expect(ids(instance)).toEqual([1, 2, 3]);
  });

  it("reloads once when an inline mapper produces different parameters", async () => {
    const revision = ref(0);
    const suffix = ref("a");
    const httpFetch = transport();
    host(() => {
      const name = `status_${suffix.value}`;
      return {
        fields: [status], initialColumnFilters: { status: ["new"] }, httpFetch, "data-revision": revision.value,
        filterParams: (filters: any) => ({ [name]: filters.status })
      };
    });
    await flushPromises();
    revision.value++;
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledTimes(1);
    suffix.value = "b";
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledTimes(2);
    expect(httpFetch.mock.calls[1][1].params.status_b).toEqual(["new"]);
    expect(httpFetch.mock.calls[1][1].params.status_a).toBeUndefined();
  });

  it("does not repeat a failing inline mapper after its error rerenders the parent", async () => {
    const revision = ref(0);
    const failed = vi.fn(() => { if (revision.value < 5) revision.value++; });
    const httpFetch = transport();
    host(() => ({
      fields: [status], initialColumnFilters: { status: ["new"] }, httpFetch, "data-revision": revision.value,
      filterParams: () => { throw Error("mapper"); }, "onVuetable:filter-error": failed
    }));
    await flushPromises();
    await flushPromises();
    expect(failed).toHaveBeenCalledTimes(1);
    expect(httpFetch).not.toHaveBeenCalled();
  });
});

describe("field metadata named filter", () => {
  const metadata: [string, unknown][] = [
    ["string", "text"], ["true", true], ["null", null], ["number", 1], ["function", () => true], ["array", ["a"]], ["record", { type: "text" }],
    ["string options", { type: "select", options: ["a", "b"] }], ["foreign options", { options: [{ id: 1, name: "A" }] }],
    ["non-array options", { options: "new" }], ["unlabelled options", { options: [{ value: "new" }] }],
    ["param only", { param: "status" }], ["predicate only", { predicate: () => true }]
  ];

  it.each(["api", "manager"])("keeps loading %s data when fields carry unrelated filter metadata", async mode => {
    for (const [label, filter] of metadata) {
      const load = vi.fn((..._args: any[]): any => {
        void _args;
        return mode === "api" ? Promise.resolve(response([...rows])) : [...rows];
      });
      const { wrapper, instance } = table({
        apiMode: mode === "api", data: null, fields: [{ name: "status", filter }], ...(mode === "api" ? { httpFetch: load } : { dataManager: load })
      });
      await flushPromises();
      expect(load, label).toHaveBeenCalledTimes(1);
      if (mode === "manager") expect(load.mock.calls[0], label).toHaveLength(2);
      expect(ids(instance), label).toEqual([1, 2, 3]);
      expect(instance.tableFields[0].filter, label).toEqual(filter);
      expect(instance.setColumnFilter("status", ["new"]), label).toBe(false);
      expect(events(wrapper, "filter-error"), label).toHaveLength(0);
    }
  });

  it("still blocks malformed built-in filter configurations", async () => {
    for (const filter of [{ options: [options[0], options[0]] }, { options, param: "" }, { options, predicate: "new" }]) {
      const httpFetch = transport();
      const { wrapper } = table({ apiMode: true, data: null, fields: [{ name: "status", filter }], httpFetch });
      await flushPromises();
      expect(httpFetch, JSON.stringify(filter)).not.toHaveBeenCalled();
      expect(events(wrapper, "filter-error")[0][0].code, JSON.stringify(filter)).toBe("invalid-field-filter");
    }
  });

  it("reports one persistent configuration error once across parent renders", async () => {
    const revision = ref(0);
    const failed = vi.fn(() => { if (revision.value < 5) revision.value++; });
    const httpFetch = transport();
    host(() => ({
      fields: [{ name: "status", filter: { options: [options[0], options[0]] } }], httpFetch, "data-revision": revision.value, "onVuetable:filter-error": failed
    }));
    await flushPromises();
    revision.value++;
    await flushPromises();
    expect(failed).toHaveBeenCalledTimes(1);
    expect(httpFetch).not.toHaveBeenCalled();
  });
});

describe("filter state targeting incompatible legacy metadata", () => {
  const legacy = { name: "status", filter: { type: "select", options: ["new", "old"] } };
  const result = (mode: string, data: any[]) => mode === "api" ? response(data) : response(data).data;
  const source = (mode: string, load: any) => ({ apiMode: mode === "api", data: null, ...(mode === "api" ? { httpFetch: load } : { dataManager: load }) });

  it.each([
    ["api", "initialColumnFilters"], ["api", "columnFilters"], ["manager", "initialColumnFilters"], ["manager", "columnFilters"]
  ])("fails closed for %s loading through %s and never proposes cleanup", async (mode, prop) => {
    const load = vi.fn((): any => Promise.resolve(result(mode, [...rows])));
    const { wrapper, instance } = table({ ...source(mode, load), fields: [legacy, "id"], [prop]: { status: ["new"] } });
    await flushPromises();
    void instance.reload();
    await flushPromises();
    expect(load).not.toHaveBeenCalled();
    expect(instance.tableData).toBeNull();
    expect(instance.columnFilters).toEqual({ status: ["new"] });
    expect(instance.tableContext.filtering.error).toMatchObject({ code: "invalid-field-filter", keys: ["status"] });
    expect(wrapper.emitted("update:columnFilters")).toBeUndefined();
    expect(events(wrapper, "filter-change")).toHaveLength(0);
    expect(events(wrapper, "filter-error").map(([error]) => [error.code, error.keys])).toEqual([["invalid-field-filter", ["status"]]]);
  });

  it.each([false, true])("withholds local rows instead of publishing them unfiltered (declarative=%s)", async declarative => {
    const { wrapper, instance } = host(() => ({
      apiMode: false, data: rows, initialColumnFilters: { status: ["new"] }, ...(declarative ? {} : { fields: [legacy, "id"] })
    }), declarative ? { default: () => [h(VuetableColumn as any, { field: "status", filter: legacy.filter }), h(VuetableColumn as any, { field: "id" })] } : undefined);
    expect(instance.tableData).toBeNull();
    await flushPromises();
    expect(instance.tableData).toBeNull();
    expect(events(wrapper, "filter-error")).toHaveLength(1);
    expect(instance.clearColumnFilters("status")).toBe(true);
    await flushPromises();
    expect(ids(instance)).toEqual([1, 2, 3]);
    expect(instance.tableContext.filtering.error).toBeNull();
  });

  it.each(["api", "manager"])("keeps every criterion while an incompatible %s target remains", async mode => {
    const load = vi.fn((): any => Promise.resolve(result(mode, [...rows])));
    const { wrapper, instance } = table({ ...source(mode, load), fields: [legacy, region], initialColumnFilters: { status: ["new"], removed: ["x"], region: ["eu"] } });
    await flushPromises();
    expect(load).not.toHaveBeenCalled();
    expect(instance.setColumnFilter("region", ["new"])).toBe(false);
    expect(instance.columnFilters).toEqual({ status: ["new"], removed: ["x"], region: ["eu"] });
    expect(events(wrapper, "filter-change")).toHaveLength(0);
    instance.clearColumnFilters("status");
    await flushPromises();
    expect(load).toHaveBeenCalledTimes(1);
    expect(instance.columnFilters).toEqual({ region: ["eu"] });
    expect(events(wrapper, "filter-change").map(([, meta]) => meta.reason)).toEqual(["clear", "configuration"]);
  });

  it.each([["api", true], ["api", false], ["manager", true], ["manager", false]] as const)("loads %s data once after the target is cleared (loadOnStart=%s)", async (mode, loadOnStart) => {
    const load = vi.fn((..._args: any[]): any => {
      void _args;
      return Promise.resolve(result(mode, [...rows]));
    });
    const { instance } = table({ ...source(mode, load), fields: [legacy], initialColumnFilters: { status: ["new"] }, loadOnStart });
    await flushPromises();
    expect(load).not.toHaveBeenCalled();
    expect(instance.clearColumnFilters()).toBe(true);
    await flushPromises();
    expect(load).toHaveBeenCalledTimes(1);
    if (mode === "manager") expect(load.mock.calls[0]).toHaveLength(2);
    else expect(load.mock.calls[0][1].params).toEqual({ sort: "", page: 1, per_page: 10 });
    expect(ids(instance)).toEqual([1, 2, 3]);
  });

  it.each(["api", "manager"])("discards a pending %s response when its accepted state becomes incompatible", async mode => {
    const stale = pending();
    const load = vi.fn().mockReturnValueOnce(stale.promise).mockReturnValueOnce(Promise.resolve(result(mode, [rows[0]])));
    const { wrapper, instance } = table({ ...source(mode, load), fields: [legacy], columnFilters: {} });
    expect(load).toHaveBeenCalledTimes(1);
    await wrapper.setProps({ columnFilters: { status: ["new"] } } as any);
    stale.resolve(result(mode, [...rows]));
    await flushPromises();
    expect(instance.tableData).toBeNull();
    expect(load).toHaveBeenCalledTimes(1);
    await wrapper.setProps({ columnFilters: {} } as any);
    await flushPromises();
    expect(load).toHaveBeenCalledTimes(2);
    expect(ids(instance)).toEqual([1]);
  });

  it("blocks when a supported configuration is replaced by legacy metadata but still cleans up a removed one", async () => {
    const replacements: [any, boolean][] = [[legacy, true], [{ name: "status", filter: null }, false], ["status", false]];
    for (const [replacement, blocked] of replacements) {
      const httpFetch = transport();
      const { wrapper, instance } = table({ apiMode: true, data: null, fields: [status], initialColumnFilters: { status: ["new"] }, httpFetch });
      await flushPromises();
      await wrapper.setProps({ fields: [replacement] } as any);
      await flushPromises();
      expect(httpFetch).toHaveBeenCalledTimes(blocked ? 1 : 2);
      expect(instance.columnFilters).toEqual(blocked ? { status: ["new"] } : {});
      expect(events(wrapper, "filter-change")).toHaveLength(blocked ? 0 : 1);
    }
  });

  it("recovers through one filtered request when legacy metadata becomes a supported configuration", async () => {
    const httpFetch = transport();
    const { wrapper, instance } = table({ apiMode: true, data: null, fields: [legacy], columnFilters: { status: ["new"] }, httpFetch });
    await flushPromises();
    expect(httpFetch).not.toHaveBeenCalled();
    await wrapper.setProps({ fields: [status] } as any);
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledTimes(1);
    expect(httpFetch.mock.calls[0][1].params.status).toEqual(["new"]);
    expect(instance.tableContext.filtering.error).toBeNull();
  });

  it("does not report a transient target when legacy fields and filters are replaced together", async () => {
    const state = ref<any>({ fields: [legacy], filters: {} });
    const failed = vi.fn();
    const proposed = vi.fn();
    const httpFetch = transport();
    const { instance } = host(() => ({
      fields: state.value.fields, columnFilters: state.value.filters, httpFetch, "onVuetable:filter-error": failed, "onUpdate:columnFilters": proposed
    }));
    await flushPromises();
    state.value = { fields: [status], filters: { status: ["new"] } };
    await flushPromises();
    expect(failed).not.toHaveBeenCalled();
    expect(proposed).not.toHaveBeenCalled();
    expect(instance.columnFilters).toEqual({ status: ["new"] });
    expect(httpFetch).toHaveBeenCalledTimes(2);
    expect(httpFetch.mock.calls[1][1].params.status).toEqual(["new"]);
  });

  it("never publishes unfiltered local rows while declarative columns catch up with new filters", async () => {
    const state = ref<any>({ field: "status", filter: { options }, filters: { status: ["new"] } });
    const { instance } = host(() => ({ apiMode: false, data: rows, columnFilters: state.value.filters }), {
      default: () => [h(VuetableColumn as any, { field: state.value.field, filter: state.value.filter })]
    });
    await nextTick();
    expect(ids(instance)).toEqual([1, 2]);
    const published: any[] = [];
    const stop = watch(() => instance.tableData, value => published.push(value), { flush: "sync" });
    state.value = { field: "region", filter: "text", filters: { region: ["eu"] } };
    await flushPromises();
    stop();
    expect(published).toEqual([]);
    expect(ids(instance)).toEqual([1, 2]);
    expect(instance.tableContext.filtering.error?.code).toBe("invalid-field-filter");
  });
});

describe("clearing invalid state", () => {
  it.each([true, false])("recovers an uncontrolled invalid initial state with one load (loadOnStart=%s)", async loadOnStart => {
    const httpFetch = transport();
    const { wrapper, instance } = table({ apiMode: true, data: null, initialColumnFilters: { status: [null] }, httpFetch, loadOnStart });
    await flushPromises();
    expect(httpFetch).not.toHaveBeenCalled();
    expect(instance.clearColumnFilters()).toBe(true);
    expect(instance.clearColumnFilters()).toBe(false);
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledTimes(1);
    expect(instance.tableContext.filtering.error).toBeNull();
    expect(events(wrapper, "filter-change")).toHaveLength(1);
  });

  it.each([true, false])("leaves controlled recovery to the owner (accept=%s)", async accept => {
    const state = ref<any>({ status: [null] });
    const proposed = vi.fn((next: any) => { if (accept) state.value = next; });
    const httpFetch = transport();
    const { instance } = host(() => ({ fields: [status], columnFilters: state.value, httpFetch, "onUpdate:columnFilters": proposed }));
    await flushPromises();
    expect(instance.clearColumnFilters()).toBe(true);
    expect(instance.clearColumnFilters()).toBe(false);
    expect(instance.tableContext.filtering.error?.code).toBe("invalid-state");
    await flushPromises();
    expect(proposed.mock.calls).toEqual([[{}]]);
    expect(httpFetch).toHaveBeenCalledTimes(accept ? 1 : 0);
    expect(instance.tableContext.filtering.error?.code).toBe(accept ? undefined : "invalid-state");
  });
});

describe("local data lifecycle", () => {
  it("publishes local rows after clearing an invalid initial state", async () => {
    const { instance } = table({ initialColumnFilters: { status: [null] } });
    expect(instance.tableData).toBeNull();
    expect(instance.clearColumnFilters()).toBe(true);
    await flushPromises();
    expect(ids(instance)).toEqual([1, 2, 3]);
  });

  it("completes setData and resetData without a data prop while filters are active", async () => {
    const { wrapper, instance } = table({ data: null, loadOnStart: false, initialColumnFilters: { status: ["new"] } });
    instance.setData([...rows]);
    expect(ids(instance)).toEqual([1, 2]);
    expect(events(wrapper, "loading")).toHaveLength(1);
    expect(events(wrapper, "loaded")).toHaveLength(1);
    await flushPromises();
    instance.setData(response([{ id: 9 }]).data);
    await flushPromises();
    expect(ids(instance)).toEqual([9]);
    expect(events(wrapper, "pagination-data")).toHaveLength(1);
    expect(events(wrapper, "loaded")).toHaveLength(2);
    instance.setData([...rows]);
    await flushPromises();
    expect(events(wrapper, "loading")).toHaveLength(3);
    expect(events(wrapper, "loaded")).toHaveLength(3);
    expect(instance.tablePagination).not.toBeNull();
    instance.resetData();
    expect(instance.tableData).toBeNull();
    expect(instance.tablePagination).toBeNull();
    expect(events(wrapper, "data-reset")).toHaveLength(1);
    await flushPromises();
    expect(instance.tableData).toBeNull();
  });

  it("balances loading and reports each predicate failure once", async () => {
    const failing = () => [{ name: "status", filter: { options, predicate: () => { throw Error("predicate"); } } }];
    const { wrapper, instance } = table({ data: null, loadOnStart: false, fields: failing(), initialColumnFilters: { status: ["new"] } });
    const failures = () => events(wrapper, "filter-error").filter(([error]) => error.code === "predicate-error");
    instance.setData([...rows]);
    await flushPromises();
    expect(events(wrapper, "loading")).toHaveLength(1);
    expect(events(wrapper, "loaded")).toHaveLength(1);
    expect(failures()).toHaveLength(1);
    await wrapper.setProps({ fields: failing() } as any);
    await flushPromises();
    expect(failures()).toHaveLength(1);
    instance.setData([...rows]);
    await flushPromises();
    expect(events(wrapper, "loaded")).toHaveLength(2);
    expect(failures()).toHaveLength(2);
  });

  it("publishes rows after an invalid initial state recovers to no filters", async () => {
    const { wrapper, instance } = table({ columnFilters: { status: [null] } });
    expect(instance.tableData).toBeNull();
    await wrapper.setProps({ columnFilters: {} } as any);
    await flushPromises();
    expect(ids(instance)).toEqual([1, 2, 3]);
  });

  it("preserves writable tableData across column and configuration updates without filters", async () => {
    const { wrapper, instance } = table();
    instance.tableData = [rows[2]];
    instance.setColumnOrder(["id", "status"]);
    await nextTick();
    expect(ids(instance)).toEqual([3]);
    await wrapper.setProps({ fields: [{ ...region }, { ...status }, { name: "id" }], filterLabels: { unavailable: "Unavailable" }, columnFilters: {} } as any);
    await flushPromises();
    expect(ids(instance)).toEqual([3]);
  });

  it("keeps sorted writable tableData on column updates and restores the source when sorting stops", async () => {
    const { wrapper, instance } = table({ localSort: true, sortOrder: [{ field: "id", sortField: "id", direction: "desc" }] });
    expect(ids(instance)).toEqual([3, 2, 1]);
    instance.tableData = [rows[0]];
    instance.setColumnOrder(["id", "status"]);
    await nextTick();
    expect(ids(instance)).toEqual([1]);
    await wrapper.setProps({ localSort: false } as any);
    await flushPromises();
    expect(ids(instance)).toEqual([1, 2, 3]);
  });
});

describe("deferred filter requests", () => {
  it.each(["resetData", "setData"])("loads a filter change proposed after %s in the same tick", async action => {
    const httpFetch = transport();
    const { instance } = table({ apiMode: true, data: null, loadOnStart: false, httpFetch });
    instance.setColumnFilter("status", ["new"]);
    instance[action]([]);
    instance.setColumnFilter("region", ["eu"]);
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledTimes(1);
    expect(httpFetch.mock.calls[0][1].params).toMatchObject({ status: ["new"], region: ["eu"] });
  });

  it("keeps a cancelled load cancelled when the owner refuses the next proposal", async () => {
    const httpFetch = transport();
    const { instance } = table({ apiMode: true, data: null, loadOnStart: false, columnFilters: {}, httpFetch });
    instance.setColumnFilter("status", ["new"]);
    instance.resetData();
    instance.setColumnFilter("region", ["eu"]);
    await flushPromises();
    expect(httpFetch).not.toHaveBeenCalled();
  });

  it("resumes callDataManager after invalid configuration recovers", async () => {
    const dataManager = vi.fn(() => [...rows]);
    const { wrapper, instance } = table({ data: null, loadOnStart: false, dataManager, fields: [invalidStatus] });
    instance.callDataManager();
    expect(dataManager).not.toHaveBeenCalled();
    await wrapper.setProps({ fields: [status] } as any);
    await flushPromises();
    expect(dataManager).toHaveBeenCalledTimes(1);
    expect(ids(instance)).toEqual([1, 2, 3]);
  });

  it.each([true, false])("dispatches a reload requested after resetData in filter-change (controlled=%s)", async controlled => {
    const state = ref<any>({});
    const httpFetch = transport();
    const context = host(() => ({
      fields: [status], loadOnStart: false, httpFetch, ...(controlled ? { columnFilters: state.value } : {}),
      "onVuetable:filter-change": (next: any) => { state.value = next; instance.resetData(); void instance.reload(); }
    }));
    const { instance } = context;
    instance.setColumnFilter("status", ["new"]);
    await flushPromises();
    expect(events(context.wrapper, "data-reset")).toHaveLength(1);
    expect(httpFetch).toHaveBeenCalledTimes(1);
    expect(httpFetch.mock.calls[0][1].params.status).toEqual(["new"]);
    expect(ids(instance)).toEqual([1, 2, 3]);
  });

  it("cancels a reload when resetData follows it in filter-change", async () => {
    const httpFetch = transport();
    const settled = vi.fn();
    const context = host(() => ({
      fields: [status], loadOnStart: false, httpFetch,
      "onVuetable:filter-change": () => { void instance.reload().then(settled); instance.resetData(); }
    }));
    const { instance } = context;
    instance.setColumnFilter("status", ["new"]);
    await flushPromises();
    expect(httpFetch).not.toHaveBeenCalled();
    expect(settled).toHaveBeenCalledTimes(1);
  });

  it("waits for acceptance when the handler refreshes before updating its state", async () => {
    const state = ref<any>({});
    const httpFetch = transport();
    const context = host(() => ({
      fields: [status], loadOnStart: false, httpFetch, columnFilters: state.value,
      "onVuetable:filter-change": (next: any) => { void instance.refresh(); state.value = next; }
    }));
    const { instance } = context;
    instance.setColumnFilter("status", ["new"]);
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledTimes(1);
    expect(httpFetch.mock.calls[0][1].params.status).toEqual(["new"]);
  });

  it("does not cancel a pending filter request for an empty setData call", async () => {
    const httpFetch = transport();
    const { instance } = table({ apiMode: true, data: null, loadOnStart: false, httpFetch });
    instance.setColumnFilter("status", ["new"]);
    instance.setData(null);
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledTimes(1);
  });

  it("keeps a valid pending request when only an unknown filter is reported", async () => {
    const request = pending();
    const httpFetch = vi.fn(() => request.promise);
    const { wrapper, instance } = table({ apiMode: true, data: null, columnFilters: {}, httpFetch });
    await wrapper.setProps({ columnFilters: { missing: ["x"] } } as any);
    await flushPromises();
    expect(events(wrapper, "filter-error")[0][0].code).toBe("invalid-field-filter");
    request.resolve(response([rows[0]]));
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledTimes(1);
    expect(ids(instance)).toEqual([1]);
    expect(events(wrapper, "loaded")).toHaveLength(1);
  });

  it.each(["api", "manager"])("reissues an in-flight %s load after invalid configuration recovers", async mode => {
    const stale = pending();
    const result = (data: any[]) => mode === "api" ? response(data) : response(data).data;
    const load = vi.fn().mockReturnValueOnce(stale.promise).mockReturnValueOnce(Promise.resolve(result([rows[0]])));
    const { wrapper, instance } = table({
      apiMode: mode === "api", data: null, fields: [status], ...(mode === "api" ? { httpFetch: load } : { dataManager: load })
    });
    expect(load).toHaveBeenCalledTimes(1);
    await wrapper.setProps({ fields: [invalidStatus] } as any);
    stale.resolve(result([rows[2]]));
    await flushPromises();
    expect(instance.tableData).toBeNull();
    expect(load).toHaveBeenCalledTimes(1);
    await wrapper.setProps({ fields: [status] } as any);
    await flushPromises();
    expect(load).toHaveBeenCalledTimes(2);
    expect(ids(instance)).toEqual([1]);
  });
});

describe("filter row identity", () => {
  it.each([false, true])("does not report scrollbar changes for unfiltered column updates (inline=%s)", async inline => {
    vi.useFakeTimers();
    try {
      const { wrapper, instance } = table({ tableHeight: "100px", fields: ["id", "status"] });
      await vi.advanceTimersByTimeAsync(500);
      const reported = events(wrapper, "scrollbar-visible").length;
      if (inline) await wrapper.setProps({ fields: ["id", "status"] } as any);
      else instance.setColumnOrder(["status", "id"]);
      await vi.advanceTimersByTimeAsync(500);
      expect(events(wrapper, "scrollbar-visible")).toHaveLength(reported);
    } finally {
      vi.useRealTimers();
    }
  });

  it("remeasures the fixed header while filters are configured and when they are removed", async () => {
    vi.useFakeTimers();
    try {
      const { wrapper, instance } = table({ apiMode: true, data: null, loadOnStart: false, tableHeight: "100px", httpFetch: () => pending().promise });
      await vi.advanceTimersByTimeAsync(500);
      const reported = () => events(wrapper, "scrollbar-visible").length;
      const initial = reported();
      instance.setColumnFilter("status", ["new"]);
      await vi.advanceTimersByTimeAsync(500);
      expect(reported()).toBe(initial + 1);
      await wrapper.setProps({ fields: ["status", "id"] } as any);
      await vi.advanceTimersByTimeAsync(500);
      expect(reported()).toBe(initial + 2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("uses stable column keys for repeated component fields", async () => {
    const warnings = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const Field = markRaw(defineComponent({ render: () => h("td") }));
      const wrapper = mount(Vuetable, {
        props: { apiMode: false, data: rows, fields: [{ name: Field }, { name: Field }, status, { name: "id" }] } as any,
        slots: { "filter-status": () => h("b", "Status") } as any
      });
      (wrapper.vm as any).setColumnOrder(["id", "status"]);
      await nextTick();
      expect(wrapper.get(".vuetable-filter-row").findAll("td").map(cell => cell.text())).toEqual(["", "Status", "", ""]);
      const includes = (call: any[], text: string) => call.some(value => typeof value === "string" && value.includes(text));
      expect(warnings.mock.calls.filter(call => includes(call, "Duplicate keys") && includes(call, "VuetableFilterRow"))).toEqual([]);
    } finally {
      warnings.mockRestore();
    }
  });
});
