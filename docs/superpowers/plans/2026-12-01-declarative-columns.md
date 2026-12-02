# Declarative columns: design and implementation plan

## Goal

Add Buefy-style declarative column templates without replacing Vuetable's existing
`fields` API. Support Vue 2.6, Vue 2.7 and Vue 3 from the same package and retain
the automatic rendering optimizations. No new dependency or application migration.
The user explicitly requested autonomous implementation and will inspect the result.

## Public contract

```vue
<Vuetable :api-mode="false" :data="rows">
  <VuetableColumn field="name" label="Customer" sortable width="180px">
    <template #header="{ column, index }">{{ column.title }}</template>
    <template #default="{ row, index, column }">{{ row.name }}</template>
  </VuetableColumn>
</Vuetable>
```

- `VuetableColumn` is a declaration marker, not a component mounted per cell.
- Cell scope: `row`, `index` (row index), `column` (normalized table field).
- Header scope: `column`, `index` (column index). Existing sorting and icons remain.
- Props: required string `field`; optional `label`, `sortable`, `sort-field`,
  CSS `width`, `visible`, `header-class`, `cell-class`. Normal `class` applies to
  header and body. No claim of full Buefy component/prop compatibility.
- An omitted `fields` uses declarations. An explicit array, including `[]`, owns
  order, membership and metadata; matching declarations may supply templates only.
- Existing component fields and named cell slots retain precedence. Custom
  `tableHeader`/`headerRows` retain their existing contract. Per-column headers are
  supported by the built-in row header.
- A present empty template is empty, not fallback content. Missing templates use
  the legacy renderer. Duplicate declarative names use the first declaration and
  emit a diagnostic respecting `silent`.

## Architecture and invariants

Discover markers once in the actual table render, not in setup/watch hooks.
Flatten arrays and Vue 3 fragments, preserving keyed `v-for`/`v-if` order; do not
execute arbitrary component renders or search through DOM wrappers. Normalize raw
Boolean props for Vue 2 and Vue 3 explicitly, since markers are not mounted.

Keep one normalized reactive `tableFields` snapshot and a separate non-reactive
slot registry. Reconcile only actual metadata/order changes, retain stable field
objects and preserve imperative visibility changes until the declaration's
`visible` changes. Use stable keys for declarative columns. Slot closures must
refresh even with identical field metadata, including fixed headers and Vue 2.
No unconditional render-time invalidation or update/normalize loops. Existing
fields-only listener-churn tests must retain zero extra row renders.

## Execution

1. Add failing unit and packed-consumer tests for marker discovery, templates,
   legacy precedence, dynamic declarations, visibility and captured slot values.
2. Implement the marker/helper and integrate existing table/header/context paths.
3. Export the component and portable scope/prop types from all public entries.
4. Add a three-runtime interactive demo and installation/usage/precedence docs.
5. Run focused and full unit tests, lint, dual builds, package/compiler/type checks
   and packed Vue 2.6.14, 2.7.16 and 3.5.46 consumers, then embedded-browser QA.
6. Obtain independent Tier 4 review, fix confirmed issues and repeat validation.

## Required regression coverage

Cover render functions and compiled templates; fallback cell values and custom
headers; classes/width/sort/hidden columns; fragments and conditional/keyed reorder;
fields-to-declarations transitions and explicit empty fields; latest captured slot
values; empty templates; named-slot/component priority; stable stateful cell
identity; no warning/loop/marker DOM; standard Vue 3 and `createVuetable()`;
portable CJS/ESM and explicit Vue entries. Do not edit dependencies or manually
patch generated distribution files. Preserve the existing README `@latest` edits.
