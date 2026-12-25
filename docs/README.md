# Vuetable Next documentation

[Package overview](../README.md) · [Changelog](../CHANGELOG.md) · [Contributing](../CONTRIBUTING.md)

These guides are maintained in the GitHub repository. The
[GitHub Pages website build](github-pages.md) uses these same Markdown guides,
with search, grouped navigation and live demos. GitHub links remain usable
before the website's first deployment; Pages availability is verified separately.

**New application:** [installation and first table](getting-started.md) →
[table basics](table-basics.md) → [styling](theming.md) →
[data and HTTP](data-and-requests.md).

**Existing Vuetable-2 application:** [migration](migration.md).

Follow the sections in order for a new application, or jump straight to the
relevant guide. These guides describe the current source checkout; published
availability and change history are recorded in the changelog.

## Contents

- [1. Install and connect](#1-install-and-connect)
- [2. Choose your styles](#2-choose-your-styles)
- [3. Connect data and HTTP](#3-connect-data-and-http)
- [4. Build your table](#4-build-your-table)
- [5. Extend and type your components](#5-extend-and-type-your-components)
- [6. Run demos and contribute](#6-run-demos-and-contribute)

---

## 1. Install and connect

| Task | Guide |
| --- | --- |
| Install the package | [Installation](getting-started.md#install) |
| Bootstrap Vue 3 | [Vue 3](getting-started.md#vue-3) |
| Bootstrap Vue 2.6 with Composition API | [Vue 2.6](getting-started.md#vue-26) |
| Bootstrap Vue 2.7 | [Vue 2.7](getting-started.md#vue-27) |
| Check supported runtimes | [Compatibility](../README.md#compatibility) |
| Replace Vuetable-2 without rewriting existing tables | [Migration](migration.md) |
| Choose automatic or explicit framework imports | [Selective imports](bundle-size.md#choose-an-entry) |

Existing field-object tables, default styles and public table APIs remain
supported. Additional APIs are optional, not required migration steps.
Moving the application itself to Vue 3 can still require Vue-specific changes
in custom components; see the migration guide for these boundaries.

## 2. Choose your styles

| Task | Guide |
| --- | --- |
| Keep the default theme, including inside Vuetify | [Default styling](theming.md#default-theme-and-vuetify) |
| Own every decorative style | [Unstyled instances](theming.md#unstyled-instances) |
| Set a default for the application | [Application defaults](theming.md#application-defaults) |
| Use Tailwind utilities | [Tailwind CSS](theming.md#tailwind-css) |
| Style pinned cells and custom rows | [Layout and pinned columns](theming.md#layout-and-pinned-columns) |
| Customize pagination and helper components | [Pagination and extensions](theming.md#pagination-and-extensions) |

## 3. Connect data and HTTP

The [data and requests guide](data-and-requests.md) covers local rows, automatic
Axios loading, a custom transport, pagination, request ordering, selection
events and record identity. No manual Axios import is needed for the default
transport. Local data and a custom `http-fetch` do not load that adapter.

For startup versus total download costs and bundler limitations, read
[when Axios loads](bundle-size.md#when-axios-loads).

## 4. Build your table

| Task | Guide |
| --- | --- |
| Use familiar fields, sorting, pagination, events and detail rows | [Table basics](table-basics.md) |
| Sort a local array automatically without a data manager | [Automatic local sorting](table-basics.md#automatic-local-sorting) |
| Filter columns with your own controls for local, API or data-manager rows | [Column filters](filtering.md) |
| Keep only one detail row open at a time | [Accordion detail rows](table-basics.md#accordion-detail-rows) |
| Customize sort icons, cell classes and formatter context | [Table basics](table-basics.md#sort-icon-slots) |
| Configure keyboard controls, ARIA and accessible labels | [Accessibility](accessibility.md) |
| Define columns and custom cells together in templates | [Declarative columns](declarative-columns.md) |
| Combine field objects with template declarations | [Precedence rules](declarative-columns.md#both-apis-and-precedence) |
| Add a second header, subheader or footer | [Table layout](table-layout.md) |
| Merge body cells, grouped records and multi-row totals | [Cell merging](cell-spans.md) |
| Group columns and style separators | [Groups and separators](table-layout.md#group-columns-without-manual-spans) |
| Pin columns to either side and control their order | [Fixed columns](fixed-columns.md) |
| Reorder local rows and explicit/declarative columns; automatic or controlled order | [Optional drag-and-drop](drag-and-drop.md) |

Column declarations configure fields and their templates through Vuetable's API.
Existing `:fields="fields"` tables do not need to adopt declarations.

## 5. Extend and type your components

- [Mixins and composables](mixins-and-composables.md): equivalent helpers, paired examples and reactive inputs.
- [Vue-specific bootstrap](mixins-and-composables.md#bootstrap-what-differs-between-vue-versions): the Composition API plugin is needed only for Vue 2.6.
- [TypeScript](../README.md#typescript): included declarations, `import type` and portable versus Vue-native types.
- [TypeScript recipes](typescript.md): optional row/payload generics, inferred composables, typed formatters and compatibility boundaries.
- [Ref interop](mixins-and-composables.md#typescript-ref-interop): `.value`, `watch()` and branded Vue refs.
- [Bundle size](bundle-size.md): local registration, optional lean imports and reproducible measurements.

## 6. Run demos and contribute

Build or deploy the documentation website with the [GitHub Pages guide](github-pages.md).

Run the [packed-library demos](../demo/README.md) against isolated Vue 2.6,
Vue 2.7 and Vue 3 consumers. These are local applications, not a hosted service.

- [Declarative columns](../demo/README.md#declarative-columns)
- [Grouped layout](../demo/README.md#grouped-layout-playground)
- [Pinned columns](../demo/README.md#pinned-columns-playground)
- [Vue 3 factory playground](../demo/README.md#factory-playground)
- [Unstyled and Tailwind playground](../demo/README.md#unstyled-and-tailwind-playground)

For fork and collaborator workflows, checks, packaging and browser verification,
follow [Contributing](../CONTRIBUTING.md). For fixes and release history, use the
[changelog](../CHANGELOG.md).
