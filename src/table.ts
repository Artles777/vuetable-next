import VuetableComponent from "./components/Vuetable.vue";

const Vuetable: typeof VuetableComponent = { ...VuetableComponent } as typeof VuetableComponent;
delete (Vuetable as typeof Vuetable & { install?: unknown }).install;

export { Vuetable };
export default Vuetable;
export { default as VuetableColumn } from "./components/VuetableColumn";
export { createVuetable } from "./components/createVuetable";
export type { CreateVuetableOptions } from "./components/createVuetable";
export type { VuetableColumnProps, VuetableColumnDefinition, VuetableColumnCellScope, VuetableColumnHeaderScope } from "./components/VuetableColumn";
export type { VuetableGroupValue, VuetableColumnGroup, VuetableTableSlotScope, VuetableTableScope, VuetableHeaderGroup } from "./components/useVuetableColumnGroups";
export type { VuetableFixedSide, VuetableCellRegion, VuetableCellProps } from "./components/useVuetableFixedColumns";
