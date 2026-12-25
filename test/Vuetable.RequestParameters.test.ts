import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import { JSDOM } from "jsdom";
import { defineComponent, reactive } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";

enableAutoUnmount(afterEach);

describe("filter query parameters (upstream #650 and #646)", () => {
  it.each(["%", "100%", "%25", "A&B", "+", "#", "café"])("preserves the literal filter %s through query serialization", async filter => {
    const adapter = new MockAdapter(axios);
    try {
      adapter.onGet("/records").reply(200, { data: [{ id: 1, name: filter }] });
      const wrapper = mount(Vuetable, { props: {
        fields: ["name"], apiUrl: "/records", paginationPath: "", appendParams: { filter }
      } });
      await flushPromises();
      expect(adapter.history.get).toHaveLength(1);
      const configuration = adapter.history.get[0];
      const url = new URL(axios.getUri(configuration), "http://localhost");
      expect(url.searchParams.get("filter")).toBe(filter);
      if (filter === "%") expect(url.search).toContain("filter=%25");
      expect(wrapper.find("tbody").text()).toBe(filter);
    } finally {
      adapter.restore();
    }
  });

  it("forwards the existing Axios serializer for repeated query keys", async () => {
    const adapter = new MockAdapter(axios);
    const values = ["2019-11-22T00:00:00.00", "2019-11-22T23:59:59.99"];
    try {
      adapter.onGet("/reports").reply(200, { data: [] });
      mount(Vuetable, { props: {
        fields: ["name"], apiUrl: "/reports", paginationPath: "", appendParams: { lastReport: values } as any,
        httpOptions: { paramsSerializer: { indexes: null } }
      } });
      await flushPromises();
      expect(adapter.history.get).toHaveLength(1);
      const url = new URL(axios.getUri(adapter.history.get[0]), "http://localhost");
      expect(url.searchParams.getAll("lastReport")).toEqual(values);
      expect(url.searchParams.has("lastReport[]")).toBe(false);
      expect(url.searchParams.get("page")).toBe("1");
    } finally {
      adapter.restore();
    }
  });
});

describe("request options changed in one parent render", () => {
  const propNames = ["apiUrl", "perPage", "httpOptions"];
  const orders = propNames.flatMap(first => propNames.filter(name => name !== first)
    .map(second => [first, second, propNames.find(name => name !== first && name !== second)!]));

  function setup (order = propNames, onLoading: (table: any) => void = () => {}) {
    const requests: { url: string; perPage: number; team: string }[] = [];
    const state = reactive<Record<string, any>>({
      apiUrl: "/first", perPage: 10, httpOptions: { headers: { "X-Team": "first" } }
    });
    const instance = () => wrapper.findComponent(Vuetable).vm as any;
    const wrapper = mount(defineComponent({
      components: { Vuetable },
      template: `<Vuetable :fields="fields" pagination-path="" :load-on-start="false" :http-fetch="httpFetch"
        ${order.map(name => `:${name}="state.${name}"`).join(" ")} @vuetable:loading="loading" />`,
      setup: () => ({
        state, fields: ["name"],
        loading: () => onLoading(instance()),
        httpFetch: (url: string, options: any) => {
          requests.push({ url, perPage: options.params.per_page, team: options.headers["X-Team"] });
          return Promise.resolve({ data: { data: [] } });
        }
      })
    }));
    return { requests, state, table: instance() };
  }

  it.each(orders)("sends the new URL with the new headers for props ordered %s, %s, %s", async (...order) => {
    const { requests, state, table } = setup(order);
    const next = Object.freeze({ headers: Object.freeze({ "X-Team": "second" }) });
    state.apiUrl = "/second";
    state.httpOptions = next;
    await flushPromises();
    expect(requests).toEqual([{ url: "/second", perPage: 10, team: "second" }]);
    expect(next).toEqual({ headers: { "X-Team": "second" } });
    expect(table.optionsHttp).toEqual(next);
  });

  it.each(orders)("sends the new page size with the new headers for props ordered %s, %s, %s", async (...order) => {
    const { requests, state } = setup(order);
    const next = { headers: { "X-Team": "second" } };
    state.perPage = 25;
    state.httpOptions = next;
    await flushPromises();
    expect(requests).toEqual([{ url: "/first", perPage: 25, team: "second" }]);
    expect(next).toEqual({ headers: { "X-Team": "second" } });
  });

  it.each(orders)("never sends stale values when all three change for props ordered %s, %s, %s", async (...order) => {
    const { requests, state } = setup(order);
    Object.assign(state, { apiUrl: "/second", perPage: 25, httpOptions: { headers: { "X-Team": "second" } } });
    await flushPromises();
    expect(requests).toEqual(Array(2).fill({ url: "/second", perPage: 25, team: "second" }));
  });

  it("uses exposed optionsHttp replacements until httpOptions changes", async () => {
    const { requests, state, table } = setup();
    const replacement = Object.freeze({ headers: Object.freeze({ "X-Team": "exposed" }) });
    table.optionsHttp = replacement;
    table.refresh();
    state.apiUrl = "/second";
    await flushPromises();
    state.apiUrl = "/third";
    state.httpOptions = { headers: { "X-Team": "prop" } };
    await flushPromises();
    expect(requests.map(({ url, team }) => [url, team])).toEqual([["/first", "exposed"], ["/second", "exposed"], ["/third", "prop"]]);
    expect(replacement).toEqual({ headers: { "X-Team": "exposed" } });
  });

  it("uses headers mutated in place on an immediate refresh", () => {
    const { requests, state, table } = setup();
    state.httpOptions.headers["X-Team"] = "mutated";
    table.refresh();
    expect(requests.map(({ team }) => team)).toEqual(["mutated"]);
    expect(state.httpOptions).toEqual({ headers: { "X-Team": "mutated" } });
  });

  it("applies optionsHttp written by a loading handler and lets later props replace it", async () => {
    let write = true;
    const { requests, state, table } = setup(propNames, instance => {
      if (write) instance.optionsHttp = { headers: { "X-Team": "loading" } };
    });
    table.refresh();
    write = false;
    state.apiUrl = "/second";
    state.httpOptions = { headers: { "X-Team": "prop" } };
    await flushPromises();
    expect(requests.map(({ url, team }) => [url, team])).toEqual([["/first", "loading"], ["/second", "prop"]]);
  });

  it("sends only the replacement request when a loading handler reloads with new options", async () => {
    let reload = true;
    const { requests, table } = setup(propNames, instance => {
      if (!reload) return;
      reload = false;
      instance.optionsHttp = { headers: { "X-Team": "reentrant" } };
      instance.refresh();
    });
    await table.refresh();
    await flushPromises();
    expect(requests.map(({ team }) => team)).toEqual(["reentrant"]);
  });
});

describe("custom queryParams results", () => {
  class Filters {
    status = "open";

    team = "old";
  }

  async function request (queryParams: () => any, props: Record<string, any> = {}) {
    const httpFetch = vi.fn<(url: string, options: any) => Promise<any>>(() => Promise.resolve({ data: { data: [] } }));
    mount(Vuetable, { props: { fields: ["name"], apiUrl: "/records", paginationPath: "", queryParams, httpFetch, ...props } as any });
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledTimes(1);
    return httpFetch.mock.calls[0][1].params;
  }

  it("keeps repeated URLSearchParams entries through Axios", async () => {
    const adapter = new MockAdapter(axios);
    try {
      adapter.onGet("/records").reply(200, { data: [] });
      mount(Vuetable, { props: {
        fields: ["name"], apiUrl: "/records", paginationPath: "",
        queryParams: () => new URLSearchParams([["status", "open"], ["status", "paused"]])
      } });
      await flushPromises();
      const url = new URL(axios.getUri(adapter.history.get[0]), "http://localhost");
      expect(url.searchParams.getAll("status")).toEqual(["open", "paused"]);
    } finally {
      adapter.restore();
    }
  });

  it("adds append values as entries of a URLSearchParams copy", async () => {
    const source = new URLSearchParams([["status", "open"], ["status", "paused"]]);
    const params = await request(() => source, { appendParams: { team: "search" } });
    expect(params === source).toBe(false);
    expect(Object.prototype.toString.call(params)).toBe("[object URLSearchParams]");
    expect(params.toString()).toBe("status=open&status=paused&team=search");
    expect("team" in params).toBe(false);
    expect(source.toString()).toBe("status=open&status=paused");
  });

  it("overrides every entry of an appended URLSearchParams key", async () => {
    const source = new URLSearchParams([["status", "open"], ["tag", "a"], ["status", "paused"], ["tag", "b"]]);
    const params = await request(() => source, { appendParams: { status: "closed" } });
    expect(params.getAll("status")).toEqual(["closed"]);
    expect(params.getAll("tag")).toEqual(["a", "b"]);
    expect(source.getAll("status")).toEqual(["open", "paused"]);
  });

  it("keeps numbers, empty strings and special characters in URLSearchParams append values", async () => {
    const source = new URLSearchParams([["?a&b", "c+d %=#é"], ["", ""]]);
    const appendParams = { zero: 0, ratio: 1.5, empty: "", "x&y": "A&B=+#% é" };
    const params = await request(() => source, { appendParams });
    expect([...params]).toEqual([["?a&b", "c+d %=#é"], ["", ""], ["zero", "0"], ["ratio", "1.5"], ["empty", ""], ["x&y", "A&B=+#% é"]]);
  });

  it("copies URLSearchParams without append values", async () => {
    const source = new URLSearchParams("status=open&status=paused");
    const params = await request(() => source);
    source.append("status", "later");
    expect(params === source).toBe(false);
    expect(params.getAll("status")).toEqual(["open", "paused"]);
  });

  it("does not carry removed append values into later URLSearchParams requests", async () => {
    const source = new URLSearchParams("status=open");
    const sent: string[] = [];
    const wrapper = mount(Vuetable, { props: {
      fields: ["name"], apiUrl: "/records", paginationPath: "", loadOnStart: false, queryParams: () => source, appendParams: { region: "eu" },
      httpFetch: (_url: string, options: any) => { sent.push(options.params.toString()); return Promise.resolve({ data: { data: [] } }); }
    } as any });
    (wrapper.vm as any).refresh();
    await wrapper.setProps({ appendParams: {} });
    (wrapper.vm as any).refresh();
    expect(sent).toEqual(["status=open&region=eu", "status=open"]);
  });

  it("copies URLSearchParams from another realm without the global constructor", async () => {
    const { URLSearchParams: ForeignSearchParams } = new JSDOM("").window as any;
    const source = new ForeignSearchParams("status=open&status=paused");
    expect(source instanceof URLSearchParams).toBe(false);
    vi.stubGlobal("URLSearchParams", undefined);
    try {
      const params = await request(() => source, { appendParams: { team: "search" } });
      expect(params === source).toBe(false);
      expect(params instanceof ForeignSearchParams).toBe(true);
      expect(params.toString()).toBe("status=open&status=paused&team=search");
      expect(source.toString()).toBe("status=open&status=paused");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("ignores own constructor and toString properties of URLSearchParams", async () => {
    const unexpected = vi.fn(() => { throw new Error("own property used"); });
    const source = Object.assign(new URLSearchParams("status=open"), { constructor: unexpected, toString: unexpected });
    const params = await request(() => source, { appendParams: { team: "search" } });
    expect([...params]).toEqual([["status", "open"], ["team", "search"]]);
    expect(unexpected).not.toHaveBeenCalled();
  });

  it("copies URLSearchParams subclasses without calling their constructor", async () => {
    const created = vi.fn();
    class StatusParams extends URLSearchParams {
      constructor (statuses: string[]) {
        super(statuses.map(status => ["status", status]));
        created();
      }
    }
    const source = new StatusParams(["open", "paused"]);
    const params = await request(() => source, { appendParams: { team: "search" } });
    expect(params.toString()).toBe("status=open&status=paused&team=search");
    expect(created).toHaveBeenCalledTimes(1);
  });

  it("keeps the shallow copy for a plain object tagged as URLSearchParams", async () => {
    const source = { status: "open", [Symbol.toStringTag]: "URLSearchParams" };
    const params = await request(() => source, { appendParams: { team: "search" } });
    expect({ ...params }).toEqual({ ...source, team: "search" });
    expect(Object.keys(source)).toEqual(["status"]);
  });

  it("sends URLSearchParams append values through Axios", async () => {
    const adapter = new MockAdapter(axios);
    try {
      adapter.onGet("/records").reply(200, { data: [] });
      mount(Vuetable, { props: {
        fields: ["name"], apiUrl: "/records", paginationPath: "", appendParams: { team: "R&D" },
        queryParams: () => new URLSearchParams([["status", "open"], ["status", "paused"], ["team", "old"]])
      } });
      await flushPromises();
      expect(axios.getUri(adapter.history.get[0])).toBe("/records?status=open&status=paused&team=R%26D");
    } finally {
      adapter.restore();
    }
  });

  it.each(["get", "post"])("removes URLSearchParams keys with null and undefined append values for %s", async httpMethod => {
    const adapter = new MockAdapter(axios);
    const source = new URLSearchParams([["status", "open"], ["team", "old"], ["status", "paused"], ["team", "older"], ["region", "eu"]]);
    const original = source.toString();
    const appendParams = { team: null, region: undefined, missing: null, search: "", offset: 0 };
    try {
      adapter.onAny("/records").reply(200, { data: [] });
      mount(Vuetable, { props: {
        fields: ["name"], apiUrl: "/records", paginationPath: "", httpMethod, appendParams, queryParams: () => source
      } as any });
      await flushPromises();
      expect(adapter.history[httpMethod]).toHaveLength(1);
      const configuration = adapter.history[httpMethod][0];
      const sent = httpMethod === "post" ? configuration.data : axios.getUri(configuration).split("?")[1];
      expect(sent).toBe("status=open&status=paused&search=&offset=0");
      expect(source.toString()).toBe(original);
      expect(appendParams).toEqual({ team: null, region: undefined, missing: null, search: "", offset: 0 });
    } finally {
      adapter.restore();
    }
  });

  it("keeps null and undefined append values on ordinary query objects", async () => {
    const source = { status: "open", team: "old", region: "eu" };
    const params = await request(() => source, { appendParams: { team: null, region: undefined } });
    expect(Object.entries(params)).toEqual([["status", "open"], ["team", null], ["region", undefined]]);
    expect(axios.getUri({ url: "/records", params })).toBe("/records?status=open");
    expect(source).toEqual({ status: "open", team: "old", region: "eu" });
  });

  it("lets a custom serializer read appended URLSearchParams entries", async () => {
    const adapter = new MockAdapter(axios);
    try {
      adapter.onGet("/records").reply(200, { data: [] });
      mount(Vuetable, { props: {
        fields: ["name"], apiUrl: "/records", paginationPath: "", appendParams: { team: "search" },
        queryParams: () => new URLSearchParams([["status", "open"], ["status", "paused"]]),
        httpOptions: { paramsSerializer: { serialize: (params: any) => `${params}&count=${params.getAll("status").length}` } }
      } });
      await flushPromises();
      expect(axios.getUri(adapter.history.get[0])).toBe("/records?status=open&status=paused&team=search&count=2");
    } finally {
      adapter.restore();
    }
  });

  it.each([
    ["a frozen object", Object.freeze({ status: "open", team: "old" })],
    ["a null-prototype object", Object.assign(Object.create(null), { status: "open", team: "old" })],
    ["a class instance", new Filters()],
    ["a frozen class instance", Object.freeze(new Filters())]
  ])("copies %s before applying append overrides", async (_name, source) => {
    const params = await request(() => source, { appendParams: { team: "search" } });
    expect(params === source).toBe(false);
    expect(params).toEqual({ status: "open", team: "search" });
    expect({ ...source }).toEqual({ status: "open", team: "old" });
  });

  it.each([false, true])("keeps array entries and append values together (frozen: %s)", async frozen => {
    const source = [["status", "open"], ["status", "paused"]];
    if (frozen) Object.freeze(source);
    const params = await request(() => source, { appendParams: { team: "search" } });
    expect(params).toEqual({ 0: ["status", "open"], 1: ["status", "paused"], team: "search" });
    expect(Object.keys(source)).toEqual(["0", "1"]);
  });

  it("does not carry removed append values into later requests", async () => {
    const source = new Filters();
    const sent: any[] = [];
    const wrapper = mount(Vuetable, { props: {
      fields: ["name"], apiUrl: "/records", paginationPath: "", loadOnStart: false, queryParams: () => source, appendParams: { region: "eu" },
      httpFetch: (_url: string, options: any) => { sent.push(options.params); return Promise.resolve({ data: { data: [] } }); }
    } as any });
    (wrapper.vm as any).refresh();
    await wrapper.setProps({ appendParams: {} });
    (wrapper.vm as any).refresh();
    expect(sent).toEqual([{ status: "open", team: "old", region: "eu" }, { status: "open", team: "old" }]);
  });

  it.each([null, undefined, "status=open", 7])("keeps append values for the non-object result %s", async source => {
    expect(await request(() => source, { appendParams: { team: "search" } })).toEqual({ team: "search" });
  });
});

describe("built-in column filter requests", () => {
  const fields = [{ name: "status", filter: { options: [
    { value: "new", label: "New" }, { value: "confirmed", label: "Confirmed" }
  ] } }];

  function table (props: Record<string, any> = {}) {
    const httpFetch = vi.fn<(url: string, options: any) => Promise<any>>(() => Promise.resolve({ data: { data: [] } }));
    const wrapper = mount(Vuetable, { props: { fields, apiUrl: "/records", loadOnStart: false, paginationPath: "", silent: true, httpFetch, ...props } as any });
    return { wrapper, httpFetch, instance: wrapper.vm as any };
  }

  it.each(["get", "post"] as const)("keeps multivalue %s params with the existing serializer", async httpMethod => {
    const adapter = new MockAdapter(axios);
    try {
      adapter.onAny("/records").reply(200, { data: [] });
      const wrapper = mount(Vuetable, { props: {
        fields, apiUrl: "/records", httpMethod, loadOnStart: false, initialPage: 4,
        paginationPath: "", httpOptions: { paramsSerializer: { indexes: null } }
      } });
      expect((wrapper.vm as any).setColumnFilter("status", ["new", "confirmed"])).toBe(true);
      await flushPromises();
      const requests = adapter.history[httpMethod];
      expect(requests).toHaveLength(1);
      if (httpMethod === "get") {
        const url = new URL(axios.getUri(requests[0]), "http://localhost");
        expect(url.searchParams.getAll("status")).toEqual(["new", "confirmed"]);
        expect(url.searchParams.get("page")).toBe("1");
      } else {
        expect(JSON.parse(requests[0].data)).toMatchObject({ status: ["new", "confirmed"], page: 1 });
        expect(requests[0].paramsSerializer).toEqual({ indexes: null });
      }
      expect((wrapper.vm as any).currentPage).toBe(1);
    } finally {
      adapter.restore();
    }
  });

  it.each(["get", "post"] as const)("adds one URLSearchParams entry per selected value to a %s request", async httpMethod => {
    const adapter = new MockAdapter(axios);
    const source = new URLSearchParams("page=2&tag=a&tag=b&team=old");
    try {
      adapter.onAny("/records").reply(200, { data: [] });
      const wrapper = mount(Vuetable, { props: {
        fields, apiUrl: "/records", httpMethod, loadOnStart: false, paginationPath: "",
        queryParams: () => source, appendParams: { team: "R&D" }
      } as any });
      (wrapper.vm as any).setColumnFilter("status", ["new", "confirmed"]);
      await flushPromises();
      expect(adapter.history[httpMethod]).toHaveLength(1);
      const configuration = adapter.history[httpMethod][0];
      const sent = httpMethod === "post" ? configuration.data : axios.getUri(configuration).split("?")[1];
      expect(sent).toBe("page=2&tag=a&tag=b&team=R%26D&status=new&status=confirmed");
      expect(source.toString()).toBe("page=2&tag=a&tag=b&team=old");
    } finally {
      adapter.restore();
    }
  });

  it("sends finished URLSearchParams unchanged while no filter is active", async () => {
    const filterParams = vi.fn();
    const { httpFetch, instance } = table({ queryParams: () => new URLSearchParams("page=2&tag=a&tag=b"), appendParams: { tenant: 7 }, filterParams });
    await instance.reload();
    expect(httpFetch.mock.calls[0][1].params.toString()).toBe("page=2&tag=a&tag=b&tenant=7");
    expect(filterParams).not.toHaveBeenCalled();
  });

  it("checks collisions against the finished URLSearchParams entries", async () => {
    const queryParams = () => new URLSearchParams("status=legacy&page=1");
    const blocked = table({ queryParams });
    blocked.instance.setColumnFilter("status", ["new"]);
    await flushPromises();
    expect(blocked.httpFetch).not.toHaveBeenCalled();
    expect(blocked.wrapper.emitted("vuetable:filter-error")?.at(-1)?.[0]).toMatchObject({ code: "filter-param-collision", keys: ["status"] });
    const removed = table({ queryParams, appendParams: { status: null } });
    removed.instance.setColumnFilter("status", ["new"]);
    await flushPromises();
    expect(removed.httpFetch.mock.calls[0][1].params.toString()).toBe("page=1&status=new");
  });

  it.each([false, true])("requests the URL captured before request callbacks change it (filtered=%s)", async filtered => {
    const change = () => { context.instance.$.props.apiUrl = "/second"; };
    const context = table({
      apiUrl: "/first", reactiveApiUrl: false,
      queryParams: () => { change(); return { page: 1 }; },
      filterParams: (filters: any) => { change(); return filters; },
      ...(filtered ? { initialColumnFilters: { status: ["new"] } } : {})
    });
    await context.instance.reload();
    expect(context.instance.$props.apiUrl).toBe("/second");
    expect(context.httpFetch.mock.calls.map(([url]) => url)).toEqual(["/first"]);
    expect(context.httpFetch.mock.calls[0][1].params).toEqual(filtered ? { page: 1, status: ["new"] } : { page: 1 });
  });

  it("maps the whole state without overwriting append parameters", async () => {
    const appendParams = Object.freeze({ account: 42 });
    const { httpFetch, instance } = table({ appendParams, filterParams: (filters: any) => ({ criteria: JSON.stringify(filters) }) });
    instance.setColumnFilter("status", ["confirmed"]);
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledTimes(1);
    expect(httpFetch.mock.calls[0][1].params).toMatchObject({ account: 42, criteria: '{"status":["confirmed"]}' });
    expect(appendParams).toEqual({ account: 42 });
  });

  it("blocks colliding filter params rather than silently dropping a criterion", async () => {
    const { wrapper, httpFetch, instance } = table({ appendParams: { status: "legacy" } });
    instance.setColumnFilter("status", ["new"]);
    await flushPromises();
    expect(httpFetch).not.toHaveBeenCalled();
    expect(wrapper.emitted("vuetable:filter-error")?.at(-1)?.[0]).toMatchObject({ code: "filter-param-collision" });
    expect(wrapper.emitted("vuetable:load-error")).toBeUndefined();
  });
});
