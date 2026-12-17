---
title: Merged cells
description: Merge body cells vertically, horizontally or into rectangular blocks.
---

# Merged cells

Merge body cells vertically, horizontally or into rectangular blocks.

## Example

The embedded demo shows vertical merges of equal Region values, a horizontal report row and a two-by-two block with declarative columns. Hide Leads and Reorder columns change the visible layout; Reverse rows changes the displayed row order. Span areas are recalculated for that layout. Fixed header enables vertical scrolling, and Disable merges turns off body-cell merging. The vertical example also includes a custom merged footer.

<ExamplePlayground example="merged-cells" />

## Example code

The `cellSpan` callback below merges consecutive cells with equal `region` values. Its coordinates refer to displayed rows and visible fields, not record IDs or the original dataset. Return positive integer `rowspan` or `colspan` dimensions, or `null` for an ordinary cell. Covered cells are omitted automatically; zero dimensions are not placeholders. Merge areas remain within the displayed rows and visible columns and cannot cross fixed-column boundaries.

```ts
import type {
  VuetableCellSpan,
  VuetableCellSpanContext,
  VuetableCellSpanCallback
} from "vuetable-next";

interface Campaign {
  id: number;
  region: string;
  campaign: string;
  clicks: number;
}

const cellSpan: VuetableCellSpanCallback<Campaign> = context => {
  if (context.field.name === "region") {
    let end = context.rowIndex + 1;
    while (end < context.rows.length && context.rows[end].region === context.row.region) end++;
    return { rowspan: end - context.rowIndex };
  }
  return null;
};
```

```vue
<vuetable :fields="fields" :data="displayedRows" :api-mode="false" :cell-span="cellSpan" />
```

## API guide

[Cell-span callback, boundaries and limits](../../../docs/cell-spans.md#callback-contract) · [Runtime setup](../../../docs/getting-started.md)

## Next step

The next example opens record details as an accordion over automatically sorted local data.

[Detail rows →](/demos/details) · [All examples](/demos/)
