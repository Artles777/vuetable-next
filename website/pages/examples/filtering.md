---
title: Column filters
description: Application-owned filter controls with local arrays and server-owned pagination.
---

# Column filters

Choose several statuses and a region. Values in one column use OR; different
columns use AND. Click any Name, Status, Region or Amount header to sort; click again to
reverse the order. The current sort and control states are shown in the demo.

**Data mode** changes who processes the same records, not the filter UI:

- **Local array:** the table filters and sorts the complete in-memory array.
  Local sorting can be disabled independently; local pagination is not automatic.
- **Mock API:** an in-browser request handler simulates a backend. It filters
  and sorts the complete source before returning one page; no real server is contacted.
- **Data manager:** your application callback receives filters, sort order and
  pagination, then returns the requested page. It makes no HTTP requests here.

Previous/Next navigate API and manager pages. Controlled state means the parent
accepts or rejects proposed filter changes; acceptance is only relevant while
controlled state is enabled. Hiding Status preserves its active filter; Clear
filters also clears hidden columns. Fixed header constrains the table body:
scroll inside it to see the header stay in place.

Controls in this demo belong to the application, not the table. Use your own
UI-kit selects through filter slots or bind external controls to the model.

**Control implementation** switches the same chips between two versions.
**VuetableFilterMixin**, the default, uses a component built on the public mixin.
**Filter slot** renders the chips directly from the slot scope. Switching keeps
the data mode, sorting, page and filters.

<ExamplePlayground example="filtering" />

The runtime selector above switches between **Vue 2.6**, **Vue 2.7** and **Vue 3**.
Use **StackBlitz** to edit the selected runtime's standalone example,
including the packed library; it does not depend on an already published npm release.
Direct launchers: [Vue 2.6](https://artles777.github.io/vuetable-next/sandboxes/vue-2.6/filtering/) ·
[Vue 2.7](https://artles777.github.io/vuetable-next/sandboxes/vue-2.7/filtering/) ·
[Vue 3](https://artles777.github.io/vuetable-next/sandboxes/vue-3/filtering/).

## Mixin component

In the StackBlitz project, the mixin version is in `FilterChoices.vue`. Its script
is the same for Vue 2.6, 2.7 and 3:

```js
import { VuetableFilterMixin } from "vuetable-next";

export default {
  name: "FilterChoices",
  mixins: [VuetableFilterMixin],
  props: {
    label: { type: String, required: true },
    unavailableLabel: { type: String, default: "" }
  },
  methods: {
    async toggleChoice (value, event) {
      const input = event.target;
      if (!this.filterDisabled) {
        this.setFilterValue(input.checked ? [...this.filterValue, value] : this.filterValue.filter(selected => selected !== value));
      }
      await this.$nextTick();
      input.checked = this.filterValue.includes(value);
    }
  }
};
```

After `$nextTick()`, the checkbox returns to the current filter value if a
controlled parent rejected the change.

`App.vue` renders this component inside the `filter` slot and passes `field-name`
and `filtering`. The slot provides the scope of one column, so `App.vue` wraps it
in an object with `getFilter(name)`. Without `filtering`, the mixin uses the nearest table.

The preview on this page uses an equivalent component written as a render function.
The demo does not include the composable; see
[Column filter: mixin and composable](../../../docs/mixins-and-composables.md#5-column-filter-mixin--composable).

## Example code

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

`AppMultiSelect` is your UI-kit component or adapter, not a Vuetable export.
Adapt its value/change bindings to your component. Configuring `filter` alone
does not render a control. No automatic local pagination is added;
API responses and data-manager results are not filtered twice.

For Vue 2.6/2.7 use `:column-filters.sync="filters"` with a reactive data
property instead. `initial-column-filters` is only a one-time initial value.

Column drag-and-drop in a table with a filter row requires `vuetable-dnd` 1.0.2
or later. Row dragging is disabled while filters hide records; see
[filters and drag-and-drop](../../../docs/filtering.md#drag-and-drop).

[Full filtering API](../../../docs/filtering.md) · [All examples](/demos/)
