---
title: Row selection
description: Select individual rows or all rows on the current page with checkboxes.
---

# Row selection

Select individual rows or all rows on the current page with checkboxes.

## Example

Each row checkbox toggles one record; the header checkbox selects or clears all visible records. The selected-record count reflects these changes, and Clear selection clears the selection.

<ExamplePlayground example="selection" />

## Example code

The `__checkbox` field adds checkboxes. `track-by="id"` associates selection with record IDs rather than array positions. The snippet also declares `sortField`, but sorting is not required for selection.

The `vuetable:checkbox-toggled` event receives `checked`, `fieldName` and `rowData`. The `vuetable:checkbox-toggled-all` event receives only `checked`, without individual row data.

```js
const fields = [
  "__checkbox",
  { name: "name", title: "Customer", sortField: "name" },
  { name: "email", title: "Email", width: "240px" }
];
const rows = [{ id: 1, name: "Alex Morgan", email: "alex@example.com" }];
```

```vue
<Vuetable
  :fields="fields"
  :data="rows"
  :api-mode="false"
  track-by="id"
  @vuetable:checkbox-toggled="onSelection"
/>
```

```js
function onSelection (checked, fieldName, rowData) {
  console.log(checked, fieldName, rowData.id);
}
```

## API guide

Native selection inputs have accessible names and preserve their checked and
indeterminate states. Override `ariaLabels.selectAllRows` and
`ariaLabels.selectRow` to localize them. Custom checkbox components own their
input labels and keyboard behavior. See [Accessibility](../../../docs/accessibility.md).

[Selection, stable keys and event payloads](../../../docs/table-basics.md#selection-and-record-identity) · [Runtime setup](../../../docs/getting-started.md)

## Next step

The next example covers local pagination and page controls.

[Pagination →](/demos/pagination) · [All examples](/demos/)
