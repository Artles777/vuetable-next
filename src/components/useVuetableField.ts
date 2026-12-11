import { computed, inject } from "vue-demi";
import type { ComputedRef } from "vue-demi";

export type VuetableFieldRow = Record<string, any>;

export interface VuetableFieldDefinition {
  fixed?: "left" | "right";
  fixedOrder?: number;
  name?: string | object;
  [key: string]: any;
}

export interface VuetableFieldContext<Row extends object = VuetableFieldRow> {
  trackBy?: string;
  tableData?: readonly Row[] | null;
  [key: string]: any;
}

export interface VuetableFieldProps<TableContext extends VuetableFieldContext = VuetableFieldContext, Row extends object = VuetableFieldRow> {
  rowData?: Row | null;
  rowIndex?: number;
  rowField?: VuetableFieldDefinition | null;
  isHeader?: boolean;
  title?: string;
  vuetable?: TableContext | null;
}

export interface VuetableFieldResult<TableContext extends VuetableFieldContext = VuetableFieldContext, Row extends object = VuetableFieldRow> {
  rowData: ComputedRef<Row | null>;
  rowIndex: ComputedRef<number | undefined>;
  rowField: ComputedRef<VuetableFieldDefinition | null | undefined>;
  isHeader: ComputedRef<boolean>;
  title: ComputedRef<string>;
  vuetable: ComputedRef<TableContext | null>;
}

export function useVuetableField<TableContext extends VuetableFieldContext<Row>, Row extends VuetableFieldRow = VuetableFieldRow> (props: Readonly<VuetableFieldProps<TableContext, Row>>): VuetableFieldResult<TableContext, Row> {
  const injectedTable = inject<TableContext | null>("vuetable", null);

  return {
    rowData: computed(() => props.rowData ?? null),
    rowIndex: computed(() => props.rowIndex),
    rowField: computed(() => props.rowField),
    isHeader: computed(() => props.isHeader ?? false),
    title: computed(() => props.title ?? ""),
    vuetable: computed(() => props.vuetable ?? injectedTable)
  };
}
