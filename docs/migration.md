# Migration and Vue integration

[Package overview](../README.md#compatibility) · [Documentation index](README.md)

## Contents

- [Compatibility policy](#compatibility-policy)
- [Moving an existing table](#moving-an-existing-table)
- [TypeScript render functions without SFCs](#typescript-render-functions-without-sfcs)
- [Vue 3: automatic row-render optimization](#vue-3-automatic-row-render-optimization)
- [Mixins or composables?](#mixins-or-composables)

## Compatibility policy

The migration policy is to preserve existing Vuetable-2 table definitions, the
default theme, fields, events, instance methods and pagination wiring. Normal
usage needs package/import-path changes and the bootstrap for your Vue runtime,
not rewritten tables. New features are opt-in. Lean component entries are an
optional payload optimization, not a migration prerequisite.

When moving your application to Vue 3, migrate your own slots, render functions
and custom components to Vue 3 syntax and lifecycle conventions. This policy is
not an absolute guarantee for every third-party extension or private source import;
verify your application-specific integrations.

## Moving an existing table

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

## TypeScript render functions without SFCs

Tables can be rendered from a `.ts` component without a single-file component.
Use the render API for your installed Vue runtime. For Vue 3, the ordinary
component works directly with `defineComponent()` and `h()`:

```ts
import { defineComponent, h } from "vue";
import Vuetable from "vuetable-next/vue3";
import "vuetable-next/style.css";

const fields = ["name"];
const rows = [{ id: 1, name: "Campaign" }];

export default defineComponent({
  name: "CampaignTable",
  setup() {
    return () => h(Vuetable, {
      fields,
      data: rows,
      apiMode: false,
      trackBy: "id"
    });
  }
});
```

No factory is needed. `createVuetable()` returns a Vue 3 component with a fixed
set of component events; it does not build render functions and has no `render`
option. To configure those events, declare the component once at module scope:

```ts
import { createVuetable } from "vuetable-next/vue3";

const AuditTable = createVuetable({
  eventPrefix: "audit:",
  events: ["custom-action"]
});
```

Use `AuditTable` instead of `Vuetable` in the same `h()` call. Do not create the
factory inside `setup()` or `render()`. The [factory configuration](#vue-3-automatic-row-render-optimization)
below explains event names and listeners.

Vue 2.6 and Vue 2.7 also support `.ts` render components: use their
`render(createElement)` API and the Vue 2 VNode-data shape (`props`, `on`,
`scopedSlots`), not Vue 3's flat `h()` props. Keep the generic table and the
[matching runtime bootstrap](../README.md#quick-start); calling the factory on
Vue 2 throws a Vue-3-only error. See the [declarative columns guide](declarative-columns.md)
for runtime-specific render and slot examples.

## Vue 3: automatic row-render optimization

The standard `Vuetable` avoids rebuilding unchanged rows when parent updates
only replace event listeners, including inline callbacks. No factory, special
registration or application-side listener caching is required. The outer
component can still update to keep listeners and root attributes current.
Reactive rows, fields and values read by formatters continue to update normally.
External slots are updated conservatively so their content cannot become stale;
this is not a promise to skip renders when table content actually changes.

`createVuetable()` remains optional for declaring a fixed set of component
events. It is not required for the standard listener-only optimization.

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

## Mixins or composables?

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

See [Mixins and composables](mixins-and-composables.md) for paired component
examples, props, event wiring, pagination data, and complete Vue 2.6 / Vue 2.7 /
Vue 3 startup examples. Vue 2.6 registers `@vue/composition-api` once; Vue 2.7 and
Vue 3 do not need that plugin. Existing mixins remain public — no forced migration.
