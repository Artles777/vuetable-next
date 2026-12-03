# Mixins and composables

[Documentation index](README.md) · [Package overview](../README.md)

## Contents

- [Choose the matching helper](#choose-the-matching-helper)
- [Bootstrap: what differs between Vue versions?](#bootstrap-what-differs-between-vue-versions)
- [1. Custom field: mixin → composable](#1-custom-field-mixin--composable)
- [2. Checkbox field: mixin → composable](#2-checkbox-field-mixin--composable)
- [3. Pagination controls: mixin → composable](#3-pagination-controls-mixin--composable)
- [4. Pagination summary: mixin → composable](#4-pagination-summary-mixin--composable)
- [Defaults, reactivity and extension](#defaults-reactivity-and-extension)
- [TypeScript ref interop](#typescript-ref-interop)

---

Use **mixins** to keep existing Options API components working. Use **composables**
when you want explicit state and methods inside `setup()`, easier composition,
and names you control. Both approaches work on Vue 2.6, Vue 2.7 and Vue 3.

## Choose the matching helper

| Existing mixin | Composable | Responsibility |
| --- | --- | --- |
| `VuetableFieldMixin` | `useVuetableField(props)` | Reactive field props and the current table context |
| `VuetableFieldCheckboxMixin` | `useVuetableFieldCheckbox(props)` | Field bindings, row/page selection and indeterminate checkbox state |
| `VuetablePaginationMixin` | `useVuetablePagination(options)` | Page state, page-window calculations, CSS and page-change callbacks |
| `VuetablePaginationInfoMixin` | `useVuetablePaginationInfo(options)` | Pagination summary text, empty text, CSS and reset |

```js
import {
  VuetableFieldMixin,
  VuetableFieldCheckboxMixin,
  VuetablePaginationMixin,
  VuetablePaginationInfoMixin,
  useVuetableField,
  useVuetableFieldCheckbox,
  useVuetablePagination,
  useVuetablePaginationInfo
} from "vuetable-next";
```

All are named public exports; do not import internal `src` or `.vue` paths.
Mixins are not removed or deprecated by this addition. They retain their existing
Options API props, hooks, methods and override behavior. A composable is an
alternative for a component you write, not a literal replacement for the
`mixins: [...]` option: declare its props and explicitly connect its events.

## Bootstrap: what differs between Vue versions?

### Vue 2.6

Install the plugin once in the application:

```sh
npm install @vue/composition-api
```

**`main.js`**

```js
import Vue from "vue";
import VueCompositionAPI from "@vue/composition-api";
import App from "./App.vue";
import "vuetable-next/style.css";

Vue.use(VueCompositionAPI);
new Vue({ render: createElement => createElement(App) }).$mount("#app");
```

### Vue 2.7

Composition API is built in. Do not register the Vue 2.6 plugin:

```js
import Vue from "vue";
import App from "./App.vue";
import "vuetable-next/style.css";

new Vue({ render: createElement => createElement(App) }).$mount("#app");
```

### Vue 3

```js
import { createApp } from "vue";
import App from "./App.vue";
import "vuetable-next/style.css";

createApp(App).mount("#app");
```

The ordinary `setup()` component examples below work unchanged on all three
runtimes after this bootstrap. They do not require `<script setup>`, which would
need additional compilation support in a Vue 2.6 application. If you add your
own Composition API imports, import `ref`/`computed` from `@vue/composition-api`
on Vue 2.6, or from `vue` on Vue 2.7/3. The library itself handles its cross-version
imports with `vue-demi`.

## 1. Custom field: mixin → composable

### Existing mixin

**`NameField.vue`**

```vue
<template>
  <th v-if="isHeader">{{ title }}</th>
  <td v-else>{{ rowData.name }}</td>
</template>

<script>
import { VuetableFieldMixin } from "vuetable-next";

export default {
  mixins: [VuetableFieldMixin]
};
</script>
```

### Composable alternative

Use the same template with this script. The helper returns refs, which are
unwrapped in templates. Keep the props object reactive by passing `props` itself:

```vue
<script>
import { useVuetableField } from "vuetable-next";

export default {
  props: {
    rowData: { type: Object, default: null },
    rowIndex: Number,
    rowField: Object,
    isHeader: { type: Boolean, default: false },
    title: { type: String, default: "" },
    vuetable: { type: Object, default: null }
  },
  setup (props) {
    const { vuetable } = useVuetableField(props);
    return { tableContext: vuetable };
  }
};
</script>
```

Use the custom field in your table's field definition:

```js
import NameField from "./NameField.vue";

const fields = [{ name: NameField, title: "Name" }];
```

Returned bindings: `rowData`, `rowIndex`, `rowField`, `isHeader`, `title`, and
`vuetable`. In JavaScript read the refs through `.value`; in templates use their
names directly. The table is resolved from the explicit `vuetable` prop first,
then the table's provided context. Do not copy/destructure prop values before
calling the helper, or updates can be lost.

Declared props are already available in the template. Return only additional
bindings from `setup()`, or give derived bindings distinct names such as
`tableContext`: returning `rowData`, `title` or `vuetable` under the same names
as declared props causes duplicate-binding warnings in Vue 2.6.

## 2. Checkbox field: mixin → composable

### Existing mixin

```vue
<template>
  <th v-if="isHeader">
    <input type="checkbox" :checked="isAllItemsInCurrentPageSelected()" @change="toggleAllCheckbox($event)">
  </th>
  <td v-else>
    <input type="checkbox" :checked="isSelected(rowData)" @change="toggleCheckbox(rowData, $event)">
  </td>
</template>

<script>
import { VuetableFieldCheckboxMixin } from "vuetable-next";

export default {
  mixins: [VuetableFieldCheckboxMixin]
};
</script>
```

### Composable alternative

```vue
<template>
  <th v-if="isHeader">
    <input ref="checkbox" type="checkbox" :checked="isAllItemsInCurrentPageSelected()" @change="toggleAllCheckbox($event)">
  </th>
  <td v-else>
    <input ref="checkbox" type="checkbox" :checked="isSelected(rowData)" @change="toggleCheckbox(rowData, $event)">
  </td>
</template>

<script>
import { useVuetableFieldCheckbox } from "vuetable-next";

export default {
  props: {
    rowData: { type: Object, default: null },
    rowIndex: Number,
    rowField: Object,
    isHeader: { type: Boolean, default: false },
    title: { type: String, default: "" },
    vuetable: { type: Object, default: null }
  },
  setup (props) {
    const {
      checkbox,
      isAllItemsInCurrentPageSelected,
      isSelected,
      toggleCheckbox,
      toggleAllCheckbox
    } = useVuetableFieldCheckbox(props);
    return { checkbox, isAllItemsInCurrentPageSelected, isSelected, toggleCheckbox, toggleAllCheckbox };
  }
};
</script>
```

Use this component as a custom field, just like `NameField` above. It needs a
table context with `trackBy`, current-page `tableData` and the table's selection
methods. `track-by="id"` on the table means each row must have a unique `id`.

In addition to the field bindings, the checkbox helper exposes `checkbox`,
`selectedCount`, `isIndeterminate`, `toggleCheckbox`, `toggleAllCheckbox`,
`isSelected`, and `isAllItemsInCurrentPageSelected`. Bind `ref="checkbox"` so the
helper can update the native DOM `indeterminate` property on the header checkbox.
Partial page selection keeps only the header checked and indeterminate, matching
the existing mixin. Row checkboxes continue to show their own checked/unchecked
state.

## 3. Pagination controls: mixin → composable

### Existing mixin

```vue
<template>
  <nav :class="customCss.wrapperClass">
    <button type="button" :disabled="isOnFirstPage" @click="loadPage('prev')">Previous</button>
    <span>{{ tablePagination ? tablePagination.current_page : 0 }} / {{ lastPage }}</span>
    <button type="button" :disabled="isOnLastPage" @click="loadPage('next')">Next</button>
  </nav>
</template>

<script>
import { VuetablePaginationMixin } from "vuetable-next";

export default {
  mixins: [VuetablePaginationMixin]
};
</script>
```

### Composable alternative

Use the same template with this script:

```vue
<script>
import { useVuetablePagination } from "vuetable-next";

export default {
  props: {
    onEachSide: { type: Number, default: 2 },
    firstPage: { type: Number, default: 1 },
    css: { type: Object, default: () => ({}) }
  },
  emits: ["vuetable-pagination:change-page"],
  setup (props, { emit }) {
    return useVuetablePagination({
      onEachSide: () => props.onEachSide,
      firstPage: () => props.firstPage,
      css: () => props.css,
      emit
    });
  }
};
</script>
```

`loadPage` forwards the page number or `"prev"`/`"next"` to the supplied emitter
as `vuetable-pagination:change-page`. Pass `emit` explicitly; without it the
helper does not emit anything. The helper does not load rows on its own.

Returned bindings include `tablePagination`, `lastPage`, `totalPage`,
`isOnFirstPage`, `isOnLastPage`, `notEnoughPages`, `windowSize`, `windowStart`,
`isCurrentPage`, `setPaginationData`, `resetData`, `customCss`, `mergeCss`,
`eventPrefix`, and `loadPage`.

## 4. Pagination summary: mixin → composable

### Existing mixin

```vue
<template>
  <p :class="customCss.infoClass">{{ paginationInfo }}</p>
</template>

<script>
import { VuetablePaginationInfoMixin } from "vuetable-next";

export default {
  mixins: [VuetablePaginationInfoMixin]
};
</script>
```

### Composable alternative

Use the same template with this script:

```vue
<script>
import { useVuetablePaginationInfo } from "vuetable-next";

export default {
  props: {
    noDataTemplate: { type: String, default: "No relevant data" },
    infoTemplate: { type: String, default: "Displaying {from} to {to} of {total} items" },
    css: { type: Object, default: () => ({}) }
  },
  setup (props) {
    return useVuetablePaginationInfo({
      noDataTemplate: () => props.noDataTemplate,
      infoTemplate: () => props.infoTemplate,
      css: () => props.css
    });
  }
};
</script>
```

Returned bindings: `tablePagination`, `paginationInfo`, `setPaginationData`,
`resetData`, `isCurrentPage`, `customCss` and `mergeCss`.

### Connect controls and summary to a table

The following wiring works with either pair of pagination components above.
Name them `PageControls.vue` and `PageSummary.vue` respectively.

```vue
<template>
  <section>
    <Vuetable
      ref="table"
      :fields="fields"
      :api-url="apiUrl"
      @vuetable:pagination-data="onPaginationData"
    />
    <PageSummary ref="summary" />
    <PageControls ref="controls" @vuetable-pagination:change-page="onChangePage" />
  </section>
</template>

<script>
import Vuetable from "vuetable-next";
import PageControls from "./PageControls.vue";
import PageSummary from "./PageSummary.vue";

export default {
  components: { Vuetable, PageControls, PageSummary },
  props: { apiUrl: { type: String, required: true } },
  data () {
    return { fields: ["name", "email"] };
  },
  methods: {
    onPaginationData (pagination) {
      if (this.$refs.controls) this.$refs.controls.setPaginationData(pagination);
      if (this.$refs.summary) this.$refs.summary.setPaginationData(pagination);
    },
    onChangePage (page) {
      this.$refs.table.changePage(page);
    }
  }
};
</script>
```

Supply an endpoint matching the [API response contract](data-and-requests.md#get-post-and-response-shape).
The controls use `current_page` and `last_page`; the summary uses `from`, `to`
and `total`. Call `resetData()` when the parent resets the displayed data.

## Defaults, reactivity and extension

- Call helpers once from `setup()`, not from a click handler or render function.
- Options accept ordinary values, refs or getter functions. Use `() => props.value`
  to retain prop reactivity; do not destructure plain prop values first.
- `useVuetablePagination()` defaults to `onEachSide: 2` and `firstPage: 1`.
- `useVuetablePaginationInfo()` uses the same empty/summary templates as its mixin.
- Both pagination helpers expose `customCss` and `mergeCss()`. CSS is shallowly
  merged with the default classes once at setup; call `mergeCss()` explicitly
  after changing CSS. This matches the legacy mixin's manual refresh semantics.
- Pagination mixins and options-object composable calls accept `unstyled`.
  Resolve the mode explicitly outside a component
  context; after changing CSS/mode options, use the same `mergeCss()` contract.
  See [unstyled, application defaults and Tailwind](theming.md).
- Preserve each returned ref when renaming state: `const { paginationInfo: summary } =
  useVuetablePaginationInfo()` keeps `summary` reactive. Do not copy `.value` into
  a new plain variable when you need future updates.
- You can wrap a helper in your own composable and return additional computed
  state or methods. Do not mutate readonly props or replace table internals.
- The older positional calls remain supported:

```js
const pagination = useVuetablePagination(() => props.onEachSide, () => props.firstPage);
const info = useVuetablePaginationInfo(() => props.noDataTemplate, () => props.infoTemplate);
```

For mixin overrides, keep using the Options API methods/computed options you
already own. For composable extensions, use its explicit returned refs/functions
and connect your own events. Do not attach both styles to the same component
without resolving overlapping names and duplicate state yourself.

## TypeScript ref interop

The root entry and `/vue2` expose structural ref declarations to keep their types
usable across Vue 2.6, 2.7 and 3 without importing another framework's component
types. The runtime values are real reactive refs, and native refs are accepted as
inputs. However, portable output declarations do not carry Vue 3's private ref
brands: assigning them to native `Ref`/`ComputedRef` types or watching a returned
ref directly can lose overload inference. Watch a getter with the root entry:

```ts
import { watch } from "vue";
import { useVuetablePaginationInfo } from "vuetable-next";

const info = useVuetablePaginationInfo();
watch(() => info.paginationInfo.value, text => {
  console.log(text);
});
```

This `watch` import is for Vue 2.7/3; use `@vue/composition-api` on Vue 2.6.
For a Vue 3-only TypeScript application, `/vue3` retains the native generated
types and supports direct-ref watchers and native ref assignments:

```ts
import { watch } from "vue";
import type { ComputedRef } from "vue";
import { useVuetablePaginationInfo } from "vuetable-next/vue3";

const info = useVuetablePaginationInfo();
const summary: ComputedRef<string> = info.paginationInfo;
watch(summary, text => {
  console.log(text);
});
```
