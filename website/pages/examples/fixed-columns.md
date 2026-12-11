---
title: Fixed columns
description: Keep columns pinned to either edge during horizontal scrolling.
---

# Fixed columns

Keep columns pinned to either edge during horizontal scrolling.

## Example

The embedded table pins ID and Customer on the left, and Revenue and Cost on the right. Controls change pinning, Customer visibility, source order and pin order. Other controls narrow the container, enable a fixed header or switch to `VuetableColumn` declarations. Custom header and totals cells use the same fixed-column styling helpers as the body.

<ExamplePlayground example="fixed-columns" />

## Example code

`fixed: 'left'` and `fixed: 'right'` assign columns to an edge. Explicit widths define the space occupied by each pinned area. Fixed positioning depends on the structural stylesheet, and the pinned areas need to fit within the viewport while leaving room for scrolling columns.

```js
const fields = [
  { name: 'id', title: 'ID', width: '80px', fixed: 'left' },
  { name: 'name', title: 'Customer', width: '180px', fixed: 'left' },
  { name: 'campaign', title: 'Campaign', width: '320px' },
  { name: 'clicks', title: 'Clicks', width: '180px' },
  { name: 'revenue', title: 'Revenue', width: '130px', fixed: 'right' },
  { name: 'actions', title: 'Actions', width: '100px', fixed: 'right' }
];
```

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false" />
```

## API guide

[Fixed sides, ordering and layout limits](../../../docs/fixed-columns.md#object-fields) · [Runtime setup](../../../docs/getting-started.md)

## Next step

The next example covers vertical and horizontal cell merging.

[Merged cells →](/demos/merged-cells) · [All examples](/demos/)
