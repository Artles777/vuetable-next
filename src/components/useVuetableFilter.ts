import { computed, inject } from "vue-demi";
import type { ComputedRef } from "vue-demi";
import { clearFilterScope, readFilterScope, resolveFilterScope, setFilterScopeValue } from "./vuetableFilterBindings";
import type { VuetableFilterContext } from "./vuetableFilterBindings";
import type { VuetableFilteringScope, VuetableFilterOption, VuetableFilterValue } from "./VuetablePublicTypes";

export interface VuetableFilterProps<Row = any> {
  fieldName: string;
  filtering?: VuetableFilteringScope<Row> | null;
}

export interface VuetableFilterResult {
  filterAvailable: ComputedRef<boolean>;
  filterActive: ComputedRef<boolean>;
  filterValue: ComputedRef<readonly VuetableFilterValue[]>;
  filterOptions: ComputedRef<readonly VuetableFilterOption[]>;
  filterDisabled: ComputedRef<boolean>;
  filterDisabledReason: ComputedRef<string | null>;
  setFilterValue(values: readonly VuetableFilterValue[]): boolean;
  clearFilter(): boolean;
}

export function useVuetableFilter<Row = any> (props: Readonly<VuetableFilterProps<Row>>): VuetableFilterResult {
  const context = inject<VuetableFilterContext | null>("vuetable", null);
  const currentScope = () => resolveFilterScope(props, context);
  const snapshot = computed(() => readFilterScope(currentScope()));

  return {
    filterAvailable: computed(() => snapshot.value.filterAvailable),
    filterActive: computed(() => snapshot.value.filterActive),
    filterValue: computed(() => snapshot.value.filterValue),
    filterOptions: computed(() => snapshot.value.filterOptions),
    filterDisabled: computed(() => snapshot.value.filterDisabled),
    filterDisabledReason: computed(() => snapshot.value.filterDisabledReason),
    setFilterValue: values => setFilterScopeValue(currentScope(), values),
    clearFilter: () => clearFilterScope(currentScope())
  };
}
