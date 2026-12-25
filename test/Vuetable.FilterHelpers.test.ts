import { describe, expect, it, vi } from "vitest";
import { equalColumnFilters, filterLocalRows, filterOptionKey, filterRecord, incompatibleFilterFields, normalizeColumnFilters, normalizeFilterFields, sameFilterMetadata } from "../src/components/vuetableFilters";
import { buildColumnFilterParams, mergeColumnFilterParams } from "../src/components/vuetableFilterParams";

const options = Object.freeze([{ value: "new", label: "New" }, { value: "confirmed", label: "Confirmed" }]);
const fields = [{ name: "status", filter: { options } }, { name: "region", filter: { options: [{ value: "eu", label: "EU" }] } }];
const descriptors = () => normalizeFilterFields(fields, () => false);

describe("column filter helpers", () => {
  it("creates safe own-property records without Object.fromEntries", () => {
    const descriptor = Object.getOwnPropertyDescriptor(Object, "fromEntries")!;
    let record: Record<string, any>;
    let filters;
    let params;
    try {
      Object.defineProperty(Object, "fromEntries", { ...descriptor, value: undefined });
      record = filterRecord([["__proto__", ["new"]], ["constructor", false], ["name", 1], ["name", 2]]);
      filters = normalizeColumnFilters(JSON.parse('{"__proto__":["new"],"constructor":[false]}'));
      params = mergeColumnFilterParams({}, buildColumnFilterParams({ status: ["new"] }, descriptors()));
    } finally {
      Object.defineProperty(Object, "fromEntries", descriptor);
    }
    expect(Object.getPrototypeOf(record)).toBe(Object.prototype);
    expect(Object.keys(record)).toEqual(["__proto__", "constructor", "name"]);
    expect(record.__proto__).toEqual(["new"]);
    expect(record.constructor).toBe(false);
    expect(record.name).toBe(2);
    expect(filters).toEqual(JSON.parse('{"__proto__":["new"],"constructor":[false]}'));
    expect(params).toEqual({ status: ["new"] });
  });

  it("normalizes immutable typed scalars and compares sets without coercion", () => {
    const values = Object.freeze([0, false, "", 1, "1", 1, -0]);
    const input = Object.freeze({ amount: values, empty: [] });
    const result = normalizeColumnFilters(input);
    expect(result).toEqual({ amount: [0, false, "", 1, "1"] });
    expect(result.amount).not.toBe(values);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.amount)).toBe(true);
    expect(equalColumnFilters(result, { amount: ["1", 1, "", false, 0] })).toBe(true);
    expect(equalColumnFilters({ amount: [1] }, { amount: ["1"] })).toBe(false);
    expect(filterOptionKey(-0)).toBe(filterOptionKey(0));
    expect(filterOptionKey(1)).not.toBe(filterOptionKey("1"));
    expect(values).toHaveLength(7);
  });

  it.each([null, [], { amount: 1 }, { amount: [null] }, { amount: [NaN] }, { amount: [Infinity] }, { amount: [{}] }])("rejects the whole invalid state %j", input => {
    expect(() => normalizeColumnFilters(input)).toThrow();
  });

  it("rejects holes in selection and parameter arrays and ignores option arrays with holes", () => {
    expect(() => normalizeColumnFilters({ status: Array(1) })).toThrow();
    expect(normalizeFilterFields([{ name: "status", filter: { options: Array(1) } }], () => false)).toEqual([]);
    expect(() => buildColumnFilterParams({ status: ["new"] }, descriptors(), () => ({ status: Array(1) }))).toThrow();
  });

  it("matches OR inside a field and AND across raw nested fields", () => {
    const rows = Object.freeze([
      Object.freeze({ id: 1, status: "new", region: "eu" }),
      Object.freeze({ id: 2, status: "new", region: "us" }),
      Object.freeze({ id: 3, status: "confirmed", region: "eu" }),
      Object.freeze({ id: 4, status: null, region: "eu" })
    ]);
    const result = filterLocalRows(rows, { status: ["new", "confirmed"], region: ["eu"] }, descriptors(), (row, key) => (row as any)[key]);
    expect(result.map(row => row.id)).toEqual([1, 3]);
    expect(result[0]).toBe(rows[0]);
    expect(filterLocalRows(rows, {}, descriptors(), (row, key) => (row as any)[key])).toEqual(rows);
    const nested = normalizeFilterFields([{ name: "team.rank", filter: { options: [{ value: 1, label: "One" }] }, sortField: "ignored" }], () => false);
    expect(filterLocalRows([{ team: { rank: 1 } }], { "team.rank": [1] }, nested, (row: any, key) => key.split(".").reduce((value, part) => value?.[part], row))).toHaveLength(1);
  });

  it("copies options, rejects duplicate typed values and skips component filters", () => {
    expect(descriptors()[0].options).not.toBe(options);
    expect(Object.isFrozen(descriptors()[0].options)).toBe(true);
    expect(() => normalizeFilterFields([{ name: "status", filter: { options: [{ value: 0, label: "Zero" }, { value: -0, label: "Zero" }] } }], () => false)).toThrow();
    expect(normalizeFilterFields(fields, () => true)).toEqual([]);
  });

  it("skips ineligible and ambiguous fields without rejecting unrelated filters", () => {
    const definitions = [{ name: {}, filter: { options } }, { name: "__sequence", filter: { options } },
      { name: "status", filter: { options } }, { name: "status", filter: { options } }, fields[1]];
    const isComponent = (name: unknown) => typeof name !== "string" || name.startsWith("__");
    expect(normalizeFilterFields(definitions, isComponent).map(field => field.name)).toEqual(["region"]);
    expect(incompatibleFilterFields(definitions, isComponent)).toEqual(["__sequence", "status", "status"]);
  });

  it.each([
    "text", true, 1, ["new"], () => true, { type: "text" }, { type: "select", options: ["new", "old"] },
    { options: [{ id: 1, name: "New" }] }, { options: [{ value: "new" }] }, { options: "new" }, { options: undefined },
    { param: "status" }, { predicate: () => true }, { options: [{ value: { id: 1 }, label: "New" }] }
  ])("ignores foreign metadata %j but reports its field as incompatible", filter => {
    const foreign = [{ name: "status", filter }];
    expect(normalizeFilterFields(foreign, () => false)).toEqual([]);
    expect(normalizeFilterFields(foreign, () => true)).toEqual([]);
    expect(incompatibleFilterFields(foreign)).toEqual(["status"]);
  });

  it("reports duplicate names as incompatible but ignores absent or disabled metadata", () => {
    expect(incompatibleFilterFields([
      { name: "missing" }, { name: "undefined", filter: undefined }, { name: "null", filter: null }, { name: "disabled", filter: false },
      { name: "status", filter: { options } }, { name: "status", filter: "text" }, { name: {}, filter: "text" }
    ])).toEqual(["status", "status"]);
  });

  it.each([{ options: [options[0], options[0]] }, { options, param: "" }, { options, param: 1 }, { options, predicate: "new" }])(
    "still rejects the malformed built-in configuration %j", filter => {
      expect(() => normalizeFilterFields([{ name: "status", filter }], () => false)).toThrow();
      expect(incompatibleFilterFields([{ name: "status", filter }])).toEqual([]);
    });

  it("compares metadata by meaning so equal inline configurations stay stable", () => {
    const predicate = () => true;
    expect(sameFilterMetadata({ options, param: "state", predicate }, { options: options.map(option => ({ ...option })), param: "state", predicate })).toBe(true);
    expect(sameFilterMetadata({ options }, { options, param: "state" })).toBe(false);
    expect(sameFilterMetadata({ options, predicate }, { options, predicate: () => true })).toBe(false);
    expect(sameFilterMetadata({ options }, { options: [...options].reverse() })).toBe(false);
    expect(sameFilterMetadata({ options: [{ value: 1, label: "One" }] }, { options: [{ value: "1", label: "One" }] })).toBe(false);
    expect(sameFilterMetadata("text", { type: "text" })).toBe(true);
    expect(sameFilterMetadata("text", undefined)).toBe(false);
    expect(sameFilterMetadata({ options }, null)).toBe(false);
  });

  it("uses predicates for non-scalars and propagates errors atomically", () => {
    const predicate = vi.fn((raw: unknown) => Array.isArray(raw));
    const custom = normalizeFilterFields([{ name: "status", filter: { options, predicate } }], () => false);
    expect(filterLocalRows([{ status: [] }, { status: null }], { status: ["new"] }, custom, (row, key) => (row as any)[key])).toEqual([{ status: [] }]);
    expect(predicate).toHaveBeenCalledTimes(2);
    const failing = normalizeFilterFields([{ name: "status", filter: { options, predicate: () => { throw Error("private"); } } }], () => false);
    expect(() => filterLocalRows([{ status: "new" }], { status: ["new"] }, failing, (row, key) => (row as any)[key])).toThrow();
  });
});

describe("filter parameters", () => {
  it("uses default arrays and optional whole-state mapping, never calls an empty mapper", () => {
    const mapper = vi.fn(() => ({ selected: ["new"] }));
    expect(buildColumnFilterParams({}, descriptors(), mapper)).toEqual({});
    expect(mapper).not.toHaveBeenCalled();
    expect(buildColumnFilterParams({ status: ["new"] }, descriptors())).toEqual({ status: ["new"] });
    expect(buildColumnFilterParams({ status: ["new"] }, descriptors(), mapper)).toEqual({ selected: ["new"] });
  });

  it("fails closed for duplicate defaults, invalid mapping and collisions in either source", () => {
    const duplicate = descriptors().map(field => ({ ...field, param: "same" }));
    expect(() => buildColumnFilterParams({ status: ["new"], region: ["eu"] }, duplicate)).toThrow();
    expect(buildColumnFilterParams({ status: ["new"], region: ["eu"] }, duplicate, () => ({ status: true }))).toEqual({ status: true });
    for (const value of [Promise.resolve({}), { bad: {} }, { bad: NaN }, { bad: [Infinity] }]) {
      expect(() => buildColumnFilterParams({ status: ["new"] }, descriptors(), () => value as any)).toThrow();
    }
    expect(() => mergeColumnFilterParams({ status: undefined }, { status: ["new"] })).toThrow();
    expect(() => mergeColumnFilterParams({ status: "existing" }, { status: ["new"] })).toThrow();
  });

  it("clones scalar arrays and treats prototype-looking own keys as inert", () => {
    const input = JSON.parse('{"__proto__":["new"],"constructor":[false]}');
    const state = normalizeColumnFilters(input);
    expect(Object.keys(state)).toEqual(["__proto__", "constructor"]);
    const merged: Record<string, any> = mergeColumnFilterParams({ other: [1] }, state);
    expect(Object.getPrototypeOf(merged)).toBe(Object.prototype);
    expect(Object.prototype.hasOwnProperty.call(merged, "__proto__")).toBe(true);
    expect(merged.__proto__).toEqual(["new"]);
    expect(merged.__proto__).not.toBe(input.__proto__);
  });

  it("returns the finished request parameters untouched without filter parameters", () => {
    for (const params of [{ page: 1 }, new URLSearchParams("page=1&tag=a&tag=b")]) {
      expect(mergeColumnFilterParams(params, {})).toBe(params);
    }
  });

  it("appends one URLSearchParams entry per selected scalar without touching the source", () => {
    const params = new URLSearchParams("page=2&tag=a&tag=b");
    const merged = mergeColumnFilterParams(params, { status: ["new", 0, false, ""], region: "eu" });
    expect([...merged]).toEqual([
      ["page", "2"], ["tag", "a"], ["tag", "b"], ["status", "new"], ["status", "0"], ["status", "false"], ["status", ""], ["region", "eu"]
    ]);
    expect(params.toString()).toBe("page=2&tag=a&tag=b");
  });

  it("detects URLSearchParams collisions by entry, not by own property", () => {
    let failure: any;
    try { mergeColumnFilterParams(new URLSearchParams("page=2&status=legacy"), { page: ["1"], status: ["new"], region: ["eu"] }); } catch (error) { failure = error; }
    expect(failure.code).toBe("filter-param-collision");
    expect(failure.keys).toEqual(["page", "status"]);
    expect(() => mergeColumnFilterParams(new URLSearchParams("page=2"), { append: ["new"] })).not.toThrow();
  });
});
