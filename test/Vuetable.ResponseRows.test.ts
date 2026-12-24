import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { runInNewContext } from "node:vm";
import { nextTick, toRaw } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import { createVuetable } from "../src/components/createVuetable";

enableAutoUnmount(afterEach);

class RowModel {
  id = 1;

  name = "Model";
}

const pagination = { current_page: 1, last_page: 1, total: 2 };
const rowWarnings = () => vi.mocked(console.error).mock.calls.filter(([message]) => String(message).includes("data-path"));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe.each(["generic", "factory"])("response rows (%s)", variant => {
  const sources = ["API", "transform", "setData", "data prop", "sync manager", "async manager"];

  function table (props: Record<string, any> = {}, attrs: Record<string, any> = {}) {
    return mount(variant === "factory" ? createVuetable() : Vuetable, {
      props: { fields: ["name"], loadOnStart: false, paginationPath: "pagination", noDataTemplate: "EMPTY", ...props } as any,
      attrs
    });
  }

  async function load (source: string, body: any, props: Record<string, any> = {}) {
    if (source === "data prop") {
      const local = table({ apiMode: false, data: body, ...props });
      await flushPromises();
      return local;
    }
    const sourceProps: Record<string, any> = {
      "API": { apiUrl: "/records", httpFetch: () => Promise.resolve({ data: body }) },
      "transform": { apiUrl: "/records", httpFetch: () => Promise.resolve({ data: { wrapped: body } }), transform: (raw: any) => raw.wrapped },
      "setData": { apiMode: false },
      "sync manager": { apiMode: false, dataManager: () => body },
      "async manager": { apiMode: false, dataManager: () => Promise.resolve(body) }
    };
    const wrapper = table({ ...sourceProps[source], ...props });
    if (source === "setData") (wrapper.vm as any).setData(body);
    else (wrapper.vm as any).reload();
    await flushPromises();
    return wrapper;
  }

  const cells = (wrapper: any) => wrapper.findAll("tbody td").map((cell: any) => cell.text());

  it.each(sources)("accepts a numeric row dictionary from %s", async source => {
    const first = { id: 1, name: "First" };
    const second = { id: 2, name: "Second" };
    const body = { data: { 7: second, 0: first }, pagination };
    const wrapper = await load(source, body);
    const instance = wrapper.vm as any;
    expect(Array.isArray(instance.tableData)).toBe(true);
    expect(instance.tableData.map(toRaw)).toEqual([first, second]);
    expect(toRaw(instance.tableData[0]) === first).toBe(true);
    expect(toRaw(instance.tableData[1]) === second).toBe(true);
    expect(cells(wrapper)).toEqual(["First", "Second"]);
    expect(instance.tablePagination).toEqual(pagination);
    expect(body).toEqual({ data: { 0: { id: 1, name: "First" }, 7: { id: 2, name: "Second" } }, pagination });
    expect(wrapper.emitted("vuetable:loaded")).toHaveLength(1);
    expect(wrapper.emitted("vuetable:load-error")).toBeUndefined();
    expect(rowWarnings()).toEqual([]);
  });

  it.each(sources)("treats an empty dictionary from %s as an empty page", async source => {
    const wrapper = await load(source, { data: {}, pagination });
    expect((wrapper.vm as any).tableData).toEqual([]);
    expect(wrapper.text()).toContain("EMPTY");
    expect(wrapper.emitted("vuetable:load-error")).toBeUndefined();
    expect(rowWarnings()).toEqual([]);
  });

  it("accepts null-prototype dictionaries and rows", async () => {
    const row = Object.assign(Object.create(null), { id: 1, name: "Bare" });
    const wrapper = await load("API", { data: Object.assign(Object.create(null), { 3: row }), pagination });
    expect(toRaw((wrapper.vm as any).tableData[0]) === row).toBe(true);
    expect(cells(wrapper)).toEqual(["Bare"]);
  });

  it("reads a dictionary placed at the response root", async () => {
    const wrapper = await load("API", { 1: { id: 1, name: "Root" } }, { dataPath: "", paginationPath: "" });
    expect(cells(wrapper)).toEqual(["Root"]);
  });

  it("accepts plain dictionaries from another realm", async () => {
    const body = runInNewContext("({ data: { 0: { id: 1, name: 'Foreign' } }, pagination: null })");
    const wrapper = await load("setData", body);
    expect(cells(wrapper)).toEqual(["Foreign"]);
    expect(rowWarnings()).toEqual([]);
  });

  it("does not add identities to dictionary rows", async () => {
    const wrapper = await load("API", { data: { 41: { name: "No identity" } }, pagination });
    expect((wrapper.vm as any).tableData).toEqual([{ name: "No identity" }]);
  });

  it.each([
    ["a string", "rows"],
    ["an empty string", ""],
    ["a number", 5],
    ["zero", 0],
    ["true", true],
    ["false", false],
    ["a date", new Date(0)],
    ["a map", new Map([[0, { id: 1 }]])],
    ["a class instance", new RowModel()],
    ["an envelope", { items: [{ id: 1, name: "Nested" }] }],
    ["one record", { id: 1, name: "Single" }],
    ["mixed keys", { 0: { id: 1, name: "Partial" }, total: { id: 2, name: "Total" } }],
    ["a leading zero key", { "01": { id: 1, name: "Padded" } }],
    ["a negative key", { "-1": { id: 1, name: "Negative" } }],
    ["a fractional key", { "1.5": { id: 1, name: "Fraction" } }],
    ["a null row", { 0: { id: 1, name: "Partial" }, 1: null }],
    ["a scalar row", { 0: { id: 1, name: "Partial" }, 1: "row" }],
    ["an array row", { 0: { id: 1, name: "Partial" }, 1: ["row"] }],
    ["a class row", { 0: { id: 1, name: "Partial" }, 1: new RowModel() }]
  ])("warns and shows no rows for %s", async (_name, data) => {
    const wrapper = await load("API", { data, pagination });
    expect((wrapper.vm as any).tableData).toBeNull();
    expect((wrapper.vm as any).tablePagination).toEqual(pagination);
    expect(wrapper.text()).toContain("EMPTY");
    expect(rowWarnings()).toHaveLength(1);
    expect(wrapper.emitted("vuetable:loaded")).toHaveLength(1);
    expect(wrapper.emitted("vuetable:load-error")).toBeUndefined();
  });

  it.each(sources)("keeps malformed rows from %s out of the table", async source => {
    const wrapper = await load(source, { data: { items: [{ id: 1, name: "Nested" }] }, pagination });
    expect((wrapper.vm as any).tableData).toBeNull();
    expect(wrapper.text()).toContain("EMPTY");
    expect(rowWarnings()).toHaveLength(1);
  });

  it("respects silent for malformed rows", async () => {
    const wrapper = await load("API", { data: "rows", pagination }, { silent: true });
    expect((wrapper.vm as any).tableData).toBeNull();
    expect(console.error).not.toHaveBeenCalled();
  });

  it.each([
    ["a missing path", { pagination }, {}],
    ["null rows", { data: null, pagination }, {}],
    ["undefined rows", { data: undefined, pagination }, {}],
    ["a null body", null, {}],
    ["an undefined root body", undefined, { dataPath: "", paginationPath: "" }]
  ])("keeps %s absent without a row warning", async (_name, body, props) => {
    const wrapper = await load("API", body, props);
    expect((wrapper.vm as any).tableData).toBeNull();
    expect(wrapper.text()).toContain("EMPTY");
    expect(wrapper.emitted("vuetable:load-error")).toBeUndefined();
    expect(rowWarnings()).toEqual([]);
  });

  it.each(sources)("keeps the array identity and elements from %s", async source => {
    const model = new RowModel();
    const rows = [{ id: 2, name: "Plain" }, model];
    const wrapper = await load(source, { data: rows, pagination });
    const instance = wrapper.vm as any;
    expect(toRaw(instance.tableData) === rows).toBe(true);
    expect(toRaw(instance.tableData[1]) === model).toBe(true);
    expect(cells(wrapper)).toEqual(["Plain", "Model"]);
    expect(rowWarnings()).toEqual([]);
  });

  it("leaves the raw response in load-success", async () => {
    const response = { data: { data: { 0: { id: 1, name: "First" } }, pagination } };
    const rows = response.data.data;
    const wrapper = table({ apiUrl: "/records", httpFetch: () => Promise.resolve(response) });
    (wrapper.vm as any).reload();
    await flushPromises();
    const [payload] = wrapper.emitted("vuetable:load-success")![0] as any[];
    expect(payload === response).toBe(true);
    expect(payload.data.data === rows).toBe(true);
    expect(Array.isArray(rows)).toBe(false);
  });

  it("reconciles open details with dictionary rows", async () => {
    const wrapper = table({ apiMode: false, detailRowComponent: { template: "<i />" } });
    const instance = wrapper.vm as any;
    instance.setData([{ id: 1, name: "First" }, { id: 2, name: "Second" }]);
    instance.showDetailRow(1);
    instance.showDetailRow(2);
    instance.setData({ data: { 0: { id: 2, name: "Second" }, 1: { id: 3, name: "Third" } }, pagination });
    expect(instance.visibleDetailRows).toEqual([2]);
    instance.setData({ data: { items: [{ id: 2 }] }, pagination });
    expect(instance.visibleDetailRows).toEqual([]);
    await nextTick();
  });

  it.each(["dictionary", "malformed"])("does not let a stale %s response replace newer rows", async shape => {
    const requests: ((value: any) => void)[] = [];
    const wrapper = table({ apiUrl: "/records", httpFetch: () => new Promise(resolve => { requests.push(resolve); }) });
    const instance = wrapper.vm as any;
    const old = instance.loadData();
    const latest = instance.loadData();
    requests[1]({ data: { data: { 0: { id: 2, name: "LATEST" } }, pagination } });
    await latest;
    requests[0]({ data: { data: shape === "dictionary" ? { 0: { id: 1, name: "STALE" } } : "STALE", pagination: { total: 9 } } });
    await old;
    await flushPromises();
    expect(cells(wrapper)).toEqual(["LATEST"]);
    expect(instance.tablePagination).toEqual(pagination);
    expect(wrapper.emitted("vuetable:loaded")).toHaveLength(1);
    expect(rowWarnings()).toEqual([]);
  });

  it("does not let an obsolete async manager dictionary replace newer rows", async () => {
    const results: ((value: any) => void)[] = [];
    const wrapper = table({ apiMode: false, dataManager: () => new Promise(resolve => { results.push(resolve); }) });
    (wrapper.vm as any).reload();
    (wrapper.vm as any).reload();
    results[1]({ data: { 0: { id: 2, name: "LATEST" } }, pagination });
    await flushPromises();
    results[0]({ data: { 0: { id: 1, name: "STALE" } }, pagination });
    await flushPromises();
    expect(cells(wrapper)).toEqual(["LATEST"]);
  });

  it.each([
    ["valid", { id: 1, name: "OLD" }],
    ["malformed", null]
  ])("stops when reading a %s dictionary row replaces the data", async (_name, row) => {
    const wrapper = table({ apiUrl: "/records", httpFetch: () => Promise.resolve({ data: { data, pagination: { total: 9 } } }) });
    const instance = wrapper.vm as any;
    const read = vi.fn(() => {
      instance.setData([{ id: 9, name: "LOCAL" }]);
      return row;
    });
    const data = Object.defineProperty({}, "0", { enumerable: true, get: read });
    await instance.loadData();
    await flushPromises();
    expect(read).toHaveBeenCalledTimes(1);
    expect(cells(wrapper)).toEqual(["LOCAL"]);
    expect(instance.tablePagination).toBeNull();
    expect(wrapper.emitted("vuetable:loaded")).toHaveLength(1);
    expect(wrapper.emitted("vuetable:load-error")).toBeUndefined();
    expect(rowWarnings()).toEqual([]);
  });

  it("stops when the malformed row warning replaces the data", async () => {
    const wrapper = table({ apiMode: false });
    const instance = wrapper.vm as any;
    vi.mocked(console.error).mockImplementationOnce(() => instance.setData([{ id: 9, name: "LOCAL" }]));
    instance.setData({ data: "rows", pagination });
    await flushPromises();
    expect(cells(wrapper)).toEqual(["LOCAL"]);
    expect(instance.tablePagination).toBeNull();
    expect(wrapper.emitted("vuetable:loaded")).toHaveLength(1);
  });
});
