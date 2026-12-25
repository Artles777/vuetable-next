# Vuetable Next

![Vuetable Next: единый привычный API таблиц для Vue 2.6, Vue 2.7 и Vue 3](https://raw.githubusercontent.com/Artles777/vuetable-next/main/docs/images/hero.svg)

**API таблиц `vuetable-2` для Vue 2.6, Vue 2.7 и Vue 3, с регулярными исправлениями и новыми возможностями.**

Поля, сортировка, выбор строк, пагинация, строки деталей и собственные ячейки работают
так, как привыкли пользователи `vuetable-2`. Один npm-пакет сам выбирает сборку для вашей версии Vue.

[![Версия npm](https://img.shields.io/npm/v/vuetable-next?style=flat-square)](https://www.npmjs.com/package/vuetable-next)
[![Vue 2.6, Vue 2.7 и Vue 3](https://img.shields.io/badge/Vue-2.6%20%7C%202.7%20%7C%203-41b883?style=flat-square)](#compatibility)
[![Лицензия MIT](https://img.shields.io/badge/license-MIT-438b70?style=flat-square)](https://github.com/Artles777/vuetable-next/blob/main/LICENSE)

**[npm](https://www.npmjs.com/package/vuetable-next)** ·
**[GitHub](https://github.com/Artles777/vuetable-next)** ·
**[Документация](https://artles777.github.io/vuetable-next/ru/guide/)** ·
**[Живые примеры](https://artles777.github.io/vuetable-next/ru/demos/)** ·
**[История изменений](https://github.com/Artles777/vuetable-next/blob/main/CHANGELOG.md)** ·
**[Переход с vuetable-2](https://github.com/Artles777/vuetable-next/blob/main/docs/migration.md)**

## Содержание

- [Какой пакет мне нужен?](#which-package-do-i-need) · [Почему Vuetable Next?](#why-vuetable-next) · [Совместимость](#compatibility)
- [Быстрый старт](#quick-start): [установка](#install) · [Vue 3](#vue-3) · [Vue 2.6](#vue-26) · [Vue 2.7](#vue-27)
- [Миграция существующей таблицы](#migrating-an-existing-table)
- [Возможности таблицы](#table-features): [декларативные столбцы](#declarative-columns) · [группы и дополнительные строки](#grouped-headers-and-extra-rows) · [закреплённые столбцы](#fixed-columns) · [выбор строк и пагинация](#custom-fields-selection-and-pagination)
- [Данные и HTTP](#data-and-http) · [Оформление](#styling) · [Перетаскивание](#optional-drag-and-drop) · [TypeScript](#typescript)
- [Демонстрации](#demos) · [Разработка](#development) · [Ограничения и безопасность](#limitations-and-security) · [Лицензия](#license-and-credits)

## Какой пакет мне нужен?

| | `vuetable-next` (этот пакет) | [`vuetable-dnd`](https://www.npmjs.com/package/vuetable-dnd) (необязательное дополнение) |
| --- | --- | --- |
| **Назначение** | Сама таблица: столбцы, данные, сортировка, выбор строк, пагинация, детали, оформление | Перетаскивание строк и столбцов в таблице `vuetable-next` |
| **Когда устанавливать** | Нужна таблица | Нужно ещё и перетаскивание |
| **Работает отдельно?** | Да | Нет, нужен `vuetable-next` |
| **Дополнительная библиотека** | Для Vue 2.7 и Vue 3 ничего добавлять не нужно | SortableJS |

В этом пакете нет кода перетаскивания, и SortableJS вместе с ним не устанавливается.

## Почему Vuetable Next?

**Это не просто порт на Vue 3.** Работа и на Vue 2, и на Vue 3 — только отправная
точка. Для всех поддерживаемых версий Vue выходят новые возможности и исправления:

| Версия | Дата | Главное |
| --- | --- | --- |
| 1.6.0 | 2026-12-25 | Необязательные фильтры столбцов для локальных данных, API и `data-manager` с вашими элементами управления |
| 1.5.2 | 2026-12-24 | **Исправления:** открытые строки деталей сохраняют состояние при смене порядка записей на Vue 2, пагинация понимает номера страниц, переданные строками, `URLSearchParams` сохраняет повторяющиеся ключи |
| 1.5.0 | 2026-12-21 | Сортировка с клавиатуры, ARIA-состояния и свои подписи, слоты иконок сортировки, условные классы ячеек |
| 1.4.0 | 2026-12-17 | Автоматическая сортировка локальных массивов, строки деталей в режиме аккордеона |
| 1.3.0 | 2026-12-11 | Объединение ячеек, свои кнопки пагинации, сортировка с тремя состояниями, атрибуты заголовков, отдельное дополнение для перетаскивания |
| 1.2.0 | 2026-12-03 | Режим без оформления, пресет Tailwind, импорт только таблицы, загрузка Axios лишь при необходимости |
| 1.1.1 | 2026-12-02 | **Исправления:** старые ответы API не заменяют новые строки, состояние собственных полей следует за записью |
| 1.1.0 | 2026-12-02 | Закреплённые столбцы, объявление столбцов в шаблоне, групповые заголовки, дополнительные строки в шапке и подвале |

Необязательные возможности таблицы включаются явно, поэтому менять существующие таблицы ради
них не нужно. Сортировка с клавиатуры и поддержка доступности во встроенных элементах
управления работают по умолчанию.
Все записи есть в [полной истории изменений](https://github.com/Artles777/vuetable-next/blob/main/CHANGELOG.md).
В разделе 1.1.1 даны ссылки на связанные обращения в `vuetable-2`, в том числе на те,
для которых менять код не потребовалось.

## Совместимость

| Ваше приложение | Поддерживаемые версии | Проверено на | Плагин Composition API |
| --- | --- | --- | --- |
| Vue 2.6 | 2.6.14 и новее | 2.6.14 | Установите `@vue/composition-api` `^1.7.2` |
| Vue 2.7 | Все выпуски 2.7 | 2.7.16 | Не нужен |
| Vue 3 | 3.5.3 и новее в пределах 3.x | 3.5.46 | Не нужен |

Более ранние выпуски Vue 3 (от 3.0 до 3.5.2) не входят в заявленный диапазон.

Для проверки совместимости упакованный пакет устанавливается в отдельные приложения на
Vue 2.6, Vue 2.7 и Vue 3, а для Vue 2.6 есть ещё проверка с webpack 4. Все сторонние
расширения так проверить нельзя, поэтому протестируйте свои интеграции.

## Быстрый старт

### Установка

```sh
npm install vuetable-next@latest
```

Только для Vue 2.6 установите также плагин Composition API:

```sh
npm install @vue/composition-api
```

В примерах ниже используются локальные строки, сервер не нужен. Классы по умолчанию
рассчитаны на **Semantic UI**: подключите свою тему Semantic UI или посмотрите в разделе
[«Оформление»](#styling), как использовать собственный CSS или Tailwind.

### Vue 3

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

Чтобы зарегистрировать таблицу и сопутствующие компоненты глобально, импортируйте `Vuetable`
в точке входа и вызовите `createApp(App).use(Vuetable).mount("#app")`.

### Vue 2.6

Зарегистрируйте плагин Composition API **до** монтирования приложения.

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

Используйте тот же `App.vue`, что и для Vue 2.6. **Не** устанавливайте и не регистрируйте
`@vue/composition-api`: в Vue 2.7 этот API уже встроен.

**`main.js`**

```js
import Vue from "vue";
import App from "./App.vue";
import "vuetable-next/style.css";

new Vue({ render: createElement => createElement(App) }).$mount("#app");
```

Для глобальной регистрации в Vue 2.6 или 2.7 вызовите `Vue.use(Vuetable)` до
создания корневого экземпляра.

## Миграция существующей таблицы

Переход с `vuetable-2`:

1. Замените зависимость `vuetable-2` на `vuetable-next`.
2. Импортируйте таблицу из `vuetable-next` и один раз подключите `vuetable-next/style.css`.
3. Замените приватные импорты `vuetable-2/src/...` именованными экспортами, например
   `import { VuetablePagination, VuetableFieldMixin } from "vuetable-next"`.
4. Добавьте настройку для своей версии Vue из раздела [«Быстрый старт»](#quick-start).
5. Проверьте собственные поля, события и расширения приложения.

**Что остаётся прежним:** обычные определения полей, тема по умолчанию, события,
методы экземпляра, подключение пагинации и существующие миксины.

**Что может потребовать доработки:** если всё приложение переходит на Vue 3, ваши
компоненты, слоты и render-функции нужно адаптировать по правилам миграции самого Vue.
Работа сторонних расширений и импортов из приватных исходников без изменений не гарантируется.

Публичные экспорты и особенности версий Vue описаны в
[руководстве по миграции](https://github.com/Artles777/vuetable-next/blob/main/docs/migration.md).

## Возможности таблицы

| Вы хотите… | Используйте | Руководство |
| --- | --- | --- |
| Выбирать строки | `"__checkbox"` в `fields` или `<VuetableCheckbox>` | [Выбор строк](https://github.com/Artles777/vuetable-next/blob/main/docs/table-basics.md#selection-and-record-identity) |
| Сортировать локальный массив | `local-sort`, а для сброса сортировки ещё и `sort-reset` | [Сортировка](https://github.com/Artles777/vuetable-next/blob/main/docs/table-basics.md#sorting) |
| Фильтровать столбцы своими элементами управления | `filter` у поля или `<VuetableColumn>`, а также `column-filters` | [Фильтры столбцов](https://github.com/Artles777/vuetable-next/blob/main/docs/filtering.md) · [живой пример](https://artles777.github.io/vuetable-next/ru/demos/filtering) |
| Менять иконки сортировки или оформлять ячейки по значению | Слоты `sort-icon`, `cellClass` | [Иконки](https://github.com/Artles777/vuetable-next/blob/main/docs/table-basics.md#sort-icon-slots) · [классы ячеек](https://github.com/Artles777/vuetable-next/blob/main/docs/table-basics.md#cell-classes-and-formatter-context) |
| Раскрывать строки, при желании по одной | `detail-row-component`, `detail-row-mode="accordion"` | [Строки деталей](https://github.com/Artles777/vuetable-next/blob/main/docs/table-basics.md#detail-rows-and-custom-cells) |
| Добавить пагинацию или свои кнопки страниц | `VuetablePagination` и его слоты | [Пагинация](https://github.com/Artles777/vuetable-next/blob/main/docs/table-basics.md#pagination) |
| Описывать столбцы в шаблоне | `<VuetableColumn>` | [Декларативные столбцы](https://github.com/Artles777/vuetable-next/blob/main/docs/declarative-columns.md) |
| Закрепить столбцы слева или справа | `fixed: "left"` или `fixed: "right"` | [Закреплённые столбцы](https://github.com/Artles777/vuetable-next/blob/main/docs/fixed-columns.md) |
| Группировать заголовки, добавлять подзаголовки и итоги | `group-by`, слоты шапки и подвала | [Компоновка таблицы](https://github.com/Artles777/vuetable-next/blob/main/docs/table-layout.md) |
| Объединять ячейки | `cell-span` | [Объединение ячеек](https://github.com/Artles777/vuetable-next/blob/main/docs/cell-spans.md) |
| Оставлять заголовок на месте при прокрутке | `table-height` | [Прокрутка и компоновка](https://github.com/Artles777/vuetable-next/blob/main/docs/table-basics.md#scrolling-and-layout) |
| Поддержать клавиатуру и программы чтения с экрана | Встроенные элементы управления, `aria-labels` | [Доступность](https://github.com/Artles777/vuetable-next/blob/main/docs/accessibility.md) |
| Создать свои поля или пагинацию | Миксины или composable-функции на любой поддерживаемой версии Vue | [Миксины и composable-функции](https://github.com/Artles777/vuetable-next/blob/main/docs/mixins-and-composables.md) |

### Декларативные столбцы

Храните настройки столбцов рядом с их шаблонами, а не в массиве `fields`:

```vue
<Vuetable :data="rows" :api-mode="false">
  <VuetableCheckbox width="48px" />
  <VuetableColumn field="name" label="Customer" sortable width="180px">
    <template #default="{ row }"><strong>{{ row.name }}</strong></template>
  </VuetableColumn>
</Vuetable>
```

Импорт: `import Vuetable, { VuetableColumn, VuetableCheckbox } from "vuetable-next"`.
Шаблоны и атрибуты заголовков, а также совместное использование с `fields` описаны в
[руководстве](https://github.com/Artles777/vuetable-next/blob/main/docs/declarative-columns.md).

### Групповые заголовки и дополнительные строки

Задайте `group-by="headerName"` для объектов полей или `group-by="group"` для объявленных
столбцов. Слоты `beforeHeader`, `afterHeader`, `beforeFooter` и `afterFooter` добавляют
подзаголовки и итоги, не заменяя заголовок с сортировкой.

Чтобы объединить ячейки, верните размеры из `cellSpan` и передайте функцию как `:cell-span="cellSpan"`:

```js
const cellSpan = ({ rowIndex, columnIndex }) =>
  rowIndex === 0 && columnIndex === 0 ? { rowspan: 2, colspan: 2 } : null;
```

### Закреплённые столбцы

```js
const fields = [
  { name: "customer", title: "Customer", fixed: "left", width: "180px" },
  { name: "campaign", title: "Campaign", width: "320px" },
  { name: "revenue", title: "Revenue", fixed: "right", width: "130px" }
];
```

По умолчанию закреплённые столбцы переходят к своему краю. Порядок задаёт `fixedOrder`,
а `fixed-mode="in-place"` оставляет их на исходных местах.

### Пользовательские поля, выбор строк и пагинация

#### Выбор строк и идентификаторы

У каждой строки должен быть стабильный уникальный идентификатор. По умолчанию `track-by`
использует `id`, и при перемещении строк за ним следуют выбор, строки деталей и ячейки с
состоянием. Если в `fields` есть `"__checkbox"`, подпишитесь на изменения:

```vue
<Vuetable
  :fields="['__checkbox', 'name']"
  :data="rows"
  :api-mode="false"
  @vuetable:checkbox-toggled="onSelection"
/>
```

`onSelection` получает `(checked, fieldName, rowData)`.

#### Подключение пагинации

Пагинация — отдельный компонент, который нужно связать с таблицей. Пример для Vue 3:

```vue
<script setup>
import { ref } from "vue";
import Vuetable, { VuetablePagination } from "vuetable-next";
import "vuetable-next/style.css";

const table = ref(null);
const pagination = ref(null);
const fields = [{ name: "name", title: "Customer", sortField: "name" }];

function onPagination (data) {
  pagination.value?.setPaginationData(data);
}
function onPage (page) {
  table.value?.changePage(page);
}
</script>

<template>
  <Vuetable
    ref="table"
    api-url="/api/customers"
    :fields="fields"
    @vuetable:pagination-data="onPagination"
  />
  <VuetablePagination ref="pagination" @vuetable-pagination:change-page="onPage" />
</template>
```

#### Расширение существующих компонентов

Прежние миксины продолжают работать. Для `setup()` у каждого есть composable-аналог:

| Миксин | Composable-функция |
| --- | --- |
| `VuetableFieldMixin` | `useVuetableField` |
| `VuetableFieldCheckboxMixin` | `useVuetableFieldCheckbox` |
| `VuetablePaginationMixin` | `useVuetablePagination` |
| `VuetablePaginationInfoMixin` | `useVuetablePaginationInfo` |

## Данные и HTTP

**Локальные строки:** задайте `:api-mode="false"` и передайте `:data="rows"`. Щелчок по
заголовку сам по себе не меняет порядок локального массива. Добавьте `local-sort`, чтобы
таблица сортировала копию `data` (исходный массив не изменяется), или управляйте сортировкой
и пагинацией в приложении через `data-manager`.

**Строки из API:** режим API включён по умолчанию, достаточно указать адрес:

```vue
<Vuetable api-url="/api/articles" :fields="fields" />
<Vuetable api-url="/api/articles/search" http-method="post" :fields="fields" />
```

По умолчанию таблица берёт из тела ответа строки в `data` и пагинацию в `links.pagination`.
Параметры сортировки отправляются на сервер, и сортирует строки он.

### Использование Axios

Импортировать Axios не нужно. Он устанавливается как зависимость и загружается при первом
запросе к API. Локальные таблицы и таблицы с собственным `http-fetch` не загружают
стандартный транспорт. Попадёт ли Axios в отдельный файл,
[зависит от сборщика](https://github.com/Artles777/vuetable-next/blob/main/docs/bundle-size.md#when-axios-loads).

Примеры ответов, собственный транспорт, нумерация страниц и параллельные запросы описаны в
руководстве [«Данные и запросы»](https://github.com/Artles777/vuetable-next/blob/main/docs/data-and-requests.md).

## Оформление

| Режим | Настройка | Кто управляет видом? |
| --- | --- | --- |
| По умолчанию | CSS Semantic UI и `vuetable-next/style.css` | Ваша тема Semantic UI |
| Собственный CSS | `unstyled` и при необходимости `vuetable-next/structure.css` | Ваше приложение |
| Tailwind | `unstyled` и пресет `tailwind.table` | Ваша настройка Tailwind |

```vue
<script setup>
import Vuetable from "vuetable-next/vue3/table";
import { tailwind } from "vuetable-next/themes/tailwind";
import "vuetable-next/structure.css";

const fields = ["name"];
const rows = [{ id: 1, name: "Campaign" }];
</script>

<template>
  <Vuetable unstyled :css="tailwind.table" :api-mode="false" :fields="fields" :data="rows" />
</template>
```

- В Vue 2.6 и 2.7 импортируйте таблицу из `vuetable-next/vue2/table`.
- Пресет содержит имена классов, **а не готовый CSS**. Сборка Tailwind должна
  [сканировать пресет](https://github.com/Artles777/vuetable-next/blob/main/docs/theming.md#tailwind-css).
- Для прокрутки, фиксированного заголовка и закреплённых столбцов нужен `structure.css` или `style.css`.

Подробнее — в [руководстве по оформлению](https://github.com/Artles777/vuetable-next/blob/main/docs/theming.md),
в том числе об [использовании внутри Vuetify](https://github.com/Artles777/vuetable-next/blob/main/docs/theming.md#default-theme-and-vuetify).

## Необязательное перетаскивание

Чтобы пользователи могли менять порядок строк или столбцов, добавьте отдельный пакет
[`vuetable-dnd`](https://www.npmjs.com/package/vuetable-dnd) и SortableJS:

```sh
npm install vuetable-dnd sortablejs
```

В нём есть готовая таблица `VuetableDraggable`, а также `useRowDrag` и `useColumnDrag` для
уже существующей таблицы. Само по себе поле `__handle` из основного пакета только показывает
значок. Если нужно лишь задать или сохранить порядок столбцов без перетаскивания, хватит
свойства `columnOrder` основной таблицы.

Чтобы перетаскивать столбцы в таблице со строкой фильтров, нужен `vuetable-dnd` 1.0.2 или
новее. Подробнее: [фильтры и перетаскивание](https://github.com/Artles777/vuetable-next/blob/main/docs/filtering.md#drag-and-drop).

[Дополнение в npm](https://www.npmjs.com/package/vuetable-dnd) ·
[Дополнение на GitHub](https://github.com/Artles777/vuetable-dnd) ·
[Руководство по перетаскиванию](https://github.com/Artles777/vuetable-next/blob/main/docs/drag-and-drop.md) ·
[Живой пример](https://artles777.github.io/vuetable-next/ru/demos/drag-and-drop)

## TypeScript

Типы входят в пакет, отдельный `@types` не нужен:

```ts
import type { VuetableField, VuetableInstance, VuetableProps } from "vuetable-next";

interface Campaign {
  id: number;
  name: string;
}

const fields: VuetableField<Campaign>[] = [{ name: "name", title: "Campaign" }];
const tableProps: VuetableProps<Campaign, Campaign[]> = {
  fields,
  apiMode: false,
  data: [{ id: 1, name: "Campaign" }]
};
```

Большинству приложений подходит корневой импорт. Если сборщику нужна явная точка входа,
используйте **одну** из двух: `vuetable-next/vue2` или `vuetable-next/vue3`. Типы корневого
импорта и `/vue2` переносимы между версиями Vue, а `/vue3` даёт собственные типы компонентов
и ref из Vue 3. В некоторых прежних точках расширения остаётся `any`, и типы не проверяют ответы API.

См. [рецепты TypeScript](https://github.com/Artles777/vuetable-next/blob/main/docs/typescript.md),
[типизацию ref](https://github.com/Artles777/vuetable-next/blob/main/docs/mixins-and-composables.md#typescript-ref-interop)
и [render-функции без SFC](https://github.com/Artles777/vuetable-next/blob/main/docs/migration.md#typescript-render-functions-without-sfcs).

## Демонстрации

Попробуйте [живые примеры](https://artles777.github.io/vuetable-next/ru/demos/) в браузере:
они доступны для Vue 2.6, Vue 2.7 и Vue 3.

![Выбор строк в примере документации для Vue 3](https://raw.githubusercontent.com/Artles777/vuetable-next/main/docs/images/vue3-table.jpg)

Оформление страницы на скриншоте относится к сайту документации, а не к библиотеке.

Чтобы запустить демонстрации из рабочей копии репозитория, используйте Node.js 22 (22.12 или новее):

```sh
npm install --legacy-peer-deps --package-lock=false
npm run demo
```

Когда все три приложения будут проверены, откройте адрес из терминала. Каждый стенд описан в
[руководстве по демонстрациям](https://github.com/Artles777/vuetable-next/blob/main/demo/README.md).

## Разработка

Начните с [CONTRIBUTING](https://github.com/Artles777/vuetable-next/blob/main/CONTRIBUTING.md):
там описаны настройка, проверки и pull request. К сообщению об ошибке приложите небольшой
пример для воспроизведения и точную версию Vue. Основные проверки:

```sh
npm run test -- --run
npm run lint
npm run build
npm run check:package
```

Руководства на GitHub соответствуют текущему исходному коду и могут описывать изменения,
которых ещё нет в npm. В какой версии появилось каждое изменение, видно из
[истории изменений](https://github.com/Artles777/vuetable-next/blob/main/CHANGELOG.md).

## Ограничения и безопасность

- Сборки UMD или CDN нет. Нужен сборщик или другая модульная среда.
- Для Vue 2 известно [уведомление о безопасности](https://github.com/advisories/GHSA-5j4c-8p2g-v4jx)
  низкой серьёзности. Поддержка Vue 2 в этом пакете не означает, что фреймворк с завершённым
  сроком поддержки получает исправления безопасности.
- Проверяйте ответы API и собственные интеграции в приложении.

## Лицензия и благодарности

[MIT](https://github.com/Artles777/vuetable-next/blob/main/LICENSE) · Сопровождает Artem Alesenko.
Основано на [Vuetable-2](https://github.com/ratiw/vuetable-2). Спасибо первоначальным
авторам и участникам проекта.
