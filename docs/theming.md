# Unstyled tables and optional themes

[Documentation index](README.md) · [Package overview](../README.md)

## Contents

- [Choose the styling mode](#choose-the-styling-mode)
- [Default theme and Vuetify](#default-theme-and-vuetify)
- [Unstyled instances](#unstyled-instances)
- [Application defaults](#application-defaults)
- [Tailwind CSS](#tailwind-css)
- [Layout and pinned columns](#layout-and-pinned-columns)
- [Pagination and extensions](#pagination-and-extensions)
- [Mixed and nested tables](#mixed-and-nested-tables)
- [Try the demo](#try-the-demo)

## Choose the styling mode

| Mode | Library appearance | Application responsibility |
| --- | --- | --- |
| Default | The existing Semantic UI class names | Load your Semantic UI stylesheet or supply your existing custom theme |
| `unstyled` | No library-owned decorative defaults or Semantic icon classes | Colors, borders, spacing, typography, icons and pinned-cell surfaces |
| `unstyled` + Tailwind preset | Optional utility class maps | Generate the utility CSS in your Tailwind build; extend or replace the maps |

Unstyled is not a CSS reset. Native HTML styles and styles from your application,
including Tailwind Preflight, still apply. The mode does not remove application
`row-class`, field `titleClass` / `dataClass`, custom component styles or explicit
`css` values.

## Default theme and Vuetify

The default class names target Semantic UI. Keep your application's Semantic
UI theme and import the library stylesheet once:

```js
import "vuetable-next/style.css"
```

Inside Vuetify 2's `.v-application` container, the built-in table keeps its white
surface and Semantic UI blue top border; built-in sorting and drag icons keep
transparent backgrounds. This also applies to fixed-header tables. Outside
that container, the normal theme classes remain in effect.

Explicit `css` entries remain application-owned:

```vue
<Vuetable :fields="fields" :css="{ tableClass: 'my-table', sortableIcon: 'my-sort-icon' }" />
```

An explicitly supplied class such as Vuetify's `blue` still opts into that
framework's styles. Remove conflicting utilities or resolve their cascade in
application CSS. The default styling is not a complete Vuetify table theme.

## Unstyled instances

```vue
<script setup>
import Vuetable from "vuetable-next/vue3/table"
import "vuetable-next/structure.css"

const fields = ["name", "revenue"]
const rows = [{ id: 1, name: "Campaign", revenue: 120 }]
</script>

<template>
  <Vuetable unstyled :api-mode="false" :fields="fields" :data="rows" />
</template>
```

For Vue 2.6 / 2.7 use `vuetable-next/vue2/table` and the usual Options API
registration. Vue 2.6 still needs the Composition API bootstrap described in the
[quick start](../README.md#quick-start). Vue 3 factory-created tables accept the
same `unstyled` prop. Column objects and `VuetableColumn` declarations share it.

An ordinary table can omit library CSS entirely. Import `structure.css` when
using library-managed scrolling, fixed headers or pinned columns. The existing
`style.css` import remains the compatibility aggregate. The optional
`themes/semantic.css` stylesheet contains the library's decorative corrections;
it is not a bundled copy of the complete Semantic UI framework.

## Application defaults

Vue 3:

```js
import { createApp } from "vue"
import Vuetable from "vuetable-next/vue3"

const app = createApp(App)
app.use(Vuetable, { unstyled: true })
app.mount("#app")
```

Vue 2:

```js
import Vue from "vue"
import Vuetable from "vuetable-next/vue2"

Vue.use(Vuetable, { unstyled: true })
```

An explicit `:unstyled="false"` restores the default class names on one
instance. Precedence is **instance prop → application default → false**.
Pagination components resolve the same application default independently.

Vue 3 configuration is isolated per application. Vue 2 plugin defaults are
constructor-wide, like Vue 2's global component registration. Separate roots
sharing that constructor can override their default using a root option:

```js
new Vue({ vuetable: { unstyled: false }, render: h => h(App) }).$mount("#legacy")
new Vue({ vuetable: { unstyled: true }, render: h => h(App) }).$mount("#custom")
```

No global mixin is required. Plugin installation is not a reactive theme switch;
bind the per-instance prop when the mode should change at runtime. Component-only
entries do not install global components; register the pieces you actually use.

## Tailwind CSS

The preset is optional, does not import Vue or the table, and does not install
Tailwind or an icon-font framework:

```vue
<script setup>
import Vuetable from "vuetable-next/vue3/table"
import { tailwind } from "vuetable-next/themes/tailwind"
import "vuetable-next/structure.css"

const fields = ["name", "revenue"]
const rows = [{ id: 1, name: "Campaign", revenue: 120 }]
const tableClasses = { ...tailwind.table }
</script>

<template>
  <Vuetable unstyled :css="tableClasses" :fields="fields" :data="rows" :api-mode="false" />
</template>
```

Tell Tailwind to scan the preset, otherwise its utility CSS may be absent from
your production build. With Tailwind 4, add a source path relative to your CSS:

```css
@import "tailwindcss";
@source "../node_modules/vuetable-next/dist/themes/tailwind.js";
```

Adjust `../node_modules` to your stylesheet location. For Tailwind 3, include
the same file in `content`:

```js
export default {
  darkMode: "class",
  content: ["./src/**/*.{vue,js,ts,html}", "./node_modules/vuetable-next/dist/themes/tailwind.js"]
}
```

For class-driven dark mode in Tailwind 4, configure its dark variant in your
application. The preset's `dark:` utilities follow your variant configuration;
the library does not own your application theme or toggle the document.

Customize by copying a section and overriding selected entries. Existing `css`
merging is shallow: supplying `icons` replaces that object rather than merging
individual directions. Full utility names must remain visible to Tailwind's
scanner; avoid constructing names such as `bg-${color}-500` dynamically.

## Layout and pinned columns

Unstyled mode keeps table behavior: column measurements, scrolling, sticky
offsets, grouping and stacking. It does not force white backgrounds onto pinned
cells. Supply an opaque background through your cell classes so scrolling text
does not show through. The Tailwind preset supplies its own light/dark surfaces.

Custom header/footer rows still use `getCellProps` / `getSpanProps`; see
[fixed-column helpers](fixed-columns.md). Do not remove their structural styles
when forwarding attributes to your custom cells.

## Pagination and extensions

```vue
<VuetablePagination unstyled :css="tailwind.pagination" />
<VuetablePaginationInfo unstyled :css="tailwind.paginationInfo" />
```

Forward `pagination-data` and `change-page` using the existing pagination API.
Unstyled does not change paging, selection or event payloads. No Semantic icon
font is required for the built-in navigation fallbacks.

Keep visible keyboard focus in custom themes. Standalone pagers accept
`aria-labels` for localization; native sort buttons, named checkboxes and
current-page/disabled semantics remain available in unstyled mode. See
[accessibility](accessibility.md) for custom-slot responsibilities.

Legacy pagination mixins accept `unstyled`. Pagination composables accept it in
their options object alongside `css`. You still need to call `mergeCss()`
explicitly after changing CSS or mode options; see [mixins and composables](mixins-and-composables.md).
Outside a component/application context, provide the option explicitly.

## Mixed and nested tables

Styled, custom and unstyled tables can coexist with the compatibility stylesheet
loaded. Nested tables do not inherit an outer table's explicit `unstyled` prop;
they resolve their own prop and application default.

A caller-owned wrapper styled as `.vuetable-pagination` is outside a child
component's control. For an unstyled wrapper, add `vuetable-unstyled` to that
wrapper too, or remove your legacy wrapper class. The library cannot clear an
application-owned parent's background without introducing a new visual style.

## Try the demo

Run `npm run demo`, follow **Unstyled + Tailwind** under **Feature demos**, then
switch among Vue 2.6, Vue 2.7 and Vue 3 using **Vue runtime**. The theme page contains default, raw
unstyled and Tailwind instances with selection, sorting and fixed-header controls.
Its utility stylesheet is compiled ahead of time; no browser CDN compiler runs.
Shared fixed-header/row-count controls are labeled **All tables**; raw-style and
dark-mode switches affect only their adjacent previews. See the
[playground walkthrough](../demo/README.md#unstyled-and-tailwind-playground).
