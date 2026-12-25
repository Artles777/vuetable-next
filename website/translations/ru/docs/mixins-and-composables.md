# Миксины и composable-функции

[Указатель документации](README.md) · [Обзор пакета](../README.md)

## Содержание

- [Выбор подходящего помощника](#choose-the-matching-helper)
- [Начальная настройка: чем отличаются версии Vue?](#bootstrap-what-differs-between-vue-versions)
- [1. Пользовательское поле: миксин → composable-функция](#1-custom-field-mixin--composable)
- [2. Поле с флажком: миксин → composable-функция](#2-checkbox-field-mixin--composable)
- [3. Элементы управления пагинацией: миксин → composable-функция](#3-pagination-controls-mixin--composable)
- [4. Сводка пагинации: миксин → composable-функция](#4-pagination-summary-mixin--composable)
- [5. Фильтр столбца: миксин → composable-функция](#5-column-filter-mixin--composable)
- [Значения по умолчанию, реактивность и расширение](#defaults-reactivity-and-extension)
- [Совместимость ref в TypeScript](#typescript-ref-interop)

---

Используйте **миксины**, чтобы сохранить работу существующих компонентов Options API. Используйте **composable-функции**,
чтобы явно получать состояние и методы в `setup()`, объединять логику
и выбирать имена переменных. Оба подхода работают на Vue 2.6, Vue 2.7 и Vue 3.

## Выбор подходящего помощника

| Существующий миксин | Composable-функция | Назначение |
| --- | --- | --- |
| `VuetableFieldMixin` | `useVuetableField(props)` | Реактивные props поля и текущий контекст таблицы |
| `VuetableFieldCheckboxMixin` | `useVuetableFieldCheckbox(props)` | Привязки поля, выбор отдельных строк и всех строк текущей страницы, промежуточное состояние флажка |
| `VuetablePaginationMixin` | `useVuetablePagination(options)` | Состояние страницы, расчёт окна страниц, CSS и обратные вызовы смены страницы |
| `VuetablePaginationInfoMixin` | `useVuetablePaginationInfo(options)` | Текст сводки пагинации, текст пустого состояния, CSS и сброс |
| `VuetableFilterMixin` | `useVuetableFilter(props)` | Состояние и действия фильтра столбца с явным или внедрённым контекстом таблицы |

```js
import {
  VuetableFieldMixin,
  VuetableFieldCheckboxMixin,
  VuetablePaginationMixin,
  VuetablePaginationInfoMixin,
  VuetableFilterMixin,
  useVuetableField,
  useVuetableFieldCheckbox,
  useVuetablePagination,
  useVuetablePaginationInfo,
  useVuetableFilter
} from "vuetable-next";
```

Все помощники доступны как именованные публичные экспорты; не импортируйте внутренние пути `src` или `.vue`.
С появлением этих функций миксины не удалены и не объявлены устаревшими. Они сохраняют существующие
props Options API, хуки, методы и поведение переопределений. Composable-функция —
альтернатива для создаваемого вами компонента, а не буквальная замена
параметра `mixins: [...]`: объявляйте её props и явно подключайте события.

## Начальная настройка: чем отличаются версии Vue?

### Vue 2.6

Установите плагин в приложении один раз:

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

Composition API встроен. Не регистрируйте плагин для Vue 2.6:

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

После этой начальной настройки приведённые ниже примеры обычных компонентов с `setup()` работают без изменений во всех трёх
версиях Vue. Им не нужен `<script setup>`, который
потребовал бы дополнительной поддержки компиляции в приложении Vue 2.6. Если вы добавляете
собственные импорты Composition API, импортируйте `ref`/`computed` из `@vue/composition-api`
на Vue 2.6 или из `vue` на Vue 2.7/3. Сама библиотека обрабатывает межверсионные
импорты через `vue-demi`.

## 1. Пользовательское поле: миксин → composable-функция

### Существующий миксин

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

### Альтернатива в виде composable-функции

Используйте тот же шаблон с этим скриптом. Помощник возвращает refs, которые
разворачиваются в шаблонах. Сохраняйте реактивность объекта props, передавая сам `props`:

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

Используйте пользовательское поле в определении полей таблицы:

```js
import NameField from "./NameField.vue";

const fields = [{ name: NameField, title: "Name" }];
```

Возвращаемые привязки: `rowData`, `rowIndex`, `rowField`, `isHeader`, `title` и
`vuetable`. В JavaScript читайте refs через `.value`; в шаблонах используйте их
имена напрямую. Сначала таблица определяется по явно переданному prop `vuetable`,
затем — по предоставленному таблицей контексту. Не копируйте и не деструктурируйте значения props до
вызова помощника, иначе обновления могут потеряться.

Объявленные props уже доступны в шаблоне. Возвращайте из `setup()` только дополнительные
привязки или давайте производным привязкам отдельные имена, например
`tableContext`: возврат `rowData`, `title` или `vuetable` под теми же именами,
что и объявленные props, вызывает предупреждения о дублирующихся привязках в Vue 2.6.

## 2. Поле с флажком: миксин → composable-функция

### Существующий миксин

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

### Альтернатива в виде composable-функции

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

Используйте этот компонент как пользовательское поле, аналогично `NameField` выше. Ему нужен
контекст таблицы с `trackBy`, `tableData` текущей страницы и методами
выбора таблицы. `track-by="id"` в таблице означает, что каждая строка должна иметь уникальный `id`.

Помимо привязок поля, помощник флажка предоставляет `checkbox`,
`selectedCount`, `isIndeterminate`, `toggleCheckbox`, `toggleAllCheckbox`,
`isSelected` и `isAllItemsInCurrentPageSelected`. Привяжите `ref="checkbox"`, чтобы
помощник мог обновлять нативное DOM-свойство `indeterminate` флажка заголовка.
При выборе части строк страницы только флажок заголовка остаётся отмеченным и в промежуточном состоянии, как
в существующем миксине. Флажки строк продолжают показывать собственное отмеченное или неотмеченное
состояние.

## 3. Элементы управления пагинацией: миксин → composable-функция

### Существующий миксин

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

### Альтернатива в виде composable-функции

Используйте тот же шаблон с этим скриптом:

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

`loadPage` передаёт номер страницы или `"prev"`/`"next"` предоставленной функции отправки событий
как `vuetable-pagination:change-page`. Передавайте `emit` явно; без него
помощник не отправляет события. Сам помощник не загружает строки.

Возвращаемые привязки включают `tablePagination`, `lastPage`, `totalPage`,
`isOnFirstPage`, `isOnLastPage`, `notEnoughPages`, `windowSize`, `windowStart`,
`isCurrentPage`, `setPaginationData`, `resetData`, `customCss`, `mergeCss`,
`eventPrefix` и `loadPage`.

## 4. Сводка пагинации: миксин → composable-функция

### Существующий миксин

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

### Альтернатива в виде composable-функции

Используйте тот же шаблон с этим скриптом:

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

Возвращаемые привязки: `tablePagination`, `paginationInfo`, `setPaginationData`,
`resetData`, `isCurrentPage`, `customCss` и `mergeCss`.

### Подключение элементов управления и сводки к таблице

Следующее подключение работает с любой из приведённых выше пар компонентов пагинации.
Назовите их `PageControls.vue` и `PageSummary.vue` соответственно.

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

Укажите адрес API, соответствующий [формату ответа API](data-and-requests.md#get-post-and-response-shape).
Элементы управления используют `current_page` и `last_page`; сводка — `from`, `to`
и `total`. Вызывайте `resetData()`, когда родитель сбрасывает отображаемые данные.

## 5. Фильтр столбца: миксин → composable-функция

Inline-слот и переиспользуемый компонент **без** помощника показаны в
[сравнении элементов управления](filtering.md#reusable-controls-with-and-without-helpers).
Оба помощника используют общую логику: не рисуют контролы и не создают вторую
модель фильтров.

### Миксин Options API

**`StatusFilter.vue`**

```vue
<template>
  <div v-if="filterAvailable">
    <button v-for="option in filterOptions" :key="typeof option.value + ':' + String(option.value)"
      type="button" :disabled="filterDisabled" :aria-pressed="String(filterValue.includes(option.value))"
      @click="setFilterValue([option.value])">{{ option.label }}</button>
    <button type="button" :disabled="!filterActive" @click="clearFilter()">Clear</button>
    <p v-if="filterDisabledReason" role="status">{{ filterDisabledReason }}</p>
  </div>
</template>

<script>
import { VuetableFilterMixin } from "vuetable-next";

export default {
  mixins: [VuetableFilterMixin]
};
</script>
```

Миксин объявляет обязательный строковый `fieldName` и необязательный `filtering`
типа `VuetableFilteringScope | null`. Он работает и с собственным `setup()`
компонента; не перекрывайте его привязки `filter*` и методы.

Попробуйте миксин в [интерактивном примере фильтров](../website/pages/examples/filtering.md).
В селекторе **Control implementation** по умолчанию выбран **VuetableFilterMixin**;
выберите **Filter slot**, чтобы сравнить те же контролы без миксина. Укажите Vue 2.6,
2.7 или 3 и откройте **StackBlitz**, чтобы изменить компонент с миксином в `FilterChoices.vue`.

### Альтернатива с composable-функцией

Оставьте тот же шаблон и замените скрипт:

```vue
<script>
import { useVuetableFilter } from "vuetable-next";

export default {
  props: {
    fieldName: { type: String, required: true },
    filtering: { type: Object, default: null }
  },
  setup (props) {
    return useVuetableFilter(props);
  }
};
</script>
```

Передавайте реактивный объект `props`, а не деструктурированный снимок.
Возвращаемое состояние — refs: в JavaScript читайте `.value`, в шаблоне они
разворачиваются автоматически.

Зарегистрируйте `StatusFilter` в родителе и разместите внутри таблицы:

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false">
  <template #filter-status>
    <StatusFilter field-name="status" />
  </template>
</Vuetable>
```

В `fields` задайте `filter.options` столбца `status`, как в
[руководстве по фильтрации](filtering.md). По умолчанию используется ближайшая
таблица через injection; ненулевой prop `filtering` явно заменяет её контекст.
`null` и `undefined` возвращают fallback к injection, а не отключают его.
При вложенных таблицах выбирается ближайший provider. Контролам, которые выводятся
внутри слота `filterSummary` или `tableHeader`, можно также явно передать filtering
scope этого слота, как в
[примере с явным scope](filtering.md#reusable-controls-with-and-without-helpers).

Для компонента рядом с таблицей эти помощники не подходят: он не наследует контекст
таблицы, scope слота не виден за пределами слота, а у table ref нет свойства
`filtering`. Передавайте такому компоненту обычные props и события, связанные с
вашей controlled-моделью `columnFilters`, или вызывайте публичные методы
`setColumnFilter`/`clearColumnFilters` через table ref.

| Привязка | Значение |
| --- | --- |
| `filterAvailable` | Текущий `getFilter(fieldName)` вернул scope |
| `filterActive` | В этом scope есть выбранные значения |
| `filterValue` | Readonly-массив текущих выбранных значений |
| `filterOptions` | Readonly-массив текущих вариантов |
| `filterDisabled` | Установка значений заблокирована |
| `filterDisabledReason` | Причина из текущего scope или `null` |
| `setFilterValue(values): boolean` | Вызывает `setValue(values)` текущего scope, если он не disabled |
| `clearFilter(): boolean` | Вызывает `clear()` текущего доступного scope, даже если он disabled |

Без подходящего столбца или контекста `filterAvailable` и `filterActive` равны
`false`, оба массива пусты, `filterDisabled` равен `true`, а
`filterDisabledReason` — `null`; оба действия возвращают `false`.
Дополнительное локализованное сообщение не придумывается. Сброс доступного
disabled-фильтра разрешён, чтобы удалить ранее принятые, но устаревшие условия.
`true` означает только предложение изменения существующим контроллером, а не
принятие controlled-родителем или успех запроса. Состояние всегда следует
контроллеру: помощники не хранят оптимистичный локальный выбор. Привязок `field`
и `labels` нет.

Ключ с префиксом типа различает `0`, `false` и `""`; не используйте
`option.value || index` или преобразование в строку без типа.
`String(...)` в `aria-pressed` сохраняет состояние `"false"` во Vue 2, который
удаляет атрибуты с boolean-значением `false`.
Помощники импортируются из полных entry `vuetable-next`, `vuetable-next/vue2`
или `vuetable-next/vue3`. Lean entry `vue2/table` и `vue3/table` не меняются:
таблицу импортируйте оттуда, а помощник отдельно из `vuetable-next`.

## Значения по умолчанию, реактивность и расширение

- Вызывайте помощники один раз из `setup()`, а не из обработчика клика или render-функции.
- Параметры принимают обычные значения, refs или функции-геттеры. Используйте `() => props.value`,
  чтобы сохранить реактивность props; не деструктурируйте обычные значения props заранее.
- `useVuetablePagination()` по умолчанию использует `onEachSide: 2` и `firstPage: 1`.
- `useVuetablePaginationInfo()` использует те же шаблоны пустого состояния и сводки, что и его миксин.
- Оба помощника пагинации предоставляют `customCss` и `mergeCss()`. CSS поверхностно
  объединяется с классами по умолчанию один раз при настройке; после изменения CSS
  явно вызывайте `mergeCss()`. Это соответствует семантике ручного обновления прежнего миксина.
- Миксины пагинации и вызовы composable-функций с объектом параметров принимают `unstyled`.
  Вне контекста компонента выбирайте режим
  явно; после изменения параметров CSS или режима используйте тот же контракт `mergeCss()`.
  См. [режим без оформления, значения по умолчанию приложения и Tailwind](theming.md).
- При переименовании состояния сохраняйте каждый возвращаемый ref: `const { paginationInfo: summary } =
  useVuetablePaginationInfo()` сохраняет реактивность `summary`. Не копируйте `.value` в
  новую обычную переменную, если вам нужны дальнейшие обновления.
- Можно обернуть помощник собственной composable-функцией и вернуть дополнительное вычисляемое
  состояние или методы. Не изменяйте props только для чтения и не заменяйте внутреннюю реализацию таблицы.
- Прежние позиционные вызовы остаются поддерживаемыми:

```js
const pagination = useVuetablePagination(() => props.onEachSide, () => props.firstPage);
const info = useVuetablePaginationInfo(() => props.noDataTemplate, () => props.infoTemplate);
```

Для переопределения миксинов продолжайте использовать свои существующие параметры methods/computed
из Options API. Для расширений composable-функций используйте явно возвращённые refs и функции
и подключайте собственные события. Не подключайте оба стиля к одному компоненту,
если самостоятельно не разрешили пересечения имён и дублирование состояния.

## Совместимость ref в TypeScript

Корневая точка входа и `/vue2` предоставляют структурные декларации ref, чтобы их типы
можно было использовать между Vue 2.6, 2.7 и 3 без импорта типов компонентов другого
фреймворка. Во время выполнения значения являются настоящими реактивными refs, а нативные refs принимаются
на входе. Однако переносимые выходные декларации не содержат приватных меток ref
Vue 3: при присваивании нативным типам `Ref`/`ComputedRef` или прямом наблюдении за возвращённым
ref может теряться вывод типов перегрузок. С корневой точкой входа наблюдайте за геттером:

```ts
import { watch } from "vue";
import { useVuetablePaginationInfo } from "vuetable-next";

const info = useVuetablePaginationInfo();
watch(() => info.paginationInfo.value, text => {
  console.log(text);
});
```

Этот импорт `watch` предназначен для Vue 2.7/3; на Vue 2.6 используйте `@vue/composition-api`.
Для TypeScript-приложения только на Vue 3 `/vue3` сохраняет нативные сгенерированные
типы и поддерживает наблюдение непосредственно за ref и присваивание нативным ref:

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
