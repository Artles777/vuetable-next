---
title: Grouped headers
description: Group adjacent columns under shared headings that follow the visible layout.
---

# Grouped headers

Group adjacent columns under shared headings that follow the visible layout.

## Example

Clicks and Leads share the Traffic heading, while Revenue belongs to Finance. Show Leads changes column visibility; Split / join Traffic moves Revenue between the Traffic columns or brings them back together. Rename Traffic updates the group caption. Fixed-header and row-count controls demonstrate the same layout with vertical scrolling, custom header rows and page totals.

<ExamplePlayground example="groups" />

## Example code

`group-by="headerName"` reads each field’s `headerName` to build the shared headings. Only adjacent visible columns form one group, so separating columns with the same group name produces separate header segments. Grouping does not calculate totals or apply filters; those remain application-owned.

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

## API guide

[Grouping, slot scope and custom headers](../../../docs/table-layout.md#group-columns-without-manual-spans) · [Runtime setup](../../../docs/getting-started.md)

## Next step

The next example covers fixed columns during horizontal scrolling.

[Fixed columns →](/demos/fixed-columns) · [All examples](/demos/)
