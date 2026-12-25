# Changelog

Notable changes to Vuetable Next. Published releases use semantic versions and
dates in `YYYY-MM-DD` format.

## [1.6.0] - 2026-12-25

Optional column filters for every supported Vue version. The table keeps the
criteria and applies them to your data or passes them on. The controls are yours.

[Interactive filtering demo](https://artles777.github.io/vuetable-next/demos/filtering) ·
[Example code and playground](https://github.com/Artles777/vuetable-next/blob/main/website/pages/examples/filtering.md).
Open an editable StackBlitz snapshot for
[Vue 2.6](https://artles777.github.io/vuetable-next/sandboxes/vue-2.6/filtering/),
[Vue 2.7](https://artles777.github.io/vuetable-next/sandboxes/vue-2.7/filtering/) or
[Vue 3](https://artles777.github.io/vuetable-next/sandboxes/vue-3/filtering/).

### Added

- Column filters for Vue 2.6, Vue 2.7 and Vue 3. Set `filter` with a list of
  `options` on a field or `<VuetableColumn>`. This does not render a select,
  button or message: place your own controls in the filter slots or outside the
  table. [Guide](https://github.com/Artles777/vuetable-next/blob/main/docs/filtering.md#local-arrays).
- Bind the filter state with `v-model:column-filters` on Vue 3 or
  `:column-filters.sync` on Vue 2, or set a starting value with
  `initial-column-filters`. `setColumnFilter` and `clearColumnFilters` change it
  from code. The `filter-change` event describes a proposed change, and
  `filter-error` reports invalid state or configuration.
  [Controlled-state example](https://github.com/Artles777/vuetable-next/blob/main/docs/filtering.md#controlled-and-initial-state).
- Values selected in one column are combined with OR, and different columns with
  AND. A local array is filtered in full before `local-sort`. API mode adds the
  criteria to the request, and a `data-manager` receives them in a third
  argument. The table does not filter API or manager results again.
  [API example](https://github.com/Artles777/vuetable-next/blob/main/docs/filtering.md#api-parameters) ·
  [Data-manager example](https://github.com/Artles777/vuetable-next/blob/main/docs/filtering.md#data-managers-and-prepared-pages).
- `filterParams` replaces the default request parameters for filters. When a
  `query-params` callback returns `URLSearchParams`, each selected value is added
  as its own entry. A filter parameter that conflicts with an existing one is
  reported through `filter-error`, and that request is not sent.
  [Request-mapping examples](https://github.com/Artles777/vuetable-next/blob/main/docs/filtering.md#custom-mapping-and-collisions).
- `filter-{field}` and `filter` slots add a row of controls below the column
  headers, and `filterSummary` adds content above the table. `filterCellClass`
  styles the cells of that row. `filterLabels` has one key, `unavailable`: the
  reason your controls receive when the current data mode cannot be filtered.
  [Slot examples](https://github.com/Artles777/vuetable-next/blob/main/docs/filtering.md#slots-layout-and-labels).
- Optional `VuetableFilterMixin` and `useVuetableFilter` connect your own filter
  component to a column by `fieldName`, without passing the slot scope. They use
  the nearest table or an explicit `filtering` scope and render no controls.
  [Mixin and composable examples](https://github.com/Artles777/vuetable-next/blob/main/docs/mixins-and-composables.md#5-column-filter-mixin--composable) ·
  [With and without helpers](https://github.com/Artles777/vuetable-next/blob/main/docs/filtering.md#reusable-controls-with-and-without-helpers).

### Changed

- In a table with a filterable column, `filter`, `filter-{field}` and
  `filterSummary` are filtering slots. Avoid these names for its columns. Other
  tables can still use `filter` and `filter-{field}` as cell slots.
- Dragging columns in a table that shows the filter row requires `vuetable-dnd`
  1.0.2 or newer. Rows cannot be dragged while a filter hides some of them.
  [Guide](https://github.com/Artles777/vuetable-next/blob/main/docs/filtering.md#drag-and-drop).
- The npm package now includes this changelog. The README opens with help
  choosing a package, version highlights and supported Vue versions.

### Compatibility

- The 1.5.2 API is retained. When no filter is active, requests keep the same
  parameters as in 1.5.2, including repeated `URLSearchParams` keys. Without a
  filterable column, `data-manager` still receives two arguments.
- Fields may already store other data in a property named `filter`. The table
  ignores it unless it has an `options` array of `{ value, label }` entries.
  An eligible, uniquely named data field with that shape becomes filterable.
- Component fields and duplicate field names do not block unfiltered API or
  manager loading. Active filters targeting an ineligible or ambiguous named
  field fail closed before configuration cleanup. Duplicate filter option values
  on eligible fields remain errors.

### Fixed

- Vue 2.6 and 2.7 explicit default column slots support inline filter predicates
  without a render loop, while retaining reactive option and predicate updates.
- Vue 2 declaration reconciliation stabilizes regenerated predicates until their
  tracked inputs change, including ignored service/component or ambiguous fields
  and invalid filter configurations. Invalid parameters and duplicate options
  still report errors without render loops. Slots retain reevaluation on child
  `$forceUpdate()`, including nonreactive captions and stable field/callback identities.
- Explicit Vue 2 declaration reevaluation refreshes dependency tracking, so a
  predicate introduced by child `$forceUpdate()` responds to newly captured
  reactive inputs without restarting render loops.
- Vue 2 declaration-input changes invalidate predicate stabilization synchronously,
  preserving updates when captured reactive inputs change immediately before a
  child `$forceUpdate()` in the same tick.
- Vue 2 dependency invalidation schedules declaration recollection during render
  instead of executing slots immediately. Composition API `h` slots retain their
  render context without `createElement()` warnings.
- Switching active local filters to API mode no longer republishes the prior
  unfiltered source during pending or failed requests. Explicit `setData` remains
  available.
- Local tables with null or missing rows accept early filter selections and
  apply them when data arrives, without enabling genuinely unsupported modes.
- Filtering demos, including the StackBlitz snapshots, use the same colors,
  controls and hover effects as the documentation site.
- Keyboard focus in the filtering demos draws one ring around a filter choice
  instead of two, and the ring around "Advanced settings" is no longer cut off.
  On narrow screens, only the table scrolls sideways.

## [1.5.2] - 2026-12-24

### Fixed

- Open detail rows keep their DOM elements and component state when records are
  reordered on Vue 2.6 and Vue 2.7. Vue 2 drops the `key` of its built-in
  transition, so sorting recreated open details and could briefly show the same
  detail twice. Transition names and classes, the `$parent` chain of detail
  components and Vue 3 behavior remain unchanged.
- On Vue 2, a detail that is already open when its record arrives now appears
  without the enter animation, as on Vue 3. Opening and closing still animate.
- Changing `api-url` or `per-page` together with `http-options` now sends the new
  options with that request instead of the previous ones.
- A `URLSearchParams` returned from a `query-params` callback is copied for each
  request and keeps its repeated keys. `append-params` are added to the copy as
  entries and replace existing entries with the same key. The original object is
  not changed. Vue 3 component types accept this return value.
- Rows at `data-path` may be a plain object with numeric index keys. It is shown
  as a list of the same row objects, and an empty object is an empty page.
  Malformed non-null row payloads show no rows and log a warning instead of
  crashing the table.
- Next/last pagination controls, slot page targets, `changePage`, `gotoPage` and
  `gotoNextPage` compare page numbers sent as strings numerically, for example
  page `"2"` of `"10"`. Next after page `"10"` loads page 11 instead of `"101"`.
- `VuetablePagination`, `VuetablePaginationDropdown`, `useVuetablePagination` and
  the legacy `VuetablePaginationMixin` recognize the current, first and last page
  when page numbers are sent as strings: the current page is highlighted and
  boundary controls get their disabled class. The dropdown selects the current
  page instead of the first one. `isCurrentPage` from `useVuetablePaginationInfo`
  follows the same rule, and the mixin's `isCurrentPage` returns `false` instead
  of throwing before data arrives. `lastPage` and event payloads keep the
  received values.
- `VuetablePaginationInfoMixin` shows the no-data text when `total` is a numeric
  string zero such as `"0"`, like a numeric `0`.
- Pagination navigation controls use their disabled CSS classes whenever their
  ARIA state and activation guards are disabled, including out-of-range pages
  and dropdown controls before data arrives or after a reset.
- The Tailwind preset keeps active page numbers white on the darker blue
  background in both light and dark mode for readable contrast.
- Refreshing right after an in-place `sortOrder` push without `sortField` sends
  the `field` name instead of `undefined`.

### Changed

- Updated the root development toolchain to Vite 8.4.6, Vitest 5.1.2,
  `@vitejs/plugin-vue` 6.1.2 and esbuild 0.28.2. Development on Node.js 22
  requires 22.12 or newer. The library's ES2015 target, Vue 2.6 / 2.7 / 3
  compatibility and the separate documentation website toolchain are unchanged.

## [1.5.1] - 2026-12-21

### Fixed

- Removed the duplicate sort arrow from sortable headers. The native sort button
  is visually hidden until focused, when it displays its localized accessible
  name instead of a second icon. Existing sort indicators, custom header/icon
  controls, keyboard activation and ARIA behavior remain unchanged.

## [1.5.0] - 2026-12-21

### Added

- Scoped `sort-icon` slots, including field-specific `sort-icon-{field}` slots,
  expose the field, sort direction, active state and multi-sort position.
- Functional `cellClass`/`dataClass` values can derive body-cell classes from
  the cell value, row, row index and field while preserving static classes.
- Formatters receive the row and field after the existing value and table
  arguments, so existing formatter callbacks remain compatible.
- Canonical `cellClass` takes precedence over legacy `dataClass`; class values
  support nested readonly arrays and conditional `false`, `null` and `undefined`.
- `sortIndex` names the active multi-sort precedence explicitly while retaining
  the existing `index`. Typed `VuetableCellClass<Row, Value>` and exported
  `VuetableFormatter<Row, Value>` carry the raw value and field types.
- Keyboard-operable sorting, primary-header `aria-sort`, named native checkbox
  inputs, accessible pagination/dropdown controls and pagination-info status,
  with customizable `ariaLabels`. Custom markup retains its own responsibilities.

## [1.4.0] - 2026-12-17

### Added

- Optional `detail-row-mode="accordion"` keeps at most one detail row open:
  opening another record closes the previous one, and toggling the open record
  closes it. The default `multiple` mode is unchanged. Works on Vue 2.6, Vue 2.7
  and Vue 3, including `createVuetable`; see the new Detail rows example.
- Optional `local-sort` sorts a local `data` array from the current sort order:
  header clicks, `sort-reset`, multi-sort, `sortOrder` changes and data updates
  reorder a stable copy. The original array and its records are never mutated.
  It is off by default, inactive in API mode and ignored when `data-manager` is set.

## [1.3.1] - 2026-12-11

### Fixed

- Set the package documentation homepage and leading README links to the GitHub
  Pages site, retaining GitHub documentation fallbacks. No runtime logic changes.
- Fixed documentation/consumer builds using published `vuetable-dnd` without a
  neighbouring source checkout or source maps, including macOS path alias handling.

## [1.3.0] - 2026-12-11

Reorder rows and columns with optional drag-and-drop tools, merge body cells,
and use Vue components for handle icons. Drag previews now show where content
will land without moving the table layout before drop.

### Added

- `VuetableCheckbox` declares a selection column without a `field` prop on Vue
  2.6, Vue 2.7 and Vue 3. Existing checkbox fields and selection behavior are unchanged.

- Column header slots now receive `rows`, so headings can show counts and
  totals for the displayed records. Existing slot properties and cell rendering
  are unchanged.
- Per-column `headerAttrs` and declarative `header-attrs` set data/ARIA attributes
  and native header tooltips without replacing the header markup. Supported on
  Vue 2.6, Vue 2.7 and Vue 3, including fixed headers and built-in field headers.

- Scoped slots `first`, `prev`, `page`, `next` and `last` customize individual
  pagination buttons, including SVGs and UI-library components. Unspecified
  slots retain the existing controls; examples cover default and custom buttons
  in Vue 2.6, Vue 2.7 and Vue 3.
- Optional `sort-reset` adds an unsorted step after descending order when
  clicking a column header. The default two-state cycle stays unchanged;
  separate sorting examples demonstrate both cycles on every supported Vue runtime.
- The separate `vuetable-dnd` package provides `VuetableDraggable`, `useRowDrag`
  and `useColumnDrag`. The core npm archive contains no DnD implementation or SortableJS;
  the optional SortableJS peer loads only for enabled controllers. Portable
  public drag-and-drop types are also included.
- Reorder local rows with keyboard-accessible handles and stable record IDs.
  The application decides whether to accept a move; selection and expanded
  details stay with their records. Optional dragging of sorted rows proposes
  the displayed order and cleared sorting in one event; cancelled or rejected
  gestures change neither.
- Reorder explicit fields or declarative columns with automatic internal order
  or optional `columnOrder` bindings. Headers, body cells and footers move
  together; moves respect contiguous groups and fixed-column boundaries.
- Merge body cells with `cellSpan`: `rowspan`, `colspan` and rectangular blocks.
  Covered cells are hidden automatically; field objects, named slots and
  declarative renderers are supported. Examples cover grouped records, banners
  and multi-row totals. [Guide](docs/cell-spans.md) · [Example](website/pages/examples/merged-cells.md).
- Use Vue icon components in `css.handleIcon` and `css.columnDragIcon`, alongside
  CSS classes and legacy HTML renderers.
- Optional row, formatter-value and data-payload types improve TypeScript
  checking. Field and checkbox composables infer row types; portable and
  Vue-native exports match. Runtime behavior and legacy extension points are
  unchanged. [Guide](docs/typescript.md).

### Changed

- Vue 2 and Vue 3 builds share runtime-independent drag-and-drop helpers,
  reducing duplicate code in automatic DnD imports. Existing imports and setup
  are unchanged; each runtime keeps its own drag controllers and state.

- A smaller npm archive keeps all Vue builds and exports: private build files
  compress more efficiently, and generated TypeScript declarations share repeated
  structures and omit extra whitespace without changing their types. Application imports and table behavior
  are unchanged.

- Insertion markers show the drag destination while rows, headers and expanded
  details keep their original layout until drop. Column previews include visible
  header, data and total cells rather than just a detached header.
- Drop columns over standard body or footer cells, with a raised preview and
  visible insertion boundary. Service columns, fixed columns and groups still
  limit where a column can move. Column widths and grab position determine the
  preview, so unequal-width neighbours respond before the cursor passes their midpoint.
- Column handles appear on the left by default; use `css.columnDragPosition`
  for right-side placement. Service-column controls do not start column drags,
  and the existing table CSS settings accept application handle icons.
- The playground separates checkbox selection from opening details and shows
  how details follow their parent row. Active sorting appears beside Clear
  sorting; resetting all examples also clears sorting. Column handles are shown
  alongside sort indicators.
- The playground presents all three drag-and-drop APIs as in-page examples,
  with compact controls, usage snippets and expandable diagnostics. Its Total
  label stays in merged service cells, sums align with their columns, and the
  fixed header scrolls horizontally with the table.
- Named drag-controller imports can omit unused table, wrapper and other
  controller code from bundles. Public imports and setup are unchanged.
- Code-split browser builds defer the root import's default Axios transport.
  Imports, configuration and synchronous exports are unchanged; Node CommonJS
  keeps the same Axios instance and interceptor behavior.
- The npm archive omits unused internal declarations; checks verify that every
  public type dependency is included in the packed files.

### Fixed

- Touch dragging stays with the finger that started it. Keyboard moves are
  rejected if the rendered row no longer matches the record being moved.
- Cancelling a gesture during loading or another state change restores source
  styles, removes gesture listeners and restores the application's `draggable`
  attributes.
- Sorted-row dragging stays in sync when only event listeners change. Attaching
  multiple row controllers no longer adds duplicate drag controls to one table.
- Accepting a reordered field list keeps each column correctly identified;
  hidden fixed columns still block moves across their boundaries.
- Column handles no longer disappear after sorting redraws headers, and their
  restoration no longer changes automatically calculated column widths.
- Playground sorting now sorts local rows, not just the indicators; clearing
  sorting restores manual order. With no external sort binding,
  `VuetableDraggable` keeps sorting local: cleared sorting survives data updates
  and subsequent row drags remain available.
- Column drags cancel if the source width changes. Row insertion uses moved row
  edges and the grab offset, like column dragging with unequal sizes; drops
  cancel if row or detail-row dimensions have become outdated.

### Docs

- Added an English/Russian documentation site prepared for GitHub Pages, with
  embedded examples for Vue 2.6, Vue 2.7 and Vue 3, search, theme switching and
  isolated StackBlitz examples with editable Vue components. The website and its
  screenshots are excluded from the installed npm package.
- Updated the README banner and screenshots to match the documentation site.
  The header, browser tab and standalone examples use the same Vuetable logo.
- Documented installation of the separate `vuetable-dnd` package and SortableJS;
  existing table imports remain unchanged and DnD is opt-in.
- Added integration and order-persistence guidance and playgrounds for Vue 2.6,
  Vue 2.7 and Vue 3.
  [Guide](docs/drag-and-drop.md) · [Example](website/pages/examples/drag-and-drop.md).

## [1.2.0] - 2026-12-03

Style tables with your own classes or optional Tailwind presets, and import
components without the full installer. Local tables and custom transports avoid
loading the default Axios adapter.

### Added

- Opt-in unstyled tables, pagination and extension helpers support per-instance
  overrides and application defaults. Existing styled behavior remains the default.
- Optional Tailwind class presets and separate structural and decorative
  stylesheets include full configuration examples and demos for all three Vue
  runtimes. [Guide](docs/theming.md) · [Example](website/pages/examples/themes.md).
- Component-only Vue 2 / Vue 3 imports and reproducible bundle-size reports
  distinguish initial JavaScript, deferred transport code and total transfer.
  [Guide](docs/bundle-size.md).

### Changed

- The default Axios transport loads when an API request actually uses it;
  local data and custom transports do not start that adapter load.
- Published files contain less development-only material. Root imports,
  installers, supported runtimes and remote-table contracts are retained.

### Fixed

- Fixed-header column edges align with body cells, grouped headers and totals,
  including unstyled tables and internal scrollbar gutters.
- Demo runtime selection no longer doubles as feature navigation; raw-table and
  Tailwind dark-mode controls sit beside the previews they affect.
- Updating a reused headers object no longer changes an already-started request:
  headers are copied before deferred Axios dispatch.

### Docs

- Setup, styling, data/HTTP, table capabilities, TypeScript and contributor guides
  are organized by task; release and bug-fix history stays in this changelog.
  [Guides](docs/README.md).
- Explained included declarations and public `import type` usage with checked
  field, instance, pagination and generic column-scope examples. Legacy extension
  points that still allow loose types are called out. [Guide](docs/typescript.md).

## [1.1.1] - 2026-12-02

Fast filtering no longer brings back outdated API results, and custom fields keep
the correct record's state when pages or row order change. Checkbox events now
include the affected row. Other reported scenarios were checked without needing fixes.

### Fixed

- Older API responses cannot replace newer rows or pagination, including a newer
  empty result ([upstream vuetable-2 #618](https://github.com/ratiw/vuetable-2/issues/618)).
  This also guards queued completion events, handlers that start another load
  and unmounting. Overlapping GET/POST loads use separate request options;
  custom transport callbacks are preserved.
- Vuetify 2 color utilities no longer fill the built-in Semantic UI table or its
  sort/drag icons with solid backgrounds
  ([upstream vuetable-2 #691](https://github.com/ratiw/vuetable-2/issues/691)).
  The fix applies only inside Vuetify application containers; default classes,
  fixed-header styling and explicit custom-theme overrides are preserved.
- Custom-field state follows record IDs across pagination and row reordering
  ([upstream vuetable-2 #737](https://github.com/ratiw/vuetable-2/issues/737)).
  Fields that load data in `mounted` no longer show the previous page's result
  for a new ID; refreshing the same record keeps its component instance.
- `checkbox-toggled` includes the full row as its third argument on selection
  and deselection ([upstream vuetable-2 #716](https://github.com/ratiw/vuetable-2/issues/716)).
  The checked and field-name arguments and the select-all event are unchanged.

### Docs

- Explained programmatic local row ordering and the icon-only `__handle` field
  ([upstream #612](https://github.com/ratiw/vuetable-2/issues/612)). The example
  distinguishes that release's supported ordering from future drag-and-drop.
  [Guide](docs/data-and-requests.md) · [Example](website/pages/examples/basic.md).
- Explained overlapping requests, why only the latest load updates the table,
  loading events and the difference between ignoring a response and cancelling
  its transport. [Guide](docs/data-and-requests.md).
- Documented `track-by` defaults, internal row keys, missing-ID limitations and
  when custom-field loaders need watchers, with examples for all supported Vue
  versions. [Guide](docs/table-basics.md).
- Clarified numeric `initial-page`, deferred loading, `reload()` versus `refresh()`
  and query-parameter overrides. [Guide](docs/data-and-requests.md).
- Documented checkbox event argument order and how to receive the selected row.
  [Guide](docs/table-basics.md) · [Example](website/pages/examples/selection.md).

### Tests

- Verified zero-based API requests, page controls, navigation boundaries and
  reset behavior ([upstream #627](https://github.com/ratiw/vuetable-2/issues/627)).
  Documentation distinguishes table `initial-page` / `first-page` from paginator
  `first-page`. No runtime fix was needed. [Guide](docs/data-and-requests.md) · [Example](website/pages/examples/pagination.md).
- Checked deleting the last local record by array mutation, replacement or
  data-manager refresh, then showing the empty state and adding records again
  ([upstream #631](https://github.com/ratiw/vuetable-2/issues/631)). The reported
  stale row did not reproduce; no runtime change was needed.
- Verified literal filters, including `%`, and configurable repeated query keys
  ([upstream #646](https://github.com/ratiw/vuetable-2/issues/646),
  [#650](https://github.com/ratiw/vuetable-2/issues/650)). Parameter transport
  needed no runtime fix; server-side matching remains the API's responsibility.
- Protected the already-working API `initial-page` behavior
  ([upstream vuetable-2 #727](https://github.com/ratiw/vuetable-2/issues/727)):
  GET/POST, custom query parameters and deferred loading on Vue 2.6, Vue 2.7 and
  Vue 3. No runtime fix was needed for the reported scenario.

## [1.1.0] - 2026-12-02

Pin columns to either side, declare columns with templates, and add grouped
headers or extra header/footer rows. Fixed-header scrolling and stateful column
content also stay aligned as the table changes.

### Added

- Opt-in left/right fixed columns use measured offsets, support custom-row
  helpers and show split groups visually. By default, pinned columns move to
  their edge in activation order; optional per-side `fixedOrder` ranks set their
  order. Use `fixedMode: "in-place"` to pin without changing source order.
  [Guide](docs/fixed-columns.md) · [Example](website/pages/examples/fixed-columns.md).
- Optional `VuetableColumn` declarations offer scoped cell/header templates
  alongside field objects. [Guide](docs/declarative-columns.md) · [Example](website/pages/examples/columns.md).
- Add extra header/subheader and footer rows through additive scoped slots.
- Optional grouped headers calculate spans from visible columns. Group boundary
  classes let CSS separators follow column hiding and reordering.
  [Guide](docs/table-layout.md) · [Example](website/pages/examples/groups.md).
- Public layout/group types, usage guides and an interactive scrolling/layout
  demo cover all three supported Vue runtimes.

### Fixed

- The legacy live `sortOrder` ref and updates from the parent stay synchronized.
- Nullable event prefixes no longer crash Vue 3.
- Fixed headers keep column widths and horizontal scrolling aligned after
  toggling. Scrollbar gutters refresh when rows are replaced, added or removed;
  the right gutter stays opaque and stationary when fixed columns scroll.
- Column visibility controls still refer to the original field positions after
  pinning changes column order. Ordinary tables keep mutable field arrays;
  stateful cells survive fixed-column reordering with `reverse()` or `sort()`.
- Unchanged declarative-column diagnostics no longer repeat on every render;
  stateful headers survive adding or reordering declarations.
- Demo toggles show their active state; column visibility controls are active
  when the corresponding column is visible.

### Docs

- Organized the README with an anchored contents list and task-oriented guides.
- Explained both column APIs, mixin/composable equivalents, grouped slots,
  separators and fixed-column ordering, with interactive examples for Vue 2.6,
  Vue 2.7 and Vue 3. [Guide](docs/mixins-and-composables.md).

### Tests

- Added previously omitted event/render regressions to the packed test matrix.
- Covered declarative columns, dynamic groups, slot precedence and fixed headers;
  exercised grouped-layout demo controls in packed Vue 2.6, Vue 2.7 and Vue 3 apps.

## [1.0.12] - 2026-11-30

Vue 3 apps can opt into a factory with fixed event names. Sorting, pagination and
custom events are corrected, and unrelated parent updates avoid rebuilding rows.

### Added

- Optional `createVuetable()` provides fixed Vue 3 event contracts, with an
  interactive demo and short migration guide.
  [Guide](docs/migration.md) · [Example](website/pages/examples/factory.md).

### Fixed

- Sorting updates synchronously and keeps mutable sort-array identity. Readonly
  and frozen sort orders are not mutated; clearing sorting leaves the parent's
  sort array unchanged. Sort indicators refresh on Vue 2.6, Vue 2.7 and Vue 3.
  [Example](website/pages/examples/sorting.md).
- Pagination metadata respects explicit page size and page number.
- Custom event prefixes work again, and table-event listeners no longer leak
  onto DOM elements.
- Unrelated parent updates avoid unnecessary Vue 2 row renders. Vue 3 rows are
  not rebuilt when only inline event handlers change, including with the standard
  component; migrating to the factory is not required.
- Removed the newly introduced requirement for `Object.entries` and `Object.fromEntries`.

### Tests

- Expanded regression coverage for sorting, pagination, events and rendering.
- Verified packed apps on Vue 2.6.14, Vue 2.7.16 and Vue 3.5.46.

## [1.0.11] - 2026-11-27

One npm package selects the Vue 2 or Vue 3 build automatically. Composables join
the existing mixins, with demos and TypeScript examples for getting started.

### Added

- Automatic Vue 2 / Vue 3 build selection from one npm package.
- Public field and pagination composables alongside existing mixins.
  [Guide](docs/mixins-and-composables.md).
- Demos for all three Vue runtimes, TypeScript examples and contributor guidance.
  [Guide](docs/getting-started.md) · [Example](website/pages/examples/basic.md).

### Fixed

- Corrected custom fields, detail rows and checkbox selection across Vue 2.6,
  Vue 2.7 and Vue 3.
- Corrected package entry points and public declarations for supported Vue versions.

[1.1.0]: https://www.npmjs.com/package/vuetable-next/v/1.1.0
[1.0.12]: https://github.com/Artles777/vuetable-next/compare/1.0.11...1.0.12
[1.0.11]: https://www.npmjs.com/package/vuetable-next/v/1.0.11
