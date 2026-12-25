import { defineComponent } from "vue-demi";
import type { DefineComponent, PropType } from "vue-demi";
import type { VuetableFixedSide } from "./useVuetableFixedColumns";
import type { VuetableCellClass, VuetableClassValue, VuetableColumnFilter, VuetableHeaderAttrs } from "./VuetablePublicTypes";

export interface VuetableColumnProps {
  filter?: VuetableColumnFilter<any, any> | false | null;
  headerAttrs?: VuetableHeaderAttrs | null;
  fixed?: VuetableFixedSide;
  fixedOrder?: number;
  field: string;
  label?: string;
  sortable?: boolean;
  sortField?: string;
  width?: string;
  visible?: boolean;
  headerClass?: string;
  cellClass?: VuetableCellClass;
  group?: string | number | null;
  class?: VuetableClassValue;
}

export type VuetableCheckboxProps = Omit<VuetableColumnProps, "field" | "sortable" | "sortField" | "filter">;

export interface VuetableColumnDefinition {
  headerAttrs?: VuetableHeaderAttrs | null;
  fixed?: VuetableFixedSide;
  fixedOrder?: number;
  name: string | object;
  title: string | ((value?: any) => string);
  sortField: string | null;
  visible: boolean;
  width: string | null;
  titleClass: any;
  cellClass?: VuetableCellClass;
  dataClass: any;
  [key: string]: any;
}

export interface VuetableColumnCellScope<Row = Record<string, any>> {
  row: Row;
  index: number;
  column: VuetableColumnDefinition;
}

export interface VuetableColumnHeaderScope<Row = Record<string, any>> {
  column: VuetableColumnDefinition;
  index: number;
  readonly rows: readonly Row[];
}

const markerProps = {
  label: String,
  width: String,
  fixed: { type: String, validator: (value: string) => value === "left" || value === "right" },
  fixedOrder: Number,
  visible: { type: Boolean, default: true },
  headerClass: String,
  headerAttrs: { type: Object as PropType<VuetableHeaderAttrs | null>, default: null },
  cellClass: { type: [String, Array, Object, Function, Boolean] as PropType<VuetableCellClass>, default: undefined },
  group: { type: [String, Number], default: null }
};

const markerOptions = {
  inheritAttrs: false,
  render: () => null
};

const VuetableColumn = Object.assign(defineComponent({
  ...markerOptions,
  name: "VuetableColumn",
  props: {
    ...markerProps,
    field: { type: String, required: true },
    filter: { type: [Object, Boolean] as PropType<VuetableColumnFilter<any, any> | false | null>, default: undefined },
    sortable: Boolean,
    sortField: String
  }
}), { __vuetableColumn: true }) as unknown as DefineComponent<VuetableColumnProps>;

export const VuetableCheckbox = Object.assign(defineComponent({
  ...markerOptions,
  name: "VuetableCheckbox",
  props: markerProps
}), { __vuetableColumn: true, __vuetableColumnField: "__checkbox" }) as unknown as DefineComponent<VuetableCheckboxProps>;

export default VuetableColumn;
