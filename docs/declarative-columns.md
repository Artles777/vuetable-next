# Declarative columns

[Documentation index](README.md) · [Package overview](../README.md)

## Contents

- [Runtime setup](#runtime-setup)
- [Minimal SFC (all three runtimes)](#minimal-sfc-all-three-runtimes)
- [Checkbox column](#checkbox-column)
- [Props and normalized fields](#props-and-normalized-fields)
- [Header attributes](#header-attributes)
- [Slots](#slots)
- [Both APIs and precedence](#both-apis-and-precedence)
- [Conditional columns and keyed loops](#conditional-columns-and-keyed-loops)
- [Render functions](#render-functions)
- [Migration boundaries](#migration-boundaries)

---

`VuetableColumn` is an opt-in declaration marker for Vuetable, not a component
mounted for every cell. Keep existing `fields` tables unchanged, or declare
columns in the table's default slot. Both APIs use the same table renderer.
Declarations configure columns and their cell and header templates through Vuetable's own API.

## Runtime setup

Use the root import on all three supported runtimes. `VuetableColumn` is a named
export; `Vuetable` remains the default export.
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
      <template #header="{ column, index, rows }">
        <span>{{ index + 1 }}. {{ column.title }} ({{ rows.length }})</span>
      </template>
      <template #default="{ row, index, column }">
        <strong :title="column.title">{{ row.name }} (#{{ index + 1 }})</strong>
      </template>
    </VuetableColumn>
    <VuetableColumn field="amount" label="Amount" sortable sort-field="amount">
      <template #header="{ column, rows }">
        <span>{{ column.title }} (${{ totalAmount(rows).toFixed(2) }})</span>
      </template>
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
  },
  methods: {
    totalAmount (displayedRows) {
      return displayedRows.reduce((total, row) => total + row.amount, 0);
    }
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

## Checkbox column

Use `VuetableCheckbox` inside the table to declare its built-in selection column.
It uses the same native checkboxes and selection state as `__checkbox`, including
the header checkbox that selects or deselects rows on the current page.

```vue
<script>
import Vuetable, { VuetableColumn, VuetableCheckbox } from "vuetable-next";

export default {
  components: { Vuetable, VuetableColumn, VuetableCheckbox },
  data: () => ({
    rows: [{ id: 1, name: "Alex Morgan" }, { id: 2, name: "Sam Rivera" }]
  })
};
</script>

<template>
  <Vuetable :data="rows" :api-mode="false" track-by="id">
    <VuetableCheckbox width="48px" />
    <VuetableColumn field="name" label="Name" />
  </Vuetable>
</template>
```

This example works in Vue 2.6, Vue 2.7 and Vue 3 with the runtime setup above.
In Vue 3, you can import the components in `<script setup>` instead. The table
plugin also registers `vuetable-checkbox`; lean table entries export the marker
for local registration without installing the plugin.

`VuetableCheckbox` is equivalent to `<VuetableColumn field="__checkbox" />`:
no `field` prop is needed. It accepts column layout options such as `width`,
`visible`, `fixed`, `fixed-order`, `group`, `header-attrs`, `header-class`,
`cell-class` and `class`. It does not declare a data field or a sortable column.
Use one selection column per table, rather than both forms at once.

Existing `fields: ["__checkbox", "name"]` and
`fields: ["vuetable-field-checkbox", "name"]` need no changes.
`VuetableFieldCheckbox` remains the cell renderer, not a declaration marker.
This shortcut does not add custom checkbox slots or a new selection model.
Selection still uses the table's `track-by` key and existing methods
`selectId(id)`, `unselectId(id)`, `isSelectedRow(id)` and
`clearSelectedValues()`, with the usual `vuetable:checkbox-toggled` and
`vuetable:checkbox-toggled-all` events when a checkbox changes.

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
| `filter` | Optional `{ options, param, predicate }` column filter; it adds no control by itself. See [column filters](filtering.md). |
| `visible` | Boolean visibility, defaults to visible; use `:visible="false"` to hide. |
| `header-class` | Header classes, mapped to `column.titleClass`. |
| `header-attrs` | Optional object of HTML attributes for the generated header cell, mapped to `column.headerAttrs`. |
| `cell-class` | Body-cell classes, mapped to canonical `column.cellClass` and the compatibility `column.dataClass` alias. |
| `class` | Normal class binding applied to both header and body, combined with the respective classes above. |

`cell-class` supports nested readonly Vue class arrays and callbacks receiving
`(value, row, rowIndex, field)`, using the raw value before formatting. The
normalized `cellClass` is canonical; `dataClass` remains a compatibility alias.
See [cell classes](table-basics.md#cell-classes-and-formatter-context) and
[accessibility](accessibility.md) for header-slot keyboard responsibilities.

Use Vue Boolean bindings, not strings such as `visible="false"`. In render
functions, use camelCase props such as `sortField`, `headerClass`, `cellClass`.
Sorting still uses Vuetable's existing sort state, events and data handling. A cell
template formats its output; it does not change the underlying sort value.

## Header attributes

Use `header-attrs` to put attributes on the generated column header `<th>`,
including when its content comes from the `header` slot:

```vue
<VuetableColumn
  field="name"
  label="Customer"
  sortable
  :header-attrs="{
    'data-testid': 'customer-header',
    'aria-label': 'Customer name',
    title: 'Sort customers by name',
    scope: 'col'
  }"
/>
```

Object fields use the same `headerAttrs` property:

```js
const fields = [{
  name: "name",
  title: "Customer",
  sortField: "name",
  headerAttrs: {
    "data-testid": "customer-header",
    "aria-label": "Customer name",
    title: "Sort customers by name",
    scope: "col"
  }
}];
```

Both forms work in Vue 2.6, Vue 2.7 and Vue 3, including `createVuetable()`.
Render functions use the camelCase `headerAttrs` prop. An explicit `fields`
array remains authoritative: matching declarations supply templates, not
replacement attributes.

### Supported values and boundaries

- Allowed names are `data-*`, `aria-*`, `title`, `scope`, `abbr`, `headers`,
  `role`, `tabindex`, `lang` and `dir`. Names are normalized to lowercase.
- Values can be strings, finite numbers or booleans. Numbers and booleans become
  strings, so `aria-hidden: false` produces `aria-hidden="false"` on every
  supported Vue version. A `null` or `undefined` value removes that attribute.
- Pass a plain object, optionally with a null prototype. Functions, arrays,
  non-primitive attribute values and unsupported names are ignored. This is an
  attribute map, not a callback or a Vue VNode-props object.
- Internal `data-vuetable*` markers, `id`, event handlers, HTML content,
  `class`, `style`, dimensions and cell spans cannot be overridden through this
  map. Use `header-class` / `titleClass`, `width`, column visibility and the
  [layout APIs](table-layout.md) for those settings. For header interactions,
  use the existing events or header slot rather than `onClick` in `headerAttrs`.

Replacing the object updates the attributes; `null` or `{}` clears them. Existing
keys are reactive too. Vue 2 requires `Vue.set` / `Vue.delete` for newly added or
deleted keys, or you can replace the object. These updates do not reset column
visibility, order or selection. No attributes are added when this option is
omitted.

Only generated leaf headers receive these attributes: not group headers,
the scrollbar gutter, body cells or footer cells. Attributes work in both
normal and fixed-header modes.

### Component headers

The built-in checkbox, sequence and handle headers support these attributes,
including native HTML `title` tooltips, without replacing their header content.
Custom header components must forward `$attrs` to their root `<th>` when using
`inheritAttrs: false`. Attributes matching a declared component prop need
explicit forwarding by that component.

In particular, the table already passes a `title` prop for header **content**.
For a custom component's HTML tooltip, read `rowField.headerAttrs.title` and bind
it to the native `<th title="…">`; do not replace the content prop. A slot inside
a standard header needs no forwarding: the table applies attributes to the
enclosing `<th>`.

TypeScript users can import
`import type { VuetableHeaderAttrs } from "vuetable-next"` for reusable maps.

## Slots

| Slot on `VuetableColumn` | Scope |
| --- | --- |
| `default` | `{ row, index, column }`: row data, zero-based row index, normalized table field. |
| `header` | `{ column, index, rows }`: normalized table field, zero-based column index and current displayed rows. |
| `filter` | Your control for a column with a `filter`; its scope is listed in [column filters](filtering.md#slots-layout-and-labels). |

`rows` is a readonly typed view of the current `tableData` array, not a runtime
freeze or copy. It is `[]` before data is loaded or when the table is empty.
With a `dataManager`, it contains the rows returned for display; in API mode,
it contains only the current page, not the full dataset or selected rows.
Use it for pure calculations such as the count and sum above. Do not mutate
the array or its records, or make requests during header rendering.
`index` remains the column index; the `default` slot scope is unchanged.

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
4. Custom `tableHeader` / `headerRows` keep their existing behavior. The new
   per-column header slot works with the built-in header row; it does not
   inject templates into custom header implementations.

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

- Declarative columns and header `rows` are opt-in. Existing `fields`, field
  components, slots, pagination, selection and detail rows keep working without
  migration for this feature; no new dependency is required.
- If you choose declarations, keep existing `fields` alongside them. Remove
  `fields` only when declarations cover the same configuration and column order.
