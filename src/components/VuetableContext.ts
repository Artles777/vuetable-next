import type { VuetableTableScope } from "./useVuetableColumnGroups";
import type { VuetableCellProps, VuetableCellRegion } from "./useVuetableFixedColumns";
import type { VuetableAriaLabels, VuetableFilterLabels, VuetableFilteringScope } from "./VuetablePublicTypes";

export interface VuetableContext {
  filtering: VuetableFilteringScope;
  filterLabels: VuetableFilterLabels;
  getColumnFilterSlot(name: string): ((scope: any) => any) | undefined;
  filterSlotRevision: number;
  ariaLabels: VuetableAriaLabels;
  unstyled: boolean;
  hasFixedRightColumn: boolean;
  getHeaderWidth(field: any): string | undefined;
  getColumnKey(field: any): string | number;
  tableLayout: VuetableTableScope<any>;
  getCellProps(field: any, region?: VuetableCellRegion): VuetableCellProps;
  getSpanProps(fields: any[], region?: VuetableCellRegion): VuetableCellProps;
  groupClass(field: any): string[];
  getColumnSlot(name: string, header?: boolean): ((scope: any) => any) | undefined;
  getSlot(name: string): ((scope: any) => any) | undefined;
  columnRevision: number;
  [key: string]: any;
  fieldPrefix: string;
  tableFields: any[];
  tableData: any[] | null;
  tablePagination: { from: number; [key: string]: any } | null;
  scrollVisible: boolean;
  scrollBarWidth: string;
  sortOrder: { field: string; sortField: string; direction: "asc" | "desc" }[];
  trackBy: string;
  perPage: number;
  showSortIcons: boolean;
  css: Record<string, any>;
}
