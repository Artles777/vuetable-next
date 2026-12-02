# Changelog

Notable changes to Vuetable Next. Published releases use semantic versions and
dates in `YYYY-MM-DD` format.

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
