---
title: Declarative columns
description: Declare columns, header content and cell formatting in a Vue template.
---

# Declarative columns

Declare columns, header content and cell formatting in a Vue template.

## Example

The Customer and Amount columns use header and cell slots; Amount values are formatted as currency. Reorder columns reverses the column order, Show Amount column toggles that column, and Update caption + rows updates the Customer caption and row values. Header attributes adds or removes header tooltips and data/ARIA attributes without changing the table layout. Hover a header to see its tooltip.

<ExamplePlayground example="columns" />

Each header shows a count from `#header`'s `rows.length`: only the displayed
rows, not selected records or the full API dataset. The shared Vue 2 and Vue 3
source examples use the same small counter.

## Example code

`VuetableColumn` declares a column inside `Vuetable`; its default slot receives `row` for cell formatting. Import and register both components; Vue 3 imports in `script setup` are available in the template without separate registration. Declarations are an alternative to `fields`, not a required migration. `sortable` and `sort-field` enable heading interactions, while local row sorting remains application-owned.

```vue
    <VuetableColumn field="name" label="Customer" sortable width="180px">
      <template #header="{ column, index, rows }">
        <span>{{ index + 1 }}. {{ column.title }} ({{ rows.length }})</span>
      </template>
      <template #default="{ row, index, column }">
        <strong :title="column.title">{{ row.name }} (#{{ index + 1 }})</strong>
      </template>
    </VuetableColumn>
```

## API guide

[Declarations, visibility, slots and precedence](../../../docs/declarative-columns.md#minimal-sfc-all-three-runtimes) · [Header attributes](../../../docs/declarative-columns.md#header-attributes) · [Runtime setup](../../../docs/getting-started.md)

## Next step

The next example covers shared headings for related columns.

[Grouped headers →](/demos/groups) · [All examples](/demos/)
