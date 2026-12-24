import { afterEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import type { AxiosStatic, InternalAxiosRequestConfig } from "axios";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("axios");
  vi.doUnmock("../src/components/axiosLoader");
});

describe("deferred Axios transport", () => {
  it.each(["get", "post"].flatMap(method => [false, true].flatMap(cached =>
    ["plain", "AxiosHeaders", "Headers"].map(kind => ({ method, cached, kind }))
  )))("FINAL-001: snapshots shared $kind headers for $method (cached: $cached)", async ({ method, cached, kind }) => {
    const { default: axios } = await vi.importActual<{ default: AxiosStatic }>("axios");
    const requests: InternalAxiosRequestConfig[] = [];
    const adapter = vi.fn(configuration => {
      requests.push(configuration);
      return Promise.resolve({ data: [], status: 200, statusText: "OK", headers: {}, config: configuration });
    });
    const makeHeaders = () => {
      const values = {
        "x-Query": "original",
        "X-Values": ["first", "second"],
        aCcEpT: null,
        "cOnTeNt-TyPe": false,
        "X-Undefined": undefined
      };
      if (kind === "AxiosHeaders") return new axios.AxiosHeaders(values);
      if (kind === "Headers") return new Headers({ "x-Query": "original", "X-Values": "first, second" });
      return values;
    };
    const mutate = (headers: ReturnType<typeof makeHeaders>) => {
      if (headers instanceof Headers) {
        headers.set("X-QUERY", "changed");
        headers.append("X-Values", "later");
        headers.set("Accept", "changed");
        headers.set("Content-Type", "text/plain");
      } else if (headers instanceof axios.AxiosHeaders) {
        headers.set("X-QUERY", "changed");
        (headers.get("x-values") as string[]).push("later");
        headers.set("accept", "changed", true);
        headers.set("content-type", "text/plain", true);
        headers.set("x-undefined", "changed");
      } else {
        headers["x-Query"] = "changed";
        headers["X-Values"].push("later");
        Object.assign(headers, { aCcEpT: "changed", "cOnTeNt-TyPe": "text/plain", "X-Undefined": "changed" });
      }
    };
    const directHeaders = makeHeaders();
    const params = { search: "original" };
    const directOptions = { adapter, headers: directHeaders };
    const direct = method === "post"
      ? axios.post("/direct", params, directOptions)
      : axios.get("/direct", { ...directOptions, params });
    mutate(directHeaders);
    await direct;
    const directRequest = requests[0];
    expect(directRequest.headers.get("X-Query")).toBe(kind === "Headers" && method === "post" ? undefined : "original");
    if (kind !== "Headers") {
      expect(directRequest.headers.get("Accept")).toBeNull();
      expect(directRequest.headers.get("Content-Type")).toBe(false);
      expect(directRequest.headers.get("X-Undefined")).toBeUndefined();
      expect(directRequest.headers.get("X-Values")).toEqual(["first", "second"]);
    }
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const loaded = vi.fn(async () => { await gate; return { default: axios }; });
    vi.doMock("axios", loaded);
    const { fetchAxios } = await import("../src/components/fetchAxios");
    if (cached) {
      release();
      await fetchAxios("/warmup", { adapter }, "get");
    }
    const sharedHeaders = makeHeaders();
    const options = { adapter, headers: sharedHeaders, params };
    const pending = fetchAxios("/deferred", options, method);
    expect(sharedHeaders).toEqual(makeHeaders());
    mutate(sharedHeaders);
    const later = fetchAxios("/later", options, method);
    release();
    await Promise.all([pending, later]);
    const deferredRequest = requests.find(request => request.url === "/deferred")!;
    const laterRequest = requests.find(request => request.url === "/later")!;
    expect(deferredRequest.headers).toEqual(directRequest.headers);
    expect(deferredRequest.data).toEqual(directRequest.data);
    expect(deferredRequest.params).toEqual(directRequest.params);
    expect(laterRequest.headers.get("X-Query")).toBe(kind === "Headers" && method === "post" ? undefined : "changed");
    const expectedHeaders = makeHeaders();
    mutate(expectedHeaders);
    expect(sharedHeaders).toEqual(expectedHeaders);
    expect(options.headers).toBe(sharedHeaders);
    expect(loaded).toHaveBeenCalledOnce();
  });

  it("matches synchronous Axios snapshots while the first import is pending", async () => {
    const { default: axios } = await vi.importActual<{ default: AxiosStatic }>("axios");
    const requests: InternalAxiosRequestConfig[] = [];
    const adapter = vi.fn(configuration => {
      requests.push(configuration);
      return Promise.resolve({ data: [], status: 200, statusText: "OK", headers: {}, config: configuration });
    });
    const makeOptions = () => ({
      adapter,
      headers: { "X-Query": "original", "X-Values": ["first", "second"] },
      params: { filter: { search: "original" }, ids: [1, 2] }
    });
    const mutate = (options: ReturnType<typeof makeOptions>) => {
      options.headers["X-Query"] = "changed";
      options.headers["X-Values"].push("later");
      options.params.filter.search = "changed";
      options.params.ids.push(3);
    };
    const directOptions = makeOptions();
    const direct = axios.get("/direct", directOptions);
    mutate(directOptions);
    await direct;
    expect(requests[0].headers.get("X-Query")).toBe("original");
    expect(requests[0].params).toEqual({ filter: { search: "original" }, ids: [1, 2] });
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    vi.doMock("axios", async () => { await gate; return { default: axios }; });
    const { fetchAxios } = await import("../src/components/fetchAxios");
    const deferredOptions = makeOptions();
    const deferred = fetchAxios("/deferred", deferredOptions, "get");
    mutate(deferredOptions);
    release();
    await deferred;
    expect(requests[1].headers.get("X-Query")).toBe("original");
    expect(requests[1].headers.get("X-Values")).toEqual(requests[0].headers.get("X-Values"));
    expect(requests[1].params).toEqual(requests[0].params);
  });

  it("loads once on demand and preserves the default Axios singleton", async () => {
    const get = vi.fn().mockResolvedValue({ data: [] });
    const loaded = vi.fn(() => ({ default: { get } }));
    vi.doMock("axios", loaded);
    const { fetchAxios } = await import("../src/components/fetchAxios");
    expect(loaded).not.toHaveBeenCalled();
    const options = { params: { page: 2 }, headers: { Accept: "application/json" } };
    await Promise.all([fetchAxios("/first", options, "get"), fetchAxios("/second", options, "get")]);
    expect(loaded).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenNthCalledWith(1, "/first", options);
    expect(get).toHaveBeenNthCalledWith(2, "/second", options);
  });

  it("snapshots nested plain data but preserves functions, signals and custom instances", async () => {
    class QueryValue {
      value = "custom";
    }
    const get = vi.fn().mockResolvedValue({ data: [] });
    vi.doMock("axios", () => ({ default: { get } }));
    const { fetchAxios } = await import("../src/components/fetchAxios");
    const controller = new AbortController();
    const serialize = vi.fn();
    const transform = vi.fn();
    const model = new QueryValue();
    const date = new Date("2026-12-02T00:00:00Z");
    const query = new URLSearchParams("initial=true");
    const options = {
      headers: { "X-Values": ["original"] },
      params: { filters: [{ values: ["original"] }], model, date, query },
      signal: controller.signal,
      paramsSerializer: { serialize },
      transformRequest: [transform]
    };
    const pending = fetchAxios("/records", options, "get");
    options.headers["X-Values"].push("changed");
    options.params.filters[0].values.push("changed");
    await pending;
    const captured = get.mock.calls[0][1];
    expect(captured.headers).toEqual({ "X-Values": ["original"] });
    expect(captured.params.filters).toEqual([{ values: ["original"] }]);
    expect(captured.signal).toBe(controller.signal);
    expect(captured.params.model).toBe(model);
    expect(captured.params.date).toBe(date);
    expect(captured.params.query).toBe(query);
    expect(captured.paramsSerializer.serialize).toBe(serialize);
    expect(captured.transformRequest[0]).toBe(transform);
    expect(options.headers["X-Values"]).toEqual(["original", "changed"]);
  });

  it("captures options before loading and moves POST params without mutation", async () => {
    const post = vi.fn().mockResolvedValue({ data: [] });
    vi.doMock("axios", () => ({ default: { post } }));
    const { fetchAxios } = await import("../src/components/fetchAxios");
    const params = { search: "original" };
    const options = { params, timeout: 100 };
    const pending = fetchAxios("/records", options, "post");
    options.params = { search: "changed" };
    options.timeout = 200;
    await pending;
    expect(post).toHaveBeenCalledWith("/records", params, { timeout: 100 });
    expect(options).toEqual({ params: { search: "changed" }, timeout: 200 });
  });

  it.each(["get", "post"].flatMap(method => ["transport", "component"].flatMap(caller =>
    [false, true].map(cached => ({ method, caller, cached }))
  )))("snapshots URLSearchParams for $method through the $caller (cached: $cached)", async ({ method, caller, cached }) => {
    const send = vi.fn().mockResolvedValue({ data: [] });
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    vi.doMock("axios", async () => { await gate; return { default: { [method]: send } }; });
    const { fetchAxios } = await import("../src/components/fetchAxios");
    const { default: Vuetable } = await import("../src/components/Vuetable.vue");
    const table = mount(Vuetable, { props: { fields: ["id"], loadOnStart: false, httpMethod: method } as any });
    const run = (options: Record<string, unknown>) => caller === "component"
      ? (table.vm as any).fetch("/records", options)
      : fetchAxios("/records", options, method);
    if (cached) {
      release();
      await run({});
      send.mockClear();
    }
    const params = new URLSearchParams([["status", "open"], ["status", "paused"]]);
    const options = { params, timeout: 100 };
    const pending = run(options);
    params.set("status", "changed");
    release();
    await pending;
    const sent = method === "post" ? send.mock.calls[0][1] : send.mock.calls[0][1].params;
    expect(sent === params).toBe(false);
    expect(Object.prototype.toString.call(sent)).toBe("[object URLSearchParams]");
    expect(sent.getAll("status")).toEqual(["open", "paused"]);
    expect(params.toString()).toBe("status=changed");
    expect(options.params === params).toBe(true);
    table.unmount();
  });

  it("retries loading after an import failure", async () => {
    const get = vi.fn().mockResolvedValue({ data: [] });
    const loaded = vi.fn().mockRejectedValueOnce(new Error("import failed"))
      .mockResolvedValue({ get });
    vi.doMock("../src/components/axiosLoader", () => ({ default: loaded }));
    const { fetchAxios } = await import("../src/components/fetchAxios");
    await expect(fetchAxios("/records", {}, "get")).rejects.toThrow("import failed");
    await fetchAxios("/records", {}, "get");
    expect(loaded).toHaveBeenCalledTimes(2);
    expect(get).toHaveBeenCalledOnce();
  });

  it("preserves the exposed transport's awaited POST params contract", async () => {
    const post = vi.fn().mockResolvedValue({ data: [] });
    vi.doMock("axios", () => ({ default: { post } }));
    const { fetchAxios } = await import("../src/components/fetchAxios");
    const params = Promise.resolve({ search: "original" });
    const options = { params, timeout: 100 };
    await fetchAxios("/records", options, "post");
    expect(post).toHaveBeenCalledWith("/records", { search: "original" }, { timeout: 100 });
    expect(options.params).toBe(params);
  });

  it("T4-002: observes rejected POST params while the Axios import is pending", () => {
    execFileSync(process.execPath, ["--experimental-vm-modules", "--input-type=module", "--eval", `
      import assert from "node:assert/strict";
      import { readFileSync } from "node:fs";
      import { setImmediate } from "node:timers/promises";
      import { SourceTextModule, SyntheticModule } from "node:vm";
      import { transformSync } from "esbuild";

      const source = readFileSync(${JSON.stringify(resolve("src/components/fetchAxios.ts"))}, "utf8");
      const { code } = transformSync(source, { loader: "ts", format: "esm" });
      const loaderSource = readFileSync(${JSON.stringify(resolve("src/components/axiosLoader.ts"))}, "utf8");
      const loaderCode = transformSync(loaderSource, { loader: "ts", format: "esm" }).code;
      const unhandled = [];
      process.on("unhandledRejection", reason => unhandled.push(reason));
      let releaseImport;
      const importGate = new Promise(resolve => { releaseImport = resolve; });
      let importStarted = false;
      let postCalls = 0;
      const axiosModule = new SyntheticModule(["default"], function () {
        this.setExport("default", { post() { postCalls++; } });
      });
      await axiosModule.link(() => {});
      await axiosModule.evaluate();
      const loader = new SourceTextModule(loaderCode, {
        importModuleDynamically: async () => {
          importStarted = true;
          await importGate;
          return axiosModule;
        }
      });
      const transport = new SourceTextModule(code);
      await transport.link(() => loader);
      await transport.evaluate();
      let rejectParams;
      const params = new Promise((resolve, reject) => { rejectParams = reject; });
      const failure = new Error("params failed before Axios loaded");
      const request = transport.namespace.fetchAxios("/records", { params }, "post");
      const rejection = assert.rejects(request, error => error === failure);
      assert.equal(importStarted, true);
      rejectParams(failure);
      await setImmediate();
      const unhandledBeforeImport = unhandled.slice();
      releaseImport();
      await rejection;
      await setImmediate();
      assert.equal(postCalls, 0);
      assert.deepEqual(unhandledBeforeImport, [], "POST params must be observed before Axios loads");
      assert.deepEqual(unhandled, []);
    `], { encoding: "utf8", timeout: 10000 });
  });

  it("does not import Axios for local mode or a custom httpFetch", async () => {
    const loaded = vi.fn(() => { throw new Error("Axios must stay unloaded"); });
    vi.doMock("axios", loaded);
    const { default: Vuetable } = await import("../src/components/Vuetable.vue");
    const local = mount(Vuetable, { props: { fields: ["id"], apiMode: false, data: [{ id: 1 }] } });
    const httpFetch = vi.fn().mockResolvedValue({ data: { data: [] } });
    const remote = mount(Vuetable, { props: { fields: ["id"], apiUrl: "/custom", paginationPath: "", httpFetch } });
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledOnce();
    expect(loaded).not.toHaveBeenCalled();
    local.unmount();
    remote.unmount();
  });
});
