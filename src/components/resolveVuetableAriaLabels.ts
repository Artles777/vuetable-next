import type { VuetableAriaLabels } from "./VuetablePublicTypes";

const defaults: VuetableAriaLabels = {
  sortColumn: column => `Sort by ${column}`,
  selectAllRows: "Select all rows on this page",
  selectRow: rowNumber => `Select row ${rowNumber}`,
  pagination: "Pagination",
  firstPage: "First page",
  previousPage: "Previous page",
  nextPage: "Next page",
  lastPage: "Last page",
  page: pageNumber => `Page ${pageNumber}`,
  pageSelect: "Select page"
};

export function resolveVuetableAriaLabels (overrides?: Partial<VuetableAriaLabels>, inherited?: Partial<VuetableAriaLabels>): VuetableAriaLabels {
  const labels: Record<string, unknown> = {};
  for (const key of Object.keys(defaults)) {
    const label = key as keyof VuetableAriaLabels;
    labels[key] = overrides?.[label] ?? inherited?.[label] ?? defaults[label];
  }
  return labels as unknown as VuetableAriaLabels;
}
