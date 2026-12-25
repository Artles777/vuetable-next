export type {
  VuetableAriaLabels,
  VuetableFilterValue, VuetableColumnFilters, VuetableFilterParamValue, VuetableFilterParams,
  VuetableFilterParamsMapper, VuetableFilterOption, VuetableColumnFilter, VuetableFilterChangeMeta,
  VuetableFilterError, VuetableFilterLabels, VuetableFilterScope, VuetableFilteringScope,
  VuetableDataManagerContext,
  VuetableFormatter,
  VuetableHeaderAttrs,
  VuetableSortOrder,
  VuetablePaginationData,
  VuetableField,
  VuetableProps,
  VuetableInstance,
  VuetableClassValue,
  VuetableCellClass,
  VuetableSortIconScope
} from "@/components/VuetablePublicTypes.js";
import type {
  VuetableColumnFilter, VuetableFilteringScope,
  VuetableAriaLabels,
  VuetableClassValue,
  VuetableCellClass,
  VuetableHeaderAttrs,
  VuetableInstance,
  VuetablePaginationData
} from "@/components/VuetablePublicTypes.js";

export { useVuetableField } from "@/components/useVuetableField.js";
export { useVuetableFieldCheckbox } from "@/components/useVuetableFieldCheckbox.js";
export { useVuetableFilter } from "@/components/useVuetableFilter.js";
export { useVuetablePagination } from "@/components/useVuetablePagination.js";
export { useVuetablePaginationInfo } from "@/components/useVuetablePaginationInfo.js";
export type { VuetableFieldContext, VuetableFieldDefinition, VuetableFieldProps, VuetableFieldResult, VuetableFieldRow } from "@/components/useVuetableField.js";
export type { VuetableFieldCheckboxContext, VuetableFieldCheckboxProps, VuetableFieldCheckboxResult } from "@/components/useVuetableFieldCheckbox.js";
export type { VuetableFilterProps, VuetableFilterResult } from "@/components/useVuetableFilter.js";
export type { VuetablePaginationOptions, VuetablePaginationResult, VuetablePaginationSlotScope } from "@/components/useVuetablePagination.js";
export type { VuetablePaginationInfoOptions, VuetablePaginationInfoResult } from "@/components/useVuetablePaginationInfo.js";

export interface VuetablePaginationInfoInstance {
  setPaginationData(data: VuetablePaginationData): void;
  resetData(): void;
  [key: string]: any;
}

export interface VuetablePaginationInstance extends VuetablePaginationInfoInstance {
  $props: { ariaLabels?: Partial<VuetableAriaLabels>; [key: string]: any };
  loadPage(page: string | number): void;
}

export interface VuetableComponent<Instance = Record<string, any>> {
  new (...args: any[]): Instance;
  name?: string;
}

export interface VuetableMixin {
  name?: string;
  [key: string]: any;
}

export interface VuetableInstallOptions {
  unstyled?: boolean;
}

declare module "vue/types/options" {
  interface ComponentOptions<V> {
    vuetable?: VuetableInstallOptions & ThisType<V>;
  }
}

export declare function install(app: {
  component(name: string, component: any): any;
  provide?(key: symbol, value: Readonly<VuetableInstallOptions>): unknown;
  prototype?: { $vuetableConfig?: Readonly<VuetableInstallOptions> };
}, options?: VuetableInstallOptions): void;

export declare const Vuetable: VuetableComponent<VuetableInstance> & { install: typeof install };
export interface CreateVuetableOptions {
  eventPrefix?: string;
  events?: string[];
}
export declare function createVuetable(options?: CreateVuetableOptions): VuetableComponent<VuetableInstance>;
export declare const VuetableColGutter: VuetableComponent;
export interface VuetableColumnProps {
  filter?: VuetableColumnFilter<any, any> | false | null;
  headerAttrs?: VuetableHeaderAttrs | null;
  fixed?: VuetableFixedSide;
  fixedOrder?: number;
  group?: string | number | null;
  field: string;
  label?: string;
  sortable?: boolean;
  sortField?: string;
  width?: string;
  visible?: boolean;
  headerClass?: string;
  cellClass?: VuetableCellClass;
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
export interface VuetableCellSpan {
  rowspan?: number;
  colspan?: number;
}
export interface VuetableCellSpanContext<Row = Record<string, any>, Field = VuetableColumnDefinition> {
  row: Row;
  rowIndex: number;
  field: Field;
  columnIndex: number;
  readonly rows: readonly Row[];
  readonly visibleFields: readonly Field[];
}
export type VuetableCellSpanCallback<Row = Record<string, any>, Field = VuetableColumnDefinition> =
  (context: VuetableCellSpanContext<Row, Field>) => VuetableCellSpan | null | undefined;
export interface VuetableColumnHeaderScope<Row = Record<string, any>> {
  column: VuetableColumnDefinition;
  index: number;
  readonly rows: readonly Row[];
}
export type VuetableGroupValue = string | number | null;
export type VuetableFixedSide = "left" | "right";
export type VuetableCellRegion = "header" | "body" | "footer";
export interface VuetableCellProps {
  class: string[];
  style: Record<string, string>;
  "data-vuetable-column"?: string;
}
export interface VuetableHeaderGroup<Field = VuetableColumnDefinition> extends VuetableColumnGroup<Field> {
  groupKey: string;
  fixed?: VuetableFixedSide;
  isGroupStart: boolean;
  isGroupEnd: boolean;
}
export interface VuetableColumnGroup<Field = VuetableColumnDefinition> {
  key: string;
  value: VuetableGroupValue;
  fields: Field[];
  colspan: number;
  startIndex: number;
  endIndex: number;
}
export interface VuetableTableSlotScope<Field = VuetableColumnDefinition> extends Record<string, unknown> {
  filtering?: VuetableFilteringScope;
  fields: Field[];
  visibleFields: Field[];
  groups: VuetableColumnGroup<Field>[];
  headerGroups: VuetableHeaderGroup<Field>[];
  getCellProps(field: Field, region?: VuetableCellRegion): VuetableCellProps;
  getSpanProps(fields: Field[], region?: VuetableCellRegion): VuetableCellProps;
  columnCount: number;
  isFixedHeader: boolean;
  scrollVisible: boolean;
  scrollBarWidth: string;
}
export type VuetableTableScope<Field = VuetableColumnDefinition> = VuetableTableSlotScope<Field>;
export declare const VuetableColumn: VuetableComponent<{ $props: VuetableColumnProps }>;
export declare const VuetableCheckbox: VuetableComponent<{ $props: VuetableCheckboxProps }>;
export declare const VuetableFieldCheckbox: VuetableComponent;
export declare const VuetableFieldHandle: VuetableComponent;
export declare const VuetableFieldSequence: VuetableComponent;
export declare const VuetablePagination: VuetableComponent<VuetablePaginationInstance>;
export declare const VuetablePaginationDropdown: VuetableComponent<VuetablePaginationInstance>;
export declare const VuetablePaginationInfo: VuetableComponent<VuetablePaginationInfoInstance>;
export declare const VuetableRowHeader: VuetableComponent;
export declare const VuetableFieldMixin: VuetableMixin;
export declare const VuetableFieldCheckboxMixin: VuetableMixin;
export declare const VuetableFilterMixin: VuetableMixin;
export declare const VuetablePaginationInfoMixin: VuetableMixin;
export declare const VuetablePaginationMixin: VuetableMixin;
export default Vuetable;
