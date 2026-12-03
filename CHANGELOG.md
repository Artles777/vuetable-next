# Changelog

Notable changes to Vuetable Next. Published releases use semantic versions and
dates in `YYYY-MM-DD` format.

## [1.2.0] - 2026-12-03

### Fixed

- Keep fixed-header column boundaries aligned with body cells, grouped headers
  and totals, including unstyled tables and internal scrollbar gutters.
- Keep demo runtime selection separate from feature-demo navigation, and place
  raw-table and Tailwind dark-mode controls beside the previews they affect.
- Snapshot request headers before deferred Axios dispatch so reusing and updating
  a header object cannot alter an already-started request.

### Added

- Opt-in unstyled tables, pagination and extension helpers, with per-instance
  overrides and application-level defaults; preserve existing styled behavior.
- Optional Tailwind class presets and separate structural/decorative stylesheets,
  with three-runtime theme demos and complete configuration examples.
- Component-only Vue 2 / Vue 3 imports and reproducible bundle-size reports that
  distinguish initial JavaScript, deferred transport code and total transfer.

### Changed

- Load the default Axios transport when an API request actually uses it; local
  data and custom transports do not initiate the default adapter load.
- Reduce published development-only baggage while retaining compatible root
  imports, installers, supported runtimes and remote-table contracts.

### Documentation

- Organize setup, styling, data/HTTP, table capabilities, TypeScript and
  contributor guides by task; keep release and bug-fix history in this changelog.
- Explain included TypeScript declarations and public `import type` usage,
  with checked field, instance, pagination and generic column-scope examples;
  clarify the remaining permissive legacy extension points.

## [1.1.1] - 2026-12-02

### Fixed

- Ignore superseded API responses so rapid filtering cannot restore old rows or
  pagination after a newer empty result
  ([upstream vuetable-2 #618](https://github.com/ratiw/vuetable-2/issues/618)). Guard
  queued completion events, reentrant handlers and unmounting; isolate request
  options for overlapping GET/POST loads and preserve custom transport callbacks.
- Prevent Vuetify 2 color utilities from filling the built-in Semantic UI table
  and sorting/drag icons with solid backgrounds
  ([upstream vuetable-2 #691](https://github.com/ratiw/vuetable-2/issues/691)).
  Preserve existing default classes, fixed-header styling and explicit custom
  theme overrides; the correction is scoped to Vuetify application containers.
- Keep custom-field component state attached to record identity during pagination
  and row reordering, rather than reusing the previous row position's state
  ([upstream vuetable-2 #737](https://github.com/ratiw/vuetable-2/issues/737)). Custom
  fields loading data in `mounted` no longer show the previous page's result for
  new record IDs. Refreshing the same record preserves its instance.
- Include the complete row as the third `checkbox-toggled` event argument on
  selection and deselection
  ([upstream vuetable-2 #716](https://github.com/ratiw/vuetable-2/issues/716)). Keep
  the existing checked/field-name arguments and the select-all event unchanged.

### Documentation

- Clarify supported programmatic row ordering and the icon-only `__handle` field
  from [upstream #612](https://github.com/ratiw/vuetable-2/issues/612); include a
  local-data example and distinguish future drag-and-drop from current behavior.
- Explain overlapping requests, latest-load ownership, loading events and the
  boundaries of response suppression versus transport cancellation.
- Explain `track-by` defaults, internal row keys, missing-ID limitations and when
  custom-field loaders need watchers, with examples for all supported Vue versions.
- Clarify numeric `initial-page`, deferred loading, `reload()` versus `refresh()`
  and query-parameter overrides.
- Document checkbox event argument order and how to receive the selected row.

### Tests

- Verify zero-based API requests, page controls, navigation boundaries and
  reset behavior from [upstream #627](https://github.com/ratiw/vuetable-2/issues/627),
  with documentation distinguishing table `initial-page` / `first-page` and
  paginator `first-page`. No runtime correction was needed for this scenario.
- Cover deletion of the final local record from
  [upstream #631](https://github.com/ratiw/vuetable-2/issues/631): array mutation,
  replacement, data-manager refresh, empty state and adding records again. The
  reported stale-row behavior did not reproduce; no runtime change was needed.
- Verify literal filter values, including `%`, and configurable repeated query
  keys from [upstream #646](https://github.com/ratiw/vuetable-2/issues/646) and
  [#650](https://github.com/ratiw/vuetable-2/issues/650). No runtime correction
  was needed for parameter transport; server-side matching remains API-owned.
- Protect the already-working API `initial-page` behavior described in
  [upstream vuetable-2 #727](https://github.com/ratiw/vuetable-2/issues/727): verify
  GET/POST, custom query parameters and deferred loading on Vue 2.6, Vue 2.7 and
  Vue 3. No runtime fix was needed for the reported scenario.

## [1.1.0] - 2026-12-02

### Added

- Opt-in left/right fixed columns with measured offsets, custom-row helpers and
  visual group fragments; includes a three-runtime scrolling playground.
- Move fixed columns to their respective edge by default, with optional
  per-side `fixedOrder` ranks and activation-order defaults; use
  `fixedMode: "in-place"` to preserve source order without disabling pinning.
- Optional `VuetableColumn` declarations with scoped cell/header templates,
  alongside the existing field-object API.
- Extra header/subheader and footer rows through additive scoped slots.
- Opt-in grouped column headers with automatic visible-column spans.
- Group boundary classes for CSS separators that follow hiding and reordering.
- Public layout/group types, usage guides and a three-runtime interactive demo.

### Fixed

- Preserve the legacy live `sortOrder` ref and parent-update synchronization.
- Render nullable event prefixes without crashing Vue 3.
- Include previously orphaned event/render regressions in the packed matrix.
- Keep fixed-header column layout and horizontal scrolling aligned after toggling.
- Refresh fixed-header scrollbar gutters when rows are replaced, added or removed.
- Keep the right scrollbar gutter opaque and stationary when fixed columns scroll.
- Preserve source-index column visibility controls when fixed columns change order.
- Preserve mutable field arrays on ordinary tables and stateful cell identities
  when fixed columns are reordered with `reverse()` or `sort()`.
- Avoid repeating unchanged declarative-column diagnostics on every render.
- Retain stateful column headers when declarations are added or reordered.
- Show active toggle states in the interactive demo; column visibility controls
  are active when their columns are visible.

### Tests

- Cover declarative columns, dynamic groups, slot precedence and fixed headers.
- Exercise grouped-layout demo controls in packed Vue 2.6, Vue 2.7 and Vue 3 apps.

### Documentation

- Organize the README with an anchored contents list and task-oriented guides.
- Document both column APIs, mixin/composable equivalents, grouped slots,
  separators, fixed-column ordering and interactive examples for all three runtimes.

## [1.0.12] - 2026-11-30

### Added

- Optional `createVuetable()` for Vue 3 fixed event contracts, with an interactive
  demo and a short migration guide.

### Fixed

- Restore synchronous sorting updates and preserve mutable sort-array identity.
- Keep readonly and frozen sort orders isolated from table mutations.
- Leave the parent's sort array unchanged when clearing the table's sorting.
- Refresh sort indicators correctly on Vue 2.6, Vue 2.7 and Vue 3.
- Respect explicit page size and page number in pagination metadata.
- Restore custom event prefixes and prevent table-event listeners leaking to DOM.
- Avoid unnecessary Vue 2 row renders on unrelated parent updates.
- Avoid rebuilding unchanged Vue 3 rows when only inline event handlers change,
  including with the standard component; no factory migration is required.
- Remove the new requirement for `Object.entries` and `Object.fromEntries`.

### Tests

- Expand regression coverage for sorting, pagination, events and rendering.
- Verify packed consumers on Vue 2.6.14, Vue 2.7.16 and Vue 3.5.46.

## [1.0.11] - 2026-11-27

### Added

- Automatic Vue 2 / Vue 3 build selection from one npm package.
- Public field and pagination composables alongside existing mixins.
- Three-runtime demos, TypeScript examples and contributor documentation.

### Fixed

- Compatibility of custom fields, detail rows and checkbox selection across
  Vue 2.6, Vue 2.7 and Vue 3.
- Package entry points and public declarations for supported Vue versions.

[1.1.0]: https://www.npmjs.com/package/vuetable-next/v/1.1.0
[1.0.12]: https://github.com/Artles777/vuetable-next/compare/1.0.11...1.0.12
[1.0.11]: https://www.npmjs.com/package/vuetable-next/v/1.0.11
