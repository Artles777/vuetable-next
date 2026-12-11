# Grouped headers and extra table rows

[Documentation index](README.md) · [Package overview](../README.md)

## Contents

- [Add a subheader and footer rows](#add-a-subheader-and-footer-rows)
- [Merge totals cells without binding the label to a column](#merge-totals-cells-without-binding-the-label-to-a-column)
- [Group columns without manual spans](#group-columns-without-manual-spans)
- [Customize the group row](#customize-the-group-row)
- [Separators without positional selectors](#separators-without-positional-selectors)

---

Keep the standard sortable header and insert your own subheader or totals rows.
You do not need to replace the entire header or calculate group spans from CSS
positions. The same API works on Vue 2.6, Vue 2.7 and Vue 3.

## Add a subheader and footer rows

```vue
<Vuetable :fields="fields" :api-mode="false" :data="rows">
  <template #beforeHeader="{ columnCount, isFixedHeader, scrollVisible }">
    <tr>
      <th :colspan="columnCount">Monthly report</th>
      <VuetableColGutter v-if="isFixedHeader && scrollVisible" aria-hidden="true" />
    </tr>
  </template>

  <template #afterHeader="{ visibleFields, isFixedHeader, scrollVisible }">
    <tr>
      <th v-for="field in visibleFields" :key="field.name">
        {{ field.description }}
      </th>
      <VuetableColGutter v-if="isFixedHeader && scrollVisible" aria-hidden="true" />
    </tr>
  </template>

  <template #beforeFooter="{ columnCount }">
    <tr><td :colspan="columnCount">Totals for the current page</td></tr>
  </template>
  <template #tableFooter="{ visibleFields }">
    <tr>
      <td v-for="field in visibleFields" :key="field.name">
        {{ totals[field.name] }}
      </td>
    </tr>
  </template>
  <template #afterFooter="{ columnCount }">
    <tr><td :colspan="columnCount">Amounts exclude tax.</td></tr>
  </template>
</Vuetable>
```

Import `VuetableColGutter` from `vuetable-next` and register it alongside
`Vuetable` in Options API components. In Vue 3 `<script setup>`, the import alone
is sufficient. This existing companion component uses the table's measured
gutter width and removes cell padding and borders; an ordinary padded `<th>`
can make the header wider than its body.

Slots return zero or more `<tr>` elements. Do not return a `<thead>`, `<tfoot>`,
`<div>` or other wrapper. Custom rows own their cells and any scrollbar gutter;
the library does not rewrite slot markup. Avoid a full-width row when
`columnCount` is zero. Totals and filtering remain application logic.

### Slot order and scope

| Location | Order |
| --- | --- |
| Active header | `beforeHeader`, `tableHeader` or its standard fallback, `afterHeader` |
| Standard header fallback | Group row, then the existing `headerRows` components |
| Footer | `beforeFooter`, `tableFooter`, `afterFooter` |

The legacy `tableHeader` replacement remains authoritative. Its existing empty
slot fallback behavior is preserved. Extra rows surround that replacement too.
With a fixed header, header rows appear only in the separate header table;
footer rows remain in the scrolling body table.

Layout slots expose:

| Property | Meaning |
| --- | --- |
| `fields` | All normalized fields, including hidden fields, as in the existing API |
| `visibleFields` | Visible fields in their current display order |
| `groups` | Contiguous visible groups; empty when grouping is disabled |
| `columnCount` | Visible data column count, excluding scrollbar gutter |
| `isFixedHeader` | Whether the header is in a separate table |
| `scrollVisible` | Whether the table currently needs a scrollbar gutter |
| `scrollBarWidth` | Gutter width as a CSS length |

## Merge totals cells without binding the label to a column

`colspan` merges adjacent columns; `rowspan` merges adjacent rows. They are HTML
cell attributes, not CSS classes. Custom header/footer slots can already render
these attributes. Setting them on a child inside a cell does not merge the cell
itself, and covered cells must not also be rendered.

A footer with one cell per field follows column order, including a label
attached to that field. To keep `Total` at the leading edge instead, render it as
a separate spanning cell. For example, when the first two visible columns are
the pinned row handle and checkbox, let the label cover those two service columns:

```vue
<template #tableFooter="{ visibleFields, getCellProps, getSpanProps }">
  <tr v-if="visibleFields.length" class="totals-row">
    <td v-bind="getSpanProps(visibleFields.slice(0, 2), 'footer')"
        :colspan="Math.min(2, visibleFields.length)">
      Total
    </td>
    <td v-for="field in visibleFields.slice(2)"
        :key="field.name"
        v-bind="getCellProps(field, 'footer')">
      {{ totals[field.name] == null ? '—' : totals[field.name] }}
    </td>
  </tr>
</template>
```

Here `totals` is application-owned data keyed by field name. The label is no
longer attached to `Campaign`, so reordering business columns moves their totals
but not the label. Choose the leading span to match your own visible layout;
do not include numeric columns whose totals must remain individually visible.
`getSpanProps` supplies matching group/fixed styling, not an automatic merge
planner. Spans crossing fixed-side boundaries remain unpinned; see
[fixed-column span rules](fixed-columns.md#styling-and-limits).

For example, `totals = { clicks: 828, leads: 108, revenue: 4500 }` leaves a dash
under Campaign and the matching sum under each numeric column. The DnD
playground uses this arrangement with all three integration APIs:

```text
Move | Select | Campaign | Clicks | Leads | Revenue
    Total    |    —     |  828   |  108  |  4500
```

Moving Campaign changes where its dash appears, not where the `Total` label
appears. Numeric totals still follow their own columns; freezing every footer
cell by screen position could put a Clicks sum under Revenue after a reorder.
No DnD prop or changed import is needed: the footer slot owns its layout.

Give every footer cell, including sticky service cells, the same background in
your application stylesheet. For an unstyled table, for example:

```css
.totals-row > td {
  background: #f4f8f5;
  font-weight: 700;
}
```

The normal data-cell renderer supports `cellSpan(context)` and automatically
omits covered cells; see [body cell merging](cell-spans.md) for examples and
the restrictions around fixed columns, group boundaries and detail rows. A slot inside a
normal cell cannot provide that behaviour by itself. Grouped headers and custom
footer spans use native HTML attributes, while body merging uses this callback.

Column dragging still works from the standard header and body. A merged footer
row is deliberately not a column-drop destination because a spanning cell has
no unambiguous single-column target.

## Group columns without manual spans

Grouping is opt-in. Use `group-by` to select a metadata property defined directly on each field:

```js
const fields = [
  { name: 'campaign', title: 'Campaign' },
  { name: 'clicks', title: 'Clicks', headerName: 'Traffic' },
  { name: 'leads', title: 'Leads', headerName: 'Traffic' },
  { name: 'revenue', title: 'Revenue', headerName: 'Finance' }
];
```

```vue
<Vuetable group-by="headerName" :fields="fields" :data="rows" :api-mode="false" />
```

For declarative columns, use `group`:

```vue
<Vuetable group-by="group" :data="rows" :api-mode="false">
  <VuetableColumn field="campaign" label="Campaign" />
  <VuetableColumn field="clicks" label="Clicks" group="Traffic" sortable />
  <VuetableColumn field="leads" label="Leads" group="Traffic" sortable />
  <VuetableColumn field="revenue" label="Revenue" group="Finance" />
</Vuetable>
```

Import/register `VuetableColumn` as described in [Declarative columns](declarative-columns.md).
If `fields` is explicitly supplied, it owns membership, order and group metadata;
matching declarations only provide templates. `fields=[]` means no columns.

Hiding or removing a column recalculates spans automatically. Grouping uses
**adjacent visible runs**, not a dictionary of labels. `A, A, B, A` creates spans
`2, 1, 1`, not one invalid span over all three `A` columns. Hiding `B` joins the
remaining adjacent `A` columns. Column reordering recomputes these boundaries.

Group labels accept strings and finite numbers. Numeric `1` and string `"1"`
are different groups. Missing, empty or unsupported values form blank groups,
so ungrouped columns still occupy the right number of header cells. Labels are
rendered as text, not HTML. No visible columns means no generated group row.

## Customize the group row

```vue
<template #tableHeaderGroups="{ groups, isFixedHeader, scrollVisible }">
  <tr>
    <th v-for="group in groups" :key="group.key"
        scope="colgroup" :colspan="group.colspan">
      {{ group.value === null ? '' : group.value }}
      <small>{{ group.colspan }} columns</small>
    </th>
    <VuetableColGutter v-if="isFixedHeader && scrollVisible" aria-hidden="true" />
  </tr>
</template>
```

This slot replaces only the automatic group row. A supplied empty template
suppresses that row; an absent slot uses the default. It is evaluated only with
grouping enabled and when the standard header fallback is active.

Each group has `key`, `value`, `fields`, `colspan`, `startIndex`, `endIndex`.
Indices are zero-based, inclusive positions in `visibleFields`; `fields` retains
the normalized field references. `key` identifies the current run, not a
persistent business entity. Do not use it as stored application identity.

## Separators without positional selectors

With grouping enabled, generated column, header and body cells expose:

- `vuetable-group-start`: first visible column of a run.
- `vuetable-group-end`: last visible column of a run.
- `vuetable-header-groups`: the generated group header row.

A single-column run has both boundary classes. These are semantic hooks, not a
theme: the library does not add colors or borders.

```css
.report-table .vuetable-group-end {
  border-right: 1px solid #d5dbe3;
}
```

Put `class="report-table"` on the table component. In a Vue 3 scoped stylesheet,
cross the child-component boundary explicitly:

```vue
<style scoped>
.report-table :deep(.vuetable-group-start) {
  border-left: 2px solid #8296b0;
}
.report-table :deep(.vuetable-group-end) {
  border-right: 2px solid #8296b0;
}
.report-table :deep(.vuetable-header-groups th) {
  background: #edf3fa;
  text-align: center;
}
</style>
```

For Vue 2 scoped styles, use your compiler's supported deep syntax, such as
`.report-table ::v-deep .vuetable-group-end`. An unscoped stylesheet avoids
compiler-specific deep syntax altogether. The demo uses unscoped, locally
namespaced CSS so the same example works in all three runtime applications.

Do not derive selectors from the displayed group label: it may contain spaces,
punctuation or translated text. Use boundary classes for separators. For custom
group colors or controls, use `tableHeaderGroups` and bind your own class from
`group.value`; keep that application-specific mapping under your control.

```vue
<template #tableHeaderGroups="{ groups }">
  <tr>
    <th v-for="group in groups" :key="group.key"
        :colspan="group.colspan" scope="colgroup"
        :class="{ 'finance-group': group.value === 'Finance' }">
      {{ group.value }}
    </th>
  </tr>
</template>
```

This abbreviated example assumes a nonfixed header. In fixed mode, include the
header gutter shown in the previous example. A full-width custom footer uses
`columnCount`, not `fields.length`, so hidden columns do not leave empty space.

If a custom component owns its `<th>` or `<td>`, it must forward the supplied
class to that cell. Existing `headerRows`, named cell slots, field components and
sort handlers remain supported. There is no nested-group tree or automatic
aggregation. For opt-in pinned columns, visual group
fragments and custom-row styling helpers, see [fixed columns](fixed-columns.md).
