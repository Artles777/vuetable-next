# Body cell spans

[Documentation index](README.md) · [Package overview](../README.md)

## Contents

- [Callback contract](#callback-contract)
- [Horizontal and rectangular merges](#horizontal-and-rectangular-merges)
- [Boundaries and styling](#boundaries-and-styling)
- [Integration state and limits](#integration-state-and-limits)

---

`cellSpan` merges body cells using native HTML `rowspan` and `colspan`. It is
available in Vue 2.6 (with the package's existing Composition API setup), Vue 2.7,
and Vue 3, on the full and lean tables. The Vue 3-only `createVuetable()` factory
also supports it; the factory itself is not available on Vue 2.
It supports string/object field definitions, named cell slots, and declarative
`VuetableColumn` cell slots. No separate plugin or dependency is required.

## Callback contract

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

The callback receives:

| Member | Meaning |
| --- | --- |
| `row` | The current displayed row object. |
| `rowIndex` | Zero-based row index in the current `tableData` page. |
| `field` | The normalized column definition, including its `name`. |
| `columnIndex` | Zero-based index among visible columns in effective display order. |
| `rows` | Readonly array snapshot of the current displayed rows. |
| `visibleFields` | Readonly array snapshot of the visible normalized columns in effective display order. |

These are displayed coordinates, not source-array indices, original field
indices, row IDs, or absolute pagination offsets. Column order includes
`columnOrder`/`setColumnOrder()` and fixed-column edge ordering. Hidden columns do
not consume coordinates. In API mode the callback sees only the loaded page; in
data-manager mode it sees the manager's displayed result. Vuetable does not
infer additional rows from an API total or independently sort for the callback.

Return `{ rowspan?: number, colspan?: number }`, `null`, or `undefined`.
Missing dimensions default to `1`; `{}`, `null`, and `undefined` leave a normal
cell. Both dimensions must be finite positive integers. Zero is **not** a
covered-cell marker: do not return zero for cells below/to the right of an anchor.
Zero, negative, fractional, `NaN`, infinite, or nonnumeric dimensions, and thrown
callback errors reject the entire request as `1 × 1`. Invalid requests and
overlaps use Vuetable's existing `silent`-controlled diagnostic channel
(`console.error` when `silent` is false). A valid extent exceeding a boundary is
clamped rather than rejected.

The table calculates spans once, row by row from left to right. After accepting an anchor, it
automatically omits all covered cells and never calls `cellSpan` for their
coordinates. The anchor retains its own content, formatting, slot scope, and
cell-event payload. Covered cells render no slot/content and emit no cell events.
When a later rectangle would intersect an earlier rectangle, the later request
becomes an ordinary cell; previously accepted coverage is never overwritten.

Keep the callback synchronous, deterministic, and free of mutations. Do not edit
the readonly array snapshots, row data, columns, or other reactive state while
planning. The arrays are shallow: row objects and normalized fields are the
existing objects, not immutable deep copies. A reactive dependency read by the
callback invalidates the plan when it changes.

## Horizontal and rectangular merges

A plain named cell slot still owns a normal Vuetable-rendered `td`, so its field
name can be matched directly (no service prefix):

```vue
<vuetable :fields="fields" :data="rows" :api-mode="false" :cell-span="bannerSpan">
  <template #campaign="{ rowData }">
    <strong>{{ rowData.campaign }}</strong>
  </template>
</vuetable>
```

```js
const bannerSpan = ({ row, field, columnIndex, visibleFields }) =>
  row.banner && field.name === "campaign" && columnIndex === 0
    ? { colspan: Math.max(1, visibleFields.length - 1) }
    : null;

const blockSpan = ({ rowIndex, columnIndex }) =>
  rowIndex === 0 && columnIndex === 0 ? { rowspan: 2, colspan: 2 } : null;
```

The same callback works with declarative columns and, on Vue 3, a factory-created
table:

```vue
<campaign-table :data="rows" :api-mode="false" :cell-span="blockSpan">
  <vuetable-column field="campaign" label="Campaign">
    <template #default="{ row }">{{ row.campaign }}</template>
  </vuetable-column>
  <vuetable-column field="clicks" label="Clicks" />
</campaign-table>
```

`CampaignTable` can be `createVuetable()`. Register it and `VuetableColumn` using
the normal component registration for your Vue runtime. Vue 2.6/2.7 use their
normal scoped-slot syntax/registration; Vue 3 can use the examples directly.
The span callback is identical across runtimes and requires no special slot API.

## Boundaries and styling

- Neither dimension crosses the displayed page's edge.
- Native HTML limits also apply: at most `1000` columns and `65534` rows per
  anchor. Clamping happens before coverage, so cells beyond these limits remain
  available for ordinary rendering or subsequent anchors.
- Horizontal spans stop at a change of fixed side (`left`, unpinned, `right`),
  a contiguous `groupBy` run boundary, or a component/service column. Equal group
  labels separated by another run are not one span region.
- Vertical spans stop after the row immediately preceding an open rendered
  detail row. Opening/closing details or changing the detail component replans
  spans. An ID in `visibleDetailRows` alone is not a barrier when details are not
  enabled/rendered.
- Component-owned cells, including checkbox/sequence/handle service columns and
  arbitrary component objects, remain singleton barriers. Their callback is not
  invoked. Arbitrary component `td` attribute forwarding is **not** supported.
- Normal cells, named-slot cells, and declarative-slot cells are supported because
  Vuetable owns their outer `td`. Put content inside those slots, not another `td`.
- Only merged anchors receive span attributes, and only for dimensions above `1`.
  With no callback there is no occupancy plan and no additional body attributes;
  callbacks returning only singletons also leave `bodySpansActive` false.
- Merged cells use `getSpanProps(coveredFields, "body")` for fixed-side positioning
  and classes. They retain the anchor's data class and span-boundary group classes;
  the anchor's single-column width is not applied to the merged `td`.
- Fixed-header measurement uses a complete body row of single-column cells when
  available, including anchors with `rowspan > 1`;
  otherwise it retains the existing declared-width/header fallbacks. It never
  treats a horizontally merged body's width as one column's width. Explicit
  column widths remain useful when every row is merged.

Changes to displayed data, callback dependencies/replacement, normalized field
visibility/order, group/fixed boundaries, and detail visibility invalidate the
central plan and the body render boundary. Use the existing field visibility and
order APIs or replace field definitions; declarative columns follow their normal
reactive declaration lifecycle. Removing the callback restores ordinary cells.

## Integration state and limits

The table instance and its injected `tableContext` expose a readonly computed
boolean `bodySpansActive`. It is true only while the current plan contains at least
one accepted merge, not merely because `cellSpan` was supplied. It reacts to
activation, removal, invalid results, and clamping back to singletons.

Row and column drag-and-drop are disabled while body spans are active. This flag
supports the optional DnD integration; calculating spans does not handle dragging.
An integration must also cancel an already-active drag if this flag becomes true.

Body callbacks do not merge header, footer, empty-result, blank-padding, or detail
cells. Existing grouped headers keep their own layout. Footer slots can author
native spans independently and use their existing scope's
`getSpanProps(fields, "footer")`; callers must omit their own covered footer
cells. The API does not guarantee automatic footer coverage, merges across detail
rows, virtualized spans across pages, or merges of arbitrary component-owned cells.

The three span types are exported from the root and lean runtime entrypoints
(`vuetable-next`, `vuetable-next/vue2`, `vuetable-next/vue3`,
`vuetable-next/vue2/table`, and `vuetable-next/vue3/table`).
`VuetableCellSpanContext<Row, Field>` and `VuetableCellSpanCallback<Row, Field>`
allow custom row and field types; the defaults are `Record<string, any>` and
`VuetableColumnDefinition`. Portable Vue 2 declarations expose the same API.
