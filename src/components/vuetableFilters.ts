import type { VuetableColumnFilters, VuetableColumnFilter, VuetableField, VuetableFilterError, VuetableFilterOption, VuetableFilterValue } from "./VuetablePublicTypes";

export interface NormalizedColumnFilter<Row = any> {
  readonly name: string;
  readonly field: VuetableField<Row>;
  readonly options: readonly VuetableFilterOption[];
  readonly param: string;
  readonly predicate?: VuetableColumnFilter<Row>["predicate"];
}

export class FilterContractError extends Error implements VuetableFilterError {
  constructor (readonly code: VuetableFilterError["code"], message: string, readonly field?: string, readonly keys?: readonly string[]) {
    super(message);
  }
}

export function filterError (error: unknown, code: VuetableFilterError["code"], message: string): VuetableFilterError {
  return Object.freeze(error instanceof FilterContractError
    ? { code: error.code, message: error.message, ...(error.field === undefined ? {} : { field: error.field }), ...(error.keys === undefined ? {} : { keys: Object.freeze([...error.keys]) }) }
    : { code, message });
}

export function isFilterValue (value: unknown): value is VuetableFilterValue {
  return typeof value === "string" || typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value));
}

export function filterRecord (entries: readonly (readonly [string | number, any])[]): Record<string, any> {
  const record: Record<string, any> = {};
  for (const [name, value] of entries) {
    Object.defineProperty(record, name, { value, enumerable: true, configurable: true, writable: true });
  }
  return record;
}

export function isFilterRecord (input: unknown): input is Record<string, unknown> {
  return input !== null && typeof input === "object" && !Array.isArray(input) &&
    (Object.getPrototypeOf(input) === Object.prototype || Object.getPrototypeOf(input) === null);
}

export function filterOptionKey (value: VuetableFilterValue): string {
  return JSON.stringify([typeof value, value === 0 ? 0 : value]);
}

function isFilterOption (input: unknown): input is VuetableFilterOption {
  return isFilterRecord(input) && isFilterValue(input.value) && typeof input.label === "string";
}

export function isColumnFilter (input: unknown): input is VuetableColumnFilter<any, any> {
  return isFilterRecord(input) && Array.isArray(input.options) && Array.from(input.options).every(isFilterOption);
}

function isIncompatibleFilter (input: unknown): boolean {
  return input !== undefined && input !== null && input !== false && !isColumnFilter(input);
}

export function sameFilterMetadata (left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (!isColumnFilter(left) || !isColumnFilter(right)) return isIncompatibleFilter(left) && isIncompatibleFilter(right);
  return left.param === right.param && left.predicate === right.predicate && left.options.length === right.options.length &&
    left.options.every((option, index) => option.value === right.options[index].value && option.label === right.options[index].label);
}

function filterFieldNameCounts (fields: readonly VuetableField[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const field of fields) {
    if (typeof field.name === "string") counts.set(field.name, (counts.get(field.name) || 0) + 1);
  }
  return counts;
}

export function incompatibleFilterFields (fields: readonly VuetableField[], isComponentField: (name: unknown) => boolean = () => false): readonly string[] {
  const counts = filterFieldNameCounts(fields);
  return fields.filter(field => typeof field.name === "string" &&
    (isComponentField(field.name) || counts.get(field.name)! > 1 || isIncompatibleFilter(field.filter)))
    .map(field => field.name as string);
}

export function normalizeColumnFilters (input: unknown): VuetableColumnFilters {
  if (!isFilterRecord(input)) throw new FilterContractError("invalid-state", "Column filters must be a record of scalar arrays.");
  const entries: [string, readonly VuetableFilterValue[]][] = [];
  for (const name of Object.keys(input)) {
    const values = input[name];
    if (!Array.isArray(values) || !Array.from(values).every(isFilterValue)) {
      throw new FilterContractError("invalid-state", "Column filters must contain finite string, number or boolean arrays.", name);
    }
    const selected = [...new Set<VuetableFilterValue>(values)];
    if (selected.length) entries.push([name, Object.freeze(selected)]);
  }
  return Object.freeze(filterRecord(entries));
}

export function equalColumnFilters (left: VuetableColumnFilters, right: VuetableColumnFilters): boolean {
  const names = Object.keys(left);
  return names.length === Object.keys(right).length && names.every(name => {
    if (!Object.prototype.hasOwnProperty.call(right, name)) return false;
    const values = right[name];
    return left[name].length === values.length && left[name].every(value => values.includes(value));
  });
}

export function normalizeFilterFields<Row> (fields: readonly VuetableField<Row>[], isComponentField: (name: unknown) => boolean): readonly NormalizedColumnFilter<Row>[] {
  const result: NormalizedColumnFilter<Row>[] = [];
  const counts = filterFieldNameCounts(fields);
  for (const field of fields) {
    const config = field.filter;
    if (!isColumnFilter(config)) continue;
    const name = typeof field.name === "string" ? field.name : undefined;
    if (!name || isComponentField(name) || counts.get(name)! > 1) continue;
    if (
      (config.param !== undefined && (typeof config.param !== "string" || !config.param)) ||
      (config.predicate !== undefined && typeof config.predicate !== "function")) {
      throw new FilterContractError("invalid-field-filter", "Filters require one ordinary data field, a non-empty parameter name and a predicate function.", name);
    }
    const keys = new Set<string>();
    const options = Array.from(config.options, (option: VuetableFilterOption) => {
      const key = filterOptionKey(option.value);
      if (keys.has(key)) {
        throw new FilterContractError("invalid-field-filter", "Filter options require unique typed scalar values.", name);
      }
      keys.add(key);
      return Object.freeze({ value: option.value === 0 ? 0 : option.value, label: option.label });
    });
    result.push(Object.freeze({ name, field, options: Object.freeze(options), param: config.param ?? name, predicate: config.predicate }));
  }
  return Object.freeze(result);
}

export function filterLocalRows<Row> (rows: readonly Row[], filters: VuetableColumnFilters, fields: readonly NormalizedColumnFilter<Row>[], readValue: (row: Row, path: string) => unknown): Row[] {
  const active = fields.filter(field => Object.prototype.hasOwnProperty.call(filters, field.name));
  return rows.filter(row => active.every(field => {
    const raw = readValue(row, field.name);
    const selected = filters[field.name];
    if (field.predicate) {
      try {
        return field.predicate(raw, selected, row, field.field);
      } catch {
        throw new FilterContractError("predicate-error", "Column filters could not be applied.", field.name);
      }
    }
    return isFilterValue(raw) && selected.includes(raw);
  }));
}
