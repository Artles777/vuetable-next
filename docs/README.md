# Documentation

[Package overview](../README.md) · [Release history](../CHANGELOG.md) · [Contributing](../CONTRIBUTING.md)

## Contents

- [Start here](#start-here)
- [Feature guides](#feature-guides)
- [Choose a column API](#choose-a-column-api)
- [Migration and extension](#migration-and-extension)
- [Demos and verification](#demos-and-verification)

---

## Start here

Install and bootstrap the package for your application:

- [Installation](../README.md#install)
- [Vue 2.6 + Composition API](../README.md#vue-26)
- [Vue 2.7](../README.md#vue-27)
- [Vue 3](../README.md#vue-3)
- [Supported and tested versions](../README.md#compatibility)

The new column declarations, grouped layout and fixed columns start with
**1.1.0**. They are opt-in additions; existing field-object tables do not need
to be rewritten. See the [release notes](../CHANGELOG.md#110---2026-12-02).

## Feature guides

| I want to… | Read | Includes |
| --- | --- | --- |
| Define columns and custom cells in the template | [Declarative columns](declarative-columns.md) | `VuetableColumn`, cell/header scopes, props, loops, source precedence, three Vue setups |
| Add a second header, subheader or footer | [Table layout](table-layout.md) | Slot order, shared scope, standard-header preservation, totals and gutter alignment |
| Group columns and style separators | [Groups and separators](table-layout.md#group-columns-without-manual-spans) | Automatic spans, hidden/reordered columns, group-boundary classes and custom group rows |
| Pin columns to the left or right | [Fixed columns](fixed-columns.md) | `fixed`, `fixedMode`, `fixedOrder`, activation order, custom rows, themes and viewport limits |
| Extend a field or pagination component | [Mixins and composables](mixins-and-composables.md) | Mixin-to-composable mapping, paired examples, reactivity and TypeScript |
| Keep the familiar Vuetable-2 API | [Upstream guide](https://vuetable.com/guide/) and [API reference](https://vuetable.com/api/) | Fields, remote data, pagination, sorting, events, methods and detail rows |

All package-specific feature guides include their own contents list. The same
public API applies to Vue 2.6, Vue 2.7 and Vue 3 unless a section explicitly
documents a runtime difference.

## Choose a column API

| Approach | Use when | Example |
| --- | --- | --- |
| `:fields="fields"` | Existing tables or columns driven by configuration | [Object fields](fixed-columns.md#object-fields) |
| `<VuetableColumn>` | You want column metadata and scoped templates together | [Minimal SFC](declarative-columns.md#minimal-sfc-all-three-runtimes) |
| Both together | Field objects own metadata; declarations provide matching templates | [Precedence rules](declarative-columns.md#both-apis-and-precedence) |

This borrows Buefy-style declaration syntax, not the entire Buefy API or theme.
See [migration boundaries](declarative-columns.md#migration-boundaries).

## Migration and extension

- [Move from Vuetable-2](../README.md#moving-an-existing-table): dependency, stylesheet and public imports.
- [Mixins or composables](mixins-and-composables.md#choose-the-matching-helper): keep existing mixins or extend with `setup()`.
- [Vue-specific bootstrap](mixins-and-composables.md#bootstrap-what-differs-between-vue-versions): only Vue 2.6 needs the Composition API plugin.
- [Automatic Vue 3 optimization](../README.md#vue-3-automatic-row-render-optimization): unchanged rows and listener updates; optional `createVuetable()` event contract.
- [Framework entries and types](../README.md#explicit-framework-entries-and-types): root, `/vue2`, `/vue3` and portable declarations.
- [Limitations and security](../README.md#limitations-and-security): runtime support is not a guarantee for every upstream integration.

## Demos and verification

Run the [packed-library showcases](../demo/README.md) to test the same archive
on three isolated Vue runtimes. They are local applications, not a hosted demo.

- [Declarative-column controls](../demo/README.md#declarative-columns)
- [Grouped headers, subheaders and totals](../demo/README.md#grouped-layout-playground)
- [Left/right pinning and ordering](../demo/README.md#pinned-columns-playground)
- [Vue 3 factory playground](../demo/README.md#factory-playground)

For setup, forks, collaborator branches, lint, tests, package checks and browser
verification, follow the [contribution guide](../CONTRIBUTING.md).
