---
title: Pagination
description: Connect page controls to a table with application-managed local pagination.
---

# Pagination

Connect page controls to a table with application-managed local pagination.

## Example

The embedded table displays 18 customers across six pages of three. Its pager changes the visible rows and the Page indicator, whose total comes from the pagination metadata. Previous is unavailable on the first page, and Next is unavailable on the last. Switch on Custom buttons to replace the controls with scoped-slot buttons and SVG icons without changing the current page. This example demonstrates pagination without sortable headings or external API requests.

<ExamplePlayground example="pagination" />

## Example code

Forward `vuetable:pagination-data` to `setPaginationData()` on the pagination components, and handle `vuetable-pagination:change-page` by calling `table.changePage()`. The snippet uses Vue 3 refs; Vue 2 exposes the same component methods through `this.$refs`. In the embedded demo, `dataManager` slices the local records and returns pagination metadata; the pager receives that metadata from the table.

```js
function onPagination (data) {
  pagination.value?.setPaginationData(data);
  paginationInfo.value?.setPaginationData(data);
}

function onPage (page) {
  table.value?.changePage(page);
}
```

```vue
  <VuetablePaginationInfo ref="paginationInfo" />
  <VuetablePagination ref="pagination" @vuetable-pagination:change-page="onPage" />
```

## API guide

The built-in navigation is keyboard-operable, exposes `aria-current="page"`
and disabled states, and accepts localized `ariaLabels`. `VuetablePaginationDropdown`
provides a named select; `VuetablePaginationInfo` exposes a status region. Custom
buttons should bind the slot's native `disabled`, current-page and label values.
See [Accessibility](../../../docs/accessibility.md).

[Pagination wiring and complete examples](../../../docs/table-basics.md#pagination) · [Custom buttons and slot properties](../../../docs/table-basics.md#custom-pagination-buttons) · [Runtime setup](../../../docs/getting-started.md)

## Next step

The next example covers column declarations and cell slots in a Vue template.

[Declarative columns →](/demos/columns) · [All examples](/demos/)
