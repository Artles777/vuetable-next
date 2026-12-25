# Optional drag-and-drop

[Documentation index](README.md) · [Package overview](../README.md) · [Demos](../demo/README.md)

## Contents

- [Install and runtime setup](#install-and-runtime-setup)
- [Wrapper: no table ref](#wrapper-no-table-ref)
- [Composables: an existing table](#composables-an-existing-table)
- [Declarative columns and columnOrder](#declarative-columns-and-columnorder)
- [Controlled updates and persistence](#controlled-updates-and-persistence)
- [Row requirements](#row-requirements)
- [Column requirements](#column-requirements)
- [Keyboard and touch](#keyboard-and-touch)
- [Handle icons](#handle-icons)
- [API](#api)
- [Troubleshooting](#troubleshooting)

## Install and runtime setup

```sh
npm install vuetable-next@latest vuetable-dnd sortablejs
```

DnD is distributed as a separate [vuetable-dnd](https://www.npmjs.com/package/vuetable-dnd)
package. It uses `vuetable-next` as a peer dependency rather than bundling another
copy of the table. The core package contains neither the drag controllers nor
SortableJS. Only applications using DnD install the addon and SortableJS.
The `vuetable-dnd` entry selects the installed Vue major; explicit `vuetable-dnd/vue2` and
`vuetable-dnd/vue3` entries are also available. No global installation of
the wrapper is needed when registering it locally.

Use the [normal Vue bootstrap](getting-started.md). In Vue 2.6, install and
register `@vue/composition-api` before mounting. Vue 2.7 and Vue 3 have a native
Composition API. Existing imports from `vuetable-next` remain unchanged.

If you used the development version's `vuetable-next/dnd` imports, replace
them with `vuetable-dnd`. For explicit entries, replace
`vuetable-next/vue2/dnd` with `vuetable-dnd/vue2`, or
`vuetable-next/vue3/dnd` with `vuetable-dnd/vue3`. Controller options,
events and template bindings stay the same.

For Vue CLI 4 / webpack 4, use the compatibility imports
`vuetable-dnd` and `vuetable-next/style.css`. The DnD root has a physical
entry for bundlers that do not understand package `exports`. The explicit Vue
entries and the core table-only entries also have physical compatibility files.
Split stylesheet subpaths still require a bundler that resolves package
exports; no custom DnD alias is needed.

Import `vuetable-next/style.css`, or use [unstyled/Tailwind mode](theming.md).
The drag engine loads asynchronously for enabled controllers; an import alone
does not mean its engine is ready. `ready` and `error` expose controller state.

## Wrapper: no table ref

### Vue 3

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

### Vue 2.6 and Vue 2.7

The wrapper does not require the application to use Composition API syntax:

```vue
<template>
  <VuetableDraggable
    :rows.sync="rows"
    :fields="fields"
    column-drag
    track-by="id"
  />
</template>

<script>
import { VuetableDraggable } from "vuetable-dnd";
import "vuetable-next/style.css";

export default {
  components: { VuetableDraggable },
  data () {
    return {
      fields: ["__handle", "name", "revenue"],
      rows: [
        { id: 1, name: "Campaign A", revenue: 125 },
        { id: 2, name: "Campaign B", revenue: 250 }
      ]
    };
  }
};
</script>
```

The wrapper sets local mode (`apiMode: false`, `dataManager: null`,
`loadOnStart: false`) and passes `rows` as table data. It forwards table props,
slots and table events. It is for local controlled datasets, not an API-mode
replacement. Use the composable for column-only dragging on a remote table.

The playground keeps its `Total` label in one merged cell beneath the pinned
row-handle and selection columns, rather than attaching it to Campaign. A dash
follows Campaign while numeric sums follow their own fields. This is ordinary
`tableFooter` slot customization, not a separate drag mode; see the
[merged totals example](table-layout.md#merge-totals-cells-without-binding-the-label-to-a-column).

A sortable heading changes the table's sort descriptor; raw local arrays are
not automatically sorted by the wrapper. The application supplies the displayed
sorted rows and retains its manual source order separately. The playground
demonstrates ascending/descending views without mutating that manual order;
clearing sorting restores it. By default a sort blocks row dragging; the optional
manual-on-drop mode below allows a deliberate transition. Column dragging remains
available. The `dataManager` approach used by an
ordinary table is not enabled inside this local-row wrapper.

## Sorted rows: accept manual order on drop

Default `sortedRowDrag: 'block'` keeps existing behavior. To allow dragging a
sorted view, set `sorted-row-drag="manual-on-drop"` on the wrapper, or pass
`sortedRowDrag: 'manual-on-drop'` to `useRowDrag`. The composable also accepts
a reactive getter. Continue passing the **displayed sorted array**, not a
different source array or a paginated subset.

An accepted sorted move needs two changes together: the proposed rows become
the manual source order, and sorting becomes `[]`. Until the application accepts
both changes, sorting is not cleared. Cancel, no-op, stale data and rejected
updates keep the previous state. No rows or sort descriptors are mutated by
the DnD controller.

```vue
<!-- Vue 2.6 / 2.7 and Vue 3 use the same event handler here. -->
<VuetableDraggable
  :rows="displayedRows"
  :sort-order="sortOrder"
  :fields="fields"
  sorted-row-drag="manual-on-drop"
  @reorder="acceptOrder"
/>
```

```ts
function acceptOrder(event) {
  manualRows.value = event.rows;
  if (event.nextSortOrder) sortOrder.value = event.nextSortOrder;
}
```

In Vue 2 Options API use `this.manualRows` and `this.sortOrder` instead of refs.
Derive `displayedRows` from these two values with your application's comparator.
For `useRowDrag`, pass `acceptOrder` as `onReorder`. For a sorted transition the
wrapper emits **only `reorder`**, with `nextSortOrder: []`, so an automatic
`update:rows` cannot prematurely replace sorted data. Bind a defined `sortOrder`
and handle `reorder` explicitly; a `.sync` or `v-model:rows` binding alone cannot
accept this combined transition. Ordinary unsorted moves still emit both events.
If the application accepts only half the proposal, a diagnostic explains the problem;
the library does not guess how to undo application state.

Try the **Sorted rows → manual on drop** toggle and **Reject controlled updates**
in the DnD playground. Sort Clicks descending, move its first record, and check
that the resulting manual sequence starts from that descending view.

## Composables: an existing table

Keep the ordinary table import and attach only the controllers you need.
Tree-shaking bundlers can omit unused DnD exports without changing your setup;
see [optional DnD imports](bundle-size.md#named-dnd-imports) for import choices.

```vue
<script setup lang="ts">
import { ref } from "vue";
import Vuetable from "vuetable-next";
import { useRowDrag, useColumnDrag } from "vuetable-dnd";

const table = ref(null);
const rows = ref([
  { id: 1, name: "Campaign A", revenue: 125 },
  { id: 2, name: "Campaign B", revenue: 250 }
]);
const fields = ref(["__handle", "name", "revenue"]);
const saving = ref(false);

const rowDrag = useRowDrag(table, {
  loading: () => saving.value,
  onReorder: event => { rows.value = event.rows; }
});
const columnDrag = useColumnDrag(table, {
  loading: () => saving.value
});
</script>

<template>
  <Vuetable ref="table" :fields="fields" :data="rows" :api-mode="false" />
  <p v-if="rowDrag.error.value || columnDrag.error.value">Dragging is unavailable.</p>
</template>
```

`loading` is an application-owned safety flag, not a request to load data or
SortableJS. While it is `true`, both row and column reordering are intentionally
blocked for pointer, keyboard and imperative `move()` calls. Starting loading
cancels an active gesture; a late drop must not change rows, columns or sorting.
Setting it back to `false` restores reordering subject to the other guards (for
example, sorted rows remain blocked unless `manual-on-drop` is enabled).
The playground’s **Application loading · pause reordering** button only toggles
this flag; it does not start a network request. In a composable integration, pass
the same reactive application flag to both `useRowDrag` and `useColumnDrag`.

For Vue 2.7 import `ref`/`defineComponent` from `vue` and call the helpers in
`setup()`. For Vue 2.6 import them from `@vue/composition-api`, after registering
the plugin. The controller API is the same; the template must have one root in
Vue 2. Plain TypeScript render components can call the same helpers in `setup()`;
no SFC or factory is required.

## Declarative columns and columnOrder

**By default column order is internal.** Enable `column-drag` on the wrapper,
or call `useColumnDrag(table)` on an ordinary table, and dragging works without
an order binding or handler. This applies to explicit fields and declarations
in Vue 2.6, Vue 2.7 and Vue 3. Source fields and slots are never rewritten.

For optional external control, `columnOrder` is only an array of field names, for example
`["name", "clicks", "revenue"]`. It is **not another array of field definitions**.
It lets the application accept and persist a drag result without moving the
`<VuetableColumn>` declarations or losing their custom slots.

Omit it for automatic mode. Supply an array (including `[]`) for controlled
mode: after dragging, the component proposes the complete order by emitting
`update:columnOrder` and waits for the application to update the prop.

### Vue 3

```vue
<script setup>
import { ref } from "vue";
import { VuetableColumn } from "vuetable-next";
import { VuetableDraggable } from "vuetable-dnd";

const columnOrder = ref([]);
const rows = ref([
  { id: 1, name: "Campaign A", clicks: 50 },
  { id: 2, name: "Campaign B", clicks: 90 }
]);
</script>

<template>
  <VuetableDraggable
    v-model:rows="rows"
    v-model:column-order="columnOrder"
    column-drag
  >
    <VuetableColumn field="__handle" label="Move" />
    <VuetableColumn field="name" label="Campaign">
      <template #default="{ row }"><strong>{{ row.name }}</strong></template>
    </VuetableColumn>
    <VuetableColumn field="clicks" label="Clicks" />
  </VuetableDraggable>
</template>
```

### Vue 2.6 and Vue 2.7

The same feature uses Vue 2's binding syntax. No named `v-model` is required:

```vue
<template>
  <VuetableDraggable
    :rows.sync="rows"
    :column-order.sync="columnOrder"
    column-drag
  >
    <VuetableColumn field="__handle" label="Move" />
    <VuetableColumn field="name" label="Campaign">
      <template #default="{ row }"><strong>{{ row.name }}</strong></template>
    </VuetableColumn>
    <VuetableColumn field="clicks" label="Clicks" />
  </VuetableDraggable>
</template>

<script>
import { VuetableColumn } from "vuetable-next";
import { VuetableDraggable } from "vuetable-dnd";

export default {
  components: { VuetableColumn, VuetableDraggable },
  data () {
    return {
      columnOrder: [],
      rows: [{ id: 1, name: "Campaign A", clicks: 50 }]
    };
  }
};
</script>
```

`.sync` is shorthand for listening to the update event. Its explicit equivalent
is `:column-order="columnOrder"` plus
`@update:columnOrder="columnOrder = $event"` in an SFC template.
Vue 2.6 still needs the Composition API plugin at application bootstrap, even
when this component uses the Options API; Vue 2.7 does not.

The examples above intentionally demonstrate **optional controlled mode**.
Remove the column-order binding and the `columnOrder` variable for automatic
mode; the rest of the declarative markup stays exactly the same.

With `useColumnDrag`, optionally bind `:column-order="columnOrder"` on the ordinary table
and assign `columnOrder.value = event.order` inside `onReorder`. No template
definitions are replaced. Controlled composables require an `onReorder`
callback; automatic composables do not.

The table also accepts `columnOrder` without DnD, for saved preferences or
buttons. Named fields are listed first; omitted fields follow in natural order.
Unknown names and repeated names after the first are ignored. Service-field
aliases such as `__handle` are accepted; emitted orders use normalized
names. Fixed-column positioning remains authoritative.

Without an external binding, `table.setColumnOrder(names)` updates internal
order and returns `true`; it stores a copy rather than retaining your array.
With external control it returns `false` without changing state: update the
bound prop instead. This method emits no events by itself. Removing external
control retains the last controlled order as the internal order. Automatic
order survives ordinary rerenders, but not unmount/remount or a page reload.

## Controlled updates and persistence

During a pointer drag, the table keeps its existing row and column order.
An insertion marker previews the proposed destination; releasing over a valid
destination proposes one update. Headers, cells and footers then follow the
accepted state together. Source arrays and field definitions are not mutated.

For columns, the floating preview includes the leaf header and visible body and
footer cells, clipped to their scroll containers. It follows horizontal pointer
movement while the original table remains aligned. Group headings, detail rows
and ambiguous spanning cells are not copied as if they belonged to one column.
The preview is decorative: its controls cannot receive focus or trigger actions.
It is removed on drop, cancellation and controller teardown.

Column insertion follows the translated column edge and accounts for both
column widths and where its handle was grabbed. You do not need to carry the
cursor across the middle of a much wider neighbour before seeing a destination.
The marker still shows the exact insertion boundary, not the floating preview's
edge. Moving back to the original position clears the proposed move; the table
does not resize or reorder its columns while the pointer is held.

Rows use the same translated-edge rule vertically: the grabbed point remains
anchored in the dragged row, and insertion accounts for both row heights rather
than waiting for the cursor to cross the next row's midpoint. The marker shows
the insertion boundary; expanded details stay attached to their owner. Drop on
a normal data row, not on a detail row, blank area or nested table.

Start a column drag from its header handle. The destination can be over the
table's standard header, body or footer cells, not just the header itself.
The insertion marker identifies the proposed column boundary; service columns,
fixed columns and group barriers still apply. Unrelated or nested tables and
ambiguous spanning rows are not drop destinations.

Releasing outside the table or over a forbidden column region cancels the move.
Escape, a data replacement, or a conflicting rerender can also cancel it rather
than applying an obsolete destination. Changing the dragged column's width also
cancels the gesture; changes to row/detail heights likewise cancel a row gesture
instead of applying a destination based on stale geometry. Start a new drag
after resizing. Open detail rows stay in the layout
during the gesture. Keyboard moves remain immediate, one step per shortcut.

- Rows: accept `update:rows`, or replace the source in `useRowDrag.onReorder`.
- Automatic columns: no handler is needed. `update:columnOrder` and
  `column-reorder` notify the owner after internal state changes.
- Controlled columns: accept `update:columnOrder`, or assign `event.order` in
  `useColumnDrag.onReorder`. Ignoring a proposal keeps the original order.
- There is no `update:fields`: original definitions remain unchanged in both modes.
- To persist row order, send stable record IDs to your own endpoint. The library
  does not define a persistence API or write to your server.
- Disable movement while saving. If persistence fails after an optimistic
  update, restore the application's previous array explicitly.
- Persist column identities rather than serializing formatter functions or
  component objects. Reconcile saved preferences against current fields in the
  application.

## Row requirements

- Local array data, without `dataManager`, containing the displayed rows in the
  same order. API-mode, transformed/paged subsets and active sorting do not
  silently reorder an unrelated full dataset.
- Unique stable string/finite-number IDs from `track-by` (default `id`).
- Include the existing `__handle` field for pointer/keyboard handles.
- [Column filters](filtering.md) disable row dragging while they hide records.
  Clear the filters to continue reordering.
- Effective merged body cells pause both row and column dragging. Splitting a
  `rowspan` / `colspan` block is not inferred; disable merging to resume dragging.
- Selection and open details belong to record IDs; moving a record must not
  transfer them to a different record.
- Drag an expanded record using its parent row's handle. After an accepted
  move, its detail row follows that record and remains open. The detail row is
  not a separate data record and has no independent drag handle.
- `canDrag(row, index)` controls whether a row can be picked up. It does not
  make that row an immovable barrier to every other row.

Rows without valid identities remain renderable by the ordinary table but
cannot be safely reordered by this controller.

## Column requirements

- Use explicit `fields` or `<VuetableColumn>` declarations. An external
  `columnOrder` binding is optional; definitions and slots are never rewritten.
- Use unique string field names, including supported service-field names.
  Object definitions with string `name` retain their original references,
  formatters, widths and other metadata. Ambiguous identities are rejected.
- Moves stay inside the same contiguous group run. Identical group names on
  opposite sides of another group are not one draggable region.
- Fixed columns cannot be moved or crossed. DnD never rewrites `fixed` or
  `fixedOrder`. These boundaries apply to both fixed modes.
- The row-handle and selection-checkbox columns are structural controls, not
  draggable data columns. They stay in place and have no column-drag button.
  Fixed data columns also have no drag button; this does not remove their
  normal header content or selection controls.
- Hidden definitions keep their original source-array slots; only visible
  fields in an allowed region exchange positions.
- Header, body and footer follow the accepted field order, including fixed
  headers. The scrollbar gutter and spanning group headers are not draggable.
- Active row sorting does not itself block column movement: sort descriptors
  remain associated with their field identities.
- Arbitrary custom/spanning leaf headers are not guessed into column mappings.
  Keep the standard leaf-header row and customize the contents of its cells.
- The filter row that Vuetable renders below the leaf headers is supported from
  `vuetable-dnd` 1.0.2. Its cells are not draggable headers; see
  [filters and drag-and-drop](filtering.md#drag-and-drop).

Changing data, visibility, grouping, pinning, sort state or target markup during
a gesture can cancel that gesture rather than applying a stale order.

When another Vuetable DnD controller in the same document is disabled, refreshed
or unmounted during a gesture, the active gesture may also be cancelled and
its original DOM order restored. This protects cooperating addon controllers
from shared drag-engine teardown state; it does not coordinate arbitrary
SortableJS instances created by unrelated application code.

## Keyboard and touch

Focus a handle and press **Alt + Up/Down** for rows or **Alt + Left/Right** for
columns. The keyboard path applies the same checks and controlled update as
pointer dragging. Header handle clicks do not sort; clicking the normal
sortable heading retains sorting behavior. Touch uses the optional engine's
gesture support. Row and column pointer gestures are mutually exclusive.

## Handle icons

Use the table's existing `css` configuration, with either the wrapper or an
ordinary table used by the composables. `css.handleIcon` and
`css.columnDragIcon` accept either **CSS class strings or Vue components**.
Row buttons preserve the icon rendered by `css.handleIcon` / `css.renderIcon`.
If `columnDragIcon` is omitted, it uses `handleIcon`. Without a
configured icon the addon supplies its default grip. Button labels and keyboard
shortcuts do not depend on the decorative icon.

Column grips appear on the **left** of the heading by default, leaving the
right side available for sorting indicators. Set `css.columnDragPosition` to
`'right'` to place them after the heading instead. Omitted or unsupported values
use `'left'`. This setting applies equally to `VuetableDraggable` and
`useColumnDrag` on an ordinary table; no extra wrapper prop is needed.

```vue
<VuetableDraggable
  :rows="rows"
  :fields="fields"
  :css="{
    handleIcon: 'my-row-grip',
    columnDragIcon: 'my-column-grip',
    columnDragPosition: 'left',
    sortableIcon: 'my-sort-neutral',
    ascendingIcon: 'my-sort-ascending',
    descendingIcon: 'my-sort-descending'
  }"
  column-drag
  @update:rows="rows = $event"
/>
```

This syntax works on Vue 2.6, Vue 2.7 and Vue 3. Supply the icon classes from
your application's icon font or styles; no icon library is installed by DnD.
The existing application-owned `renderIcon(classes, options)` renderer can also
return custom icon markup, such as SVG. Treat that renderer as trusted code:
do not pass unsanitized remote/user HTML through it. Keep icons decorative and
style the `.vuetable-drag-handle` / `.vuetable-column-drag-handle` buttons for
hover, focus and disabled states rather than replacing their interactions.

### Icon fonts and CSS-based icon libraries

Pass the classes supplied by your installed icon library. For example, with
Bootstrap Icons and its stylesheet already loaded by your application:

```js
const dragCss = {
  handleIcon: 'bi bi-grip-vertical',
  columnDragIcon: 'bi bi-grip-horizontal'
}
```

Bind `:css="dragCss"` to either `VuetableDraggable` or the existing `Vuetable`
used by the composables. The addon does not install or bundle the icon library.

### Custom SVG icons

For SVG single-file components or component-based icon libraries, pass the
component directly; no new prop or HTML renderer is required:

```vue
<script setup>
import { markRaw, ref } from 'vue'
import { VuetableDraggable } from 'vuetable-dnd'
import RowGrip from './RowGrip.vue'
import ColumnGrip from './ColumnGrip.vue'

const rows = ref([{ id: 1, name: 'Search', clicks: 120 }])
const fields = ['__handle', 'name', 'clicks']
const dragCss = {
  handleIcon: markRaw(RowGrip),
  columnDragIcon: markRaw(ColumnGrip)
}
</script>

<template>
  <VuetableDraggable :css="dragCss" :rows="rows" :fields="fields" column-drag
    @update:rows="rows = $event" />
</template>
```

Here `rows` and `fields` are your existing table state. The same `dragCss` object
works with an ordinary `Vuetable` and the DnD composables. In Vue 2.7 import
`markRaw` from `vue`; in Vue 2.6 import it from `@vue/composition-api` after
installing that plugin as described in the installation guide, and return
`dragCss` from `setup()` or expose it from `data()`. Use component exports built
for your Vue version: a Vue-3-only icon library is not made Vue-2-compatible by
this setting. `markRaw` keeps component definitions out of deep reactive state.

A minimal `RowGrip.vue` can contain only a template:

```vue
<template>
  <svg aria-hidden="true" focusable="false" width="16" height="16"
    viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
    <path d="M8 3v18M16 3v18" />
  </svg>
</template>
```

Use the imported component definition, not an SVG URL, a VNode instance or a
callback returning an HTML string. A component value takes precedence over
`css.renderIcon` for that grip; other string-based table icons still use the
existing renderer. Icons remain decorative; the addon owns the accessible
button and its pointer/keyboard behavior. The playground's **SVG component
icons** control demonstrates this for all three table APIs.

### Existing HTML/SVG renderers

Use the same `css` binding with an application-owned renderer. The renderer is
shared with the table's other icons, so preserve a fallback for sorting and
pagination rather than returning a drag icon for every call:

```js
const rowGrip = '<svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3v18M16 3v18"/></svg>'
const columnGrip = '<svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 8h18M3 16h18"/></svg>'

const dragCss = {
  renderIcon(classes, options) {
    if (classes.includes('handle-icon')) return rowGrip
    if (classes.includes('column-drag-icon')) return columnGrip
    return `<i class="${classes.filter(Boolean).join(' ')}" ${options}></i>`
  }
}
```

The SVG strings may come from your own assets or an icon library that exports
SVG markup. This callback returns **trusted HTML/SVG strings**, not Vue VNodes:
do not return an icon component or `h(Icon)` here. Importing an SVG as a URL also
does not produce SVG markup. Keep markup, class names and attributes under your
application's control; never interpolate untrusted values into this renderer.
The example works on Vue 2.6, Vue 2.7 and Vue 3 without changing DnD setup, and
the original accessible buttons, keyboard controls and drag behavior stay intact.

The column button exposes `data-column-drag-position="left|right"` for
side-specific spacing:

```css
.vuetable-column-drag-handle[data-column-drag-position='left'] {
  margin-inline-end: 0.5rem;
}
.vuetable-column-drag-handle[data-column-drag-position='right'] {
  margin-inline-start: 0.5rem;
}
```

Dragging and sorting use separate controls: grip clicks do not sort, while
normal heading clicks retain the table's existing sorting behavior. Column
reordering preserves the active sorting descriptor. Row reordering is blocked
while sorting unless `manual-on-drop` is enabled. The playground includes both
grip positions and both sorting policies.

## API

### Shared controller options and result

| Member | Meaning |
| --- | --- |
| `disabled`, `loading` | Boolean, `{ value: boolean }` or reactive getter; a getter is convenient across Vue versions |
| `onReorder` | Required for rows and controlled columns; optional observer for automatic columns |
| `canDrag(value, index)` | Optional pickup predicate; separate for rows and fields |
| `sortedRowDrag` | Rows only: `block` (default) or `manual-on-drop`; reactive getter/ref supported by the composable |
| `ready.value` | An enabled controller has attached its drag engine |
| `error.value` | Current initialization/configuration error, or `null` |
| `move(oldIndex, newIndex)` | Attempt a validated move; `false` for refused/no-op moves |
| `cancel()` | Cancel the active gesture and restore its temporary DOM changes |
| `refresh()` | Re-evaluate the current table and handles |

Call composables in component `setup()`. They clean up listeners, handles and
engine instances on unmount.

### Events

`useRowDrag` receives `{ rows, row, id, oldIndex, newIndex }`; row indices refer
to the source array. `useColumnDrag` receives `{ fields, order, oldIndex, newIndex }`;
column indices refer to the **effective complete column order**, including
hidden positions and after fixed-column positioning, not raw definition-array
or displayed-header positions. Its event also contains `order`, the complete
sequence of normalized field names. In explicit mode `fields` retains original
input definitions; in declarative mode it contains normalized definitions and
the application should use `order`, not replace its declarations with `fields`.

The wrapper emits `update:rows` plus `reorder` for ordinary row attempts.
Sorted-to-manual proposals emit only `reorder`, additionally carrying
`nextSortOrder: []`; accept rows and sort together as described above.
Set `column-drag` to enable columns. Bind `columnOrder` only when external
control is wanted. It emits `update:columnOrder` plus
`column-reorder` with the full change/proposal. `column-can-drag` is independent of the
row `can-drag` predicate.
In controlled mode an emitted proposal is not proof that the owner or server
accepted it. Automatic mode updates local state, not server persistence.

Public DnD types can be imported with `import type` from `vuetable-dnd`;
there is no separate `@types` requirement for these public interfaces.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| No drag engine | Install `sortablejs` in the consuming app; inspect controller `error.value` |
| Row handles disabled | Local mode, unique IDs, displayed/source order, sorting, active column filters, disabled/loading |
| A column cannot cross another | Check group and fixed-column boundaries; this is intentional |
| Order returns after drop | The owner did not accept the controlled update |
| Column headers have no handles | Use standard leaf headers; controlled composables need a callback; check eligibility/error |
| Column dragging stops when a filter row appears | Update `vuetable-dnd` to 1.0.2 or later |
| Sortable headers trigger a sort | Drag from the injected handle, not the normal heading |

In the playground, each example keeps its own sort state. Sorting Campaign in
Wrapper does not sort Composables or Declarative. Active sorting intentionally
blocks manual row order: use **Clear sorting** beside the status, or **Reset all
examples**, before moving rows again. Clearing an unbound wrapper's sorting
persists when the application accepts subsequent row updates. If your application
explicitly binds `sort-order`, also update that application-owned value.

This module does not implement cross-table transfer, multiple-row dragging,
group-as-a-unit dragging or automatic server persistence.
