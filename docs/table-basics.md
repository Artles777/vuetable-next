# Table basics

[Documentation home](README.md) · [Installation](getting-started.md) · [Data and HTTP](data-and-requests.md)

This guide covers common table wiring in this package. The examples build on
the [first table](getting-started.md); no external documentation website is
required. The default table event prefix is `vuetable:`.

## Contents

- [Fields and rows](#fields-and-rows)
- [Header attributes](#header-attributes)
- [Sorting](#sorting)
  - [Automatic local sorting](#automatic-local-sorting)
- [Selection and record identity](#selection-and-record-identity)
- [Pagination](#pagination)
- [Detail rows and custom cells](#detail-rows-and-custom-cells)
  - [Accordion detail rows](#accordion-detail-rows)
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
replace `data` with `api-url` and use the expected [response format](data-and-requests.md#get-post-and-response-shape).

Fields can use `titleClass` and `dataClass` for header/body classes. The table's
`row-class` prop accepts a class string or a callback receiving `(row, index)`.
Application classes remain active in `unstyled` mode.

For templates beside column metadata, use [VuetableColumn](declarative-columns.md).
It is an optional alternative, not a required migration from field objects.

### Header attributes

Each object field can define `headerAttrs` for its header `<th>`, for example
`headerAttrs: { "data-testid": "customer-header", "aria-label": "Customer name", title: "Customer details" }`.
With declarative columns, use `:header-attrs="attributes"` instead. Existing
tables need no changes. These attributes do not apply to body cells or rows.
See [header attributes](declarative-columns.md#header-attributes) for supported
names, reactive updates, built-in/custom component headers and protected settings.

## Sorting

Set a field's `sortField` to make its standard header sortable. API mode sends
the generated sort state with the request; your server applies the sort.

By default, repeated clicks alternate between ascending and descending order.
Enable `sort-reset` to add a third step that removes sorting:
ascending → descending → unsorted → ascending.

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false" sort-reset />
```

On the third click, `sortOrder` is empty. With `local-sort` the table restores
the supplied row order; a local `data-manager` can return the original order; in API mode, the default serializer sends an empty sort
value. A custom `sort-params` callback receives the empty array and controls its
serialization as usual.
This prop works in Vue 2.6, Vue 2.7 and Vue 3, including `createVuetable` and
`VuetableDraggable`. Modifier-key multi-sort already cycles through these three
states for each column and keeps its existing behavior.

### Sort icon slots

Use the `sort-icon` scoped slot to replace the standard sort icon. The scope
contains `field`, `sortField`, `direction`, `sorted` and `sortIndex` (the zero-based
position in the active multi-sort order, or `false`). The existing `index` is
retained with the same value; neither property is the displayed column index. A field-specific slot
named `sort-icon-{field}` takes precedence over the shared slot.

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false">
  <template #sort-icon="{ direction, sorted, sortIndex }">
    <span aria-hidden="true" class="my-sort-icon">{{ sorted ? direction : 'none' }} {{ sortIndex === false ? '' : sortIndex + 1 }}</span>
  </template>
</Vuetable>
```

The slot replaces the icon only; header clicks and sorting state remain the
table's responsibility. Existing CSS icon settings and `css.renderIcon`
continue to work when no slot is supplied.

### Automatic local sorting

A sortable header does not reorder a local array by itself. Add the opt-in
`local-sort` prop to let the table sort the `data` array it receives:

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false" local-sort sort-reset />
```

- The table displays a sorted **copy**; your `data` array and its records are
  never reordered or mutated.
- The initial `sort-order`, header clicks, `sort-reset`, modifier multi-sort,
  `clearSortOrder()`, replaced `data` and reactive record edits all re-sort.
- Values are read from `sortField` (dotted paths such as `customer.name` work),
  not from formatter output. Numbers compare numerically, strings use plain
  code-unit order (`"B"` before `"a"`), `Date` objects compare by time and date
  strings are not parsed. `null`, `undefined` and `NaN` go last in ascending
  order and first in descending order. Equal values keep the supplied order.
- Selection and open detail rows follow `track-by` identities after sorting.
- `local-sort` is off by default, has no effect in API mode or for object
  `data` read through `data-path`, and is ignored with a warning when
  `data-manager` is set. It does not paginate; use `data-manager` when you need
  a custom comparator, custom filtering or client-side pages. See the working
  [factory playground](../demo/README.md#factory-playground) for sorting and
  slicing in the application.
- Column value filters also work with a local array and run before sorting; see
  [column filters](filtering.md).

## Cell classes and formatter context

`cellClass` is the canonical spelling for field definitions and declarative
columns. The legacy `dataClass` remains supported. When both are specified,
`cellClass` wins unless it is `undefined`; explicit `null`, `false`, `""` and
`[]` do not fall back to `dataClass`. The losing callback is not evaluated.

Both accept a static class value or a callback `(value, row, rowIndex, field)`.
Class values can be strings, boolean maps, nested readonly arrays, `false`,
`null` or `undefined`. Vue normalizes these values; existing common, column
and group classes are preserved. Callbacks receive the raw value, not formatter
output. Component-backed field names receive `null` as their raw value.

```js
const fields = [{
  name: "amount",
  cellClass: (value, row) => ["amount", value < 0 && "negative", [row.status === "late" ? "overdue" : null]]
}];
```

Formatters keep their existing `(value, table)` arguments and may optionally
read `(row, field)` as the third and fourth arguments.

```js
const fields = [{
  name: "amount",
  formatter: (value, table, row, field) => `${row.currency} ${value} (${field.name})`
}];
```

Use `VuetableField<Row, Value>`, `VuetableCellClass<Row, Value>` and
`VuetableFormatter<Row, Value>` for strict raw-value typing, including the field
passed into callbacks. See [TypeScript recipes](typescript.md#type-formatters).

## Accessibility

Built-in sortable headers provide a keyboard-operable sort control and expose
`aria-sort` on the primary sorted header only. Checkbox inputs have accessible
names, pagination identifies its current page and disabled controls, and
pagination information is a status region. Place tables in meaningfully named
sections in the application when appropriate for your layout.

Use `ariaLabels` / `aria-labels` to customize the built-in accessible labels.
Custom header components, slots and detail-toggle buttons retain ownership of
their markup. See [Accessibility](accessibility.md) for localization, keyboard
behavior, custom controls and fixed-header limitations.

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

### Custom pagination buttons

`VuetablePagination` exposes five optional scoped slots: `first`, `prev`, `page`,
`next` and `last`. Each slot replaces a whole button, so you can use a native
`button`, an SVG icon or a component from your UI library. The `page` slot is
called for each visible page number. Omitted slots keep the existing links,
icon classes and styling; adding slots does not change how pagination connects
to the table.

| Slot property | Type | Meaning |
| --- | --- | --- |
| `page` | `number` | Target page, respecting `first-page`; previous/next targets stay within the page range. |
| `active` | `boolean` | Whether a numbered button represents the current page; always `false` for navigation buttons. |
| `disabled` | `boolean` | Navigation is unavailable at this boundary or pagination data is missing. |
| `onClick` | `() => void` | Request this page through the existing change-page event; does nothing when disabled. |

Keep the same `setPaginationData()` and `onPage()` wiring as above:

```vue
<VuetablePagination ref="pagination" unstyled @vuetable-pagination:change-page="onPage">
  <template #prev="{ disabled, onClick }">
    <button type="button" :disabled="disabled" aria-label="Previous page" @click="onClick">
      Previous
    </button>
  </template>
  <template #page="{ page, active, onClick }">
    <button type="button" :aria-current="active ? 'page' : undefined" @click="onClick">
      {{ page }}
    </button>
  </template>
  <template #next="{ disabled, onClick }">
    <button type="button" :disabled="disabled" aria-label="Next page" @click="onClick">
      Next
    </button>
  </template>
</VuetablePagination>
```

This example replaces Previous, numbered pages and Next; First and Last retain
their default appearance. Use `#first` and `#last` the same way, or place your
own SVG/component inside any replacement button. Replacement markup owns its
classes, focus styles, labels and native `disabled` attribute. Bind `onClick`
once; there is no automatic click handler on custom markup. An active numbered
button remains clickable, matching the default paginator.

The slot syntax works in Vue 2.6, Vue 2.7 and Vue 3. Vue 2 also supports
`slot="next" slot-scope="{ disabled, onClick }"` on a `template`. No Composition
API plugin is needed just to use these template slots. For TypeScript render
functions, import the context with
`import type { VuetablePaginationSlotScope } from "vuetable-next"`.
These slots belong to `VuetablePagination`, not `VuetablePaginationDropdown`.

## Detail rows and custom cells

Use `detail-row-component` for a detail component and the table instance's
`toggleDetailRow(rowId)` to open or close it. The ID is the value of `track-by`,
not the row's array position. Keep the same identity when replacing data for
the same record; see [stateful custom fields and details](data-and-requests.md#stateful-custom-fields-and-details).

### Accordion detail rows

By default several detail rows can be open at once. Set
`detail-row-mode="accordion"` to keep at most one open:

```vue
<Vuetable
  ref="table"
  :fields="fields"
  :data="rows"
  :api-mode="false"
  track-by="id"
  :detail-row-component="OrderDetail"
  detail-row-mode="accordion"
  @vuetable:row-clicked="({ data }) => $refs.table.toggleDetailRow(data.id)"
/>
```

- `showDetailRow(id)` and `toggleDetailRow(id)` close the previously open record
  before opening another one; toggling the open record closes it.
- `hideDetailRow(id)` for a record that is not open changes nothing.
- Switching an existing table from `multiple` to `accordion` keeps only the most
  recently opened detail. Switching back does not reopen closed details.
- The open record is tracked by its `track-by` value, so it stays open across
  sorting and data replacement while that record is present.
- The default value `multiple` keeps the previous behavior.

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
