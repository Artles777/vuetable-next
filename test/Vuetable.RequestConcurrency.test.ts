import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import axios from "axios";
import { nextTick, watch } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import { createVuetable } from "../src/components/createVuetable";

enableAutoUnmount(afterEach);

function deferred () {
  let resolve!: (value: any) => void;
  let reject!: (reason: any) => void;
  const promise = new Promise<any>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function response (rows: any[] = [], page = 1) {
  return { data: { data: rows, pagination: { current_page: page, total: rows.length } } };
}

beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

describe.each(["generic", "factory"])("latest-request-wins #618 (%s)", variant => {
  function table (props: Record<string, any> = {}, attrs: Record<string, any> = {}) {
    const pending: ReturnType<typeof deferred>[] = [];
    const options: any[] = [];
    const httpFetch = vi.fn((_url, configuration) => {
      const request = deferred();
      pending.push(request);
      options.push(configuration);
      return request.promise;
    });
    const wrapper = mount(variant === "factory" ? createVuetable() : Vuetable, {
      props: { fields: ["name"], apiUrl: "/records", loadOnStart: false, paginationPath: "pagination", httpFetch, ...props },
      attrs
    });
    return { wrapper, instance: wrapper.vm as any, pending, options, httpFetch };
  }

  it("keeps the empty Junaid result when the earlier Ju response finishes last", async () => {
    const context = table({ appendParams: { search: "Ju" } });
    const old = context.instance.loadData();
    await context.wrapper.setProps({ appendParams: { search: "Junaid" } });
    const latest = context.instance.loadData();
    context.pending[1].resolve(response([], 2));
    await latest;
    await nextTick();
    const completed = context.wrapper.emitted("vuetable:loaded")!.length;
    context.pending[0].resolve(response([{ id: 1, name: "STALE Ju" }], 1));
    await old;
    await nextTick();
    expect(context.instance.tableData).toEqual([]);
    expect(context.instance.tablePagination).toEqual({ current_page: 2, total: 0 });
    expect(context.wrapper.emitted("vuetable:loaded")).toHaveLength(completed);
    expect(context.wrapper.emitted("vuetable:load-success")).toHaveLength(1);
    expect(context.wrapper.emitted("vuetable:pagination-data")).toHaveLength(1);
  });

  it("ignores old success while the latest request is still pending", async () => {
    const context = table();
    const old = context.instance.loadData();
    const latest = context.instance.loadData();
    context.pending[0].resolve(response([{ id: 1, name: "OLD" }]));
    await old;
    await nextTick();
    expect(context.instance.tableData).toBeNull();
    expect(context.wrapper.emitted("vuetable:loaded")).toBeUndefined();
    context.pending[1].resolve(response());
    await latest;
  });

  it("does not revive old success after the latest failure", async () => {
    const context = table();
    const old = context.instance.loadData();
    const latest = context.instance.loadData();
    context.pending[1].reject(new Error("latest failure"));
    await latest;
    context.pending[0].resolve(response([{ id: 1, name: "OLD" }]));
    await old;
    expect(context.instance.tableData).toBeNull();
    expect(context.wrapper.emitted("vuetable:load-error")).toHaveLength(1);
    expect(context.wrapper.emitted("vuetable:loaded")).toHaveLength(1);
    expect(context.wrapper.emitted("vuetable:load-success")).toBeUndefined();
  });

  it("suppresses obsolete transport errors and custom failure callbacks", async () => {
    const context = table();
    const failure = vi.fn();
    const old = context.instance.loadData(undefined, failure);
    const latest = context.instance.loadData();
    context.pending[0].reject(new Error("obsolete"));
    await old;
    expect(failure).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
    expect(context.wrapper.emitted("vuetable:loaded")).toBeUndefined();
    context.pending[1].resolve(response());
    await latest;
  });

  it("suppresses catch fallback when a formerly current async callback rejects", async () => {
    const context = table();
    const callback = deferred();
    const success = vi.fn(() => callback.promise);
    const failure = vi.fn();
    const old = context.instance.loadData(success, failure);
    context.pending[0].resolve(response());
    await flushPromises();
    expect(success).toHaveBeenCalledTimes(1);
    const latest = context.instance.loadData();
    callback.reject(new Error("obsolete callback"));
    await old;
    expect(failure).not.toHaveBeenCalled();
    context.pending[1].resolve(response());
    await latest;
  });

  it("suppresses obsolete success callbacks and preserves current callback results and raw response", async () => {
    const context = table();
    const obsolete = vi.fn();
    const old = context.instance.loadData(obsolete);
    const currentResponse = response([{ id: 2, name: "LATEST" }]);
    const callback = deferred();
    const success = vi.fn(() => callback.promise);
    const latest = context.instance.loadData(success);
    const raw = context.instance.instanceFetch;
    context.pending[0].resolve(response());
    await old;
    expect(obsolete).not.toHaveBeenCalled();
    context.pending[1].resolve(currentResponse);
    expect(await raw).toBe(currentResponse);
    await flushPromises();
    expect(success).toHaveBeenCalledWith(currentResponse);
    callback.resolve("custom result");
    expect(await latest).toBe("custom result");
    expect(context.wrapper.emitted("vuetable:loaded")).toBeUndefined();
  });

  it("preserves current failure arguments, promise results and raw rejection", async () => {
    const context = table();
    const error = new Error("current");
    const result = deferred();
    const failure = vi.fn(() => result.promise);
    const latest = context.instance.loadData(undefined, failure);
    const raw = context.instance.instanceFetch;
    const rawError = expect(raw).rejects.toBe(error);
    context.pending[0].reject(error);
    await rawError;
    await flushPromises();
    expect(failure).toHaveBeenCalledWith(error);
    result.resolve("handled");
    expect(await latest).toBe("handled");
  });

  it("keeps the existing current callback rejection fallback", async () => {
    const context = table();
    const failure = vi.fn(() => "fallback");
    const request = context.instance.loadData(() => Promise.reject(new Error("callback")), failure);
    context.pending[0].resolve(response());
    expect(await request).toBe("fallback");
    expect(failure).toHaveBeenCalledWith();
  });

  it.each(["request", "reset", "setData", "unmount"])("stops dispatch when loading synchronously triggers %s", async action => {
    let act = () => {};
    let nested: Promise<any> | undefined;
    const context = table({}, { "onVuetable:loading": () => act() });
    act = () => {
      act = () => {};
      if (action === "request") nested = context.instance.loadData();
      if (action === "reset") context.instance.resetData();
      if (action === "setData") context.instance.setData([{ id: 9, name: "LOCAL" }]);
      if (action === "unmount") context.wrapper.unmount();
    };
    const old = context.instance.loadData();
    expect(old).toBeInstanceOf(Promise);
    expect(context.pending).toHaveLength(action === "request" ? 1 : 0);
    if (action === "request") {
      context.pending[0].resolve(response());
      await nested;
    }
    await old;
    if (action === "setData") expect(context.instance.tableData[0].name).toBe("LOCAL");
  });

  it("stops dispatch after a query callback starts another request", async () => {
    let act = () => {};
    const queryParams = vi.fn(() => { act(); return { search: "query" }; });
    const context = table({ queryParams });
    let latest: Promise<any> | undefined;
    act = () => { act = () => {}; latest = context.instance.loadData(); };
    const old = context.instance.loadData();
    expect(context.pending).toHaveLength(1);
    context.pending[0].resolve(response());
    await latest;
    await old;
  });

  it("keeps transport ownership and the returned chain local when httpFetch reenters", async () => {
    const oldTransport = deferred();
    const latestTransport = deferred();
    let latest: Promise<any> | undefined;
    const success = vi.fn(() => "old");
    const latestSuccess = vi.fn(() => "new");
    const httpFetch = vi.fn(() => {
      if (httpFetch.mock.calls.length === 1) {
        latest = instance.loadData(latestSuccess);
        return oldTransport.promise;
      }
      return latestTransport.promise;
    });
    const context = table({ httpFetch });
    const instance = context.instance;
    const old = instance.loadData(success);
    const raw = instance.instanceFetch;
    const latestResponse = response([{ id: 2, name: "NEW" }]);
    latestTransport.resolve(latestResponse);
    expect(await latest).toBe("new");
    let rawResponse: any;
    raw.then((value: any) => { rawResponse = value; });
    await flushPromises();
    expect(rawResponse).toBe(latestResponse);
    let oldSettled = false;
    old.then(() => { oldSettled = true; });
    await flushPromises();
    expect(oldSettled).toBe(false);
    oldTransport.resolve(response());
    await old;
    expect(success).not.toHaveBeenCalled();
    expect(latestSuccess).toHaveBeenCalledTimes(1);
  });

  it.each(["load-success", "transform"])("stops applying a response invalidated by %s", async boundary => {
    let act = () => {};
    const transform = vi.fn(body => { if (boundary === "transform") act(); return body; });
    const context = table({ transform }, { "onVuetable:load-success": () => { if (boundary === "load-success") act(); } });
    act = () => context.instance.setData([{ id: 9, name: "LOCAL" }]);
    const old = context.instance.loadData();
    context.pending[0].resolve(response([{ id: 1, name: "OLD" }]));
    await old;
    await nextTick();
    expect(context.instance.tableData[0].name).toBe("LOCAL");
    expect(context.instance.tablePagination).toBeNull();
    expect(context.wrapper.emitted("vuetable:pagination-data")).toBeUndefined();
    expect(context.wrapper.emitted("vuetable:loaded")).toHaveLength(1);
    expect(transform).toHaveBeenCalledTimes(boundary === "load-success" ? 0 : 1);
  });

  it.each(["tableData", "tablePagination"])("stops after a synchronous %s observer replaces data", async state => {
    const context = table();
    const stop = watch(() => context.instance[state], () => {
      stop();
      context.instance.setData([{ id: 9, name: "LOCAL" }]);
    }, { flush: "sync" });
    const request = context.instance.loadData();
    context.pending[0].resolve(response([{ id: 1, name: "OLD" }], 7));
    await request;
    await nextTick();
    expect(context.instance.tableData[0].name).toBe("LOCAL");
    if (state === "tableData") expect(context.instance.tablePagination).toBeNull();
    expect(context.wrapper.emitted("vuetable:pagination-data")).toBeUndefined();
    expect(context.wrapper.emitted("vuetable:loaded")).toHaveLength(1);
  });

  it("stops loaded after pagination-data starts another request", async () => {
    let latest: Promise<any> | undefined;
    let act = () => {};
    const context = table({}, { "onVuetable:pagination-data": () => act() });
    act = () => { act = () => {}; latest = context.instance.loadData(); };
    const old = context.instance.loadData();
    context.pending[0].resolve(response());
    await old;
    await nextTick();
    expect(context.wrapper.emitted("vuetable:loaded")).toBeUndefined();
    context.pending[1].resolve(response());
    await latest;
    await nextTick();
    expect(context.wrapper.emitted("vuetable:loaded")).toHaveLength(1);
  });

  it("stops loaded after load-error starts another request", async () => {
    let latest: Promise<any> | undefined;
    const context = table({}, { "onVuetable:load-error": () => { latest = context.instance.loadData(); } });
    const old = context.instance.loadData();
    context.pending[0].reject(new Error("old error"));
    await old;
    expect(context.wrapper.emitted("vuetable:loaded")).toBeUndefined();
    context.pending[1].resolve(response());
    await latest;
    await nextTick();
    expect(context.wrapper.emitted("vuetable:loaded")).toHaveLength(1);
  });

  it.each(["reset", "setData", "request", "unmount"])("invalidates queued completion on %s", async action => {
    const context = table();
    context.instance.loadSuccess(response([{ id: 1, name: "OLD" }]));
    let latest: Promise<any> | undefined;
    if (action === "reset") context.instance.resetData();
    if (action === "setData") context.instance.setData([{ id: 9, name: "LOCAL" }]);
    if (action === "request") latest = context.instance.loadData();
    if (action === "unmount") context.wrapper.unmount();
    await nextTick();
    expect(context.wrapper.emitted("vuetable:pagination-data")).toBeUndefined();
    expect(context.wrapper.emitted("vuetable:loaded")?.length || 0).toBe(action === "setData" ? 1 : 0);
    if (latest) {
      context.pending[0].resolve(response());
      await latest;
    }
  });

  it.each(["resolve", "reject"])("ignores transport %s after destruction", async settlement => {
    const context = table();
    const request = context.instance.loadData();
    context.wrapper.unmount();
    if (settlement === "resolve") context.pending[0].resolve(response([{ id: 1, name: "OLD" }]));
    else context.pending[0].reject(new Error("destroyed"));
    await request;
    await nextTick();
    expect(context.instance.tableData).toBeNull();
    expect(context.wrapper.emitted("vuetable:load-success")).toBeUndefined();
    expect(context.wrapper.emitted("vuetable:load-error")).toBeUndefined();
    expect(context.wrapper.emitted("vuetable:loaded")).toBeUndefined();
  });

  it("snapshots request options and copies custom query objects before appending", async () => {
    const query = { search: "Ju" };
    const headers = { "X-Test": "preserved" };
    const serializer = { serialize: vi.fn() };
    const httpOptions = { headers, paramsSerializer: serializer, params: { untouched: true } };
    const context = table({ httpOptions, queryParams: () => query, appendParams: { filter: "first" } });
    const old = context.instance.loadData();
    query.search = "Junaid";
    await context.wrapper.setProps({ appendParams: { filter: "second" } });
    const latest = context.instance.loadData();
    expect(context.options[0]).not.toBe(context.options[1]);
    expect(context.options.map(options => options.params)).toEqual([
      { search: "Ju", filter: "first" }, { search: "Junaid", filter: "second" }
    ]);
    expect(query).toEqual({ search: "Junaid" });
    expect(httpOptions.params).toEqual({ untouched: true });
    expect(context.options[0].headers).toBe(context.options[1].headers);
    expect(context.options[0].paramsSerializer).toBe(context.options[1].paramsSerializer);
    context.pending.forEach(request => request.resolve(response()));
    await Promise.all([old, latest]);
  });

  it("uses each POST's own body without deleting shared options", async () => {
    const posts = vi.spyOn(axios, "post").mockResolvedValue(response() as any);
    const httpOptions = { headers: { "X-Test": "preserved" }, params: { untouched: true } };
    const context = table({ httpFetch: null, httpMethod: "post", httpOptions, appendParams: { search: "Ju" } });
    const old = context.instance.loadData();
    await context.wrapper.setProps({ appendParams: { search: "Junaid" } });
    const latest = context.instance.loadData();
    await Promise.all([old, latest]);
    expect(posts.mock.calls.map(call => call[1].search)).toEqual(["Ju", "Junaid"]);
    expect(posts.mock.calls.every(call => !("params" in call[2]!))).toBe(true);
    expect(httpOptions.params).toEqual({ untouched: true });
  });

  it("awaits the exposed fetch POST's own params and preserves its argument", async () => {
    const posts = vi.spyOn(axios, "post").mockResolvedValue(response() as any);
    const context = table({ httpFetch: null, httpMethod: "post", httpOptions: { params: { wrong: true } } });
    const body = deferred();
    const configuration = { params: body.promise, headers: { "X-Test": "local" } };
    const request = context.instance.fetch("/direct", configuration);
    body.resolve({ search: "own" });
    await request;
    expect(posts).toHaveBeenCalledWith("/direct", { search: "own" }, { headers: configuration.headers });
    expect(configuration.params).toBe(body.promise);
  });

  it.each(["reset", "array", "object"])("invalidates pending API data on local %s", async action => {
    const context = table();
    const old = context.instance.loadData();
    if (action === "reset") context.instance.resetData();
    else context.instance.setData(action === "array" ? [{ id: 9, name: "LOCAL" }] : response([{ id: 9, name: "LOCAL" }], 9).data);
    context.pending[0].resolve(response([{ id: 1, name: "OLD" }]));
    await old;
    await nextTick();
    expect(context.instance.tableData).toEqual(action === "reset" ? null : [{ id: 9, name: "LOCAL" }]);
    expect(context.wrapper.emitted("vuetable:load-success")).toBeUndefined();
  });

  it("does not invalidate a pending request for null or undefined setData", async () => {
    const context = table();
    const request = context.instance.loadData();
    context.instance.setData(null);
    context.instance.setData(undefined);
    context.pending[0].resolve(response([{ id: 1, name: "CURRENT" }]));
    await request;
    expect(context.instance.tableData[0].name).toBe("CURRENT");
  });

  it.each(["array", "object"])("guards local %s writes after a loading reset", async shape => {
    let act = () => {};
    const context = table({}, { "onVuetable:loading": () => act() });
    act = () => context.instance.resetData();
    context.instance.setData(shape === "array" ? [{ id: 1, name: "OLD" }] : response([{ id: 1, name: "OLD" }]).data);
    await nextTick();
    expect(context.instance.tableData).toBeNull();
    expect(context.wrapper.emitted("vuetable:loaded")).toBeUndefined();
  });

  it("guards reset state writes when a synchronous observer sets newer local data", async () => {
    const context = table();
    context.instance.setData(response([{ id: 1, name: "INITIAL" }], 1).data);
    await nextTick();
    const stop = watch(() => context.instance.tableData, () => {
      stop();
      context.instance.setData(response([{ id: 9, name: "LOCAL" }], 9).data);
    }, { flush: "sync" });
    context.instance.resetData();
    await nextTick();
    expect(context.instance.tableData[0].name).toBe("LOCAL");
    expect(context.instance.tablePagination.current_page).toBe(9);
    expect(context.wrapper.emitted("vuetable:data-reset")).toBeUndefined();
  });

  it.each(["loadData", "handleDataMode", "callDataManager"])("retains async manager ownership through %s", async method => {
    const managers = [deferred(), deferred()];
    let index = 0;
    const context = table({ apiMode: false, dataManager: () => managers[index++].promise });
    expect(context.instance[method]()).toBeUndefined();
    expect(context.instance[method]()).toBeUndefined();
    managers[1].resolve(response([{ id: 2, name: "LATEST" }], 2).data);
    await flushPromises();
    managers[0].resolve(response([{ id: 1, name: "OLD" }], 1).data);
    await flushPromises();
    expect(context.instance.tableData[0].name).toBe("LATEST");
    expect(context.instance.tablePagination.current_page).toBe(2);
    expect(context.wrapper.emitted("vuetable:loaded")).toHaveLength(1);
  });

  it.each(["reset", "setData", "unmount"])("invalidates a pending manager on %s", async action => {
    const manager = deferred();
    const context = table({ apiMode: false, dataManager: () => manager.promise });
    context.instance.loadData();
    if (action === "reset") context.instance.resetData();
    if (action === "setData") context.instance.setData([{ id: 9, name: "LOCAL" }]);
    if (action === "unmount") context.wrapper.unmount();
    manager.resolve([{ id: 1, name: "OLD" }]);
    await flushPromises();
    expect(context.instance.tableData).toEqual(action === "setData" ? [{ id: 9, name: "LOCAL" }] : null);
    expect(context.wrapper.emitted("vuetable:loaded")?.length || 0).toBe(action === "setData" ? 1 : 0);
  });

  it("does not schedule scrollbar events after destruction", async () => {
    const context = table();
    const body = context.instance.bodyWrapper;
    context.instance.checkScrollbarVisibility();
    context.wrapper.unmount();
    Object.defineProperty(body, "scrollHeight", { value: 100 });
    await nextTick();
    expect(context.wrapper.emitted("vuetable:scrollbar-visible")).toBeUndefined();
  });

  it("invalidates an older request even when filter parameter collisions block the new one", async () => {
    const context = table({
      fields: [{ name: "status", filter: { options: [{ value: "new", label: "New" }] } }],
      appendParams: { status: "legacy" }, silent: true
    });
    const old = context.instance.loadData();
    context.instance.setColumnFilter("status", ["new"]);
    await flushPromises();
    expect(context.httpFetch).toHaveBeenCalledTimes(1);
    expect(context.wrapper.emitted("vuetable:filter-error")?.at(-1)?.[0]).toMatchObject({ code: "filter-param-collision" });
    context.pending[0].resolve(response([{ id: 1, status: "legacy" }]));
    await old;
    expect(context.instance.tableData).toBeNull();
    expect(context.wrapper.emitted("vuetable:load-success")).toBeUndefined();
  });

  it("joins a controlled prop acceptance and synchronous refresh into one current request", async () => {
    const context = table({
      fields: [{ name: "status", filter: { options: [{ value: "new", label: "New" }] } }], columnFilters: {}
    }, { "onVuetable:filter-change": (next: any) => {
      void context.wrapper.setProps({ columnFilters: next });
      void context.instance.refresh();
    } });
    context.instance.setColumnFilter("status", ["new"]);
    await flushPromises();
    expect(context.httpFetch).toHaveBeenCalledTimes(1);
    expect(context.options[0].params).toMatchObject({ page: 1, status: ["new"] });
    context.pending[0].resolve(response([{ id: 1, status: "new" }]));
    await flushPromises();
    expect(context.instance.tableData).toEqual([{ id: 1, status: "new" }]);
    expect(context.wrapper.emitted("vuetable:filter-change")).toHaveLength(1);
  });

  it("does not revive a cancelled filter load when a controlled prop arrives after resetData", async () => {
    const context = table({
      fields: [{ name: "status", filter: { options: [{ value: "new", label: "New" }] } }], columnFilters: {}
    }, { "onVuetable:filter-change": (next: any) => {
      void context.wrapper.setProps({ columnFilters: next });
      context.instance.resetData();
    } });
    context.instance.setColumnFilter("status", ["new"]);
    await flushPromises();
    expect(context.httpFetch).not.toHaveBeenCalled();
    expect(context.instance.columnFilters).toEqual({ status: ["new"] });
  });
});
