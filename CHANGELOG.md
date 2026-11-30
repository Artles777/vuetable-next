# Changelog

Notable changes to Vuetable Next. Published releases use semantic versions and
dates in `YYYY-MM-DD` format.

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

[1.0.12]: https://github.com/Artles777/vuetable-next/compare/1.0.11...1.0.12
[1.0.11]: https://www.npmjs.com/package/vuetable-next/v/1.0.11
