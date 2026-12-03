# Installation and first table

[Documentation home](README.md) · [Package overview](../README.md)

## Contents

- [Install](#install)
- [Vue 3](#vue-3)
- [Vue 2.6](#vue-26)
- [Vue 2.7](#vue-27)
- [Choose your imports and styles](#choose-your-imports-and-styles)
- [Next steps](#next-steps)

## Install

Install the package in an existing Vue application:

```sh
npm install vuetable-next@latest
```

The `latest` tag selects the current published npm release; your lockfile records
the installed version. These repository guides describe the current checkout,
which can contain changes not yet published. See [release history](../CHANGELOG.md)
and [supported Vue versions](../README.md#compatibility).

## Vue 3

Create a local-data table in `App.vue`. No API endpoint or manual Axios setup is
needed. This example uses native HTML appearance so it needs no theme framework:

```vue
<script setup>
import Vuetable from "vuetable-next";

const fields = [
  { name: "name", title: "Customer" },
  { name: "email", title: "Email" }
];
const rows = [
  { id: 1, name: "Alex Morgan", email: "alex@example.com" },
  { id: 2, name: "Sam Rivera", email: "sam@example.com" }
];
</script>

<template>
  <Vuetable unstyled :fields="fields" :data="rows" :api-mode="false" track-by="id" />
</template>
```

Mount it in `main.js`:

```js
import { createApp } from "vue";
import App from "./App.vue";

createApp(App).mount("#app");
```

The component is registered locally by `<script setup>`. To register all companion
components globally instead, import the root `Vuetable` plugin in your entry
point and call `createApp(App).use(Vuetable).mount("#app")`.

## Vue 2.6

Install and register the Composition API plugin before mounting the app:

```sh
npm install @vue/composition-api
```

`main.js`:

```js
import Vue from "vue";
import VueCompositionAPI from "@vue/composition-api";
import App from "./App.vue";

Vue.use(VueCompositionAPI);
new Vue({ render: createElement => createElement(App) }).$mount("#app");
```

`App.vue`:

```vue
<template>
  <Vuetable unstyled :fields="fields" :data="rows" :api-mode="false" track-by="id" />
</template>

<script>
import Vuetable from "vuetable-next";

export default {
  components: { Vuetable },
  data () {
    return {
      fields: [
        { name: "name", title: "Customer" },
        { name: "email", title: "Email" }
      ],
      rows: [
        { id: 1, name: "Alex Morgan", email: "alex@example.com" },
        { id: 2, name: "Sam Rivera", email: "sam@example.com" }
      ]
    };
  }
};
</script>
```

## Vue 2.7

Use the Vue 2.6 `App.vue` above, but do not install or register
`@vue/composition-api`: Vue 2.7 includes that API natively.

`main.js`:

```js
import Vue from "vue";
import App from "./App.vue";

new Vue({ render: createElement => createElement(App) }).$mount("#app");
```

For global registration on either Vue 2 runtime, import the root `Vuetable`
plugin and call `Vue.use(Vuetable)` before creating the root instance.

## Choose your imports and styles

- **Existing tables:** keep the root import, remove `unstyled` from the examples,
  import `vuetable-next/style.css` and load your existing Semantic UI stylesheet.
  The library stylesheet is not the complete Semantic UI theme.
- **Your own design:** keep `unstyled`. A basic table needs no library CSS;
  import `vuetable-next/structure.css` for fixed headers, scrolling or pinned columns.
- **Tailwind:** use `unstyled`, the optional class preset and your generated
  utility CSS. Follow [Tailwind setup](theming.md#tailwind-css).
- **Smaller deterministic imports:** use `/vue2/table` or `/vue3/table` for local
  registration. These component-only entries are not plugins for `Vue.use` or
  `app.use`. See [import choices](bundle-size.md#choose-an-entry).

Styling is separate from Vue runtime selection and data loading. Changing a
theme does not require changing your fields or HTTP transport.

## Next steps

1. Learn [fields, selection, sorting and pagination](table-basics.md).
2. Connect [remote data and HTTP](data-and-requests.md), or keep local rows.
3. Choose [styles and application defaults](theming.md).
4. Explore [template columns](declarative-columns.md), [grouped layout](table-layout.md)
   and [pinned columns](fixed-columns.md).
5. Run the [local interactive demos](../demo/README.md).

Replacing an existing `vuetable-2` installation? Start with [migration](migration.md)
instead of rewriting your table definitions.
