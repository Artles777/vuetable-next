# Vuetable Next

![Vuetable Next — one familiar table API for Vue 2.6, Vue 2.7 and Vue 3](https://raw.githubusercontent.com/Artles777/vuetable-next/main/docs/images/hero.svg)

**A familiar table API. A smoother path from Vue 2 to Vue 3.**

Data tables, custom fields, selection, pagination and expandable rows — across Vue generations.

[![Vue 2.6, Vue 2.7 and Vue 3](https://img.shields.io/badge/Vue-2.6%20%7C%202.7%20%7C%203-41b883?style=flat-square)](#compatibility)
[![MIT license](https://img.shields.io/badge/license-MIT-438b70?style=flat-square)](https://github.com/Artles777/vuetable-next/blob/main/LICENSE)

**[Documentation](https://artles777.github.io/vuetable-next/guide/)** ·
[GitHub documentation fallback](https://github.com/Artles777/vuetable-next/blob/main/docs/README.md) ·
[Installation guide](https://github.com/Artles777/vuetable-next/blob/main/docs/getting-started.md) ·
[Table basics](https://github.com/Artles777/vuetable-next/blob/main/docs/table-basics.md) ·
[Changelog](https://github.com/Artles777/vuetable-next/blob/main/CHANGELOG.md)

These guides describe the current checkout. See the [changelog](https://github.com/Artles777/vuetable-next/blob/main/CHANGELOG.md) for published releases.

## Contents

- [Why Vuetable Next?](#why-vuetable-next)
- [Quick start](#quick-start): [install](#install) · [Vue 3](#vue-3) · [Vue 2.6](#vue-26) · [Vue 2.7](#vue-27)
- [Styling](#styling) · [Data and HTTP](#data-and-http) · [Axios usage](#axios-usage)
- [Table features](#table-features): [columns](#declarative-columns) · [groups and extra rows](#grouped-headers-and-extra-rows) · [fixed columns](#fixed-columns) · [selection and pagination](#custom-fields-selection-and-pagination)
- [Optional drag-and-drop](#optional-drag-and-drop): rows and columns, wrapper or composables
- [TypeScript](#typescript) · [Demos](#demos) · [Development](#development)
- [Compatibility](#compatibility) · [Limitations and security](#limitations-and-security) · [License and credits](#license-and-credits)

## Why Vuetable Next?

A `vuetable-2` fork built around `vue-demi`, with separately compiled Vue 2 and
Vue 3 builds, local or global registration, and ESM and CommonJS exports.
Keep your existing fields, selection, events, detail rows, pagination and methods,
and add optional features without rewriting your tables. Vue, `vue-demi` and
Axios remain external dependencies rather than copies embedded in the library.
TypeScript declarations need no separate `@types` package.

- **Local or remote rows:** field definitions, sorting state, pagination and API requests.
- **Rendering control:** scoped sort-icon slots, conditional cell classes and optional row/field formatter context.
- **Accessible controls:** keyboard sorting, named checkboxes, current-page and disabled navigation states, and customizable `ariaLabels`. See [accessibility](docs/accessibility.md).
- **Custom presentation:** cell/header templates, expandable details, groups, subheaders and totals.
- **Pinned columns:** left/right edges, automatic or explicit order, and dynamic visibility.
- **Optional drag-and-drop:** the separate [vuetable-dnd](https://www.npmjs.com/package/vuetable-dnd) package reorders rows and columns, with automatic or externally controlled column order. Applications without DnD do not install its code or SortableJS.
- **Your styling:** existing Semantic UI classes, opt-in unstyled mode or a Tailwind preset.
- **Your Vue version:** Vue 2.6 with Composition API, Vue 2.7 or Vue 3; mixins and composables remain available.
- **Your bundle:** compatible root imports or explicit framework/component-only entries, with deferred default Axios loading.

Read the [documentation home](https://github.com/Artles777/vuetable-next/blob/main/docs/README.md)
for setup, styling, data and table APIs. All guides live in this repository;
no separate documentation website is required. Start with
[table basics](https://github.com/Artles777/vuetable-next/blob/main/docs/table-basics.md)
or the [Vuetable-2 migration guide](https://github.com/Artles777/vuetable-next/blob/main/docs/migration.md).

## Quick start

### Install

Install from npm:

```sh
npm install vuetable-next@latest
```

`@latest` uses the package's current npm `latest` tag, so this command does not
need to change for each release. Your application's lockfile records the resolved version.

For Vue 2.6, also install the Composition API plugin:

```sh
npm install @vue/composition-api
```

### Vue 3

Import the table and stylesheet, then pass your fields and rows. This example
uses local data and does not need a backend.

**`App.vue`**

```vue
<script setup lang="ts">
import { ref } from "vue";
import Vuetable from "vuetable-next";
import "vuetable-next/style.css";

const fields = ["__checkbox", "name", "email"];
const rows = ref([
  { id: 1, name: "Alex Morgan", email: "alex@example.com" },
  { id: 2, name: "Sam Rivera", email: "sam@example.com" }
]);
</script>

<template>
  <Vuetable
    :fields="fields"
    :data="rows"
    :api-mode="false"
    track-by="id"
  />
</template>
```

**`main.ts`**

```ts
import { createApp } from "vue";
import App from "./App.vue";

createApp(App).mount("#app");
```

Prefer global registration? Import `Vuetable` in your entry point and call
`createApp(App).use(Vuetable).mount("#app")` instead. The plugin registers the
table and its companion components.

### Vue 2.6

Register Composition API **before mounting the application**.

**`main.js`**

```js
import Vue from "vue";
import VueCompositionAPI from "@vue/composition-api";
import App from "./App.vue";
import "vuetable-next/style.css";

Vue.use(VueCompositionAPI);

new Vue({ render: createElement => createElement(App) }).$mount("#app");
```

**`App.vue`**

```vue
<template>
  <Vuetable
    :fields="fields"
    :data="rows"
    :api-mode="false"
    track-by="id"
  />
</template>

<script>
import Vuetable from "vuetable-next";

export default {
  components: { Vuetable },
  data () {
    return {
      fields: ["__checkbox", "name", "email"],
      rows: [
        { id: 1, name: "Alex Morgan", email: "alex@example.com" },
        { id: 2, name: "Sam Rivera", email: "sam@example.com" }
      ]
    };
  }
};
</script>
```

### Vue 2.7

Use the same `App.vue` as Vue 2.6, but **do not install or register
`@vue/composition-api`**: Vue 2.7 provides the API natively.

**`main.js`**

```js
import Vue from "vue";
import App from "./App.vue";
import "vuetable-next/style.css";

new Vue({ render: createElement => createElement(App) }).$mount("#app");
```

For global registration on either Vue 2 version, import `Vuetable` in your
entry point and call `Vue.use(Vuetable)` before creating the root instance.

## Styling

Choose the appearance independently of how you define columns or load data:

| Mode | Setup | Who owns the appearance? |
| --- | --- | --- |
| Existing/default theme | Semantic UI CSS + `vuetable-next/style.css` | Your existing theme, with the familiar default classes |
| Your own CSS | `unstyled` + optional `structure.css` | Your application; no library decorative defaults |
| Tailwind | `unstyled`, `tailwind.table` and generated utility CSS | Your Tailwind configuration and optional preset |

The default class names target Semantic UI. Include your Semantic UI theme and
import `vuetable-next/style.css` once, as in the quick starts. Existing default
themes and imports remain supported. For framework CSS interaction, see
[default theme and Vuetify](https://github.com/Artles777/vuetable-next/blob/main/docs/theming.md#default-theme-and-vuetify).

For application-owned CSS, opt into `unstyled`; add the optional Tailwind preset:

```vue
<script setup>
import Vuetable from "vuetable-next/vue3/table";
import { tailwind } from "vuetable-next/themes/tailwind";
import "vuetable-next/structure.css";
const fields = ["name"];
const rows = [{ id: 1, name: "Campaign" }];
</script>

<template>
  <Vuetable unstyled :css="tailwind.table" :api-mode="false" :fields="fields" :data="rows" />
</template>
```

Use `/vue2/table` for Vue 2.6 / 2.7; omit the preset for your own CSS.
**The Tailwind preset supplies class names, not generated CSS.** Configure your
Tailwind build to scan it and import your application's generated stylesheet;
see the [Tailwind setup](https://github.com/Artles777/vuetable-next/blob/main/docs/theming.md#tailwind-css).
Dark mode follows your application's Tailwind variant and theme switch.
An ordinary unstyled table can omit library CSS; `structure.css` is needed for
library-managed scrolling, fixed headers and pinned columns.
Global installation accepts `{ unstyled: true }` with per-table overrides.
See [theming](https://github.com/Artles777/vuetable-next/blob/main/docs/theming.md) for utilities, pagination and pinned backgrounds,
and [bundle size](https://github.com/Artles777/vuetable-next/blob/main/docs/bundle-size.md) for optional lean imports.

## Data and HTTP

Use `:api-mode="false"` with `:data="rows"` for local data (see quick start).
For remote rows, enable API mode (the default) and supply your endpoint:

```vue
<Vuetable api-url="/api/articles" :fields="fields" />
<Vuetable api-url="/api/articles/search" http-method="post" :fields="fields" />
```

### Axios usage

The default HTTP transport automatically lazy-imports Axios on the first API
request: **no manual Axios import is needed**. npm installs Axios normally as a
dependency. Local data mode and a custom `http-fetch` do not load default Axios.
With API mode configured, `load-on-start` defaults to `true`, so that first
request normally starts on mount; `:load-on-start="false"` defers it until
`reload()` or another API-loading trigger.
The existing root import also supports a separate Axios chunk in browser builds
that honor the package's browser mapping and preserve code splitting; no alias
or new configuration is required. Single-file builds may still include Axios
in the initial bundle. See [bundle size](https://github.com/Artles777/vuetable-next/blob/main/docs/bundle-size.md#when-axios-loads).

GET sends generated parameters through Axios `params`; POST sends them as the
body with the remaining HTTP options. Responses (including custom transports)
are Axios-shaped: `response.data` is the body, optionally transformed, with rows
at `data` and pagination at `links.pagination` by default.
See [data and requests](https://github.com/Artles777/vuetable-next/blob/main/docs/data-and-requests.md) for response examples,
custom adapters, latest-started request ordering, initial/zero-based pages,
checkbox payloads, record identity and row ordering.

## Table features

Existing `fields` tables remain the default; these additional APIs are opt-in.

| You want to… | Start here |
| --- | --- |
| Put column metadata and custom templates together | [Declarative columns](#declarative-columns) |
| Add grouped headings, subheaders, totals and separators | [Grouped headers and extra rows](#grouped-headers-and-extra-rows) |
| Pin columns on either side and choose their order | [Fixed columns](#fixed-columns) |
| Extend cells, selection, details or pagination | [Custom fields, selection and pagination](#custom-fields-selection-and-pagination) |
| Render from a plain TypeScript file | [Render-function examples](https://github.com/Artles777/vuetable-next/blob/main/docs/migration.md#typescript-render-functions-without-sfcs) |

### Declarative columns

Import `Vuetable, { VuetableColumn, VuetableCheckbox }` from `vuetable-next`:

```vue
<Vuetable :data="rows" :api-mode="false">
  <VuetableCheckbox width="48px" />
  <VuetableColumn field="name" label="Customer" sortable width="180px">
    <template #default="{ row }"><strong>{{ row.name }}</strong></template>
  </VuetableColumn>
</Vuetable>
```

`VuetableCheckbox` declares the built-in selection column, including the header
checkbox for selecting the current page. It is shorthand for
`<VuetableColumn field="__checkbox" />`; existing `fields` entries using
`__checkbox` or `vuetable-field-checkbox` work unchanged. Give rows unique IDs
(`id` by default, or your table's `track-by`). See
[checkbox columns](docs/declarative-columns.md#checkbox-column) for setup and selection methods.

Set HTML attributes on the generated header with `header-attrs`; object fields
use `headerAttrs` instead:

```vue
<VuetableColumn field="name" label="Customer"
  :header-attrs="{ 'data-testid': 'customer-header', 'aria-label': 'Customer name', title: 'Customer details' }" />
```

`data-*`, `aria-*` and supported header attributes work on Vue 2.6, Vue 2.7 and
Vue 3. Internal markers, event handlers, classes, styles and spans keep their
existing APIs; see [header attributes](docs/declarative-columns.md#header-attributes).

See [declarative columns](https://github.com/Artles777/vuetable-next/blob/main/docs/declarative-columns.md) for all runtime setups,
metadata, precedence and migration limits. The optional `#header` scope
`{ column, index, rows }` includes a readonly typed view of displayed rows for
counts and totals; see [slot details](docs/declarative-columns.md#slots).

### Grouped headers and extra rows

Add subheaders/totals via `beforeHeader`, `afterHeader`, `beforeFooter` and
`afterFooter` while keeping the sortable header. Use `group-by="headerName"`
for object fields or `group-by="group"` for declarations. Group spans and
boundary classes update when columns are hidden or reordered.
See [table layout](https://github.com/Artles777/vuetable-next/blob/main/docs/table-layout.md) for scope, precedence and gutter alignment.

For a scrolling body with a fixed header, set `table-height="300px"` and load
`style.css` or `structure.css`. Header widths follow the visible body columns;
custom layout rows should use the guide's slot helpers for spans and gutters.

Merge data cells with `cellSpan(context)`:

```js
const cellSpan = ({ rowIndex, columnIndex }) =>
  rowIndex === 0 && columnIndex === 0 ? { rowspan: 2, colspan: 2 } : null;
```

Pass it as `:cell-span="cellSpan"`.
Covered cells are omitted automatically, including named slots and declarative
columns. Header/footer slots support native `rowspan` / `colspan` on their cells.
See [cell merging](https://github.com/Artles777/vuetable-next/blob/main/docs/cell-spans.md)
for grouped records, multi-column labels, mixed blocks and boundary rules.

### Fixed columns

```js
const fields = [
  { name: "customer", title: "Customer", fixed: "left", width: "180px" },
  { name: "campaign", title: "Campaign", width: "320px" },
  { name: "revenue", title: "Revenue", fixed: "right", fixedOrder: 1, width: "130px" }
];
```

Pin multiple columns on either edge. `fixedOrder` ranks from that edge; automatic
ranks follow activation order. `fixed-mode="in-place"` retains original positions.
The same metadata works on `VuetableColumn`; public slot helpers align custom rows.
See [fixed columns](https://github.com/Artles777/vuetable-next/blob/main/docs/fixed-columns.md) for themes and viewport limits.

### Custom fields, selection and pagination

#### Selection and identity

Add `"__checkbox"` to `fields` for row selection. `track-by` defaults to `id`, so
you can omit the prop when your rows already have stable, unique `id` values:

```vue
<Vuetable
  :fields="['__checkbox', 'name']"
  :data="rows"
  :api-mode="false"
  @vuetable:checkbox-toggled="onSelection"
/>
```

```js
function onSelection (checked, fieldName, rowData) {
  console.log(checked, fieldName, rowData.id);
}
```

Use `track-by="uuid"` for another record-key field. Stable IDs keep selection,
detail rows and stateful custom cells associated with the record, not its array
position. `__handle` supplies an icon; it does not install drag-and-drop.

#### Pagination wiring

Connect pagination components explicitly. For a Vue 3 table with remote data:

```vue
<script setup>
import { ref } from "vue";
import Vuetable, { VuetablePagination } from "vuetable-next";
import "vuetable-next/style.css";

const table = ref(null);
const pagination = ref(null);
const fields = [{ name: "name", title: "Customer", sortField: "name" }];

function onPagination (data) {
  pagination.value?.setPaginationData(data);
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
  <VuetablePagination ref="pagination" @vuetable-pagination:change-page="onPage" />
</template>
```

The endpoint returns an Axios response body such as:

```json
{
  "data": [{ "id": 1, "name": "Alex Morgan" }],
  "links": {
    "pagination": {
      "total": 1, "per_page": 10, "current_page": 1,
      "last_page": 1, "from": 1, "to": 1
    }
  }
}
```

`initial-page` controls the first API page; `per-page` controls the requested page
size. A sortable field sends sort state to the server. With local arrays,
clicking a sortable header alone does not reorder the array: add `local-sort` to
let the table sort a copy of `data` (the original array is never mutated), or own
sorting and pagination in the application through `data-manager`.

Add `sort-reset` to cycle header clicks through ascending, descending and
unsorted states. Without it, the existing ascending/descending cycle is unchanged.
See the [sorting guide](docs/table-basics.md#sorting) for details.

`VuetablePagination` also accepts `first`, `prev`, `page`, `next` and `last`
slots for custom buttons, SVG icons or UI-library components. Each receives
`page`, `active`, `disabled` and `onClick`; omitted slots retain the default
markup. For example, replace only Next without changing the table wiring:

```vue
<VuetablePagination ref="pagination" @vuetable-pagination:change-page="onPage">
  <template #next="{ disabled, onClick }">
    <button type="button" :disabled="disabled" @click="onClick">Next page →</button>
  </template>
</VuetablePagination>
```

The same slot syntax works in Vue 2.6, Vue 2.7 and Vue 3. See
[custom pagination buttons](docs/table-basics.md#custom-pagination-buttons)
for the complete slot contract and styling responsibilities.

#### Extend existing components

| Existing helper | Composition API equivalent |
| --- | --- |
| `VuetableFieldMixin` | `useVuetableField` |
| `VuetableFieldCheckboxMixin` | `useVuetableFieldCheckbox` |
| `VuetablePaginationMixin` | `useVuetablePagination` |
| `VuetablePaginationInfoMixin` | `useVuetablePaginationInfo` |

All are named public exports. Both approaches work on all supported runtimes;
Vue 2.6 needs the plugin shown in the quick start. Set `detail-row-component`
for expandable content and call `table.toggleDetailRow(recordId)` on the table
instance to toggle it. Add `detail-row-mode="accordion"` to keep only one detail
row open at a time.

Keep legacy mixins or use composables in `setup()` on all three runtimes:
[paired examples and event wiring](https://github.com/Artles777/vuetable-next/blob/main/docs/mixins-and-composables.md).
For [checkbox events](https://github.com/Artles777/vuetable-next/blob/main/docs/data-and-requests.md#checkbox-events-and-row-data),
handlers receive `(checked, fieldName, rowData)`; select-all has only `checked`.
Use stable record IDs for [stateful cells and details](https://github.com/Artles777/vuetable-next/blob/main/docs/data-and-requests.md#row-identity-and-custom-field-loading).
[Programmatic row order](https://github.com/Artles777/vuetable-next/blob/main/docs/data-and-requests.md#row-order-and-drag-handles)
follows the supplied array; `__handle` is an icon, not built-in drag-and-drop.
Vue 3 skips unchanged row renders for listener-only updates automatically;
the optional `createVuetable()` factory specializes event configuration, not the
ability to use render functions. It is not required for this optimization.
For `h()` components in plain JavaScript/TypeScript, import the normal table and
return `h(Vuetable, props)` from your Vue 3 render/setup function.

#### Migrating an existing table

1. Replace the dependency and root imports with `vuetable-next`.
2. Keep your field objects, default theme, events, pagination wiring and methods.
3. Replace private `vuetable-2/src/...` imports with this package's public named exports.
4. Apply only the bootstrap required by your Vue version; when moving the whole
   application to Vue 3, migrate your own custom components and Vue-specific syntax.

Unstyled, Tailwind, declarative columns and lean imports are optional; existing
tables do not need to adopt them. Detailed examples, edge cases and the optional
[factory event configuration](https://github.com/Artles777/vuetable-next/blob/main/docs/migration.md#vue-3-automatic-row-render-optimization)
are in the extended guides, not prerequisites for this README's examples.

## Optional drag-and-drop

Keep the familiar table import. Install the separate DnD package and its drag
engine only in applications that need dragging:

```sh
npm install vuetable-dnd sortablejs
```

```vue
<script setup>
import { ref } from "vue";
import { VuetableDraggable } from "vuetable-dnd";
import "vuetable-next/style.css";

const rows = ref([
  { id: 1, name: "Campaign A", revenue: 125 },
  { id: 2, name: "Campaign B", revenue: 250 }
]);
const fields = ref(["__handle", "name", "revenue"]);
</script>

<template>
  <VuetableDraggable
    v-model:rows="rows"
    :fields="fields"
    column-drag
  />
</template>
```

The wrapper owns its table ref. `__handle` supplies row handles; `column-drag`
opts into header handles. With Vue 2.6/2.7, use `:rows.sync="rows"` instead of
Vue 3's named row `v-model`.
For an existing table, attach `useRowDrag` and/or `useColumnDrag` to its ref;
`import Vuetable from "vuetable-next"` remains supported.

```vue
<script setup>
import { ref } from "vue";
import Vuetable from "vuetable-next";
import { useRowDrag, useColumnDrag } from "vuetable-dnd";
import "vuetable-next/style.css";

const table = ref(null);
const rows = ref([
  { id: 1, name: "Campaign A", revenue: 125 },
  { id: 2, name: "Campaign B", revenue: 250 }
]);
const fields = ["__handle", "name", "revenue"];

useRowDrag(table, { onReorder: event => { rows.value = event.rows; } });
useColumnDrag(table);
</script>

<template>
  <Vuetable ref="table" :fields="fields" :data="rows" :api-mode="false" track-by="id" />
</template>
```

This example uses Vue 3. Keep only the controller you need: `useRowDrag`
requires accepting `event.rows`; `useColumnDrag(table)` manages column order
internally without an extra binding. For Vue 2.7, call the same helpers in
`setup()` with `ref` from `vue`; for Vue 2.6, use `@vue/composition-api` after
registering the plugin. See the [composable example](https://github.com/Artles777/vuetable-next/blob/main/docs/drag-and-drop.md#composables-an-existing-table)
for loading/error handling and runtime notes.

The library does not mutate your arrays. Row dragging requires local, unsorted
data with stable unique IDs; accept updates through its binding. Column dragging
works automatically with `fields` or declarative `<VuetableColumn>` children,
stays within contiguous groups and does not move or cross fixed columns.
No order binding or change handler is required for columns. For optional
external control/persistence, bind a `columnOrder` array: Vue 3 uses
`v-model:column-order="columnOrder"`, Vue 2.6/2.7 use
`:column-order.sync="columnOrder"`. It stores names, not column definitions,
so custom templates and slots remain in place. Passing an array (even `[]`)
enables controlled mode: the application must accept the proposed update.
Pointer/touch handles also support keyboard movement.

Pointer dragging previews the destination with an insertion marker, without
shuffling the original rows or headers before release. Column dragging displays
a floating preview of the visible header, cells and totals together, rather
than moving the header alone. A valid drop applies
one update; cancelled or stale gestures leave the existing order intact.
Footer labels do not have to move with a business column: the demo merges the
two pinned service cells for `Total`, shows a dash under Campaign, and keeps
numeric totals aligned with their fields. See the [merged totals example](https://github.com/Artles777/vuetable-next/blob/main/docs/table-layout.md#merge-totals-cells-without-binding-the-label-to-a-column).
Service columns stay put without column-drag buttons. Customize decorative
icons through the table's `css.handleIcon` and `css.columnDragIcon` settings:
pass CSS classes or your Vue SVG/icon components, without a new prop or an
extra icon dependency. See [custom icon examples](https://github.com/Artles777/vuetable-next/blob/main/docs/drag-and-drop.md#custom-svg-icons).
Column grips appear on the left by default, separate from sorting indicators;
set `css.columnDragPosition: 'right'` to place them on the other side.

Sorted rows are blocked by default. Opt into `sorted-row-drag="manual-on-drop"`
to propose a manual order from the displayed sorted rows. Accept `event.rows`
and `event.nextSortOrder` together in `@reorder`; cancelled or rejected moves
keep sorting. Tables with merged body cells pause both drag axes rather than
splitting a merged block.

SortableJS is an optional peer, loaded when an enabled controller mounts.
Ordinary table imports do not import the DnD module or its engine. Distributed
archive size and application bundle size are different measurements.
See [drag-and-drop](https://github.com/Artles777/vuetable-next/blob/main/docs/drag-and-drop.md)
for paired examples, API, restrictions and persistence.

## TypeScript

Usually the root import is all you need. If your bundler needs an explicit target:

```ts
import VuetableForVue2 from "vuetable-next/vue2";
import VuetableForVue3 from "vuetable-next/vue3";
import type { VuetableInstance } from "vuetable-next";
```

Choose **only the entry matching your application**, not both. Both entries
provide default and named exports in ESM and CommonJS formats. Root and `/vue2`
declarations are portable; `/vue3` exposes the richer generated Vue 3 types.
Portable composable refs support `.value`, reactive inputs and template usage.
For native Vue 3 branded `Ref`/`ComputedRef` types or direct-ref `watch()`
inference, import from `/vue3`; with the root entry, watch a getter instead.
See the [typing examples](https://github.com/Artles777/vuetable-next/blob/main/docs/mixins-and-composables.md#typescript-ref-interop).

Public types can be imported without adding runtime code:

```ts
import type {
  VuetableField,
  VuetableProps,
  VuetableInstance,
  VuetableColumnCellScope,
  VuetablePaginationData
} from "vuetable-next";

interface Campaign {
  id: number;
  name: string;
}

const fields: VuetableField<Campaign>[] = [{ name: "name", title: "Campaign" }];
const tableProps: VuetableProps<Campaign, Campaign[]> = {
  fields,
  apiMode: false,
  data: [{ id: 1, name: "Campaign" }],
  cellSpan: ({ row }) => row.id === 1 ? { colspan: 2 } : null
};

function campaignLabel(scope: VuetableColumnCellScope<Campaign>): string {
  return scope.row.name;
}
```

For Vue 3-native column, slot and composable types, use `import type` from
`"vuetable-next/vue3"`. Type-only imports are erased by TypeScript; they do not
load a second table build or Axios. The declarations are not fully strict:
legacy extension points and some row/event APIs intentionally retain `any` for
compatibility. Your API responses still
need application-owned types and validation where appropriate.

Row and payload types are optional: existing non-generic annotations still work.
`VuetableInstance<Campaign>` types the current rows, while a second parameter
such as `VuetableInstance<Campaign, Campaign[]>` also checks `setData()` inputs.
`useVuetableField({ rowData: campaign })` and `useVuetableFieldCheckbox(...)`
infer the supplied row type. Generics do not automatically validate server
responses or infer every Vue template slot. See [TypeScript recipes](https://github.com/Artles777/vuetable-next/blob/main/docs/typescript.md)
for typed formatters, API envelopes, composables and DnD without changing imports.

No SFC required: [TypeScript `h()` / render examples](https://github.com/Artles777/vuetable-next/blob/main/docs/migration.md#typescript-render-functions-without-sfcs)
use the ordinary table; `createVuetable()` is optional, not a renderer builder.

## Demos

From a checkout, using Node.js 22:

```sh
npm install --legacy-peer-deps --package-lock=false
npm run demo
```

Wait for **three verified applications**, then open the printed HTTP URL and keep
the terminal running. The command packs one archive, checks isolated Vue 2.6,
Vue 2.7 and Vue 3 consumers, then serves their showcases; initial setup needs
network access. Do not open the HTML build inputs as local files.
Use `npm run demo -- --port 8001` if needed; it never stops an existing server.

Try selection, replacement, details and reload; inspect IDs, events and errors
in the live state panel. See the [demo guide](https://github.com/Artles777/vuetable-next/blob/main/demo/README.md) for
[declarative columns](https://github.com/Artles777/vuetable-next/blob/main/demo/README.md#declarative-columns),
[grouped layout](https://github.com/Artles777/vuetable-next/blob/main/demo/README.md#grouped-layout-playground),
[pinned columns](https://github.com/Artles777/vuetable-next/blob/main/demo/README.md#pinned-columns-playground) and
[Vue 3 factory controls](https://github.com/Artles777/vuetable-next/blob/main/demo/README.md#factory-playground).
The theme playground also demonstrates unstyled, mixed-theme and Tailwind tables.
**Vue runtime** selects the application version; **Feature demos** opens a
separate example in the same browser tab. On the theme page, **All tables**
controls fixed headers and row count; the raw-style and dark-mode switches sit
beside the individual previews they affect. The Vite source playground is a
separate development workflow, not another runtime in the packed demo.

![Row selection in the Vue 3 documentation example](https://raw.githubusercontent.com/Artles777/vuetable-next/main/docs/images/vue3-table.jpg)

<details>
<summary>Same packed component on Vue 2.6 and Vue 2.7</summary>

![Vue 2.6 + Composition API](https://raw.githubusercontent.com/Artles777/vuetable-next/main/docs/images/vue26-table.jpg)
![Vue 2.7 native Composition API](https://raw.githubusercontent.com/Artles777/vuetable-next/main/docs/images/vue27-table.jpg)

</details>

The screenshots show the live documentation examples. The site layout and glass
styling belong to the documentation, not the library. No live customer data is used.

## Development

Read [CONTRIBUTING](https://github.com/Artles777/vuetable-next/blob/main/CONTRIBUTING.md) for setup, runtime/type/browser checks and PRs
against `main`. Include reproductions and actual validation results using the
[pull request template](https://github.com/Artles777/vuetable-next/blob/main/.github/pull_request_template.md).

```sh
npm run test -- --run
npm run test:demo
npm run lint
npm run build
npm run check:package
```

`npm run dev` starts source-level Vue 3 development. `dev:2` is not the Vue 2
compatibility gate: verify the packed package in each supported runtime.
Do not edit generated framework render artifacts by hand.
For a local archive, run `npm pack` (its `prepack` hook builds and checks), then
install the printed filename in your app, e.g.
`npm install /absolute/path/to/vuetable-next/vuetable-next-VERSION.tgz`.
This uses the checkout's package version and does not publish anything.

## Compatibility

| Application runtime | Declared support | Tested runtime | Composition API plugin |
| --- | --- | --- | --- |
| Vue 2.6 | `^2.6.14` | `2.6.14` | Install `@vue/composition-api` |
| Vue 2.7 | Included in the Vue 2 range | `2.7.16` | Not needed |
| Vue 3 | `^3.5.3` | `3.5.46` | Not needed |

Normal Vuetable-2 usage needs no rewrite of tables, default theme, fields, events,
methods or pagination: change package/import paths and Vue-specific bootstrap.
New features are opt-in; lean imports can reduce bundle size but are not
required for migration. Your custom Vue 3 components, slots and render functions
still need Vue's own migration; third-party extensions need application testing.
See [migration and public exports](https://github.com/Artles777/vuetable-next/blob/main/docs/migration.md).

`vue-demi` selects separately compiled builds without aliases or dependency
patches. Consumer checks cover rendering, reactive data, custom fields/mixins,
selection, events, details, methods, teardown, resolution and declarations;
Vue 2.6 also has a webpack 4 consumer check. These checks do not cover every
upstream example or application integration.

## Limitations and security

- Vue 2.6 requires Composition API; Vue 2.7 and Vue 3 do not.
- No standalone UMD/CDN script build: use a supported bundler or module environment.
- Vue 2 has a known low-severity [framework advisory](https://github.com/advisories/GHSA-5j4c-8p2g-v4jx); compatibility does not make an end-of-life runtime security-supported.
- Validate application API responses and custom integrations; declarations intentionally retain some legacy `any` boundaries.

## License and credits

[MIT](https://github.com/Artles777/vuetable-next/blob/main/LICENSE) · Maintained by Artem Alesenko.
Based on [Vuetable-2](https://github.com/ratiw/vuetable-2); thanks to its original authors and contributors.
