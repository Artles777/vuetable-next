<p align="center">
  <img src="docs/images/hero.svg" alt="Vuetable Next — one familiar table API for Vue 2.6, Vue 2.7 and Vue 3" width="100%">
</p>

<p align="center">
  <strong>A familiar table API. A smoother path from Vue 2 to Vue 3.</strong><br>
  Data tables, custom fields, selection, pagination and expandable rows — across Vue generations.
</p>

<p align="center">
  <a href="#compatibility"><img src="https://img.shields.io/badge/Vue-2.6%20%7C%202.7%20%7C%203-41b883?style=flat-square" alt="Vue 2.6, Vue 2.7 and Vue 3"></a>
  <a href="https://vuetable.com/guide/"><img src="https://img.shields.io/badge/API-vuetable--2-35495e?style=flat-square" alt="vuetable-2-compatible API"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-438b70?style=flat-square" alt="MIT license"></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#live-demos">Live demos</a> ·
  <a href="https://vuetable.com/guide/">Documentation</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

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

> **Version 1.0.11:** introduces the Vue 2.6 / Vue 2.7 / Vue 3 packaging,
> public composables and portable declarations described here. The older
> `1.0.10` release does not contain these compatibility changes.

## Screenshots

### Vue 3 · selection and expandable details

![Real Vuetable Next component on Vue 3, with a selected row and expanded detail](docs/images/vue3-table.jpg)

<details>
<summary><strong>See the same component on Vue 2.6 and Vue 2.7</strong></summary>

#### Vue 2.6 + Composition API

![Real Vuetable Next component on Vue 2.6](docs/images/vue26-table.jpg)

#### Vue 2.7 · native Composition API

![Real Vuetable Next component on Vue 2.7](docs/images/vue27-table.jpg)

</details>

These are real browser captures of the **same packed library** in three isolated
Vue applications. The surrounding dashboard and green theme are showcase styles,
not a theme automatically installed by the library. No live customer data is used.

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

## Quick start

### Install

Install the compatibility release:

```sh
npm install vuetable-next@^1.0.11
```

For Vue 2.6, also install the Composition API plugin:

```sh
npm install @vue/composition-api
```

**Developing or testing a local revision?** From a checkout of this repository:

```sh
npm install --legacy-peer-deps --package-lock=false
npm pack
```

Then install the generated archive from your application directory:

```sh
npm install /absolute/path/to/vuetable-next/vuetable-next-1.0.11.tgz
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

For sorting state, inspect the live table ref’s `order`. `clearSortOrder()`
detaches the table’s local order and leaves the owner’s `sortOrder` input
unchanged; do not rely on Vue 2 prop-mutation quirks or treat that input as the
live order after clearing. Replacing the owner’s `sortOrder` array resynchronizes
the table with the new input.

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

See [Mixins and composables](docs/mixins-and-composables.md) for paired component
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
See the [typing examples](docs/mixins-and-composables.md#typescript-ref-interop).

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

## Development and checks

Use Node.js 22 for the documented development workflow. See
[CONTRIBUTING.md](CONTRIBUTING.md) for complete setup, fork/collaborator Git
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

## Limitations and security

- Vue 2.6 needs Composition API; Vue 2.7 and Vue 3 do not.
- The package has no standalone UMD/CDN script build. Use a supported bundler or module environment.
- Showcase screenshots use custom example styling. The default table does not include the surrounding dashboard.
- Vue 2 has a known low-severity framework advisory, [GHSA-5j4c-8p2g-v4jx](https://github.com/advisories/GHSA-5j4c-8p2g-v4jx). Compatibility support does not make an end-of-life runtime security-supported.
- Consumer verification is not a blanket guarantee for every upstream example or application integration. Test your own custom renderers, API contracts and migration scenarios.

## Contributing

Bug reports, focused fixes and documentation improvements are welcome. Both fork
contributors and repository collaborators should use feature branches and open
pull requests against **`main`**.

Read the [contribution guide](CONTRIBUTING.md), include a reproduction and actual
validation results, and use the [pull request template](.github/pull_request_template.md).

## License and credits

[MIT](LICENSE) · Maintained by Artem Alesenko.

Based on [Vuetable-2](https://github.com/ratiw/vuetable-2). Thanks to its original
authors and contributors for the table API and documentation that this fork builds on.
