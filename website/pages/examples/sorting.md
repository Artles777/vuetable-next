---
title: Sorting
description: Column-heading sorting with two-state and three-state cycles over local data.
---

# Sorting

Column-heading sorting with two-state and three-state cycles over local data.

## Two-state sorting

Clicking Amount alternates between ascending and descending order. This two-state cycle is the default. Reset sorting clears the sort state and reloads the records in their original order through the demo’s local data manager.

<ExamplePlayground example="sorting" />

## Three-state sorting

With `sort-reset` enabled, successive clicks on Amount cycle through ascending, descending and unsorted states. A fourth click starts ascending order again. The local data manager returns the original row order when the sort state is empty. The two embedded tables have independent sort state and Vue selectors.

<ExamplePlayground example="sorting" sort-reset />

## Example code

`sortField` makes a heading sortable and identifies the field used by the sort state. It does not reorder local records by itself: an application-provided `dataManager` or equivalent sorting logic applies that state to the rows. The embedded demo supplies a `dataManager`; the minimal markup below does not include that implementation. In API mode, the server applies the requested sorting.

```js
const fields = [{ name: "name", title: "Customer", sortField: "name" }];
```

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false" sort-reset />
```

## API guide

[Sorting and application-owned data](../../../docs/table-basics.md#sorting) · [Runtime setup](../../../docs/getting-started.md)

## Next step

The next example covers checkbox selection and stable record keys.

[Row selection →](/demos/selection) · [All examples](/demos/)
