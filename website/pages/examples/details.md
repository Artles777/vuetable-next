---
title: Detail rows
description: Open record details as an accordion over automatically sorted local data.
---

# Detail rows

Open record details as an accordion over automatically sorted local data.

## Example

Click a row to open its details. In accordion mode, opening another record closes the previous one; Open every detail leaves only the last record open. Turn Accordion mode off to allow several open details. The table starts sorted by Amount (descending) through `local-sort`: click a heading to sort, Alt+click to add a second column and click a third time to reset. Rotate source rows replaces the input array — the current sort order is reapplied and the open record stays with its data. The source array itself is never reordered.

<ExamplePlayground example="details" />

## Example code

`detail-row-mode="accordion"` keeps at most one detail row open; the default `multiple` keeps the previous behavior. The open record is identified by its `track-by` value, not its displayed position.

```vue
<Vuetable
  ref="table"
  :fields="fields"
  :data="rows"
  :api-mode="false"
  track-by="id"
  :detail-row-component="OrderDetail"
  detail-row-mode="accordion"
  @vuetable:row-clicked="({ data }) => $refs.table.toggleDetailRow(data.id)"
/>
```

`local-sort` sorts a copy of a local `data` array by `sortField` values. It is off by default, inactive in API mode and ignored when `data-manager` is set.

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false" local-sort sort-reset />
```

## API guide

[Accordion detail rows](../../../docs/table-basics.md#accordion-detail-rows) · [Automatic local sorting](../../../docs/table-basics.md#automatic-local-sorting) · [Runtime setup](../../../docs/getting-started.md)

## Next step

The next example covers table styling and the optional Tailwind preset.

[Themes →](/demos/themes) · [All examples](/demos/)
