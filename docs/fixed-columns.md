# Fixed columns: left and right

[Documentation index](README.md) · [Package overview](../README.md)

## Contents

- [Object fields](#object-fields)
- [Display order](#display-order)
- [Declarative columns](#declarative-columns)
- [Dynamic tables](#dynamic-tables)
- [Groups, subheaders and totals](#groups-subheaders-and-totals)
- [Styling and limits](#styling-and-limits)
- [Try it](#try-it)

---

Pin several columns to either side without cloning tables. Fixed columns move
to their respective edge by default, using explicit ranks or activation order. This
opt-in API works with object fields and `VuetableColumn` on
Vue 2.6, Vue 2.7 and Vue 3.

## Object fields

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false" />
```

```js
const fields = [
  { name: 'id', title: 'ID', width: '80px', fixed: 'left' },
  { name: 'name', title: 'Customer', width: '180px', fixed: 'left' },
  { name: 'campaign', title: 'Campaign', width: '320px' },
  { name: 'clicks', title: 'Clicks', width: '180px' },
  { name: 'revenue', title: 'Revenue', width: '130px', fixed: 'right' },
  { name: 'actions', title: 'Actions', width: '100px', fixed: 'right' }
];
```

Use `fixed: 'left'` or `fixed: 'right'`; omit it to scroll normally. Explicit
widths make layouts predictable, but offsets use **rendered widths**, including
content-driven and fractional widths, not a sum of the width strings.

## Display order

`fixedMode` defaults to `'edges'`: left-fixed columns, ordinary columns,
right-fixed columns. Your source array and objects are not mutated.

The numeric indexes accepted by `showField(index)`, `hideField(index)` and
`toggleField(index)` still refer to the original source order, not the reordered
display. Existing column-visibility menus do not need to change.

With pinned columns in `'edges'` mode, public `tableFields` is a derived display
array. Update the `fields` prop or assign a new `tableFields` array rather than
calling `push()` or `splice()` on that display array. Tables without pins and
`'in-place'` mode retain the original mutable-array behavior.

Each fixed side has its own order, counted **from the edge inward**. Set a
positive integer `fixedOrder` on an object field or `:fixed-order="1"` on a
declaration to choose its position. Rank 1 is leftmost on the left side and
rightmost on the right side. Duplicate ranks keep a deterministic activation
order; prefer distinct explicit ranks.

Without an explicit rank, columns fill the remaining positions in the order
they were pinned. Initial pinned columns enter that flow in source order. Newly
pinned columns follow those already pinned on the same side. Hiding/showing a
column keeps its place; unpinning/re-pinning or switching sides starts a new
activation. Updating row data or replacing/reordering fields does not reset
existing column identities.

```js
const fields = [
  { name: 'name', fixed: 'left', fixedOrder: 2 },
  { name: 'id', fixed: 'left', fixedOrder: 1 },
  { name: 'campaign' },
  { name: 'actions', fixed: 'right', fixedOrder: 1 },
  { name: 'revenue', fixed: 'right', fixedOrder: 2 }
];
// Display: id, name, campaign, revenue, actions.
```

To keep the exact order supplied by `fields` or declarations:

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false"
          fixed-mode="in-place" />
```

Pinning remains enabled: an interleaved fixed column scrolls naturally until
it reaches its sticky threshold. In this mode `fixedOrder` does not relocate
columns. Changing the mode, side, rank, visibility or source order updates the
display without remounting keyed cells.

## Declarative columns

The same template works across the supported runtimes:

```vue
<Vuetable :data="rows" :api-mode="false">
  <VuetableColumn field="name" label="Customer" fixed="left" width="180px">
    <template #default="{ row }"><strong>{{ row.name }}</strong></template>
  </VuetableColumn>
  <VuetableColumn field="campaign" label="Campaign" width="320px" />
  <VuetableColumn field="revenue" label="Revenue" fixed="right" width="130px" />
</Vuetable>
```

Import `Vuetable, { VuetableColumn }` from `vuetable-next` and import
`vuetable-next/style.css`. Vue 2.6 additionally needs the application's existing
`@vue/composition-api` setup; Vue 2.7 and Vue 3 do not. See
[runtime setup](../README.md#quick-start) and [declaration precedence](declarative-columns.md).
If `fields` is supplied, its `fixed`, `fixedOrder` and visibility remain
authoritative. Use `fixed-mode="in-place"` to retain its exact source order.

## Dynamic tables

- Multiple fixed columns accumulate offsets on their respective side.
- Hidden columns do not reserve space; showing them restores their offsets.
- Reordering or changing `fixed` recomputes offsets without recreating rows.
- Fixed headers (`table-height`) and normal headers are supported. Header gutter
  compensation is automatic; do not add a manual right offset.
  The scrollbar gutter stays opaque while scrolling so other header labels
  cannot show through beside the right-fixed columns.
- ResizeObserver, when available, updates measurements after container or cell
  size changes. Older environments use component updates and window resize.
- No per-scroll DOM measurement is needed. Sticky positioning does the scrolling.

## Groups, subheaders and totals

Semantic `groups` keep their original meaning. Use `headerGroups` for visual
header fragments: a group spanning fixed and scrolling columns is split at
each side transition. Its label may therefore appear more than once. The
default group header does this automatically.

Arbitrary slot markup is not inspected or rewritten. Apply the public helpers
explicitly to each custom `<th>` or `<td>`:

```vue
<template #afterHeader="{ visibleFields, getCellProps, isFixedHeader, scrollVisible }">
  <tr>
    <th v-for="field in visibleFields" :key="field.name"
        v-bind="getCellProps(field, 'header')">{{ field.title }} details</th>
    <VuetableColGutter v-if="isFixedHeader && scrollVisible" />
  </tr>
</template>
<template #tableFooter="{ visibleFields, getCellProps }">
  <tr>
    <td v-for="field in visibleFields" :key="field.name"
        v-bind="getCellProps(field, 'footer')">{{ totals[field.name] }}</td>
  </tr>
</template>
```

Import/register `VuetableColGutter` alongside `Vuetable` in Vue 2; import it in
Vue 3 `<script setup>`. The helper returns cell `class` and `style` bindings and
may include the `data-vuetable-column` measurement attribute. Preserve that
attribute when forwarding the bindings.
Regions are `'header'`, `'body'` and `'footer'`; this does not make the footer
vertically sticky.

If the cell also has its own **dynamic** class or style, merge explicitly. Vue 2
does not merge object `v-bind` class/style with separate dynamic bindings the
same way Vue 3 does:

```vue
<td v-bind="getCellProps(field, 'footer')"
    :class="[getCellProps(field, 'footer').class, { negative: totals[field.name] < 0 }]"
    :style="[getCellProps(field, 'footer').style, { color: 'inherit' }]">
  {{ totals[field.name] }}
</td>
```

Use the same explicit merge for `getSpanProps` and custom header cells. Do not
override the helper's `position`, `left` or `right`. In Vue 2 render functions,
keep class/style at the VNode-data root and put other returned attributes in
`attrs`; the interactive demo shows this mapping.

For colspan cells, bind `getSpanProps(group.fields, 'header')` and use
`headerGroups`, `group.key` and `group.colspan`. Only a contiguous span whose
fields share one fixed side can stick. A mixed-side or noncontiguous span stays
unfixed; split it rather than inventing offsets. Keep the header gutter outside
your groups as described in [table layout](table-layout.md).

## Styling and limits

Pinned cells need an opaque background so scrolling text does not show through.
The default styled mode provides white surfaces; customize them for your theme,
stripes, hover and selected rows. In `unstyled` mode,
the application supplies these surfaces instead: see [unstyled and Tailwind](theming.md#layout-and-pinned-columns).

Styled-mode CSS variables:

```css
.report-table {
  --vuetable-fixed-background: #fff;
  --vuetable-fixed-header-background: #eef6f1;
  --vuetable-fixed-footer-background: #fff;
}
.report-table tr:hover { --vuetable-fixed-background: #f5faf7; }
```

`--vuetable-fixed-z-index` defaults to 2;
`--vuetable-fixed-header-z-index` defaults to 3. Group boundary classes remain
available for separators. Do not use transparent pinned backgrounds.

Custom component fields must render one matching root `<td>`/`<th>` and forward
incoming class/style bindings to it. Do not wrap an existing cell in another
cell. Built-in checkbox, handle and sequence fields handle this themselves.
Vue 2 applies class/style to the component's root; Vue 3 components using
`inheritAttrs: false` must explicitly bind `$attrs` (or its class/style) to the
root cell.

By default fixed columns are moved to their edge. With reordering disabled,
a fixed column declared in the middle scrolls naturally until reaching its
sticky threshold. The combined pinned width must fit inside
the container; otherwise the two areas can overlap. On mobile, hide optional
columns or unpin one side. This feature does not implement RTL logical sides,
column dragging, resizing controls or virtualized rows.

Pinning creates an internal horizontal scroll container. A consumer's
page-level `th { position: sticky; top: 0 }` rule therefore sticks inside that
container, not to the page viewport. Use `table-height` for the library's fixed
header rather than combining it with page-level sticky-header rules.

## Try it

Run `npm run demo` and open **Pinned columns · left and right** in each runtime.
Scroll horizontally, disable either side, hide Customer, reorder the middle,
resize the container, switch fixed headers and switch to `VuetableColumn`.
The custom subheader and totals demonstrate the same public helpers.
