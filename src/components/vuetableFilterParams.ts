import { snapshotSearchParams } from "./fetchAxios";
import type { VuetableColumnFilters, VuetableFilterParams, VuetableFilterParamsMapper } from "./VuetablePublicTypes";
import { FilterContractError, filterRecord, isFilterRecord, isFilterValue, normalizeColumnFilters } from "./vuetableFilters";
import type { NormalizedColumnFilter } from "./vuetableFilters";

export function buildColumnFilterParams (filters: VuetableColumnFilters, fields: readonly NormalizedColumnFilter[], mapper?: VuetableFilterParamsMapper): VuetableFilterParams {
  if (!Object.keys(filters).length) return Object.freeze({});
  if (mapper) {
    let result: unknown;
    try { result = mapper(normalizeColumnFilters(filters)); } catch {
      throw new FilterContractError("invalid-filter-params", "Filter parameters could not be mapped.");
    }
    if (!isFilterRecord(result)) throw new FilterContractError("invalid-filter-params", "Filter parameters must be a scalar record.");
    const entries = Object.keys(result).map(key => {
      const value = result[key];
      if (!isFilterValue(value) && !(Array.isArray(value) && Array.from(value).every(isFilterValue))) {
        throw new FilterContractError("invalid-filter-params", "Filter parameters require finite scalars or scalar arrays.");
      }
      return [key, Array.isArray(value) ? Object.freeze([...value]) : value] as const;
    });
    return Object.freeze(filterRecord(entries));
  }
  const entries: [string, readonly any[]][] = [];
  const keys = new Set<string>();
  for (const field of fields) {
    if (!Object.prototype.hasOwnProperty.call(filters, field.name)) continue;
    if (keys.has(field.param)) throw new FilterContractError("filter-param-collision", "Filter parameter names must be unique.", undefined, [field.param]);
    keys.add(field.param);
    entries.push([field.param, Object.freeze([...filters[field.name]])]);
  }
  return Object.freeze(filterRecord(entries));
}

export function mergeColumnFilterParams<Params extends object> (params: Params, filters: VuetableFilterParams): Params {
  const names = Object.keys(filters);
  if (!names.length) return params;
  const searchParams = snapshotSearchParams(params);
  const collisions = names.filter(name => searchParams ? searchParams.has(name) : Object.prototype.hasOwnProperty.call(params, name));
  if (collisions.length) throw new FilterContractError("filter-param-collision", "Filter parameters conflict with existing request parameters.", undefined, collisions);
  if (searchParams) {
    for (const name of names) {
      const value = filters[name];
      for (const item of Array.isArray(value) ? value : [value]) searchParams.append(name, String(item));
    }
    return searchParams as unknown as Params;
  }
  const merged = { ...params };
  for (const name of names) {
    const value = filters[name];
    Object.defineProperty(merged, name, { value: Array.isArray(value) ? [...value] : value, enumerable: true, configurable: true, writable: true });
  }
  return merged;
}
