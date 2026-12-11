import type { VuetableComponent, VuetableInstance } from "./public.js";

export { VuetableColumn, VuetableCheckbox, createVuetable } from "./public.js";
export type {
  VuetableComponent, VuetableInstance, VuetableProps, VuetableField, VuetablePaginationData,
  VuetableHeaderAttrs, VuetableSortOrder, CreateVuetableOptions, VuetableColumnProps, VuetableCheckboxProps, VuetableColumnDefinition,
  VuetableColumnCellScope, VuetableColumnHeaderScope, VuetableGroupValue, VuetableColumnGroup,
  VuetableTableSlotScope, VuetableTableScope, VuetableHeaderGroup, VuetableFixedSide,
  VuetableCellRegion, VuetableCellProps, VuetableCellSpan, VuetableCellSpanContext, VuetableCellSpanCallback
} from "./public.js";

export declare const Vuetable: VuetableComponent<VuetableInstance>;
export default Vuetable;
