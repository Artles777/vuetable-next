# Vuetable Next

![Vuetable Next: one familiar table API for Vue 2.6, Vue 2.7 and Vue 3](https://raw.githubusercontent.com/Artles777/vuetable-next/main/docs/images/hero.svg)

**The `vuetable-2` table API for Vue 2.6, Vue 2.7 and Vue 3, with ongoing fixes and new features.**

Fields, sorting, selection, pagination, detail rows and custom cells work the way
`vuetable-2` users expect. One npm package selects the right Vue build for your app.

[![npm version](https://img.shields.io/npm/v/vuetable-next?style=flat-square)](https://www.npmjs.com/package/vuetable-next)
[![Vue 2.6, Vue 2.7 and Vue 3](https://img.shields.io/badge/Vue-2.6%20%7C%202.7%20%7C%203-41b883?style=flat-square)](#compatibility)
[![MIT license](https://img.shields.io/badge/license-MIT-438b70?style=flat-square)](https://github.com/Artles777/vuetable-next/blob/main/LICENSE)

**[npm](https://www.npmjs.com/package/vuetable-next)** ·
**[GitHub](https://github.com/Artles777/vuetable-next)** ·
**[Documentation](https://artles777.github.io/vuetable-next/guide/)** ·
**[Live demos](https://artles777.github.io/vuetable-next/demos/)** ·
**[Changelog](https://github.com/Artles777/vuetable-next/blob/main/CHANGELOG.md)** ·
**[Migrate from vuetable-2](https://github.com/Artles777/vuetable-next/blob/main/docs/migration.md)**

## Contents

- [Which package do I need?](#which-package-do-i-need) · [Why Vuetable Next?](#why-vuetable-next) · [Compatibility](#compatibility)
- [Quick start](#quick-start): [install](#install) · [Vue 3](#vue-3) · [Vue 2.6](#vue-26) · [Vue 2.7](#vue-27)
- [Migrating an existing table](#migrating-an-existing-table)
- [Table features](#table-features): [declarative columns](#declarative-columns) · [groups and extra rows](#grouped-headers-and-extra-rows) · [fixed columns](#fixed-columns) · [selection and pagination](#custom-fields-selection-and-pagination)
- [Data and HTTP](#data-and-http) · [Styling](#styling) · [Drag-and-drop](#optional-drag-and-drop) · [TypeScript](#typescript)
- [Demos](#demos) · [Development](#development) · [Limitations and security](#limitations-and-security) · [License](#license-and-credits)

## Which package do I need?

| | `vuetable-next` (this package) | [`vuetable-dnd`](https://www.npmjs.com/package/vuetable-dnd) (optional addon) |
| --- | --- | --- |
| **Purpose** | The table: columns, data, sorting, selection, pagination, details, styling | Lets users drag rows and columns in a `vuetable-next` table |
| **Install it when** | You need a table | You also need dragging |
| **Works alone?** | Yes | No, it needs `vuetable-next` |
| **Extra library** | None to add for Vue 2.7 or Vue 3 | SortableJS |

This package contains no drag-and-drop code and does not install SortableJS.

## Why Vuetable Next?

**It is more than a Vue 3 port.** Running on both Vue 2 and Vue 3 is the starting
point. The package also keeps gaining features and fixes for all supported Vue versions:

| Version | Date | Highlights |
| --- | --- | --- |
| 1.6.0 | 2026-12-25 | Optional column filters for local, API and `data-manager` rows, using your own controls |
| 1.5.2 | 2026-12-24 | **Fixes:** open detail rows keep their state when records are reordered on Vue 2, pagination accepts page numbers sent as strings, `URLSearchParams` keep repeated keys |
| 1.5.0 | 2026-12-21 | Keyboard sorting, ARIA states and custom labels, sort-icon slots, conditional cell classes |
| 1.4.0 | 2026-12-17 | Automatic sorting of local arrays, accordion detail rows |
| 1.3.0 | 2026-12-11 | Merged body cells, custom pagination buttons, three-state sorting, header attributes, the separate drag-and-drop addon |
| 1.2.0 | 2026-12-03 | Unstyled mode, Tailwind preset, table-only imports, Axios loaded only when needed |
| 1.1.1 | 2026-12-02 | **Fixes:** older API responses cannot replace newer rows, custom-field state follows its record |
| 1.1.0 | 2026-12-02 | Pinned columns, columns declared in templates, grouped headers, extra header and footer rows |

Optional table features must be turned on, so existing tables do not have to adopt
them. Keyboard sorting and the accessibility support in built-in controls are on by default.
The [full changelog](https://github.com/Artles777/vuetable-next/blob/main/CHANGELOG.md)
covers every entry. Its 1.1.1 section links the related `vuetable-2` reports,
including those that needed no code change.

## Compatibility

| Your app | Supported versions | Tested with | Composition API plugin |
| --- | --- | --- | --- |
| Vue 2.6 | 2.6.14 or newer | 2.6.14 | Install `@vue/composition-api` `^1.7.2` |
| Vue 2.7 | All 2.7 releases | 2.7.16 | Not needed |
| Vue 3 | 3.5.3 or newer 3.x | 3.5.46 | Not needed |

Earlier Vue 3 releases (3.0 to 3.5.2) are outside the declared peer range.

Compatibility checks install the packed package in separate Vue 2.6, Vue 2.7 and
Vue 3 apps, with an additional webpack 4 check for Vue 2.6. They do not cover every
third-party extension, so test your own integrations.

## Quick start

### Install

```sh
npm install vuetable-next@latest
```

For Vue 2.6 only, also install the Composition API plugin:

```sh
npm install @vue/composition-api
```

The examples below use local rows, so they need no backend. The default class
names target **Semantic UI**: load your Semantic UI theme for the full look, or see
[Styling](#styling) to use your own CSS or Tailwind.

### Vue 3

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

To register the table and its companion components globally, import `Vuetable` in
your entry point and use `createApp(App).use(Vuetable).mount("#app")`.

### Vue 2.6

Register the Composition API plugin **before** mounting the app.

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

Use the same `App.vue` as Vue 2.6. Do **not** install or register
`@vue/composition-api`, because Vue 2.7 has the API built in.

**`main.js`**

```js
import Vue from "vue";
import App from "./App.vue";
import "vuetable-next/style.css";

new Vue({ render: createElement => createElement(App) }).$mount("#app");
```

For global registration on Vue 2.6 or 2.7, call `Vue.use(Vuetable)` before
creating the root instance.

## Migrating an existing table

Moving from `vuetable-2`:

1. Replace the `vuetable-2` dependency with `vuetable-next`.
2. Import from `vuetable-next`, and load `vuetable-next/style.css` once.
3. Replace private `vuetable-2/src/...` imports with named exports, for example
   `import { VuetablePagination, VuetableFieldMixin } from "vuetable-next"`.
4. Add the setup for your Vue version from the [quick start](#quick-start).
5. Test your app's own fields, events and extensions.

**What stays the same:** normal field definitions, the default theme, events,
instance methods, pagination wiring and the existing mixins.

**What may need work:** if the whole app moves to Vue 3, your own components,
slots and render functions still need Vue's migration changes. Third-party
extensions and private source imports are not guaranteed to work unchanged.

Read the [migration guide](https://github.com/Artles777/vuetable-next/blob/main/docs/migration.md)
for the public exports and Vue-specific details.

## Table features

| You want to… | Use | Guide |
| --- | --- | --- |
| Select rows | `"__checkbox"` in `fields`, or `<VuetableCheckbox>` | [Selection](https://github.com/Artles777/vuetable-next/blob/main/docs/table-basics.md#selection-and-record-identity) |
| Sort a local array | `local-sort`, plus `sort-reset` for an unsorted step | [Sorting](https://github.com/Artles777/vuetable-next/blob/main/docs/table-basics.md#sorting) |
| Filter columns with your own controls | `filter` on a field or `<VuetableColumn>`, plus `column-filters` | [Column filters](https://github.com/Artles777/vuetable-next/blob/main/docs/filtering.md) · [live demo](https://artles777.github.io/vuetable-next/demos/filtering) |
| Change sort icons or style cells by value | `sort-icon` slots, `cellClass` | [Sort icons](https://github.com/Artles777/vuetable-next/blob/main/docs/table-basics.md#sort-icon-slots) · [cell classes](https://github.com/Artles777/vuetable-next/blob/main/docs/table-basics.md#cell-classes-and-formatter-context) |
| Expand rows, one at a time if needed | `detail-row-component`, `detail-row-mode="accordion"` | [Detail rows](https://github.com/Artles777/vuetable-next/blob/main/docs/table-basics.md#detail-rows-and-custom-cells) |
| Add pagination or custom page buttons | `VuetablePagination` and its slots | [Pagination](https://github.com/Artles777/vuetable-next/blob/main/docs/table-basics.md#pagination) |
| Define columns in the template | `<VuetableColumn>` | [Declarative columns](https://github.com/Artles777/vuetable-next/blob/main/docs/declarative-columns.md) |
| Pin columns to the left or right | `fixed: "left"` or `fixed: "right"` | [Fixed columns](https://github.com/Artles777/vuetable-next/blob/main/docs/fixed-columns.md) |
| Group headers, add subheaders or totals | `group-by`, header and footer slots | [Table layout](https://github.com/Artles777/vuetable-next/blob/main/docs/table-layout.md) |
| Merge body cells | `cell-span` | [Cell merging](https://github.com/Artles777/vuetable-next/blob/main/docs/cell-spans.md) |
| Keep the header visible while scrolling | `table-height` | [Scrolling and layout](https://github.com/Artles777/vuetable-next/blob/main/docs/table-basics.md#scrolling-and-layout) |
| Support keyboards and screen readers | Built-in controls, `aria-labels` | [Accessibility](https://github.com/Artles777/vuetable-next/blob/main/docs/accessibility.md) |
| Build your own fields or pagination | Mixins or composables, on every supported Vue version | [Mixins and composables](https://github.com/Artles777/vuetable-next/blob/main/docs/mixins-and-composables.md) |

### Declarative columns

Keep column settings next to their templates instead of in a `fields` array:

```vue
<Vuetable :data="rows" :api-mode="false">
  <VuetableCheckbox width="48px" />
  <VuetableColumn field="name" label="Customer" sortable width="180px">
    <template #default="{ row }"><strong>{{ row.name }}</strong></template>
  </VuetableColumn>
</Vuetable>
```

Import these with `import Vuetable, { VuetableColumn, VuetableCheckbox } from "vuetable-next"`.
The [guide](https://github.com/Artles777/vuetable-next/blob/main/docs/declarative-columns.md) covers header templates, header
attributes and mixing declarations with `fields`.

### Grouped headers and extra rows

Set `group-by="headerName"` for object fields, or `group-by="group"` for declared
columns. The `beforeHeader`, `afterHeader`, `beforeFooter` and `afterFooter` slots add
subheaders and totals without replacing the sortable header.

To merge body cells, return a span from `cellSpan` and pass it as `:cell-span="cellSpan"`:

```js
const cellSpan = ({ rowIndex, columnIndex }) =>
  rowIndex === 0 && columnIndex === 0 ? { rowspan: 2, colspan: 2 } : null;
```

### Fixed columns

```js
const fields = [
  { name: "customer", title: "Customer", fixed: "left", width: "180px" },
  { name: "campaign", title: "Campaign", width: "320px" },
  { name: "revenue", title: "Revenue", fixed: "right", width: "130px" }
];
```

Pinned columns move to their edge by default. Use `fixedOrder` to rank them, or
`fixed-mode="in-place"` to keep their original positions.

### Custom fields, selection and pagination

#### Selection and identity

Give every row a stable, unique ID. `track-by` uses `id` by default, and selection,
detail rows and stateful cells follow that ID when rows move. With `"__checkbox"` in
`fields`, listen for changes:

```vue
<Vuetable
  :fields="['__checkbox', 'name']"
  :data="rows"
  :api-mode="false"
  @vuetable:checkbox-toggled="onSelection"
/>
```

`onSelection` receives `(checked, fieldName, rowData)`.

#### Pagination wiring

Pagination is a separate component that you connect to the table. In Vue 3:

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

#### Extend existing components

Existing mixins still work. Each has a composable equivalent for `setup()`:

| Mixin | Composable |
| --- | --- |
| `VuetableFieldMixin` | `useVuetableField` |
| `VuetableFieldCheckboxMixin` | `useVuetableFieldCheckbox` |
| `VuetablePaginationMixin` | `useVuetablePagination` |
| `VuetablePaginationInfoMixin` | `useVuetablePaginationInfo` |

## Data and HTTP

**Local rows:** set `:api-mode="false"` and pass `:data="rows"`. With local arrays,
clicking a sortable header alone does not reorder the array: add `local-sort` to
let the table sort a copy of `data` (the original array is never mutated), or own
sorting and pagination in the application through `data-manager`.

**Rows from an API:** API mode is the default, so supply an endpoint:

```vue
<Vuetable api-url="/api/articles" :fields="fields" />
<Vuetable api-url="/api/articles/search" http-method="post" :fields="fields" />
```

By default, the table reads rows from `data` and pagination from `links.pagination`
in the response body. Sorting is sent to your server, which applies it.

### Axios usage

You do not need to import Axios. It is installed as a dependency and loaded on
the first API request. Local tables and tables with a custom `http-fetch` do
not load the default transport. Whether Axios becomes a separate download
[depends on your bundler](https://github.com/Artles777/vuetable-next/blob/main/docs/bundle-size.md#when-axios-loads).

See [data and requests](https://github.com/Artles777/vuetable-next/blob/main/docs/data-and-requests.md)
for response examples, custom transports, page numbering and overlapping requests.

## Styling

| Mode | Setup | Who controls the look? |
| --- | --- | --- |
| Default | Semantic UI CSS and `vuetable-next/style.css` | Your Semantic UI theme |
| Your own CSS | `unstyled`, with optional `vuetable-next/structure.css` | Your app |
| Tailwind | `unstyled` and the `tailwind.table` preset | Your Tailwind setup |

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

- On Vue 2.6 or 2.7, import from `vuetable-next/vue2/table` instead.
- The preset supplies class names, **not generated CSS**. Your Tailwind build must
  [scan the preset](https://github.com/Artles777/vuetable-next/blob/main/docs/theming.md#tailwind-css).
- Scrolling, fixed headers and pinned columns need `structure.css` or `style.css`.

More in the [theming guide](https://github.com/Artles777/vuetable-next/blob/main/docs/theming.md),
including [use inside Vuetify](https://github.com/Artles777/vuetable-next/blob/main/docs/theming.md#default-theme-and-vuetify).

## Optional drag-and-drop

To let users reorder rows or columns, add the separate
[`vuetable-dnd`](https://www.npmjs.com/package/vuetable-dnd) package and SortableJS:

```sh
npm install vuetable-dnd sortablejs
```

It offers a ready-made `VuetableDraggable` table, or `useRowDrag` and
`useColumnDrag` for a table you already have. On its own, the core `__handle` field
only shows an icon. If you only need to save or set the column order without
dragging, the core `columnOrder` prop is enough.

Dragging columns in a table that shows a filter row needs `vuetable-dnd` 1.0.2 or
newer. See [filters and drag-and-drop](https://github.com/Artles777/vuetable-next/blob/main/docs/filtering.md#drag-and-drop).

[Addon on npm](https://www.npmjs.com/package/vuetable-dnd) ·
[Addon on GitHub](https://github.com/Artles777/vuetable-dnd) ·
[Drag-and-drop guide](https://github.com/Artles777/vuetable-next/blob/main/docs/drag-and-drop.md) ·
[Live demo](https://artles777.github.io/vuetable-next/demos/drag-and-drop)

## TypeScript

Types are included, so no `@types` package is needed:

```ts
import type { VuetableField, VuetableInstance, VuetableProps } from "vuetable-next";

interface Campaign {
  id: number;
  name: string;
}

const fields: VuetableField<Campaign>[] = [{ name: "name", title: "Campaign" }];
const tableProps: VuetableProps<Campaign, Campaign[]> = {
  fields,
  apiMode: false,
  data: [{ id: 1, name: "Campaign" }]
};
```

The root import suits most apps. If your bundler needs an explicit target, use
**one** of `vuetable-next/vue2` or `vuetable-next/vue3`. The root and `/vue2` types
are portable, while `/vue3` exposes Vue 3's native component and ref types.
Some legacy extension points still use `any`, and types do not validate API responses.

See the [TypeScript recipes](https://github.com/Artles777/vuetable-next/blob/main/docs/typescript.md),
[ref typing](https://github.com/Artles777/vuetable-next/blob/main/docs/mixins-and-composables.md#typescript-ref-interop)
and [render functions without SFCs](https://github.com/Artles777/vuetable-next/blob/main/docs/migration.md#typescript-render-functions-without-sfcs).

## Demos

Try the [live demos](https://artles777.github.io/vuetable-next/demos/) in your
browser, with examples for Vue 2.6, Vue 2.7 and Vue 3.

![Row selection in the Vue 3 documentation example](https://raw.githubusercontent.com/Artles777/vuetable-next/main/docs/images/vue3-table.jpg)

The page design in the screenshot belongs to the documentation site, not the library.

To run the demos from a repository checkout, use Node.js 22 (22.12 or newer):

```sh
npm install --legacy-peer-deps --package-lock=false
npm run demo
```

Open the printed URL once the three apps are verified. The
[demo guide](https://github.com/Artles777/vuetable-next/blob/main/demo/README.md)
describes each playground.

## Development

Start with [CONTRIBUTING](https://github.com/Artles777/vuetable-next/blob/main/CONTRIBUTING.md),
which covers setup, checks and pull requests. Bug reports are most useful with a
small reproduction and your exact Vue version. The main checks are:

```sh
npm run test -- --run
npm run lint
npm run build
npm run check:package
```

The guides on GitHub follow the current source and may describe changes that are
not on npm yet. The [changelog](https://github.com/Artles777/vuetable-next/blob/main/CHANGELOG.md)
shows which version introduced each change.

## Limitations and security

- There is no UMD or CDN build. Use a bundler or another module environment.
- Vue 2 has a known low-severity [framework advisory](https://github.com/advisories/GHSA-5j4c-8p2g-v4jx).
  Supporting Vue 2 here does not make an end-of-life framework security-supported.
- Validate API responses and custom integrations in your application.

## License and credits

[MIT](https://github.com/Artles777/vuetable-next/blob/main/LICENSE) · Maintained by Artem Alesenko.
Based on [Vuetable-2](https://github.com/ratiw/vuetable-2), with thanks to its
original authors and contributors.
