---
title: Your first table
description: A local-data table with field definitions and stable record keys.
---

# Your first table

A local-data table with field definitions and stable record keys.

## Example

The embedded table displays four customer records with Name and Email columns. The Vue selector runs the example in Vue 2.6, Vue 2.7 or Vue 3. This table has no sorting, selection or pagination controls.

<ExamplePlayground example="basic" />

## Example code

`fields` defines the columns, and `data` supplies the records. Setting `:api-mode="false"` disables API requests; `track-by="id"` identifies each record by its stable `id` rather than its array position.

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false" track-by="id" />
```

## API guide

[Fields, local rows and identity](../../../docs/table-basics.md#fields-and-rows) · [Runtime setup](../../../docs/getting-started.md)

## Next step

The next example covers sorting by column headings.

[Sorting →](/demos/sorting) · [All examples](/demos/)
