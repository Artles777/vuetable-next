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
- [Documentation and migration](#documentation-and-migration): [upstream API](#familiar-vuetable-2-documentation) · [performance](#vue-3-automatic-row-render-optimization) · [migration](#moving-an-existing-table) · [mixins and composables](#mixins-or-composables) · [TypeScript](#explicit-framework-entries-and-types)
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
