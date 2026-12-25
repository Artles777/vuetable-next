import type { VuetableFilteringScope, VuetableFilterOption, VuetableFilterScope, VuetableFilterValue } from "./VuetablePublicTypes";

export interface VuetableFilterSource {
  readonly fieldName?: string | null;
  readonly filtering?: VuetableFilteringScope | null;
}

export interface VuetableFilterContext {
  readonly filtering?: VuetableFilteringScope | null;
}

export interface VuetableFilterSnapshot {
  readonly filterAvailable: boolean;
  readonly filterActive: boolean;
  readonly filterValue: readonly VuetableFilterValue[];
  readonly filterOptions: readonly VuetableFilterOption[];
  readonly filterDisabled: boolean;
  readonly filterDisabledReason: string | null;
}

const emptyValues: readonly VuetableFilterValue[] = Object.freeze([]);
const emptyOptions: readonly VuetableFilterOption[] = Object.freeze([]);

export function resolveFilterScope (source: VuetableFilterSource, context: VuetableFilterContext | null | undefined): VuetableFilterScope | undefined {
  if (!source.fieldName) return undefined;
  const filtering = source.filtering ?? context?.filtering;
  return filtering?.getFilter(source.fieldName);
}

export function readFilterScope (scope: VuetableFilterScope | undefined): VuetableFilterSnapshot {
  return {
    filterAvailable: !!scope,
    filterActive: !!scope && scope.value.length > 0,
    filterValue: scope?.value ?? emptyValues,
    filterOptions: scope?.options ?? emptyOptions,
    filterDisabled: scope?.disabled ?? true,
    filterDisabledReason: scope?.disabledReason ?? null
  };
}

export function setFilterScopeValue (scope: VuetableFilterScope | undefined, values: readonly VuetableFilterValue[]): boolean {
  return scope && !scope.disabled ? scope.setValue(values) : false;
}

export function clearFilterScope (scope: VuetableFilterScope | undefined): boolean {
  return scope ? scope.clear() : false;
}
