export interface VuetableSortOrder {
  field: string;
  sortField: string;
  direction: "asc" | "desc";
}

export { useVuetableField } from "./portable/components/useVuetableField.js";
export { useVuetableFieldCheckbox } from "./portable/components/useVuetableFieldCheckbox.js";
export { useVuetablePagination } from "./portable/components/useVuetablePagination.js";
export { useVuetablePaginationInfo } from "./portable/components/useVuetablePaginationInfo.js";
export type { VuetableFieldContext, VuetableFieldDefinition, VuetableFieldProps, VuetableFieldResult, VuetableFieldRow } from "./portable/components/useVuetableField.js";
export type { VuetableFieldCheckboxContext, VuetableFieldCheckboxProps, VuetableFieldCheckboxResult } from "./portable/components/useVuetableFieldCheckbox.js";
export type { VuetablePaginationOptions, VuetablePaginationResult } from "./portable/components/useVuetablePagination.js";
export type { VuetablePaginationInfoOptions, VuetablePaginationInfoResult } from "./portable/components/useVuetablePaginationInfo.js";

export interface VuetablePaginationData {
  total: number;
  per_page: number;
  from: number;
  to: number;
  last_page: number;
  current_page: number;
  first_page: number;
}

export interface VuetableField {
  fixed?: VuetableFixedSide;
  fixedOrder?: number;
  name: string | object;
  sortField?: string | null;
  title?: string | ((value?: any) => string);
  titleClass?: string;
  dataClass?: string;
  formatter?: ((...args: any[]) => any) | null;
  visible?: boolean;
  width?: string | null;
  [key: string]: any;
}

export interface VuetableProps {
  unstyled?: boolean;
  fixedMode?: "edges" | "in-place";
  groupBy?: string | null;
  fields?: Array<string | VuetableField>;
  apiMode?: boolean;
  apiUrl?: string;
  httpMethod?: "get" | "post";
  loadOnStart?: boolean;
  eventPrefix?: string;
  data?: any;
  perPage?: number;
  initialPage?: number;
  firstPage?: number;
  sortOrder?: VuetableSortOrder[];
  trackBy?: string;
  css?: Record<string, any>;
  [key: string]: any;
}

export interface VuetableInstance {
  $props: VuetableProps;
  tableData: any[] | null;
  tableFields: VuetableField[];
  tablePagination: VuetablePaginationData | null;
  currentPage: number;
  selectedTo: Array<string | number>;
  visibleDetailRows: Array<string | number>;
  reload(): void | Promise<unknown>;
  refresh(): void | Promise<unknown>;
  setData(data: any): void;
  resetData(): void;
  fireEvent(name: string, ...args: any[]): void;
  selectId(key: string | number): void;
  unselectId(key: string | number): void;
  isSelectedRow(row: any): boolean;
  clearSelectedValues(): void;
  showDetailRow(rowId: string | number): void;
  hideDetailRow(rowId: string | number): void;
  toggleDetailRow(rowId: string | number): void;
  isVisibleDetailRow(rowId: string | number): boolean;
  onCheckboxToggled(checked: boolean, fieldName: string, row: any): void;
  onCheckboxToggledAll(checked: boolean): void;
  changePage(page: string | number): void;
  [key: string]: any;
}

export interface VuetablePaginationInfoInstance {
  setPaginationData(data: VuetablePaginationData): void;
  resetData(): void;
  [key: string]: any;
}

export interface VuetablePaginationInstance extends VuetablePaginationInfoInstance {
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
  cellClass?: string;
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
export declare const VuetableFieldCheckbox: VuetableComponent;
export declare const VuetableFieldHandle: VuetableComponent;
export declare const VuetableFieldSequence: VuetableComponent;
export declare const VuetablePagination: VuetableComponent<VuetablePaginationInstance>;
export declare const VuetablePaginationDropdown: VuetableComponent<VuetablePaginationInstance>;
export declare const VuetablePaginationInfo: VuetableComponent<VuetablePaginationInfoInstance>;
export declare const VuetableRowHeader: VuetableComponent;
export declare const VuetableFieldMixin: VuetableMixin;
export declare const VuetableFieldCheckboxMixin: VuetableMixin;
export declare const VuetablePaginationInfoMixin: VuetableMixin;
export declare const VuetablePaginationMixin: VuetableMixin;
export default Vuetable;
