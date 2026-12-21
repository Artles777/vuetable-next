export interface VuetableHeaderAttrs {
  [name: string]: string | number | boolean | null | undefined;
}

export interface VuetableSortOrder {
  field: string;
  sortField: string;
  direction: "asc" | "desc";
}

export interface VuetablePaginationData {
  total: number;
  per_page: number;
  from: number;
  to: number;
  last_page: number;
  current_page: number;
  first_page: number;
}

export type VuetableClassValue = string | Record<string, boolean> | readonly VuetableClassValue[] | false | null | undefined;

export type VuetableCellClass<Row = any, Value = any> = VuetableClassValue | ((value: Value, row: Row, rowIndex: number, field: VuetableField<Row, Value>) => VuetableClassValue);

export interface VuetableAriaLabels {
  sortColumn(column: string): string;
  selectAllRows: string;
  selectRow(rowNumber: number): string;
  pagination: string;
  firstPage: string;
  previousPage: string;
  nextPage: string;
  lastPage: string;
  page(pageNumber: number): string;
  pageSelect: string;
}

export interface VuetableSortIconScope<Row = any> {
  field: VuetableField<Row>;
  index: number | false;
  sortIndex: number | false;
  sortField: string | null;
  direction: "asc" | "desc" | null;
  sorted: boolean;
}

export type VuetableFormatter<Row = any, Value = any> = 0 extends (1 & Value)
  ? (...args: any[]) => any
  : (value: Value, table: VuetableInstance<Row>, row: Row, field: VuetableField<Row, Value>, ...args: any[]) => any;

export interface VuetableField<Row = any, Value = any> {
  headerAttrs?: VuetableHeaderAttrs | null;
  fixed?: "left" | "right";
  fixedOrder?: number;
  name: string | object;
  sortField?: string | null;
  title?: string | ((value?: any) => string);
  titleClass?: string;
  cellClass?: VuetableCellClass<Row, Value>;
  dataClass?: VuetableCellClass<Row, Value>;
  formatter?: VuetableFormatter<Row, Value> | null;
  visible?: boolean;
  width?: string | null;
  [key: string]: any;
}

export interface VuetableProps<Row = any, Data = any> {
  ariaLabels?: Partial<VuetableAriaLabels>;
  unstyled?: boolean;
  fixedMode?: "edges" | "in-place";
  groupBy?: string | null;
  fields?: Array<string | VuetableField<Row>>;
  columnOrder?: string[];
  cellSpan?: (context: {
    row: Row;
    rowIndex: number;
    field: any;
    columnIndex: number;
    readonly rows: readonly Row[];
    readonly visibleFields: readonly any[];
  }) => { rowspan?: number; colspan?: number } | null | undefined;
  apiMode?: boolean;
  apiUrl?: string;
  httpMethod?: "get" | "post";
  loadOnStart?: boolean;
  eventPrefix?: string;
  data?: Data;
  localSort?: boolean;
  perPage?: number;
  initialPage?: number;
  firstPage?: number;
  sortOrder?: VuetableSortOrder[];
  sortReset?: boolean;
  showSortIcons?: boolean;
  detailRowMode?: "multiple" | "accordion";
  trackBy?: string;
  css?: Record<string, any>;
  [key: string]: any;
}

export interface VuetableInstance<Row = any, Data = any> {
  readonly bodySpansActive: boolean;
  tableContext: { readonly bodySpansActive: boolean; [key: string]: any };
  $props: VuetableProps<Row, Data>;
  tableData: Row[] | null;
  tableFields: VuetableField<Row>[];
  tablePagination: VuetablePaginationData | null;
  currentPage: number;
  selectedTo: Array<string | number>;
  visibleDetailRows: Array<string | number>;
  reload(): void | Promise<unknown>;
  refresh(): void | Promise<unknown>;
  setData(data: Data): void;
  setColumnOrder(next: readonly string[]): boolean;
  resetData(): void;
  fireEvent(name: string, ...args: any[]): void;
  selectId(key: string | number): void;
  unselectId(key: string | number): void;
  isSelectedRow(key: any): boolean;
  clearSelectedValues(): void;
  showDetailRow(rowId: string | number): void;
  hideDetailRow(rowId: string | number): void;
  toggleDetailRow(rowId: string | number): void;
  isVisibleDetailRow(rowId: string | number): boolean;
  onCheckboxToggled(checked: boolean, fieldName: string, row: Row): void;
  onCheckboxToggledAll(checked: boolean): void;
  changePage(page: string | number): void;
  [key: string]: any;
}
