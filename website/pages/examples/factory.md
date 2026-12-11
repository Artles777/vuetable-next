---
title: Vue 3 factory
description: Create a Vue 3 table component with a fixed event prefix and custom events.
---

# Vue 3 factory

Create a Vue 3 table component with a fixed event prefix and custom events.

## Example

The orders table records row clicks, selection, pagination and row actions in an event log using the `orders:` prefix. It also provides row details, reload and page-size controls. Run 5 parent updates compares the standard table with a factory-created table by counting additional `rowClass` calls when only listener bindings change; subsequent row clicks use the latest listener.

<ExamplePlayground example="factory" />

## Example code

Call `createVuetable()` once at module scope to fix the component’s event prefix and custom event list. The snippet uses `audit:`, while the embedded orders table uses `orders:`; listener names follow the prefix of their component. The data API is unchanged. Skipping row re-renders for listener-only updates is built into the standard table as well and does not require the factory. The factory is available only in Vue 3.

```ts
import { createVuetable } from "vuetable-next";

const AuditTable = createVuetable({
  eventPrefix: "audit:",
  events: ["custom-action"]
});
```

## API guide

[Factory events and automatic row-render optimization](../../../docs/migration.md#vue-3-automatic-row-render-optimization) · [Runtime setup](../../../docs/getting-started.md)

## Next step

The catalog links to the other examples; the migration guide covers factory events and Vue 3 row-render optimization in detail.

[All examples](/demos/)
