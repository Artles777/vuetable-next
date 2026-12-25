import VuetableComponent from "./components/Vuetable.vue";

const Vuetable: typeof VuetableComponent = { ...VuetableComponent } as typeof VuetableComponent;
delete (Vuetable as typeof Vuetable & { install?: unknown }).install;

export { Vuetable };
export default Vuetable;
export type { VuetableAriaLabels, VuetableFormatter, VuetableHeaderAttrs, VuetableSortOrder, VuetablePaginationData, VuetableField, VuetableProps, VuetableInstance, VuetableClassValue, VuetableCellClass, VuetableSortIconScope, VuetableFilterValue, VuetableColumnFilters, VuetableFilterParamValue, VuetableFilterParams, VuetableFilterParamsMapper, VuetableFilterOption, VuetableColumnFilter, VuetableFilterChangeMeta, VuetableFilterError, VuetableFilterLabels, VuetableFilterScope, VuetableFilteringScope, VuetableDataManagerContext } from "./components/VuetablePublicTypes";
export { default as VuetableColumn, VuetableCheckbox } from "./components/VuetableColumn";
export { createVuetable } from "./components/createVuetable";
export type { CreateVuetableOptions } from "./components/createVuetable";
export type { VuetableColumnProps, VuetableCheckboxProps, VuetableColumnDefinition, VuetableColumnCellScope, VuetableColumnHeaderScope } from "./components/VuetableColumn";
export type { VuetableGroupValue, VuetableColumnGroup, VuetableTableSlotScope, VuetableTableScope, VuetableHeaderGroup } from "./components/useVuetableColumnGroups";
export type { VuetableFixedSide, VuetableCellRegion, VuetableCellProps } from "./components/useVuetableFixedColumns";
export type { VuetableCellSpan, VuetableCellSpanContext, VuetableCellSpanCallback } from "./components/useVuetableSpans";
