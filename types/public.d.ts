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
  fields: Array<string | VuetableField>;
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

export declare function install(app: {
  component(name: string, component: any): any;
}): void;

export declare const Vuetable: VuetableComponent<VuetableInstance> & { install: typeof install };
export interface CreateVuetableOptions {
  eventPrefix?: string;
  events?: string[];
}
export declare function createVuetable(options?: CreateVuetableOptions): VuetableComponent<VuetableInstance>;
export declare const VuetableColGutter: VuetableComponent;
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
