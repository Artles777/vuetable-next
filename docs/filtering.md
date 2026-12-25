# Column filters

Column filtering is optional and headless: the table manages criteria and data,
while your application supplies selects, buttons and messages. A column's
`filter` configuration does not render controls. Existing tables without filters
keep their behavior and API requests. This works on Vue 2.6, Vue 2.7 and Vue 3
with both `fields` and `VuetableColumn`.

[Try the interactive demo](https://github.com/Artles777/vuetable-next/blob/main/website/pages/examples/filtering.md):
switch between Vue 2.6, Vue 2.7 and Vue 3, then use **StackBlitz**
to edit a standalone copy. The demo covers local arrays, mock API requests,
data-manager pagination, sorting and controlled filter state.

## Local arrays

Vue 3 example; the Vue 2 `.sync` form is shown below.

```vue
<Vuetable v-model:column-filters="filters"
  :api-mode="false" :data="rows" :fields="fields" local-sort>
  <template #filter="{ field, value, options, disabled, setValue }">
    <AppMultiSelect :label="field.title || field.name" :model-value="value"
      :options="options" :disabled="disabled" @update:model-value="setValue" />
  </template>
</Vuetable>
```

```js
import { ref } from 'vue';
const filters = ref({ status: ['new'] });
const fields = [
  { name: 'name', sortField: 'name' },
  { name: 'status', filter: { options: [
    { value: 'new', label: 'New' },
    { value: 'confirmed', label: 'Confirmed' }
  ] } }
];
```

`AppMultiSelect` represents a component from your application's UI kit or its
adapter, not an export or dependency of Vuetable. Register it in your application
and adapt its value/change bindings to that component's API. For Vue 2 controls,
this commonly means `:value="value"` and `@input="setValue"` instead.
Configure the control to emit scalar option values, not option objects. Controls
outside the table can bind directly to `filters`; replace the complete state
when changing a criterion.

Selected values within a column use **OR**. Active filters on different columns
use **AND**. An empty selection removes that column's restriction. The table
filters the full input array, then applies `local-sort` when enabled. It never
mutates the source array or records and does not add automatic local pagination.
Clearing filters restores source order unless sorting is enabled.

Values are strings, finite numbers or booleans. `0`, `false` and `''` are valid;
`1` and `'1'` are different. Matching uses the raw field value, including nested
paths, not the formatter or `sortField`. Null, missing fields, objects and arrays
do not match by default. An optional pure
`predicate(value, selected, row, field)` overrides matching for that column in
local-array mode. It is not executed against API or manager results.

With `:api-mode="false"` and no `data-manager`, null or missing `data` means the
local rows have not arrived yet. You can select filters early; they apply when
the array arrives. Switching an active local filter to API mode keeps the last
displayed result while the request is pending or fails, rather than republishing
the unfiltered local source. An explicit `setData` still supplies new data.

Options belong to the application, not the current API page. No options/facets
requests are made. Removing an option does not silently clear its selected value:
it stays in accepted state until cleared. Your controls decide how to display
and label such values.

## Controlled and initial state

Use a ref with the named model in Vue 3:

```vue
<script setup>
import { ref } from 'vue';
const filters = ref({ status: ['new'] });
</script>

<template>
  <Vuetable v-model:column-filters="filters"
    :fields="fields" :data="rows" :api-mode="false" />
</template>
```

In Vue 2.6/2.7, use the same prop with `.sync` and a reactive data property:

```vue
<Vuetable :column-filters.sync="filters"
  :fields="fields" :data="rows" :api-mode="false" />
```

Both forms listen to `update:columnFilters` and replace the parent's state.
This model event is never prefixed, including with `createVuetable`. The default
unnamed `v-model` is not used. `initialColumnFilters` is only a one-time seed;
bind ongoing state to `columnFilters` instead.

To validate or reject proposals, use a writable computed model or the explicit
controlled API:

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false"
  :column-filters="filters" @vuetable:filter-change="acceptFilters" />
```

```js
function acceptFilters(next, metadata) {
  filters.value = next;
}
```

In Vue 2, assign `this.filters = next` in the handler instead. Providing
`columnFilters`, even `{}`, makes it the source of truth: the table proposes a
change but waits for the parent to accept it. Rejecting the proposal leaves data
and page unchanged. Accepting a prop does not emit another model update or
`filter-change`. Use immutable state replacements in the parent.

Without `columnFilters`, the table owns its state. `initialColumnFilters` is
copied once at startup. It is not reapplied when changed later or when leaving
controlled mode. Duplicate values and reordered equivalent selections do not
trigger extra loads. Input records, arrays and event snapshots are not mutated.

### Methods and events

- `setColumnFilter(field, values): boolean` proposes one column's selection.
- `clearColumnFilters(field?): boolean` clears one or all column filters.
- `columnFilters` on the instance is a readonly accepted-state snapshot.
- `update:columnFilters(next)` supports Vue 3 named `v-model` and Vue 2 `.sync`.
  It is emitted before `filter-change`, once per changed valid proposal, not
  for initialization, equivalent selections or normal external prop updates.
- `vuetable:filter-change(next, {reason, field, previous})` describes a proposal.
  Reasons are `set`, `clear`, `clear-all`, `configuration`.
- `vuetable:filter-error(error)` reports invalid state/configuration, unsupported
  modes, matching/mapping errors or parameter collisions. It is not a network
  `load-error`. Its `code` and `message` identify the contract failure.

A method returning `true` means it produced a different valid proposal, not
that the parent accepted it or that a request completed. `false` means no change
or invalid/unavailable operation. `filter-change` and `filter-error` follow the
configured `event-prefix`, including `createVuetable` on Vue 3.
`update:columnFilters` always remains unprefixed.

Accepted changes reset the page to `firstPage`, retain sorting and request one
update. `refresh()` and `reload()` retain filters; `refresh()` resets the page,
whereas `reload()` retains it. Initial filters participate in the normal initial
load and honor `:load-on-start="false"`. `resetData()` does not clear filters.

## Existing filter metadata

Field definitions created before column filters existed may already keep
application data in a property named `filter`. The table enables filtering only
for a plain object whose `options` is an array of `{ value, label }` entries: a
string, finite number or boolean `value` and a string `label`. An empty `options`
array also qualifies.

- Any other value, such as `filter: 'text'`, `filter: true` or
  `{ type: 'select' }`, is ignored. The column renders, loads and keeps its API
  parameters as before, while other columns can still be filtered.
- Filter state for a column with ignored metadata is an error rather than an
  unfiltered result: `filter-error` reports `invalid-field-filter` and the table
  does not load until you correct the state or the configuration.
- A recognized configuration is validated. An empty `param`, a `predicate` that
  is not a function or duplicate option values report `invalid-field-filter`.
- Component-object fields, special component fields such as `__sequence`, and
  fields with duplicate names are not eligible. Their filter settings do not
  block unfiltered API or manager loading. Active state targeting an ineligible
  or ambiguous named field fails closed before unavailable-field cleanup;
  clearing that state restores loading. Use unique ordinary data-field names.

Inline predicates in explicit Vue 2 default column slots are supported. Column
declarations remain stable during table-owned rerenders, while reactive options
and predicate inputs still update the local result.

## API parameters

API mode sends criteria to the server and never filters the returned page again.
The server owns totals and pagination. The default mapping uses the field name
as the parameter and an array as its value. Set `filter.param` to rename it.

```vue
<Vuetable api-url="/records" :fields="fields"
  :http-options="{ paramsSerializer: { indexes: null } }" />
```

The existing Axios serializer above produces repeated keys such as
`status=new&status=confirmed`. Default Axios serialization remains unchanged.
Use the encoding your backend accepts; VueTable does not assume every server
uses the same array convention.

### Objects and URLSearchParams

Filters are added to the request parameters your application already uses, so
the container decides how several selected values are represented:

| Request parameters | `status` with `new` and `confirmed` selected |
| --- | --- |
| Plain object (default) | One array, `{ status: ['new', 'confirmed'] }`, serialized by Axios or your `httpFetch` |
| `URLSearchParams` returned by a `queryParams` function | Repeated entries, `status=new&status=confirmed`, without a serializer |

```js
const queryParams = (sortOrder, page, perPage) =>
  new URLSearchParams({ page: String(page), per_page: String(perPage) });
```

`URLSearchParams` stores text, so numbers and booleans are converted to strings.
The table works on a copy and does not modify the instance you return.

A custom `httpFetch` receives the same container in `httpOptions.params`. When
it copies a plain object into a URL, append every array item; a single
`set(name, String(value))` would join them with commas:

```js
for (const [name, value] of Object.entries(httpOptions.params)) {
  for (const item of Array.isArray(value) ? value : [value]) {
    url.searchParams.append(name, String(item));
  }
}
```

### Custom mapping and collisions

For a different backend contract, `filterParams` replaces the whole default mapping:

```js
const filterParams = filters => ({ criteria: JSON.stringify(filters) });
```

```vue
<Vuetable api-url="/records" :fields="fields" :filter-params="filterParams" />
```

The mapper is synchronous and returns a record of scalar/array values, not a
Promise, nested object or pre-encoded URL. It is not called for empty state.
Empty filters omit their parameters. Existing `queryParams` and `appendParams`
retain their original priority. A new filter parameter cannot overwrite either,
and two active default filters cannot share a parameter: a collision reports
`filter-param-collision` without sending an ambiguous request. Rename the key or
use a whole-state mapper. Clearing removes only filter-owned parameters, not
parameters the application still supplies independently.

Older responses cannot overwrite a newer accepted filter, including when a new
request is blocked by a configuration error. Handle `filter-error` or render
`filterSummary` to display the error; the table does not add an error banner.

## Data managers and prepared pages

An enabled `dataManager` receives an optional third argument:

```js
function dataManager(sortOrder, pagination, context) {
  const selected = context?.columnFilters.status ?? [];
  const filtered = selected.length
    ? allRows.filter(row => selected.includes(row.status)) : allRows.slice();
  return makePage(sortRows(filtered, sortOrder), pagination);
}
```

`makePage` and `sortRows` are application functions, not library exports. Filter
the complete source before sorting/pagination and return the actual total. The
table does not filter or sort the manager's result again. Existing two-argument
managers remain valid. Supply a non-array `data` source for a manager: an array
retains its existing priority and does not start calling the manager.

Built-in filtering is unavailable for an array combined with a manager and for
an already paginated local object without a manager. Custom controls can use
`disabled` and `disabledReason` to explain this instead of filtering only the
current page. API mode is unaffected by this local
restriction. Managers using zero-based pages should calculate offsets using
`(current_page - firstPage) * per_page`, not rely on legacy one-based `from`.

## Slots, layout and labels

```vue
<VuetableColumn field="status" :filter="statusFilter">
  <template #filter="{ value, setValue, clear, disabled }">
    <button type="button" :disabled="disabled" @click="setValue(['new'])">New</button>
    <button type="button" :disabled="!value.length" @click="clear()">Clear</button>
  </template>
</VuetableColumn>
```

Slot precedence is `filter-{field}` → declarative `#filter` → general `filter`.
There is no fallback control. A filter row is rendered only when a visible
filter-enabled column has an explicit matching slot. Other cells remain empty
to preserve alignment. A slot returning no content also has no fallback.
The scope contains `field`, `value`, `options`, `disabled`,
`disabledReason`, `labels`, `setValue(values)` and `clear()`. To turn a control
into a component, see [with and without helpers](#reusable-controls-with-and-without-helpers).

A custom `tableHeader` replaces the default header and filter row. Its existing
layout scope additionally exposes `filtering`: use `filtering.getFilter(name)`
to build your controls and the existing `getCellProps`/gutter helpers for layout.
`filtering.state`, `activeFilters`, `error` and set/clear methods share the same
controller as the model and instance methods; do not maintain a second
filtering system.

The optional `filterSummary` slot receives `VuetableFilteringScope` directly.
It has no default wrapper, summary, reset button or error message. Supply your
own UI, including clearing criteria on hidden columns:

```vue
<template #filterSummary="{ activeFilters, clearColumnFilters, error }">
  <AppButton v-if="activeFilters.length" @click="clearColumnFilters()">Clear filters</AppButton>
  <p v-if="error" role="alert">{{ error.message }}</p>
</template>
```

`AppButton` is also application-owned. This slot is independent of `tableHeader`.
For filters outside the table, update your model directly or call the instance's
set/clear methods; no filter slot is required for filtering to work.

For example, a complete custom header can render filter buttons in its own row.
Import/register `VuetableColGutter` alongside `Vuetable` for fixed-header gutters.

```vue
<template #tableHeader="{ visibleFields, getCellProps, filtering, isFixedHeader, scrollVisible }">
  <tr>
    <th v-for="field in visibleFields" :key="field.name" v-bind="getCellProps(field, 'header')">
      {{ field.title || field.name }}
    </th>
    <VuetableColGutter v-if="isFixedHeader && scrollVisible" />
  </tr>
  <tr>
    <td v-for="field in visibleFields" :key="field.name" v-bind="getCellProps(field, 'header')">
      <template v-if="filtering.getFilter(field.name)">
        <button v-for="option in filtering.getFilter(field.name).options" :key="typeof option.value + ':' + String(option.value)"
          type="button" :disabled="filtering.getFilter(field.name).disabled"
          @click="filtering.setColumnFilter(field.name, [option.value])">{{ option.label }}</button>
        <button type="button" @click="filtering.clearColumnFilters(field.name)">Clear</button>
      </template>
    </td>
    <VuetableColGutter v-if="isFixedHeader && scrollVisible" />
  </tr>
</template>
```

Hiding/reordering/pinning a column preserves its filter. Your external reset
control or `filterSummary` slot can clear even hidden filters. Removing the configuration
deactivates its filter and proposes state cleanup to a controlled owner.

`filterLabels` has one key, `unavailable`: the text returned as `disabledReason`
when filtering cannot run in the current data mode. Captions, reset buttons and
other messages belong to your controls, together with their accessibility.

Slot cells support normal, fixed and grouped headers and unstyled/theme presets.
The optional `filterCellClass` CSS key styles the cells of the filter row. Style
the controls inside them with your application's own classes.

### Reserved slot names

In a table with a filter-enabled column, `filter`, `filter-{field}` and
`filterSummary` are filtering slots. Body cells use slots named after their field,
so avoid `filter`, `filterSummary` and names starting with `filter-` for columns
in such a table.

- A column named `filterSummary` keeps its own cell slot; the summary is not
  rendered in that table. Show the active filters outside the table instead.
- If a column has to be named `filter`, do not rely on the general `filter` slot:
  give every filtered column its own `filter-{field}` or declarative `#filter` slot.

Tables without a filter-enabled column can keep using `filter` and `filter-{field}`
as ordinary cell slot names.

## Reusable controls with and without helpers

`VuetableFilterMixin` and `useVuetableFilter` add no filtering capability. They
only save passing the slot scope to your own filter components. The variants
below control the same `status` column from [Local arrays](#local-arrays).

### Direct slot

For a simple control in one column, write it in the slot:

```vue
<template #filter-status="{ value, options, disabled, setValue, clear }">
  <button v-for="option in options" :key="typeof option.value + ':' + String(option.value)"
    type="button" :disabled="disabled" :aria-pressed="String(value.includes(option.value))"
    @click="setValue([option.value])">{{ option.label }}</button>
  <button type="button" :disabled="!value.length" @click="clear()">Clear</button>
</template>
```

### Reusable component without a helper

The parent passes the slot scope as one prop:

```vue
<template #filter-status="scope">
  <StatusFilter :filter="scope" />
</template>
```

**`StatusFilter.vue`**

```vue
<template>
  <div>
    <button v-for="option in filter.options" :key="typeof option.value + ':' + String(option.value)"
      type="button" :disabled="filter.disabled" :aria-pressed="String(filter.value.includes(option.value))"
      @click="filter.setValue([option.value])">{{ option.label }}</button>
    <button type="button" :disabled="!filter.value.length" @click="filter.clear()">Clear</button>
    <p v-if="filter.disabledReason" role="status">{{ filter.disabledReason }}</p>
  </div>
</template>

<script>
export default {
  props: {
    filter: { type: Object, required: true }
  }
};
</script>
```

A generic control that should know nothing about Vuetable can use plain props
and events instead:

```vue
<template #filter-status="{ value, options, disabled, setValue, clear }">
  <ChoiceButtons :value="value" :options="options" :disabled="disabled"
    @choose="setValue" @clear="clear()" />
</template>
```

`ChoiceButtons` is your application's component. It emits `choose` with an array
of option values, and `clear`.

### The same component with the mixin

The parent only names the column:

```vue
<template #filter-status>
  <StatusFilter field-name="status" />
</template>
```

`StatusFilter.vue` replaces its `filter` prop with the mixin:

```vue
<script>
import { VuetableFilterMixin } from 'vuetable-next';

export default {
  mixins: [VuetableFilterMixin]
};
</script>
```

The markup stays the same and only the names change:

| Without a helper | With the mixin or composable |
| --- | --- |
| `filter.value` | `filterValue` |
| `filter.value.length > 0` | `filterActive` |
| `filter.options` | `filterOptions` |
| `filter.disabled` | `filterDisabled` |
| `filter.disabledReason` | `filterDisabledReason` |
| `filter.setValue(values)` | `setFilterValue(values)` |
| `filter.clear()` | `clearFilter()` |

`filterAvailable` additionally tells the component whether its column has a
filter. See the [full component, composable version and binding reference](mixins-and-composables.md#5-column-filter-mixin--composable).

### Which one to choose

- **Direct slot:** a simple control used in one place.
- **Props and events:** a generic UI component that also works, and can be
  tested, without a table.
- **Mixin or composable:** application filter components reused across columns or
  tables. Parent templates are shorter, but the component now depends on Vuetable
  and needs a table context.

### Passing the filtering scope explicitly

Inside a table slot, a helper finds the nearest table by itself. The optional
`filtering` prop selects the table explicitly, for example when tables are nested:

```vue
<template #filterSummary="filtering">
  <StatusFilter field-name="status" :filtering="filtering" />
</template>
```

The example binds the scope explicitly, but the control is still rendered inside
the table. `filterSummary` provides the scope directly, and `tableHeader`
provides it as `filtering`. The scope is available only in that slot's template:
pass it to controls rendered there and do not copy it into parent state.

A component beside the table is not its descendant, so a helper cannot inject
this table's context there. Slot scopes are not visible outside their slots, and
the table ref does not expose `filtering`. Write such a control with plain props
and events: bind it to your controlled `columnFilters` model, or call the public
`setColumnFilter`/`clearColumnFilters` methods on the table ref.

## Drag and drop

The optional [`vuetable-dnd`](drag-and-drop.md) addon treats filters as follows:

- **Columns:** dragging in a table that renders the filter row requires
  `vuetable-dnd` 1.0.2 or later. Version 1.0.1 disables column dragging when the
  row is present. Filters outside the table or in `filterSummary` add no header
  row and work with both versions. A custom `tableHeader` remains unsupported.
- **Rows:** dragging is disabled while a filter hides records, because the
  position of the hidden records would be ambiguous. Clear the filters to
  reorder rows.
- `VuetableDraggable` accepts the same filter props, model, events and slots as
  the table.

## TypeScript

Public types include `VuetableColumnFilters`, `VuetableFilterValue`,
`VuetableFilterOption`, `VuetableColumnFilter`, `VuetableFilterParams`,
`VuetableFilterParamValue`, `VuetableFilterParamsMapper`, `VuetableFilterChangeMeta`,
`VuetableDataManagerContext`, `VuetableFilterError`, `VuetableFilterLabels`,
`VuetableFilterScope` and `VuetableFilteringScope` through existing table entries.
Readonly arrays are accepted without casts. The types need no runtime import.
`VuetableFilterMixin` and `useVuetableFilter` are optional runtime exports of the
full entries.

Type the model ref explicitly to accept immutable state snapshots:

```ts
import { ref } from 'vue';
import type { VuetableColumnFilters } from 'vuetable-next';

const filters = ref<VuetableColumnFilters>({ status: ['new'] });
```

[Interactive example](../website/pages/examples/filtering.md) · [Data and requests](data-and-requests.md) · [Declarative columns](declarative-columns.md) · [Filter mixin and composable](mixins-and-composables.md#5-column-filter-mixin--composable)
