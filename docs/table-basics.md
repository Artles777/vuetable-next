# Table basics

[Documentation home](README.md) · [Installation](getting-started.md) · [Data and HTTP](data-and-requests.md)

This guide covers common table wiring in this package. The examples build on
the [first table](getting-started.md); no external documentation website is
required. The default table event prefix is `vuetable:`.

## Contents

- [Fields and rows](#fields-and-rows)
- [Sorting](#sorting)
- [Selection and record identity](#selection-and-record-identity)
- [Pagination](#pagination)
- [Detail rows and custom cells](#detail-rows-and-custom-cells)
- [Scrolling and layout](#scrolling-and-layout)

## Fields and rows

Use strings for simple field names or objects for metadata:

```js
const fields = [
  "__checkbox",
  { name: "name", title: "Customer", sortField: "name" },
  { name: "email", title: "Email", width: "240px" }
];
const rows = [{ id: 1, name: "Alex Morgan", email: "alex@example.com" }];
```

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false" track-by="id" />
```

`api-mode` defaults to `true`; disable it when supplying local rows. For an API,
replace `data` with `api-url` and follow the [response contract](data-and-requests.md#get-post-and-response-shape).

Fields can use `titleClass` and `dataClass` for header/body classes. The table's
`row-class` prop accepts a class string or a callback receiving `(row, index)`.
Application classes remain active in `unstyled` mode.

For templates beside column metadata, use [VuetableColumn](declarative-columns.md).
It is an optional alternative, not a required migration from field objects.

## Sorting

Set a field's `sortField` to make its standard header sortable. API mode sends
the generated sort state with the request; your server applies the sort.

Local arrays are not automatically sorted or paginated simply by enabling a
header. Your application owns those operations, usually through `data-manager`.
See the working [factory playground](../demo/README.md#factory-playground) for
application-owned sorting and slicing; the same data-manager concept is not
exclusive to factory-created tables.

## Selection and record identity

Include `"__checkbox"` in `fields`. Individual selection emits
`vuetable:checkbox-toggled` with `(checked, fieldName, rowData)`; select-all emits
`vuetable:checkbox-toggled-all` with only `checked`.

```vue
<Vuetable
  :fields="fields"
  :data="rows"
  :api-mode="false"
  track-by="id"
  @vuetable:checkbox-toggled="onSelection"
/>
```

```js
function onSelection (checked, fieldName, rowData) {
  console.log(checked, fieldName, rowData.id);
}
```

`track-by` defaults to `id`; writing it explicitly documents the record key.
Use a stable unique identifier when selecting rows, opening details or keeping
stateful custom cells. See [identity and missing IDs](data-and-requests.md#row-identity-and-custom-field-loading)
and [checkbox payloads](data-and-requests.md#checkbox-events-and-row-data).

## Pagination

Pagination controls are companion components, not automatically appended to the
table. Pass table pagination data to them, then route page changes back to the
table. Here is a Vue 3 API-mode example:

```vue
<script setup>
import { ref } from "vue";
import Vuetable, { VuetablePagination, VuetablePaginationInfo } from "vuetable-next";

const table = ref(null);
const pagination = ref(null);
const paginationInfo = ref(null);
const fields = [{ name: "name", title: "Customer", sortField: "name" }];

function onPagination (data) {
  pagination.value?.setPaginationData(data);
  paginationInfo.value?.setPaginationData(data);
}

function onPage (page) {
  table.value?.changePage(page);
}
</script>

<template>
  <Vuetable
    ref="table"
    api-url="/api/customers"
    :fields="fields"
    @vuetable:pagination-data="onPagination"
  />
  <VuetablePaginationInfo ref="paginationInfo" />
  <VuetablePagination ref="pagination" @vuetable-pagination:change-page="onPage" />
</template>
```

The endpoint must return [rows and pagination metadata](data-and-requests.md#get-post-and-response-shape).
Load the [default theme or your own pagination styles](theming.md#pagination-and-extensions).
For Vue 2 Options API refs and custom controls, use the
[mixin/composable examples](mixins-and-composables.md#3-pagination-controls-mixin--composable).
For a different first page or zero-based API, see [initial page](data-and-requests.md#initial-page-in-api-mode).

## Detail rows and custom cells

Use `detail-row-component` for a detail component and the table instance's
`toggleDetailRow(rowId)` to open or close it. The ID is the value of `track-by`,
not the row's array position. Keep the same identity when replacing data for
the same record; see [stateful custom fields and details](data-and-requests.md#stateful-custom-fields-and-details).

For custom field components, choose the [matching mixin or composable](mixins-and-composables.md#choose-the-matching-helper).
For inline cell/header templates, use [declarative columns](declarative-columns.md).
For plain TypeScript components, see [render-function examples](migration.md#typescript-render-functions-without-sfcs).

## Scrolling and layout

Set `table-height="300px"` for a scrolling body and fixed header. Load
`vuetable-next/style.css` for compatibility styling or
`vuetable-next/structure.css` for your own theme. Body widths determine fixed
header columns; internal scrollbar space is accounted for separately.

- [Extra header/subheader/footer rows and column groups](table-layout.md)
- [Group separators and public layout helpers](table-layout.md#group-columns-without-manual-spans)
- [Left/right pinning, order and viewport limits](fixed-columns.md)

Use the public slot helpers for custom spans, gutter cells and pinned surfaces
instead of hard-coded column counts or positional CSS selectors.
