# Data and requests

[Package overview](../README.md#data-and-http) · [Documentation index](README.md)

## Contents

- [Axios usage and HTTP contracts](#axios-usage-and-http-contracts)
  - [GET, POST and response shape](#get-post-and-response-shape)
  - [Custom transport](#custom-transport)
- [Overlapping API requests](#overlapping-api-requests)
- [Initial page in API mode](#initial-page-in-api-mode)
  - [Zero-based API pagination](#zero-based-api-pagination)
- [Checkbox events and row data](#checkbox-events-and-row-data)
- [Row identity and custom-field loading](#row-identity-and-custom-field-loading)
  - [Can I omit track-by?](#can-i-omit-track-by)
  - [Can I omit the identifier itself?](#can-i-omit-the-identifier-itself)
  - [Why not just use the row index?](#why-not-just-use-the-row-index)
  - [Stateful custom fields and details](#stateful-custom-fields-and-details)
- [Local sorting and data managers](#local-sorting-and-data-managers)
- [Row order and drag handles](#row-order-and-drag-handles)

## Axios usage and HTTP contracts

The default HTTP transport imports Axios automatically on the **first API
request**. You do not need to import Axios or pass it to the table. Axios is a
normal package dependency installed by npm; lazy loading changes when its code
loads, not whether the dependency is installed.

The ESM transport uses `import("axios")`; CommonJS defers its existing Axios
instance until a request starts. No application-side static import is required.
API mode and `load-on-start` both default to `true`: with an API configured, the
first request normally starts on mount. Set `:load-on-start="false"` to defer it
until `reload()` or another API-loading trigger starts a request.

Local data mode (`:api-mode="false"`) and a supplied `http-fetch` do not invoke
or load the default Axios transport. The ordinary `vuetable-next` import also
supports a separate transport chunk in browser builds that honor the package's
browser mapping and preserve code splitting, without aliases or new settings.
Explicit runtime entries remain optional. Single-file builds or bundlers that
ignore the browser mapping may include Axios eagerly; runtime laziness alone
does not guarantee a smaller initial bundle.
See [bundle size and selective imports](bundle-size.md).

### GET, POST and response shape

- API mode is enabled by default; set `api-url` to your endpoint.
- Default `http-method="get"` calls `axios.get(apiUrl, httpOptions)` with
  generated query parameters and `append-params` in `httpOptions.params`.
- `http-method="post"` calls `axios.post(apiUrl, params, options)`:
  the generated parameters become the request body, and remaining HTTP options
  become Axios configuration. The supplied `http-options` object is not mutated.
- Successful transport responses are Axios-shaped: the body is `response.data`.
  `transform`, when supplied, receives that body. The table then reads rows at
  `data-path` (default `data`) and pagination at `pagination-path`
  (default `links.pagination`). The load-success event receives the response.

```vue
<Vuetable api-url="/api/articles" :fields="fields" />
<Vuetable api-url="/api/articles/search" http-method="post" :fields="fields" />
```

For the defaults, an example response body is:

```json
{
  "data": [{ "id": 1, "title": "First article" }],
  "links": {
    "pagination": {
      "total": 1, "per_page": 10, "current_page": 1,
      "last_page": 1, "from": 1, "to": 1
    }
  }
}
```

### Custom transport

Bind `:http-fetch="fetchArticles"` to replace the transport. It receives
`(apiUrl, httpOptions)`, including generated `httpOptions.params`, and must
return an Axios-shaped response or a promise for one, not a bare row array or a
native Fetch `Response`. A custom transport owns its HTTP method, serialization,
status/error handling and credentials; the default GET/POST dispatch is bypassed.

```js
async function fetchArticles(apiUrl, httpOptions) {
  const url = new URL(apiUrl, window.location.origin);
  for (const [name, value] of Object.entries(httpOptions.params)) {
    url.searchParams.set(name, String(value));
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error('Request failed: ' + response.status);
  return { data: await response.json() };
}
```

This minimal GET adapter assumes scalar query values and does not forward Axios
configuration such as headers or credentials. Adapt it to your API's requirements;
see [table basics](table-basics.md) for table wiring and the
[component's prop definitions](../src/components/Vuetable.vue) for the full
implementation-level option list.

Column filters add array values to object parameters. Before using this adapter
with them, see [objects and URLSearchParams](filtering.md#objects-and-urlsearchparams).

## Overlapping API requests

API tables apply results from the **most recently started load**, not whichever
response happens to arrive last. This applies to Vue 2.6, Vue 2.7 and Vue 3,
including `createVuetable()` and custom `http-fetch` transports.

For example, searching `Ju` and then `Junaid` can produce two overlapping
requests. If the `Junaid` response is empty, a slower `Ju` response must not bring
the previous rows back.

```js
methods: {
  async searchChanged(value) {
    this.filters.search = value
    await this.$nextTick()
    await this.$refs.table.refresh()
  }
}
```

Bind `filters` with `:append-params="filters"`. `refresh()` resets to `first-page`;
`reload()` keeps the current page. No debounce or cancellation setup is required
for correct response ordering. Debouncing remains an optional application-level
way to reduce network traffic.

- Obsolete responses do not replace rows or pagination, invoke the response
  transform/custom completion callbacks, or emit new success/error/completion
  events. Already-emitted events are not undone.
- Starting another load inside a loading/completion handler also supersedes the
  older operation. Its remaining work and queued pagination/loaded events are
  skipped; an old response cannot finish a newer load's spinner.
- Unmounting, `resetData()` or an explicit non-null `setData()` invalidates pending
  responses. Overlapping asynchronous data-manager results follow the same rule.
- Each request receives its own top-level options and query parameters; POST
  requests do not remove `params` from the supplied `http-options` object.
- Requests are **not automatically cancelled** on the server. `instanceFetch`
  remains the raw transport promise; it can still settle even when the table
  ignores that request's result. The promise returned by `reload()` / `loadData()`
  still waits for its own request. Arbitrary async side effects inside your own
  callbacks remain your application's responsibility.

This is response-order protection, not server-side filtering: the API must still
return the correct records and pagination for the requested filter.

## Initial page in API mode

Use a numeric binding to start the first API request on another page:

```vue
<Vuetable
  ref="table"
  api-url="/api/articles"
  :fields="fields"
  :initial-page="3"
/>
```

The first request sends `page=3`, not an initial page-one request followed by
page three. This works with GET, POST, custom `queryParams` mappings/callbacks,
and all three supported Vue runtimes. Your server must honor the page parameter
and return matching rows and pagination metadata.

- `initial-page` defaults to `1` and initializes the table when it is created;
  it is not a controlled current-page prop. Changing it later does not navigate.
- `reload()` loads the current page. With `:load-on-start="false"`, calling
  `reload()` for the first time still uses `initial-page`.
- `refresh()` intentionally resets to `first-page` (default `1`). Sorting and a
  changed `api-url` with `reactive-api-url` enabled also reset the page.
- If a saved page number or URL arrives asynchronously, use `v-if` to create the
  table only after both are ready. Otherwise an initial value of `1` can already
  have been read, or a later URL change can trigger a reset.
- A `queryParams` callback owns the generated parameters; forward its `page`
  argument. Avoid a conflicting page key in `append-params`, whose values
  override generated query parameters.

### Zero-based API pagination

For an API whose first page index is `0`, configure the table and the separate
pagination component consistently:

```vue
<Vuetable
  ref="table"
  api-url="/api/articles"
  :fields="fields"
  pagination-path="pagination"
  :initial-page="0"
  :first-page="0"
  @vuetable:pagination-data="onPaginationData"
/>
<VuetablePagination
  ref="pagination"
  :first-page="0"
  @vuetable-pagination:change-page="onChangePage"
/>
```

```js
onPaginationData(data) {
  this.$refs.pagination.setPaginationData(data);
},
onChangePage(page) {
  this.$refs.table.changePage(page);
}
```

The handlers belong in the application's `methods`. `initial-page` controls the
first request; the table's `first-page` controls reset/navigation boundaries;
the paginator's `first-page` controls emitted page indices. Setting only the
table's `first-page` does not replace its default `initial-page="1"` behavior.
`VuetablePaginationDropdown` accepts the same numeric `first-page` setting.

API pagination metadata must use the same zero-based convention: for three
pages, return `current_page` in `0..2` and `last_page: 2`, not `3`. Visible page
labels remain human-readable `1`, `2`, `3`; their request indices are `0`, `1`,
`2`. Forward `vuetable:pagination-data` explicitly; a separate paginator is not
automatically connected to the table.

## Checkbox events and row data

The built-in `__checkbox` field emits `vuetable:checkbox-toggled` when an
individual row is checked or unchecked. The handler receives three arguments:

```js
function onCheckboxToggled(checked, fieldName, rowData) {
  console.log(checked, fieldName, rowData.id);
}
```

```vue
<Vuetable
  :fields="['__checkbox', 'name']"
  :data="rows"
  :api-mode="false"
  @vuetable:checkbox-toggled="onCheckboxToggled"
/>
```

The same signature applies on Vue 2.6, Vue 2.7 and Vue 3:

- `checked` is the new boolean state.
- `fieldName` is the normalized checkbox field name, not the record or its ID.
- `rowData` is the complete current-row object, using your configured `track-by`
  identifier. It is supplied on both selection and deselection, after the
  table's selected IDs have been updated.

Existing handlers taking only `(checked, fieldName)` can continue to ignore the
third argument. Do not treat the first argument (`$event` in an inline listener)
as the row: it is the boolean. A custom `event-prefix` changes the event name,
not the argument order.

`vuetable:checkbox-toggled-all` remains a separate bulk event with only the
`checked` boolean; there is no single row associated with select-all.

## Row identity and custom-field loading

**`track-by` selects the identifier; `rowKeys` is the internal render identity.**
`track-by` is an existing public prop naming the record property used for
identity. It defaults to `"id"` and is also used by row selection and expanded
details. The internal computed `rowKeys` derives Vue render keys from those
values; it is not another prop you need to supply. Neither mechanism looks up
IDs through the API or generates them for your records.

### Can I omit track-by?

Yes, if your records already contain stable, unique `id` values. These two
declarations are equivalent on Vue 2.6, Vue 2.7 and Vue 3:

```vue
<!-- rows: [{ id: 101, name: "Ada" }, { id: 102, name: "Sam" }] -->
<Vuetable :fields="fields" :data="rows" :api-mode="false" />
<Vuetable :fields="fields" :data="rows" :api-mode="false" track-by="id" />
```

If the identifier has another name, specify it explicitly:

```vue
<!-- rows: [{ articleId: "article-101", title: "First article" }] -->
<Vuetable
  :fields="fields"
  :data="rows"
  :api-mode="false"
  track-by="articleId"
/>
```

The lookup is the direct property `row[trackBy]`, not a nested path. For example,
`track-by="article.id"` refers to a literal property named `"article.id"`; it
does not read `row.article.id`. Normalize nested API identifiers to a top-level
property when needed.

### Can I omit the identifier itself?

Ordinary cells can still render without IDs, but that is not equivalent to
having reliable record identity. Give every record a stable, unique identifier:
it must be unique across pages, not a row number starting again on each page.
Use string or finite-number IDs (`0` and the empty string are supported). Rows
with missing, unsupported or duplicated IDs retain positional fallback behavior;
they cannot reliably preserve record-specific component state across pages.
Selection and expanded details also need unique IDs; positional render fallback
does not provide them. Do not generate a fresh random ID on every refresh or use
the array index as a substitute for a persistent record ID.

### Why not just use the row index?

Vue uses keys to decide which rendered component belongs to which item; see
[maintaining state with key](https://vuejs.org/guide/essentials/list.html#maintaining-state-with-key).
An index identifies a position, not a record: row zero on page two is usually a
different record from row zero on page one. Reusing the positional component can
therefore reuse its old local state as well.

The internal key calculation separates numeric and string IDs, keeps fallback
keys separate from real IDs, and handles every duplicate consistently. It uses
two linear passes, cached in a computed value. Replacing it with
`row[trackBy] || index` would lose valid `0`/empty-string IDs and introduce key
collisions. This handling is internal; no additional configuration is needed.

### Stateful custom fields and details

Stateful cells follow their record when rows reorder. Changing pages to different
record IDs creates new cell instances, so a custom field that loads data in
`mounted` loads it for the new record instead of retaining the previous page's
result. Refreshing the same ID preserves its component state.
Expanded details also receive record-specific keys so they cannot display another
record's cached content. Vue 2 may recreate expanded detail components when rows
reorder; do not rely on their local state surviving a reorder.

If the loaded data also depends on a property that can change **without changing
the record ID**, watch that property in your custom component and reload there.
`mounted` runs once per component instance, not on every data refresh. Cancel or
ignore stale asynchronous requests when their component is unmounted or their
input changes.

## Local sorting and data managers

Local data (`api-mode="false"`) can be sorted in three ways. Choose one per table:

| Source | Who sorts | Use when |
| --- | --- | --- |
| `data` array + `local-sort` | The table sorts a copy | Plain arrays sorted by field values |
| `data-manager` | Your function | Custom comparators, filtering or client-side pages |
| API mode | Your server | Remote or large datasets |

```vue
<Vuetable
  :fields="fields"
  :data="rows"
  :api-mode="false"
  :sort-order="[{ field: 'name', sortField: 'name', direction: 'asc' }]"
  local-sort
/>
```

`local-sort` never mutates the supplied array or its records. It re-sorts when
`data` is replaced, when sorted record values change reactively and whenever the
sort order changes. It applies only to array `data`; object payloads read through
`data-path`, API responses and `data-manager` results are displayed as returned.
When `data-manager` is set, `local-sort` is ignored and a warning is logged
(suppressed by `silent`). Details of value comparison are in
[automatic local sorting](table-basics.md#automatic-local-sorting).

[Column filters](filtering.md) run before `local-sort` on a `data` array. A
`data-manager` receives them in its optional third argument, and API mode sends
them as request parameters.

## Row order and drag handles

**Programmatic row reordering is supported; built-in drag-and-drop is not.**
In local data mode, the table displays rows in the order supplied through `data`
(or in sorted order when [`local-sort`](#local-sorting-and-data-managers) is enabled).
Replace that array with a reordered copy to move records. Use unique, stable
`track-by` values, not array positions, so selection and record identity keep
following the same records.

```vue
<template>
  <div>
    <button type="button" @click="moveRow(0, 1)">Move first row down</button>
    <Vuetable :fields="fields" :data="rows" :api-mode="false" track-by="id" />
  </div>
</template>

<script>
import Vuetable from "vuetable-next"

export default {
  components: { Vuetable },
  data() {
    return {
      fields: ["name"],
      rows: [{ id: 1, name: "Alice" }, { id: 2, name: "Bob" }]
    }
  },
  methods: {
    moveRow(fromIndex, toIndex) {
      if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex) ||
          fromIndex < 0 || toIndex < 0 ||
          fromIndex >= this.rows.length || toIndex >= this.rows.length) return
      const reordered = [...this.rows]
      const [record] = reordered.splice(fromIndex, 1)
      reordered.splice(toIndex, 0, record)
      this.rows = reordered
    }
  }
}
</script>
```

This Options API example works on Vue 2.6, Vue 2.7 and Vue 3 with the appropriate
[runtime bootstrap](../README.md#quick-start). Vue 3 `createVuetable()` tables use the same
data-order behavior. Expanded detail components have the Vue 2 lifecycle
limitation described in [row identity](#row-identity-and-custom-field-loading).

The legacy `__handle` field renders a handle icon with the `.handle-icon` class.
It does **not** initialize SortableJS, attach drag listeners, update the data array
or save a new order. External drag integrations must synchronize application data,
not only move DOM elements, and must account for expanded detail and empty rows.
For row and column dragging, use the optional DnD module described in the
[drag-and-drop guide](drag-and-drop.md).

In API mode the server controls returned order. Persisting a move, handling
pagination/filtering/sorting conflicts and retaining that order after a reload
are application/server responsibilities.
