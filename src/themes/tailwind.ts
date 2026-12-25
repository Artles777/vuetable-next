export const tailwind = {
  table: {
    tableWrapper: "relative w-full",
    tableHeaderClass: "",
    tableBodyClass: "",
    tableClass: "w-full border-separate border-spacing-0 bg-white dark:bg-slate-900 text-left text-sm text-slate-700 dark:text-slate-200 [&>thead>tr>th]:bg-slate-100 dark:[&>thead>tr>th]:bg-slate-800 [&>thead>tr>th]:px-4 [&>thead>tr>th]:py-3 [&>thead>tr>th]:font-semibold [&>tbody>tr>*]:border-b [&>tbody>tr>*]:border-slate-200 dark:[&>tbody>tr>*]:border-slate-700 [&>tbody>tr>*]:px-4 [&>tbody>tr>*]:py-3 [&>tbody>tr>.vuetable-fixed-column]:bg-white dark:[&>tbody>tr>.vuetable-fixed-column]:bg-slate-900 [&>tbody>tr:hover>*]:bg-slate-50 dark:[&>tbody>tr:hover>*]:bg-slate-800 [&>tfoot>tr>*]:px-4 [&>tfoot>tr>*]:py-3 [&>tfoot>tr>.vuetable-fixed-column]:bg-white dark:[&>tfoot>tr>.vuetable-fixed-column]:bg-slate-900",
    loadingClass: "opacity-50",
    ascendingIcon: "",
    descendingIcon: "",
    ascendingClass: "text-blue-600 dark:text-blue-400",
    descendingClass: "text-blue-600 dark:text-blue-400",
    sortableIcon: "",
    handleIcon: "",
    filterCellClass: "bg-slate-100 px-4 py-3 align-top dark:bg-slate-800"
  },
  pagination: {
    wrapperClass: "flex flex-wrap items-center justify-end gap-1",
    activeClass: "bg-blue-600 text-white dark:text-white",
    disabledClass: "pointer-events-none opacity-50",
    pageClass: "cursor-pointer rounded border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:text-slate-200",
    linkClass: "cursor-pointer rounded border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800",
    paginationClass: "flex flex-wrap items-center justify-between gap-3",
    paginationInfoClass: "text-sm text-slate-600 dark:text-slate-300",
    dropdownClass: "rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200",
    icons: { first: "", prev: "", next: "", last: "" }
  },
  paginationInfo: {
    infoClass: "text-sm text-slate-600 dark:text-slate-300"
  }
};

export default tailwind;
