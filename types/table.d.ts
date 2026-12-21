import type { VuetableComponent, VuetableInstance } from "./public.js";

export { VuetableColumn, VuetableCheckbox, createVuetable } from "./public.js";
export type {
  VuetableAriaLabels, VuetableFormatter,
  VuetableComponent, VuetableInstance, VuetableProps, VuetableField, VuetablePaginationData,
  VuetableHeaderAttrs, VuetableSortOrder, VuetableClassValue, VuetableCellClass, VuetableSortIconScope,
  CreateVuetableOptions, VuetableColumnProps, VuetableCheckboxProps, VuetableColumnDefinition,
  VuetableColumnCellScope, VuetableColumnHeaderScope, VuetableGroupValue, VuetableColumnGroup,
  VuetableTableSlotScope, VuetableTableScope, VuetableHeaderGroup, VuetableFixedSide,
  VuetableCellRegion, VuetableCellProps, VuetableCellSpan, VuetableCellSpanContext, VuetableCellSpanCallback
} from "./public.js";

export declare const Vuetable: VuetableComponent<VuetableInstance>;
export default Vuetable;
