# Declarative columns

[Documentation index](README.md) · [Package overview](../README.md)

## Contents

- [Runtime setup](#runtime-setup)
- [Minimal SFC (all three runtimes)](#minimal-sfc-all-three-runtimes)
- [Props and normalized fields](#props-and-normalized-fields)
- [Slots](#slots)
- [Both APIs and precedence](#both-apis-and-precedence)
- [Conditional columns and keyed loops](#conditional-columns-and-keyed-loops)
- [Render functions](#render-functions)
- [Migration boundaries](#migration-boundaries)

---

`VuetableColumn` is an opt-in declaration marker for Vuetable, not a component
mounted for every cell. Keep existing `fields` tables unchanged, or declare
columns in the table's default slot. Both APIs use the same table renderer.
This feature borrows Buefy-style templates; it does **not** implement the full
Buefy table API, all Buefy props, events, slots, or styling.

## Runtime setup

Use the root import on all three supported runtimes. `VuetableColumn` is a named
export; `Vuetable` remains the default export. This additive API is available
starting with `1.1.0`.
Install the package and its normal runtime peers as described in the
[main README](../README.md#install).

### Vue 2.6

Install `@vue/composition-api` in the application and register it **before
mounting**. There is no additional columns-specific plugin.

```sh
npm install @vue/composition-api
```

```js
// main.js
import Vue from "vue";
import VueCompositionAPI from "@vue/composition-api";
import App from "./App.vue";

Vue.use(VueCompositionAPI);
new Vue({ render: createElement => createElement(App) }).$mount("#app");
```

### Vue 2.7

Use the same Options API `App.vue` below. Composition API is built in: do not
import or install `@vue/composition-api` or manually import `vue-demi`.

```js
// main.js
import Vue from "vue";
import App from "./App.vue";

new Vue({ render: createElement => createElement(App) }).$mount("#app");
```

### Vue 3

The same Options API `App.vue` works here too, or use the
[script-setup source example](../demo/vue3/index.vue). No Composition API plugin
or manual `vue-demi` import is needed.

```js
// main.js
import { createApp } from "vue";
import App from "./App.vue";

createApp(App).mount("#app");
```

## Minimal SFC (all three runtimes)

```vue
<!-- App.vue -->
<template>
  <Vuetable :data="rows" :api-mode="false" track-by="id">
    <VuetableColumn field="name" label="Customer" sortable width="180px">
      <template #header="{ column, index }">
        <span>{{ index + 1 }}. {{ column.title }}</span>
      </template>
      <template #default="{ row, index, column }">
        <strong :title="column.title">{{ row.name }} (#{{ index + 1 }})</strong>
      </template>
    </VuetableColumn>
    <VuetableColumn field="amount" label="Amount" sortable sort-field="amount">
      <template #default="{ row }">${{ row.amount.toFixed(2) }}</template>
    </VuetableColumn>
  </Vuetable>
</template>

<script>
import Vuetable, { VuetableColumn } from "vuetable-next";
import "vuetable-next/style.css";

export default {
  components: { Vuetable, VuetableColumn },
  data () {
    return {
      rows: [
        { id: 1, name: "Alex Morgan", amount: 125 },
        { id: 2, name: "Sam Rivera", amount: 240 }
      ]
    };
  }
};
</script>
```

For global components, the existing default-export plugin also registers
`vuetable-column`: use `Vue.use(Vuetable)` in Vue 2 (after Composition API in
2.6), or `createApp(App).use(Vuetable).mount("#app")` in Vue 3. Then use
`<vuetable>` / `<vuetable-column>` without local component registration. Import
the stylesheet once either way. Explicit `/vue2` and `/vue3` entries expose the
marker too; normal applications need no entry alias or extra helper imports.

## Props and normalized fields

| Declaration prop | Meaning / fields API mapping |
| --- | --- |
| `field` | **Required string**; maps to normalized `column.name`, including supported dot paths. Use a unique field per declaration. |
| `label` | Header caption, mapped to `column.title`; without it, the existing field-name title fallback applies. |
| `sortable` | Enables sorting by `field`; Boolean, use `:sortable="false"` to disable. |
| `sort-field` | Sort key mapped to `column.sortField`; use for a different server sort field. |
| `width` | CSS width string such as `180px` or `20%`; mapped to `column.width`. |
| `fixed` | Optional `left` or `right`; pins the column with measured cumulative offsets. See [fixed columns](fixed-columns.md). |
| `fixed-order` | Optional positive integer: position on its fixed side, counted from the edge. Omit for activation order. |
| `group` | Optional string/number group value; use `group-by="group"` to render grouped headers. |
| `visible` | Boolean visibility, defaults to visible; use `:visible="false"` to hide. |
| `header-class` | Header classes, mapped to `column.titleClass`. |
| `cell-class` | Body-cell classes, mapped to `column.dataClass`. |
| `class` | Normal class binding applied to both header and body, combined with the respective classes above. |

Use Vue Boolean bindings, not strings such as `visible="false"`. In render
functions, use camelCase props such as `sortField`, `headerClass`, `cellClass`.
Sorting still uses Vuetable's existing sorting/event/data contract. A cell
template formats its output; it does not change the underlying sort value.

## Slots

| Slot on `VuetableColumn` | Scope |
| --- | --- |
| `default` | `{ row, index, column }`: row data, zero-based row index, normalized table field. |
| `header` | `{ column, index }`: normalized table field and zero-based column index. |

`column` is not the declaration's raw props: use `column.name` and
`column.title`, not `column.field` and `column.label`. A missing template uses
the existing renderer; a **present but empty** template renders empty content,
not the fallback. Header templates customize the built-in header's content;
sorting interactions and sort icons remain the table's responsibility.

## Both APIs and precedence

1. With **no `fields` prop**, declarations determine membership, order and
   metadata. Stable keys keep identity when declarations reorder.
2. An explicit `fields` array is authoritative, **including `[]`**. Matching
   declarations supply templates only: they cannot add columns, change order,
   override titles, widths, sort keys, classes or visibility from `fields`.
   Fixed-column display ordering is a separate table option: pinned columns
   move to their edge by default; `fixed-mode="in-place"` preserves
   the exact source order. Declarations cannot override the explicit fields'
   fixed sides.
3. Existing component fields and named cell slots retain precedence over
   declarative cell templates. Use their existing scope (`rowData`, `rowIndex`,
   `rowField`) rather than the new declaration scope. They also retain their
   existing header renderer: the matching declaration's `#header` template is
   ignored. Use a regular field with declaration templates when both its cell
   and header should be customized through `VuetableColumn`.
4. Custom `tableHeader` / `headerRows` retain their existing contract. The new
   per-column header slot is supported by the built-in row header, not a promise
   to inject templates into custom header implementations.

For example, `fields` owns Amount-first order and both captions here; the
Customer declaration only supplies its cell template:

```vue
<Vuetable
  :api-mode="false"
  :data="rows"
  :fields="[{ name: 'amount', title: 'Total' }, { name: 'name', title: 'Account' }]"
>
  <VuetableColumn field="name" label="Ignored caption">
    <template #default="{ row }"><strong>{{ row.name }}</strong></template>
  </VuetableColumn>
</Vuetable>
```

An existing table-level `<template #name="{ rowData }">...</template>` wins
over that declaration's default cell template. To return to declaration-owned
columns, omit `fields` rather than assigning `[]`.

## Conditional columns and keyed loops

Keep markers directly in the table's default slot, or in flattened arrays /
Vue 3 fragments. Do not hide them inside DOM wrappers or arbitrary components:
Vuetable does not execute another component's render function to find markers.
Filter the collection rather than combining `v-if` and `v-for` on one marker,
whose precedence differs between Vue 2 and Vue 3.

```vue
<Vuetable :api-mode="false" :data="rows">
  <VuetableColumn
    v-for="entry in enabledColumns"
    :key="entry.field"
    :field="entry.field"
    :label="entry.label"
    :visible="entry.visible"
  >
    <template #default="{ row, column }">{{ row[column.name] }}</template>
  </VuetableColumn>
  <VuetableColumn v-if="showNotes" key="notes" field="notes" label="Notes" />
</Vuetable>
```

Here `enabledColumns` is your app's filtered array of `{ field, label, visible }`
objects and `showNotes` is a Boolean. Reverse/reorder that array with stable
`field` keys to reorder columns. Update labels, row values or captured caption
variables reactively: both cell and header templates should use the latest
values. `visible` hides a declared column; `v-if` removes its declaration.
Existing imperative visibility changes persist until that declaration's
`visible` value changes. Duplicate fields use the first declaration and emit a
diagnostic unless `silent` suppresses it.

## Render functions

Import `Vuetable, { VuetableColumn }` from `vuetable-next`. In Vue 2 pass props
and scoped slots through VNode data:

```js
render (createElement) {
  return createElement(Vuetable, { props: { apiMode: false, data: this.rows } }, [
    createElement(VuetableColumn, {
      key: "name",
      props: { field: "name", label: "Customer", sortable: true },
      scopedSlots: {
        default: ({ row }) => createElement("strong", row.name),
        header: ({ column }) => createElement("span", column.title)
      }
    })
  ]);
}
```

In Vue 3 use slot functions as children (`h` comes from `vue`):

```js
render () {
  return h(Vuetable, { apiMode: false, data: this.rows }, {
    default: () => [h(VuetableColumn, { key: "name", field: "name", label: "Customer", sortable: true }, {
      default: ({ row }) => h("strong", row.name),
      header: ({ column }) => h("span", column.title)
    })]
  });
}
```

See the [shared render-function fixture](../test/consumers/browser.cjs) and
[interactive QA instructions](../demo/README.md#declarative-columns).

## Migration boundaries

- No changes are required for existing fields-only applications, custom field
  components, named slots, pagination, selection or detail rows.
- Opt in one table at a time. First add matching declarations as templates while
  keeping `fields`; remove `fields` only when declarations contain the intended
  metadata and order. The new marker is not a drop-in replacement for every
  Buefy table column or feature.
- No new dependency is required by this API. Vue 2.6's existing Composition API
  prerequisite still applies; Vue 2.7 and Vue 3 require no extra plugin.
- The showcase controls are manual QA aids. Syntax/server checks alone do not
  verify the new runtime; packed builds and three-runtime browser verification
  must run after implementation integration. Existing release history is not
  evidence that this unreleased feature has passed those checks.
