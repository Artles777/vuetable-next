# Vuetable Next

![Vuetable Next — one familiar table API for Vue 2.6, Vue 2.7 and Vue 3](https://raw.githubusercontent.com/Artles777/vuetable-next/main/docs/images/hero.svg)

**A familiar table API. A smoother path from Vue 2 to Vue 3.**

Data tables, custom fields, selection, pagination and expandable rows — across Vue generations.

[![Vue 2.6, Vue 2.7 and Vue 3](https://img.shields.io/badge/Vue-2.6%20%7C%202.7%20%7C%203-41b883?style=flat-square)](#compatibility)
[![vuetable-2-compatible API](https://img.shields.io/badge/API-vuetable--2-35495e?style=flat-square)](https://vuetable.com/guide/)
[![MIT license](https://img.shields.io/badge/license-MIT-438b70?style=flat-square)](https://github.com/Artles777/vuetable-next/blob/main/LICENSE)

## Contents

- [Why Vuetable Next?](#why-vuetable-next)
- [Quick start](#quick-start): [install](#install) · [Vue 3](#vue-3) · [Vue 2.6](#vue-26) · [Vue 2.7](#vue-27)
- [Compatibility](#compatibility)
- [Features in 1.1.0](#features-in-110): [declarative columns](#declarative-columns-opt-in) · [grouped headers and slots](#grouped-headers-and-extra-rows-opt-in) · [fixed columns](#fixed-columns-opt-in)
- [Documentation and migration](#documentation-and-migration): [upstream API](#familiar-vuetable-2-documentation) · [performance](#vue-3-automatic-row-render-optimization) · [migration](#moving-an-existing-table) · [API request ordering](#overlapping-api-requests) · [initial page](#initial-page-in-api-mode) · [checkbox events](#checkbox-events-and-row-data) · [row identity](#row-identity-and-custom-field-loading) · [row order](#row-order-and-drag-handles) · [mixins and composables](#mixins-or-composables) · [TypeScript](#explicit-framework-entries-and-types)
- [Semantic UI and Vuetify styles](#semantic-ui-and-vuetify-styles)
- [Live demos](#live-demos) · [screenshots](#screenshots)
- [Development and checks](#development-and-checks) · [contributing](#contributing)
- [Limitations and security](#limitations-and-security) · [license and credits](#license-and-credits)

**First time here?** Start with your Vue version in [Quick start](#quick-start).
For task-oriented guides and complete API examples, open the [documentation index](https://github.com/Artles777/vuetable-next/blob/main/docs/README.md).
For release history, see the [changelog](https://github.com/Artles777/vuetable-next/blob/main/CHANGELOG.md).

---

## Why Vuetable Next?

`vuetable-next` is a fork of `vuetable-2`, built around `vue-demi` to retain a
familiar table API while supporting both Vue 2 and Vue 3 applications.

| One table API | Framework-aware packaging | Built to extend |
| --- | --- | --- |
| Local or remote data, field definitions, events and instance methods | One package with automatic Vue 2 / Vue 3 build selection | Custom fields, legacy mixins, detail rows and pagination components |

- **Keep familiar concepts.** Use the original Vuetable-2 documentation as the API reference.
- **Move at your own pace.** Vue 2.6, Vue 2.7 and Vue 3 use the same root import.
- **Choose your integration.** Local components, global registration, ESM and CommonJS are supported.
- **Keep dependencies shared.** Vue, `vue-demi` and Axios are external, not private copies embedded in the bundle.
- **Use TypeScript.** Portable root declarations work across supported Vue generations; the explicit Vue 3 entry provides richer generated types.

> **Compatibility note:** releases from `1.0.11` onward include the Vue 2.6 / Vue 2.7 / Vue 3 packaging,
> public composables and portable declarations described here. The older
> `1.0.10` release does not contain these compatibility changes.

---

## Quick start

### Install

Install the latest stable release:

```sh
npm install vuetable-next@latest
```

`@latest` uses the package's current npm `latest` tag, so this command does not
need to change for each release. Your application's lockfile records the resolved version.

For Vue 2.6, also install the Composition API plugin:

```sh
npm install @vue/composition-api
```

**Developing or testing a local revision?** From a checkout of this repository:

```sh
npm install --legacy-peer-deps --package-lock=false
npm pack
```

Then install the generated archive from your application directory, replacing
`VERSION` with the version in the filename printed by `npm pack`:

```sh
npm install /absolute/path/to/vuetable-next/vuetable-next-VERSION.tgz
```

`npm pack` runs the dual build and package checks through `prepack`. The archive
uses the version currently declared in `package.json`; it does not publish anything.

### Vue 3

Import the table and stylesheet, then pass your fields and rows. This example
uses local data and does not need a backend.

**`App.vue`**

```vue
<script setup lang="ts">
import { ref } from "vue";
import Vuetable from "vuetable-next";
import "vuetable-next/style.css";

const fields = ["__checkbox", "name", "email"];
const rows = ref([
  { id: 1, name: "Alex Morgan", email: "alex@example.com" },
  { id: 2, name: "Sam Rivera", email: "sam@example.com" }
]);
</script>

<template>
  <Vuetable
    :fields="fields"
    :data="rows"
    :api-mode="false"
    track-by="id"
  />
</template>
```

**`main.ts`**

```ts
import { createApp } from "vue";
import App from "./App.vue";

createApp(App).mount("#app");
```

Prefer global registration? Import `Vuetable` in your entry point and call
`createApp(App).use(Vuetable).mount("#app")` instead. The plugin registers the
table and its companion components.

### Vue 2.6

Register Composition API **before mounting the application**.

**`main.js`**

```js
import Vue from "vue";
import VueCompositionAPI from "@vue/composition-api";
import App from "./App.vue";
import "vuetable-next/style.css";

Vue.use(VueCompositionAPI);

new Vue({ render: createElement => createElement(App) }).$mount("#app");
```

**`App.vue`**

```vue
<template>
  <Vuetable
    :fields="fields"
    :data="rows"
    :api-mode="false"
    track-by="id"
  />
</template>

<script>
import Vuetable from "vuetable-next";

export default {
  components: { Vuetable },
  data () {
    return {
      fields: ["__checkbox", "name", "email"],
      rows: [
        { id: 1, name: "Alex Morgan", email: "alex@example.com" },
        { id: 2, name: "Sam Rivera", email: "sam@example.com" }
      ]
    };
  }
};
</script>
```

### Vue 2.7

Use the same `App.vue` as Vue 2.6, but **do not install or register
`@vue/composition-api`**: Vue 2.7 provides the API natively.

**`main.js`**

```js
import Vue from "vue";
import App from "./App.vue";
import "vuetable-next/style.css";

new Vue({ render: createElement => createElement(App) }).$mount("#app");
```

For global registration on either Vue 2 version, import `Vuetable` in your
entry point and call `Vue.use(Vuetable)` before creating the root instance.

---

## Compatibility

| Application runtime | Declared support | Tested runtime | Composition API plugin |
| --- | --- | --- | --- |
| Vue 2.6 | `^2.6.14` | `2.6.14` | Install `@vue/composition-api` |
| Vue 2.7 | Included in the Vue 2 range | `2.7.16` | Not needed |
| Vue 3 | `^3.5.3` | `3.5.46` | Not needed |

The package contains separately compiled Vue 2 and Vue 3 render functions.
`vue-demi` selects the correct build for the installed runtime; no application
alias or manual dependency patch is needed for normal root imports.

Checks cover actual rendering, reactive data updates, legacy field mixins, custom
fields, checkbox selection, events, detail-row parent access, component methods,
teardown, module resolution and public declarations. Vue 2.6 is also checked with
a webpack 4 consumer toolchain. This is not a claim that every upstream example
or every possible consumer integration has been exhaustively tested.

---

## Features in 1.1.0

The new column, layout and pinning APIs are additive. Existing `fields` tables
keep working without migration. See [1.1.0 release notes](https://github.com/Artles777/vuetable-next/blob/main/CHANGELOG.md#110---2026-12-02).

### Declarative columns (opt-in)

For left/right column pinning, dynamic group headers and custom totals, see
[fixed columns](https://github.com/Artles777/vuetable-next/blob/main/docs/fixed-columns.md) and [table layout](https://github.com/Artles777/vuetable-next/blob/main/docs/table-layout.md).

Alongside the existing `fields` API, declarations can provide column metadata and
scoped templates. Import `Vuetable, { VuetableColumn }` from `vuetable-next`:

```vue
<Vuetable :data="rows" :api-mode="false">
  <VuetableColumn field="name" label="Customer" sortable width="180px">
    <template #default="{ row }"><strong>{{ row.name }}</strong></template>
  </VuetableColumn>
</Vuetable>
```

See the [declarative columns guide](https://github.com/Artles777/vuetable-next/blob/main/docs/declarative-columns.md) for all three
runtime setups, both APIs, precedence and migration limits. This is additive,
not full Buefy compatibility; existing `fields` tables need no migration.
The [shared showcase](https://github.com/Artles777/vuetable-next/blob/main/demo/README.md#declarative-columns) has interactive controls.

### Grouped headers and extra rows (opt-in)

Keep the standard sortable header and add subheaders or totals with
`beforeHeader`, `afterHeader`, `beforeFooter` and `afterFooter`. Enable
`group-by="headerName"` for field objects or `group-by="group"` for declarative
columns. Visible groups calculate their own spans and expose semantic boundary
classes when columns are hidden or reordered.

See [table layout and grouped headers](https://github.com/Artles777/vuetable-next/blob/main/docs/table-layout.md) for slot scope,
precedence, gutter alignment and migration examples. Available starting with `1.1.0`.

### Fixed columns (opt-in)

Pin multiple columns on either side with `fixed: "left"` or `fixed: "right"`.
Pinned columns move to their edge by default; `fixedOrder` sets their rank from
that edge, and automatic ranks follow pin activation order. Choose
`fixed-mode="in-place"` to keep the original column positions.


For example, with object fields:

```js
const fields = [
  { name: "customer", title: "Customer", fixed: "left", width: "180px" },
  { name: "campaign", title: "Campaign", width: "320px" },
  { name: "revenue", title: "Revenue", fixed: "right", fixedOrder: 1, width: "130px" }
];
```

The same metadata works on `VuetableColumn`. Generated headers, grouped headers,
custom subheaders and totals can share pinning styles through the public slot
helpers. See the [fixed columns guide](https://github.com/Artles777/vuetable-next/blob/main/docs/fixed-columns.md) for ordering,
custom rows, theme variables and viewport limits, then try the
[scrolling playground](https://github.com/Artles777/vuetable-next/blob/main/demo/README.md#pinned-columns-playground).

---

## Documentation and migration

### Familiar Vuetable-2 documentation

Start with the original [Vuetable-2 guide](https://vuetable.com/guide/) and
[API reference](https://vuetable.com/api/) for fields, API mode, sorting,
pagination, events, methods, custom fields and detail rows.

The table API is intended to stay familiar on Vue 2 and Vue 3. Framework-level
differences still apply: use Vue 3 slot/render-function conventions in your own
components, and follow the setup instructions for your installed Vue version.

### Vue 3: automatic row-render optimization

The standard `Vuetable` avoids rebuilding unchanged rows when parent updates
only replace event listeners, including inline callbacks. No factory, special
registration or application-side listener caching is required. The outer
component can still update to keep listeners and root attributes current.
Reactive rows, fields and values read by formatters continue to update normally.
External slots are updated conservatively so their content cannot become stale;
this is not a promise to skip renders when table content actually changes.

`createVuetable()` remains optional for declaring a fixed component-event
contract. It is not required for the standard listener-only optimization.

```ts
import { createVuetable } from "vuetable-next";

const AuditTable = createVuetable({
  eventPrefix: "audit:",
  events: ["custom-action"]
});
```

Define the component once at module scope, outside `render()` and `setup()`, then
register it locally or use it directly in `<script setup>`. Keep existing table
props, slots and refs; listen with `@audit:row-clicked` or `@audit:custom-action`.
`events` contains **additional unprefixed** names passed to `fireEvent()`; the
default prefix is `vuetable:`. Vue handles latest listeners, `.once`, errors and
native DOM listeners normally. With an empty prefix, declaring `click` makes
`@click` a component event only, not a root DOM click listener.

The prefix is fixed for each factory component: overriding its `eventPrefix`
prop is unsupported and warns in development. Undeclared factory events also
warn in development. Create another factory for a different prefix or event set.
Factory results are local components, not plugins (`app.use()` is unsupported).
For the generic component, single-word listeners such as `onCustom` are ambiguous:
they fall through to the root DOM element as well as receiving component events.
Use the factory with `events: ["custom"]` when a listener must be component-only.
Explicit Vue DOM listeners such as `on:custom-event` remain DOM listeners.
The generic `Vuetable` remains fully dynamic and warning-free for arbitrary
prefixes/custom events. Vue 2 users keep the generic component:
importing the factory is safe, but calling it throws a Vue-3-only error.

For sorting state, inspect the live table ref’s `sortOrder` or `order`.
`clearSortOrder()` detaches the table’s local order and leaves the owner’s input
array unchanged. For legacy compatibility, when the parent explicitly supplies
`sortOrder`, its next update restores that input; replacing or extending the
input array also resynchronizes the table. Without a supplied `sortOrder`, local
sorting remains local. This behavior applies to Vue 2.6, Vue 2.7 and Vue 3 without
prop-mutation warnings.

### Moving an existing table

1. Replace the `vuetable-2` dependency with the verified `vuetable-next` release or archive.
2. Change root imports to `vuetable-next` and import `vuetable-next/style.css` once.
3. Replace imports from `vuetable-2/src/...` with the named public exports below.
4. Keep existing field definitions, table props and event handlers, then verify your application-specific scenarios.
5. When migrating the application to Vue 3, adapt its own Vue-specific syntax as needed; the package chooses its Vue 3 build automatically.

```ts
import Vuetable, {
  VuetableRowHeader,
  VuetablePagination,
  VuetablePaginationDropdown,
  VuetablePaginationInfo,
  VuetableFieldMixin,
  VuetableFieldCheckboxMixin,
  VuetablePaginationMixin,
  VuetablePaginationInfoMixin
} from "vuetable-next";
```

Built-in field components `VuetableFieldCheckbox`, `VuetableFieldHandle` and
`VuetableFieldSequence`, plus `VuetableColGutter`, are also named exports.
Internal `.vue` source paths are not public package entry points.

### Semantic UI and Vuetify styles

The built-in class defaults target Semantic UI. Include your Semantic UI theme
and import the library stylesheet once:

```js
import "vuetable-next/style.css";
```

Vuetify 2 uses generic `blue` and `grey` utility classes that can otherwise
paint the table and sorting/drag icons with solid backgrounds
([upstream vuetable-2 #691](https://github.com/ratiw/vuetable-2/issues/691)).
Inside Vuetify's `.v-application` container, the library protects its built-in
defaults: the table stays white with the standard Semantic UI blue top border,
and the icons keep transparent backgrounds. This also covers the separate
header/body tables used by fixed headers. Outside Vuetify, the existing theme
classes and styling are unchanged.

Explicit `css` entries remain application-owned and are not rewritten. For a
custom theme, supply its table and icon classes through the existing `css` prop:

```vue
<Vuetable
  :fields="fields"
  :css="{ tableClass: 'my-table', sortableIcon: 'my-sort-icon' }"
/>
```

An explicitly supplied `tableClass` containing `blue` still opts into that
class's framework styles; remove conflicting utilities from your custom theme
or resolve their cascade in application CSS. The compatibility correction is
not a replacement for a full Vuetify table theme.

### Overlapping API requests

API tables apply results from the **most recently started load**, not whichever
response happens to arrive last. This applies to Vue 2.6, Vue 2.7 and Vue 3,
including `createVuetable()` and custom `http-fetch` transports.

For example, searching `Ju` and then `Junaid` can produce two overlapping
requests. If the `Junaid` response is empty, a slower `Ju` response must not bring
the previous rows back. This fixes the request-ordering scenario reported in
[upstream vuetable-2 #618](https://github.com/ratiw/vuetable-2/issues/618).

```js
methods: {
  async searchChanged(value) {
    this.filters.search = value
    await this.$nextTick()
    await this.$refs.table.refresh()
  }
}
```

Bind `filters` with `:append-params="filters"`. `refresh()` resets to `first-page`;
`reload()` keeps the current page. No debounce or cancellation setup is required
for correct response ordering. Debouncing remains an optional application-level
way to reduce network traffic.

- Obsolete responses do not replace rows or pagination, invoke the response
  transform/custom completion callbacks, or emit new success/error/completion
  events. Already-emitted events are not undone.
- Starting another load inside a loading/completion handler also supersedes the
  older operation. Its remaining work and queued pagination/loaded events are
  skipped; an old response cannot finish a newer load's spinner.
- Unmounting, `resetData()` or an explicit non-null `setData()` invalidates pending
  responses. Overlapping asynchronous data-manager results follow the same rule.
- Each request receives its own top-level options and query parameters; POST
  requests do not remove `params` from the supplied `http-options` object.
- Requests are **not automatically cancelled** on the server. `instanceFetch`
  remains the raw transport promise; it can still settle even when the table
  ignores that request's result. The promise returned by `reload()` / `loadData()`
  still waits for its own request. Arbitrary async side effects inside your own
  callbacks remain your application's responsibility.

This is response-order protection, not server-side filtering: the API must still
return the correct records and pagination for the requested filter.

### Initial page in API mode

Use a numeric binding to start the first API request on another page:

```vue
<Vuetable
  ref="table"
  api-url="/api/articles"
  :fields="fields"
  :initial-page="3"
/>
```

The first request sends `page=3`, not an initial page-one request followed by
page three. This works with GET, POST, custom `queryParams` mappings/callbacks,
and all three supported Vue runtimes. Your server must honor the page parameter
and return matching rows and pagination metadata.

- `initial-page` defaults to `1` and initializes the table when it is created;
  it is not a controlled current-page prop. Changing it later does not navigate.
- `reload()` loads the current page. With `:load-on-start="false"`, calling
  `reload()` for the first time still uses `initial-page`.
- `refresh()` intentionally resets to `first-page` (default `1`). Sorting and a
  changed `api-url` with `reactive-api-url` enabled also reset the page.
- If a saved page number or URL arrives asynchronously, use `v-if` to create the
  table only after both are ready. Otherwise an initial value of `1` can already
  have been read, or a later URL change can trigger a reset.
- A `queryParams` callback owns the generated parameters; forward its `page`
  argument. Avoid a conflicting page key in `append-params`, whose values
  override generated query parameters.

[Upstream vuetable-2 #727 — initial-page not working](https://github.com/ratiw/vuetable-2/issues/727)
reports page one being requested despite an initial page of three. This symptom
does **not** reproduce in this fork's current implementation. Regression tests
verify the first request, rendered rows and pagination event across Vue 2.6,
Vue 2.7 and Vue 3; no runtime behavior was changed for this issue.

#### Zero-based API pagination

For an API whose first page index is `0`, configure the table and the separate
pagination component consistently:

```vue
<Vuetable
  ref="table"
  api-url="/api/articles"
  :fields="fields"
  pagination-path="pagination"
  :initial-page="0"
  :first-page="0"
  @vuetable:pagination-data="onPaginationData"
/>
<VuetablePagination
  ref="pagination"
  :first-page="0"
  @vuetable-pagination:change-page="onChangePage"
/>
```

```js
onPaginationData(data) {
  this.$refs.pagination.setPaginationData(data);
},
onChangePage(page) {
  this.$refs.table.changePage(page);
}
```

The handlers belong in the application's `methods`. `initial-page` controls the
first request; the table's `first-page` controls reset/navigation boundaries;
the paginator's `first-page` controls emitted page indices. Setting only the
table's `first-page` does not replace its default `initial-page="1"` behavior.
`VuetablePaginationDropdown` accepts the same numeric `first-page` setting.

API pagination metadata must use the same zero-based convention: for three
pages, return `current_page` in `0..2` and `last_page: 2`, not `3`. Visible page
labels remain human-readable `1`, `2`, `3`; their request indices are `0`, `1`,
`2`. Forward `vuetable:pagination-data` explicitly; a separate paginator is not
automatically connected to the table.

[Upstream #627](https://github.com/ratiw/vuetable-2/issues/627) reports confusion
about this configuration. The configured API flow works in the current package;
the behavior is covered by regression tests rather than a runtime correction.

### Checkbox events and row data

The built-in `__checkbox` field emits `vuetable:checkbox-toggled` when an
individual row is checked or unchecked. The handler receives three arguments:

```js
function onCheckboxToggled(checked, fieldName, rowData) {
  console.log(checked, fieldName, rowData.id);
}
```

```vue
<Vuetable
  :fields="['__checkbox', 'name']"
  :data="rows"
  :api-mode="false"
  @vuetable:checkbox-toggled="onCheckboxToggled"
/>
```

The same signature applies on Vue 2.6, Vue 2.7 and Vue 3:

- `checked` is the new boolean state.
- `fieldName` is the normalized checkbox field name, not the record or its ID.
- `rowData` is the complete current-row object, using your configured `track-by`
  identifier. It is supplied on both selection and deselection, after the
  table's selected IDs have been updated.

Existing handlers taking only `(checked, fieldName)` can continue to ignore the
third argument. Do not treat the first argument (`$event` in an inline listener)
as the row: it is the boolean. A custom `event-prefix` changes the event name,
not the argument order.

`vuetable:checkbox-toggled-all` remains a separate bulk event with only the
`checked` boolean; there is no single row associated with select-all.

This corrects the missing row payload described in
[upstream vuetable-2 #716](https://github.com/ratiw/vuetable-2/issues/716). Earlier
builds passed the row into the table's checkbox handler but dropped it when
emitting the outward event. The correction is included in [1.1.1](CHANGELOG.md#111---2026-12-02).

### Row identity and custom-field loading

**`track-by` selects the identifier; `rowKeys` is the internal render identity.**
`track-by` is an existing public prop naming the record property used for
identity. It defaults to `"id"` and is also used by row selection and expanded
details. The internal computed `rowKeys` derives Vue render keys from those
values; it is not another prop you need to supply. Neither mechanism searches
the API or generates a business ID for your records.

#### Can I omit track-by?

Yes, if your records already contain stable, unique `id` values. These two
declarations are equivalent on Vue 2.6, Vue 2.7 and Vue 3:

```vue
<!-- rows: [{ id: 101, name: "Ada" }, { id: 102, name: "Sam" }] -->
<Vuetable :fields="fields" :data="rows" :api-mode="false" />
<Vuetable :fields="fields" :data="rows" :api-mode="false" track-by="id" />
```

If the identifier has another name, specify it explicitly:

```vue
<!-- rows: [{ articleId: "article-101", title: "First article" }] -->
<Vuetable
  :fields="fields"
  :data="rows"
  :api-mode="false"
  track-by="articleId"
/>
```

The lookup is the direct property `row[trackBy]`, not a nested path. For example,
`track-by="article.id"` refers to a literal property named `"article.id"`; it
does not read `row.article.id`. Normalize nested API identifiers to a top-level
property when needed.

#### Can I omit the identifier itself?

Ordinary cells can still render without IDs, but that is not equivalent to
having reliable record identity. Give every record a stable, unique identifier:
it must be unique across pages, not a row number starting again on each page.
Use string or finite-number IDs (`0` and the empty string are supported). Rows
with missing, unsupported or duplicated IDs retain positional fallback behavior;
they cannot reliably preserve record-specific component state across pages.
Selection and expanded details also need unique IDs; positional render fallback
does not provide them. Do not generate a fresh random ID on every refresh or use
the array index as a substitute for a persistent record ID.

#### Why not just use the row index?

Vue uses keys to decide which rendered component belongs to which item; see
[maintaining state with key](https://vuejs.org/guide/essentials/list.html#maintaining-state-with-key).
An index identifies a position, not a record: row zero on page two is usually a
different record from row zero on page one. Reusing the positional component can
therefore reuse its old local state as well.

The internal key calculation separates numeric and string IDs, keeps fallback
keys separate from real IDs, and handles every duplicate consistently. It uses
two linear passes, cached in a computed value. Replacing it with
`row[trackBy] || index` would lose valid `0`/empty-string IDs and reintroduce key
collisions; the extra handling is deliberate, not extra configuration for users.

#### Pagination fix: upstream issue #737

The symptom reported in
[vuetable-2 #737 — calling api in component field error with pagination](https://github.com/ratiw/vuetable-2/issues/737)
was that a custom field fetching data in `mounted` kept showing the first page's
result after moving to the second page. We reproduced the same symptom in this
fork and corrected its positional row keys. This fix is recorded under
[1.1.1](CHANGELOG.md#111---2026-12-02); it does not change the upstream repository.

Stateful cells follow their record when rows reorder. Changing pages to different
record IDs creates new cell instances, so a custom field that loads data in
`mounted` loads it for the new record instead of retaining the previous page's
result. Refreshing the same ID preserves its component state.
Expanded details also receive record-specific keys so they cannot display another
record's cached content. Vue 2 may recreate expanded detail components when rows
reorder; do not rely on their local state surviving a reorder.

If the loaded data also depends on a property that can change **without changing
the record ID**, watch that property in your custom component and reload there.
`mounted` runs once per component instance, not on every data refresh. Cancel or
ignore stale asynchronous requests when their component is unmounted or their
input changes.

### Row order and drag handles

**Programmatic row reordering is supported; built-in drag-and-drop is not.**
In local data mode, the table displays rows in the order supplied through `data`.
Replace that array with a reordered copy to move records. Use unique, stable
`track-by` values, not array positions, so selection and record identity keep
following the same records.

```vue
<template>
  <div>
    <button type="button" @click="moveRow(0, 1)">Move first row down</button>
    <Vuetable :fields="fields" :data="rows" :api-mode="false" track-by="id" />
  </div>
</template>

<script>
import Vuetable from "vuetable-next"

export default {
  components: { Vuetable },
  data() {
    return {
      fields: ["name"],
      rows: [{ id: 1, name: "Alice" }, { id: 2, name: "Bob" }]
    }
  },
  methods: {
    moveRow(fromIndex, toIndex) {
      if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex) ||
          fromIndex < 0 || toIndex < 0 ||
          fromIndex >= this.rows.length || toIndex >= this.rows.length) return
      const reordered = [...this.rows]
      const [record] = reordered.splice(fromIndex, 1)
      reordered.splice(toIndex, 0, record)
      this.rows = reordered
    }
  }
}
</script>
```

This Options API example works on Vue 2.6, Vue 2.7 and Vue 3 with the appropriate
[runtime bootstrap](#quick-start). Vue 3 `createVuetable()` tables use the same
data-order behavior. Expanded detail components have the Vue 2 lifecycle
limitation described in [row identity](#row-identity-and-custom-field-loading).

The legacy `__handle` field renders a handle icon with the `.handle-icon` class.
It does **not** initialize SortableJS, attach drag listeners, update the data array
or save a new order. The question in
[upstream vuetable-2 #612](https://github.com/ratiw/vuetable-2/issues/612) concerns
this distinction. External drag integrations must synchronize application data,
not only move DOM elements, and must account for expanded detail and empty rows.
No ready-made SortableJS adapter is shipped or documented as supported.

In API mode the server controls returned order. Persisting a move, handling
pagination/filtering/sorting conflicts and retaining that order after a reload
are application/server responsibilities. An opt-in drag-and-drop feature is
planned for a future feature release, not included in the current bugfix release.

### Mixins or composables?

Keep legacy mixins for existing Options API components, or choose a composable
for new `setup()` components. Both styles are supported on all three runtimes.

| Existing mixin | Composable alternative |
| --- | --- |
| `VuetableFieldMixin` | `useVuetableField` |
| `VuetableFieldCheckboxMixin` | `useVuetableFieldCheckbox` |
| `VuetablePaginationMixin` | `useVuetablePagination` |
| `VuetablePaginationInfoMixin` | `useVuetablePaginationInfo` |

```js
import {
  useVuetableField,
  useVuetableFieldCheckbox,
  useVuetablePagination,
  useVuetablePaginationInfo
} from "vuetable-next";
```

See [Mixins and composables](https://github.com/Artles777/vuetable-next/blob/main/docs/mixins-and-composables.md) for paired component
examples, props, event wiring, pagination data, and complete Vue 2.6 / Vue 2.7 /
Vue 3 startup examples. Vue 2.6 registers `@vue/composition-api` once; Vue 2.7 and
Vue 3 do not need that plugin. Existing mixins remain public — no forced migration.

### Explicit framework entries and types

Usually the root import is all you need. If your bundler needs an explicit target:

```ts
import VuetableForVue2 from "vuetable-next/vue2";
import VuetableForVue3 from "vuetable-next/vue3";
import type { VuetableInstance } from "vuetable-next";
```

Choose **only the entry matching your application**, not both. Both entries
provide default and named exports in ESM and CommonJS formats. Root and `/vue2`
declarations are portable; `/vue3` exposes the richer generated Vue 3 types.
Portable composable refs support `.value`, reactive inputs and template usage.
For native Vue 3 branded `Ref`/`ComputedRef` types or direct-ref `watch()`
inference, import from `/vue3`; with the root entry, watch a getter instead.
See the [typing examples](https://github.com/Artles777/vuetable-next/blob/main/docs/mixins-and-composables.md#typescript-ref-interop).

---

## Live demos

From a checkout, using Node.js 22:

```sh
npm install --legacy-peer-deps --package-lock=false
npm run demo
```

Wait until the terminal prints **three verified applications**, then open the
printed HTTP address. Keep this terminal running while using the demo. Do not
open `index.html` or `demo/showcase.html` as a local file: they are build inputs,
not standalone demo pages. These are local development URLs, not a hosted demo;
another developer runs the same commands on their own computer.

If the default port is already in use, choose one explicitly with
`npm run demo -- --port 8001`. The command never stops an existing server.

The demo command packs the library, checks that same archive in isolated Vue
2.6, Vue 2.7 and Vue 3 consumers, and serves their interactive showcases. Open
the local URL printed by the command and choose a runtime. Initial setup needs
network access to install the temporary consumers.

Try selecting and clearing rows, replacing data, opening details, and reloading.
The live state panel shows the runtime version, selected IDs, emitted custom
events and any captured runtime errors.

On the Vue 3 page, choose **Factory playground** (`/vue-3/factory/`) for the
interactive `createVuetable()` demo: sortable and paginated orders, checkboxes,
details, custom row actions, and measured generic-versus-factory listener updates
(both avoid rebuilding unchanged rows in the listener-only scenario).
It uses the same freshly packed archive; Vue 2 pages keep the generic component.

For source-level Vue 3 development, `npm run dev` starts the Vite demo. The legacy
`dev:2` source demo is not the cross-version compatibility gate; use the packed
demo and consumer matrix for Vue 2 verification.

---

## Screenshots

### Vue 3 · selection and expandable details

![Real Vuetable Next component on Vue 3, with a selected row and expanded detail](https://raw.githubusercontent.com/Artles777/vuetable-next/main/docs/images/vue3-table.jpg)

<details>
<summary><strong>See the same component on Vue 2.6 and Vue 2.7</strong></summary>

#### Vue 2.6 + Composition API

![Real Vuetable Next component on Vue 2.6](https://raw.githubusercontent.com/Artles777/vuetable-next/main/docs/images/vue26-table.jpg)

#### Vue 2.7 · native Composition API

![Real Vuetable Next component on Vue 2.7](https://raw.githubusercontent.com/Artles777/vuetable-next/main/docs/images/vue27-table.jpg)

</details>

These are real browser captures of the **same packed library** in three isolated
Vue applications. The surrounding dashboard and green theme are showcase styles,
not a theme automatically installed by the library. No live customer data is used.

---

## Development and checks

Use Node.js 22 for the documented development workflow. See
[CONTRIBUTING.md](https://github.com/Artles777/vuetable-next/blob/main/CONTRIBUTING.md) for complete setup, fork/collaborator Git
commands, linting, regression tests, package validation, the three-runtime matrix,
type checks, browser verification and pull request requirements.

```sh
npm run test -- --run
npm run test:demo
npm run lint
npm run build
npm run check:package
```

Do not use a successful source test run as a substitute for checking the packed
package on each supported framework. The build produces framework-specific
render artifacts from shared component sources; generated files are not edited
by hand.

---

## Contributing

Bug reports, focused fixes and documentation improvements are welcome. Both fork
contributors and repository collaborators should use feature branches and open
pull requests against **`main`**.

Read the [contribution guide](https://github.com/Artles777/vuetable-next/blob/main/CONTRIBUTING.md), include a reproduction and actual
validation results, and use the [pull request template](https://github.com/Artles777/vuetable-next/blob/main/.github/pull_request_template.md).

---

## Limitations and security

- Vue 2.6 needs Composition API; Vue 2.7 and Vue 3 do not.
- The package has no standalone UMD/CDN script build. Use a supported bundler or module environment.
- Showcase screenshots use custom example styling. The default table does not include the surrounding dashboard.
- Vue 2 has a known low-severity framework advisory, [GHSA-5j4c-8p2g-v4jx](https://github.com/advisories/GHSA-5j4c-8p2g-v4jx). Compatibility support does not make an end-of-life runtime security-supported.
- Consumer verification is not a blanket guarantee for every upstream example or application integration. Test your own custom renderers, API contracts and migration scenarios.

---

## License and credits

[MIT](https://github.com/Artles777/vuetable-next/blob/main/LICENSE) · Maintained by Artem Alesenko.

Based on [Vuetable-2](https://github.com/ratiw/vuetable-2). Thanks to its original
authors and contributors for the table API and documentation that this fork builds on.
