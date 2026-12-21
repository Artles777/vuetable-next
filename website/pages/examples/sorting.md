---
title: Sorting
description: Column-heading sorting with two-state and three-state cycles over local data.
---

# Sorting

Column-heading sorting with two-state and three-state cycles over local data.

## Two-state sorting

Clicking Amount alternates between ascending and descending order. This two-state cycle is the default. Reset sorting clears the sort state; `local-sort` then shows the records in their original order.

<ExamplePlayground example="sorting" />

## Three-state sorting

With `sort-reset` enabled, successive clicks on Amount cycle through ascending, descending and unsorted states. A fourth click starts ascending order again. With an empty sort state, `local-sort` shows the supplied row order. The two embedded tables have independent sort state and Vue selectors.

<ExamplePlayground example="sorting" sort-reset />

## Example code

`sortField` makes a heading sortable and identifies the field used by the sort state. It does not reorder local records by itself. Add `local-sort` to let the table sort a copy of the `data` array (as in the embedded demo); the original array is never mutated. For custom comparators, filtering or client-side pages, supply a `dataManager` instead. In API mode, the server applies the requested sorting.

```js
const fields = [{ name: "name", title: "Customer", sortField: "name" }];
```

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false" local-sort sort-reset />
```

## Custom sort icons

The `sort-icon` scoped slot receives the current field, direction, active state
and multi-sort position. Use `sort-icon-{field}` when one column needs a
different icon.

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false">
  <template #sort-icon="{ direction, sorted, sortIndex }">
    <span aria-hidden="true" class="my-sort-icon">{{ sorted ? direction : 'none' }} {{ sortIndex === false ? '' : sortIndex + 1 }}</span>
  </template>
</Vuetable>
```

## Keyboard, classes and typed formatters

Tab to a built-in sort button and press Enter or Space. Only the primary sorted
header exposes `aria-sort`; other priorities are available through `sortIndex`
(legacy `index` remains unchanged). Interactive controls inside custom header
slots keep their own actions and must not also sort the table.

Use canonical `cellClass`; `dataClass` remains a compatibility alias. Strings,
boolean maps, nested readonly arrays and `false` / `null` / `undefined` values
are supported. An explicit `cellClass` wins over `dataClass`.
`VuetableField<Row, Value>` and `VuetableFormatter<Row, Value>` type the raw value,
not the displayed formatter output.

[Accessible controls and localized ariaLabels](../../../docs/accessibility.md) ·
[Typed formatters](../../../docs/typescript.md#type-formatters)

## API guide

[Sorting and application-owned data](../../../docs/table-basics.md#sorting) · [Automatic local sorting](../../../docs/table-basics.md#automatic-local-sorting) · [Runtime setup](../../../docs/getting-started.md)

## Next step

The next example covers checkbox selection and stable record keys.

[Row selection →](/demos/selection) · [All examples](/demos/)
