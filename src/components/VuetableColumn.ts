import { defineComponent } from "vue-demi";
import type { DefineComponent } from "vue-demi";
import type { VuetableFixedSide } from "./useVuetableFixedColumns";

export interface VuetableColumnProps {
  fixed?: VuetableFixedSide;
  fixedOrder?: number;
  field: string;
  label?: string;
  sortable?: boolean;
  sortField?: string;
  width?: string;
  visible?: boolean;
  headerClass?: string;
  cellClass?: string;
  group?: string | number | null;
  class?: string | string[] | Record<string, boolean>;
}

export interface VuetableColumnDefinition {
  fixed?: VuetableFixedSide;
  fixedOrder?: number;
  name: string | object;
  title: string | ((value?: any) => string);
  sortField: string | null;
  visible: boolean;
  width: string | null;
  titleClass: any;
  dataClass: any;
  [key: string]: any;
}

export interface VuetableColumnCellScope<Row = Record<string, any>> {
  row: Row;
  index: number;
  column: VuetableColumnDefinition;
}

export interface VuetableColumnHeaderScope {
  column: VuetableColumnDefinition;
  index: number;
}

const VuetableColumn = Object.assign(defineComponent({
  name: "VuetableColumn",
  inheritAttrs: false,
  props: {
    field: { type: String, required: true },
    label: String,
    sortable: Boolean,
    sortField: String,
    width: String,
    fixed: { type: String, validator: (value: string) => value === "left" || value === "right" },
    fixedOrder: Number,
    visible: { type: Boolean, default: true },
    headerClass: String,
    cellClass: String,
    group: { type: [String, Number], default: null }
  },
  render: () => null
}), { __vuetableColumn: true }) as unknown as DefineComponent<VuetableColumnProps>;

export default VuetableColumn;
