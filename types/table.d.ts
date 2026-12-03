import type { VuetableComponent, VuetableInstance } from "./public.js";

export { VuetableColumn, createVuetable } from "./public.js";
export type {
  VuetableComponent, VuetableInstance, VuetableProps, VuetableField, VuetablePaginationData,
  VuetableSortOrder, CreateVuetableOptions, VuetableColumnProps, VuetableColumnDefinition,
  VuetableColumnCellScope, VuetableColumnHeaderScope, VuetableGroupValue, VuetableColumnGroup,
  VuetableTableSlotScope, VuetableTableScope, VuetableHeaderGroup, VuetableFixedSide,
  VuetableCellRegion, VuetableCellProps
} from "./public.js";

export declare const Vuetable: VuetableComponent<VuetableInstance>;
export default Vuetable;
