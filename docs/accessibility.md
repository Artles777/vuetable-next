# Accessibility

[Documentation index](README.md) · [Table basics](table-basics.md#accessibility)

## Built-in controls

- Sort controls are native buttons: Tab reaches them and Enter or Space sorts
  once. Modifier-key multi-sort and `sort-reset` retain their existing behavior.
  Clicking non-interactive header content also sorts; links, inputs and other
  interactive slot descendants do not accidentally sort the column.
- Leaf headers default to `scope="col"`. Only the primary active sort has
  `aria-sort="ascending"` or `"descending"`; secondary multi-sort priorities
  remain available through the `sortIndex` / legacy `index` slot values.
- Native selection inputs have accessible names and retain their checked and
  indeterminate states. Selection does not turn the table into a selectable grid.
- Pagination exposes a named navigation region, `aria-current="page"` and
  disabled states. Its default anchor controls are keyboard-operable buttons;
  disabled navigation does not emit a page change. The dropdown select is named.
- Pagination information uses a stable `role="status"`, `aria-atomic="true"`
  container. The entire table is not a live region.

## Localized labels

The table, `VuetablePagination` and `VuetablePaginationDropdown` accept
`ariaLabels` (template spelling `aria-labels`). Overrides are partial; omitted
labels keep English defaults. Standalone pagination has its own overrides,
because it is not a child of the table's injected context.

```js
const ariaLabels = {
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
```

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false" :aria-labels="ariaLabels" />
<VuetablePagination :aria-labels="ariaLabels" />
```

`VuetableAriaLabels` is exported as a type. The label callbacks return plain
text, not HTML. Put the table in a meaningfully named section in your application
when more than one table is present. `headerAttrs` can supply descriptions and
abbreviations; the table's actual sort state owns `aria-sort`.

## Custom markup

Custom header components must forward native attributes to their root `th` and
implement their own keyboard-operable sorting control. The table cannot safely
inject controls inside a user-owned component. Custom header, cell, icon and
pagination slots must provide appropriate names and semantics for any controls
they render. Do not nest buttons or interactive links inside a sort button.
Use the pagination slot's `disabled`, `active`, `page` and `onClick` values to
bind native `disabled`, `aria-current` and an accessible name to custom buttons.
Keep decorative icons hidden from assistive technology where appropriate.

A detail toggle belongs to the application. Bind `aria-expanded` to the record's
actual open state; add `aria-controls` only when the application renders the
matching, unique panel ID. Use an instance-specific prefix if several tables can
show the same record. Do not mark the entire row as a disclosure control.

## Boundaries

These additions improve built-in controls; they are not a WCAG certification.
Fixed-header mode renders separate header/body tables, so testing associations
with the application's target browser and screen reader is still necessary.
Custom themes must preserve visible focus. The library does not fabricate
`aria-busy` from loading events or put `aria-selected` on ordinary data rows.
If the application owns a real loading state, it can expose that on its own
named container. Screen-reader announcements require manual assistive-technology
testing in addition to DOM and keyboard checks.
