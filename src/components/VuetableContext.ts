export interface VuetableContext {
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
