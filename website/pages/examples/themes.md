---
title: Themes
description: Compare default styling, application CSS and the optional Tailwind preset.
---

# Themes

Compare default styling, application CSS and the optional Tailwind preset.

## Example

The demo presents default, raw and Tailwind tables. Raw table: unstyled toggles default styling on the raw table; Fixed headers and More rows change the layout and row count across the previews. Tailwind preview: dark mode controls only the Tailwind preview’s dark appearance. The documentation theme changes the surrounding embedded page, independently of that Tailwind control.

<ExamplePlayground example="themes" />

## Example code

The Vue 3 snippet imports the table-only entry and `structure.css`, then sets `unstyled` to omit the default visual styling while retaining structural layout rules. For Vue 2, the corresponding entry is `vuetable-next/vue2/table`. `unstyled` is not a CSS reset. Using the optional Tailwind preset also requires the application to generate its utility classes; that preset is not configured in the snippet below.

```vue
<script setup>
import Vuetable from "vuetable-next/vue3/table"
import "vuetable-next/structure.css"

const fields = ["name", "revenue"]
const rows = [{ id: 1, name: "Campaign", revenue: 120 }]
</script>

<template>
  <Vuetable unstyled :api-mode="false" :fields="fields" :data="rows" />
</template>
```

## API guide

[Unstyled instances and theme recipes](../../../docs/theming.md#unstyled-instances) · [Runtime setup](../../../docs/getting-started.md)

## Next step

The next example covers optional drag-and-drop for rows and columns.

[Drag-and-drop →](/demos/drag-and-drop) · [All examples](/demos/)
