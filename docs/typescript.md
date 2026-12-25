# TypeScript recipes

[Documentation index](README.md) · [Package overview](../README.md#typescript)

## Contents

- [Keep existing usage](#keep-existing-usage)
- [Type rows and data payloads](#type-rows-and-data-payloads)
- [Type formatters](#type-formatters)
- [Infer composable rows](#infer-composable-rows)
- [Type drag-and-drop](#type-drag-and-drop)
- [Compatibility and boundaries](#compatibility-and-boundaries)

## Keep existing usage

No new runtime import, prop, plugin or build setting is required. JavaScript and
existing non-generic TypeScript annotations continue to work. All examples below
use the normal package entry; type-only imports add no runtime code.

```ts
import Vuetable from "vuetable-next";
import type { VuetableField, VuetableProps } from "vuetable-next";

const fields: VuetableField[] = [{ name: "name", title: "Campaign" }];
const props: VuetableProps = { fields, apiMode: false };
```

## Type rows and data payloads

The first parameter describes a displayed row. The optional second parameter
describes the input payload, which can differ from an array when using
`data-path`, a transform, or an application-owned response envelope.

```ts
import type { VuetableInstance, VuetableProps } from "vuetable-next";

interface Campaign {
  id: number;
  name: string;
  clicks: number;
}

const rows: Campaign[] = [{ id: 1, name: "Campaign", clicks: 100 }];
const props: VuetableProps<Campaign, Campaign[]> = {
  apiMode: false,
  data: rows,
  fields: [{ name: "name", sortField: "name" }, "clicks"],
  localSort: true,
  detailRowMode: "accordion",
  cellSpan: ({ row, columnIndex }) =>
    row.id === 1 && columnIndex === 0 ? { colspan: 2 } : null
};

function updateTable(table: VuetableInstance<Campaign, Campaign[]>) {
  table.setData(rows);
  const firstName: string | undefined = table.tableData?.[0]?.name;
  return firstName;
}
```

With `VuetableInstance<Campaign>` alone, rows are typed but `setData()` remains
permissive for existing envelope integrations. Opt into the second parameter
when the application knows the payload shape:

```ts
interface CampaignPayload {
  data: Campaign[];
}

function updateEnvelope(table: VuetableInstance<Campaign, CampaignPayload>) {
  table.setData({ data: rows });
}
```

`localSort` is a boolean and `detailRowMode` accepts only `"multiple"` (the
default) or `"accordion"`; other values are type errors.

Match this shape to your actual `data-path` and transport configuration. A type
annotation does not configure how an envelope is read.

## Type formatters

Formatters keep the legacy `(value, table)` arguments and can optionally receive
the current row and normalized field as their third and fourth arguments.

```ts
import type { VuetableField, VuetableCellClass, VuetableFormatter } from "vuetable-next";

const clickClasses: VuetableCellClass<Campaign, number> = (value, row) => [
  "clicks", value === 0 && "empty", [row.id === 1 ? "featured" : null]
];
const formatClicks: VuetableFormatter<Campaign, number> = (value, table, row, field) =>
  `${value.toLocaleString()} (${row.name}, ${field.name})`;

const clicks: VuetableField<Campaign, number> = {
  name: "clicks",
  title: "Clicks",
  cellClass: clickClasses,
  formatter: formatClicks
};
```

`VuetableField` and `VuetableField<Campaign>` preserve the legacy flexible
formatter signature. Field names remain strings, including special/dynamic
fields; a field name alone does not determine its value type.
Use `VuetableColumnCellScope<Campaign>` to describe a declarative cell slot's
row explicitly when your editor cannot infer it.

The second generic parameter is the raw cell value, not the formatter return
type. It applies to `cellClass`, `dataClass`, the formatter and the callback's
`field` argument. For example, `value.toUpperCase()` is an error for a numeric
field. `VuetableCellClass<Campaign>` remains valid for existing integrations.
Class arrays may be nested and readonly and may contain `false`, `null` or
`undefined`; no casts or filtering are needed for conditional classes.

## Infer composable rows

Call composables inside a component's `setup()`. Supplying typed `rowData`
preserves its shape in the returned computed ref, including nullable rows:

```ts
import { useVuetableField, useVuetableFieldCheckbox } from "vuetable-next";

function useCampaignCell(campaign: Campaign) {
  const field = useVuetableField({ rowData: campaign });
  const name: string | undefined = field.rowData.value?.name;
  return { field, name };
}

function useCampaignSelection(campaign: Campaign) {
  const selection = useVuetableFieldCheckbox({ rowData: campaign });
  return () => selection.isSelected(campaign);
}
```

Checkbox helpers require the existing `vuetable` provider or an explicit
`vuetable` context. Typing does not remove that runtime requirement. For custom
contexts, the existing first generic parameter retains its meaning; the optional
second parameter supplies the row:

```ts
import type { VuetableFieldContext } from "vuetable-next";

interface CampaignContext extends VuetableFieldContext<Campaign> {
  currency: string;
}

function useContextCell(campaign: Campaign, table: CampaignContext) {
  return useVuetableField<CampaignContext, Campaign>({
    rowData: campaign,
    vuetable: table
  });
}
```

Vue 2.6 still requires the Composition API plugin. For native Vue 3 refs and
direct-ref `watch()`, use the existing `/vue3` entry; portable refs support
`.value` and getter-based watching. See [ref interop](mixins-and-composables.md#typescript-ref-interop).

## Type drag-and-drop

DnD remains optional. Existing row generics supply the row type to `canDrag` and
`onReorder`; no additional runtime option is needed:

```ts
import type { RowDragOptions } from "vuetable-dnd";

function rowDragOptions(acceptRows: (rows: Campaign[]) => void): RowDragOptions<Campaign> {
  return {
    canDrag: campaign => campaign.clicks > 0,
    onReorder: event => acceptRows(event.rows)
  };
}
```

`VuetableDraggableProps<Campaign>` also supplies the row type to its `cellSpan`
callback. Column drag generics describe the application's field definitions.
See [DnD examples](drag-and-drop.md) for wrapper and ref-based integration.

## Compatibility and boundaries

- The root and explicit Vue entries share the same public row and payload types.
- Existing global registration, mixins, runtime props and component factories
  do not change. Generics on standalone interfaces do not turn `new Vuetable()`
  or every Vue template into a generic component.
- Dynamic extension dictionaries, legacy formatter defaults, arbitrary event
  payloads and cross-version Vue bridges intentionally remain permissive.
- Server JSON still needs application-owned validation. TypeScript annotations
  describe data; they do not check it at runtime.
- Errors on explicitly typed rows or payloads are useful diagnostics. Omit
  the optional generics when preserving a deliberately dynamic integration.
- Filter state, options, mapper and slot-scope types are listed in the
  [column filters guide](filtering.md#typescript).
