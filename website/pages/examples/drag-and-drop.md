---
title: Drag-and-drop
description: Drag rows and columns with application-controlled ordering.
---

# Drag-and-drop

Drag rows and columns with application-controlled ordering.

## Example

The Wrapper, Composables and Declarative tabs demonstrate three integrations with separate row and column orders. Drag handles move rows or eligible columns. This embedded demo enables Sorted rows → manual on drop: an accepted row drop clears sorting and commits the manual order; cancellation preserves sorting. Turning this option off under Advanced restores the library default, which blocks row dragging while sorting is active. Clear sorting removes that restriction. Advanced also exposes loading, controlled updates, fixed headers and group/fixed constraints.

<ExamplePlayground example="drag-and-drop" />

## Example code

The Vue 3 wrapper binds local rows through `v-model:rows`; the Vue 2 equivalent uses `:rows.sync`. Stable `track-by` keys preserve record identity across moves. The optional DnD entry requires the SortableJS peer dependency; neither is needed for an ordinary table. The wrapper does not replace API-mode data loading. Fixed edges, column groups and merged cells restrict eligible moves.

```vue
<script setup lang="ts">
import { ref } from "vue";
import { VuetableDraggable } from "vuetable-dnd";
import "vuetable-next/style.css";

const rows = ref([
  { id: 1, name: "Campaign A", clicks: 50, leads: 4 },
  { id: 2, name: "Campaign B", clicks: 90, leads: 7 }
]);
const fields = ref([
  "__handle",
  { name: "name", title: "Campaign" },
  { name: "clicks", title: "Clicks", group: "Traffic" },
  { name: "leads", title: "Leads", group: "Traffic" }
]);
</script>

<template>
  <VuetableDraggable
    v-model:rows="rows"
    :fields="fields"
    column-drag
    track-by="id"
  />
</template>
```

## API guide

[Wrapper, runtime setup and drag boundaries](../../../docs/drag-and-drop.md#wrapper-no-table-ref) · [Runtime setup](../../../docs/getting-started.md)

## Next step

The next example covers the optional Vue 3 component factory.

[Vue 3 factory →](/demos/factory) · [All examples](/demos/)
