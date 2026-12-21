# Vuetable Next

![Vuetable Next — единый привычный API таблиц для Vue 2.6, Vue 2.7 и Vue 3](https://raw.githubusercontent.com/Artles777/vuetable-next/main/docs/images/hero.svg)

**Привычный API таблиц. Более плавный переход с Vue 2 на Vue 3.**

Таблицы данных, пользовательские поля, выбор строк, пагинация и раскрываемые строки — в разных поколениях Vue.

[![Vue 2.6, Vue 2.7 и Vue 3](https://img.shields.io/badge/Vue-2.6%20%7C%202.7%20%7C%203-41b883?style=flat-square)](#compatibility)
[![Лицензия MIT](https://img.shields.io/badge/license-MIT-438b70?style=flat-square)](https://github.com/Artles777/vuetable-next/blob/main/LICENSE)

**[Документация](https://artles777.github.io/vuetable-next/ru/guide/)** ·
[Запасная документация на GitHub](https://github.com/Artles777/vuetable-next/blob/main/docs/README.md) ·
[Руководство по установке](https://github.com/Artles777/vuetable-next/blob/main/docs/getting-started.md) ·
[Основы работы с таблицей](https://github.com/Artles777/vuetable-next/blob/main/docs/table-basics.md) ·
[История изменений](https://github.com/Artles777/vuetable-next/blob/main/CHANGELOG.md)

Документация описывает текущее состояние исходного кода; доступность версий в npm отражена в [истории изменений](https://github.com/Artles777/vuetable-next/blob/main/CHANGELOG.md).

## Содержание

- [Почему Vuetable Next?](#why-vuetable-next)
- [Быстрый старт](#quick-start): [установка](#install) · [Vue 3](#vue-3) · [Vue 2.6](#vue-26) · [Vue 2.7](#vue-27)
- [Оформление](#styling) · [Данные и HTTP](#data-and-http) · [Использование Axios](#axios-usage)
- [Возможности таблицы](#table-features): [столбцы](#declarative-columns) · [группы и дополнительные строки](#grouped-headers-and-extra-rows) · [закреплённые столбцы](#fixed-columns) · [выбор строк и пагинация](#custom-fields-selection-and-pagination)
- [Необязательное перетаскивание](#optional-drag-and-drop): строки и столбцы, обёртка или composable-функции
- [TypeScript](#typescript) · [Демонстрации](#demos) · [Разработка](#development)
- [Совместимость](#compatibility) · [Ограничения и безопасность](#limitations-and-security) · [Лицензия и благодарности](#license-and-credits)

## Почему Vuetable Next?

Форк `vuetable-2` на основе `vue-demi`: единый привычный API таблиц с отдельно
скомпилированными сборками для Vue 2 и Vue 3, локальной и глобальной регистрацией, ESM и CommonJS.
Сохраняйте привычные поля, выбор строк, события, строки с подробностями, пагинацию и методы;
подключайте дополнительные возможности без переписывания существующих таблиц. Vue, `vue-demi` и
Axios остаются внешними зависимостями: библиотека не включает их отдельные копии.
Для деклараций TypeScript не нужен отдельный пакет `@types`.

- **Локальные или удалённые строки:** определения полей, состояние сортировки, пагинация и API-запросы.
- **Контроль отображения:** scoped-слоты иконок сортировки, условные классы ячеек и необязательный контекст строки/поля в formatter.
- **Доступные контролы:** клавиатурная сортировка, именованные чекбоксы, состояния текущей страницы и недоступной навигации, настраиваемые `ariaLabels`. См. [доступность](docs/accessibility.md).
- **Настраиваемое представление:** шаблоны ячеек и заголовков, раскрываемые подробности, группы, подзаголовки и итоги.
- **Закреплённые столбцы:** левый и правый края, автоматический или явный порядок и динамическая видимость.
- **Необязательное перетаскивание:** отдельный пакет [vuetable-dnd](https://www.npmjs.com/package/vuetable-dnd) меняет порядок строк и столбцов, с внутренним или внешним управлением. Если DnD не нужен, его код и SortableJS не устанавливаются.
- **Ваше оформление:** существующие классы Semantic UI, подключаемый режим без оформления или пресет Tailwind.
- **Ваша версия Vue:** Vue 2.6 с Composition API, Vue 2.7 или Vue 3; миксины и composable-функции остаются доступны.
- **Ваша сборка:** совместимые корневые импорты или явные точки входа для конкретной версии Vue и только компонентов, с отложенной загрузкой стандартного Axios.

Прочитайте [главную страницу документации](https://github.com/Artles777/vuetable-next/blob/main/docs/README.md),
чтобы узнать о настройке, оформлении, данных и API таблицы. Все руководства находятся в этом репозитории;
отдельный сайт документации не требуется. Начните с
[основ работы с таблицей](https://github.com/Artles777/vuetable-next/blob/main/docs/table-basics.md)
или [руководства по миграции с Vuetable-2](https://github.com/Artles777/vuetable-next/blob/main/docs/migration.md).

## Быстрый старт

### Установка

Установите пакет из npm:

```sh
npm install vuetable-next@latest
```

`@latest` использует текущий тег npm `latest` пакета, поэтому эту команду
не нужно менять при каждом выпуске. Lock-файл вашего приложения фиксирует установленную версию.

Для Vue 2.6 также установите плагин Composition API:

```sh
npm install @vue/composition-api
```

### Vue 3

Импортируйте таблицу и таблицу стилей, затем передайте поля и строки. В этом примере
используются локальные данные, поэтому серверная часть не нужна.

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

Предпочитаете глобальную регистрацию? Импортируйте `Vuetable` в точке входа и вместо этого вызовите
`createApp(App).use(Vuetable).mount("#app")`. Плагин зарегистрирует
таблицу и сопутствующие компоненты.

### Vue 2.6

Зарегистрируйте Composition API **до монтирования приложения**.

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

Используйте тот же `App.vue`, что и для Vue 2.6, но **не устанавливайте и не регистрируйте
`@vue/composition-api`**: в Vue 2.7 этот API встроен.

**`main.js`**

```js
import Vue from "vue";
import App from "./App.vue";
import "vuetable-next/style.css";

new Vue({ render: createElement => createElement(App) }).$mount("#app");
```

Для глобальной регистрации в любой из версий Vue 2 импортируйте `Vuetable` в
точке входа и вызовите `Vue.use(Vuetable)` до создания корневого экземпляра.

## Оформление

Выбирайте внешний вид независимо от способа определения столбцов и загрузки данных:

| Режим | Настройка | Кто управляет оформлением? |
| --- | --- | --- |
| Существующая тема / тема по умолчанию | CSS Semantic UI + `vuetable-next/style.css` | Ваша существующая тема с привычными классами по умолчанию |
| Собственный CSS | `unstyled` + необязательный `structure.css` | Ваше приложение; без стандартного декоративного оформления библиотеки |
| Tailwind | `unstyled`, `tailwind.table` и сгенерированный CSS утилитарных классов | Ваша конфигурация Tailwind и необязательный пресет |

Имена классов по умолчанию рассчитаны на Semantic UI. Подключите свою тему Semantic UI и
один раз импортируйте `vuetable-next/style.css`, как в примерах быстрого старта. Существующие стандартные
темы и импорты остаются поддерживаемыми. О взаимодействии с CSS фреймворков см.
[тему по умолчанию и Vuetify](https://github.com/Artles777/vuetable-next/blob/main/docs/theming.md#default-theme-and-vuetify).

Чтобы управлять CSS из приложения, включите `unstyled`; при необходимости добавьте пресет Tailwind:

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

Для Vue 2.6 / 2.7 используйте `/vue2/table`; при использовании собственного CSS не подключайте пресет.
**Пресет Tailwind предоставляет имена классов, а не сгенерированный CSS.** Настройте
сборку Tailwind на его сканирование и импортируйте сгенерированную таблицу стилей приложения;
см. [настройку Tailwind](https://github.com/Artles777/vuetable-next/blob/main/docs/theming.md#tailwind-css).
Тёмный режим следует варианту Tailwind и переключателю темы вашего приложения.
Обычная таблица без оформления может обходиться без CSS библиотеки; `structure.css` нужен для
прокрутки, фиксированных заголовков и закреплённых столбцов, которыми управляет библиотека.
Глобальная установка принимает `{ unstyled: true }` с возможностью переопределения для отдельных таблиц.
См. [оформление](https://github.com/Artles777/vuetable-next/blob/main/docs/theming.md) для утилитарных классов, пагинации и фона закреплённых областей,
а также [размер сборки](https://github.com/Artles777/vuetable-next/blob/main/docs/bundle-size.md) для необязательных облегчённых импортов.

## Данные и HTTP

Для локальных данных используйте `:api-mode="false"` с `:data="rows"` (см. быстрый старт).
Для удалённых строк включите режим API (он включён по умолчанию) и укажите свой адрес API:

```vue
<Vuetable api-url="/api/articles" :fields="fields" />
<Vuetable api-url="/api/articles/search" http-method="post" :fields="fields" />
```

### Использование Axios

Стандартный HTTP-транспорт автоматически лениво импортирует Axios при первом API-запросе:
**импортировать Axios вручную не нужно**. npm устанавливает Axios обычным образом как
зависимость. Режим локальных данных и собственный `http-fetch` не загружают стандартный Axios.
При настроенном режиме API значение `load-on-start` по умолчанию равно `true`, поэтому первый
запрос обычно начинается при монтировании; `:load-on-start="false"` откладывает его до
`reload()` или другого действия, запускающего загрузку из API.
Существующий корневой импорт также поддерживает отдельный чанк Axios в браузерных сборках,
которые учитывают браузерное сопоставление пакета и сохраняют разделение кода; псевдонимы
и новая конфигурация не требуются. Однофайловые сборки по-прежнему могут включать Axios
в начальный бандл. См. [размер сборки](https://github.com/Artles777/vuetable-next/blob/main/docs/bundle-size.md#when-axios-loads).

GET передаёт сгенерированные параметры через Axios `params`; POST отправляет их как
тело запроса вместе с остальными HTTP-настройками. Ответы (включая собственные транспорты)
имеют структуру Axios: `response.data` — тело, которое при необходимости преобразуется; по умолчанию строки
находятся в `data`, а пагинация — в `links.pagination`.
См. [данные и запросы](https://github.com/Artles777/vuetable-next/blob/main/docs/data-and-requests.md) для примеров ответов,
собственных адаптеров, порядка запросов с приоритетом последнего запущенного, начальных страниц и страниц с нумерацией от нуля,
данных событий флажков, идентификации записей и порядка строк.

## Возможности таблицы

Существующие таблицы на основе `fields` остаются вариантом по умолчанию; дополнительные API подключаются явно.

| Вы хотите… | Начните здесь |
| --- | --- |
| Объединить метаданные столбцов и пользовательские шаблоны | [Декларативные столбцы](#declarative-columns) |
| Добавить групповые заголовки, подзаголовки, итоги и разделители | [Групповые заголовки и дополнительные строки](#grouped-headers-and-extra-rows) |
| Закрепить столбцы с любой стороны и выбрать их порядок | [Закреплённые столбцы](#fixed-columns) |
| Расширить ячейки, выбор строк, подробности или пагинацию | [Пользовательские поля, выбор строк и пагинация](#custom-fields-selection-and-pagination) |
| Выполнять рендеринг из обычного файла TypeScript | [Примеры render-функций](https://github.com/Artles777/vuetable-next/blob/main/docs/migration.md#typescript-render-functions-without-sfcs) |

### Декларативные столбцы

Импортируйте `Vuetable, { VuetableColumn, VuetableCheckbox }` из `vuetable-next`:

```vue
<Vuetable :data="rows" :api-mode="false">
  <VuetableCheckbox width="48px" />
  <VuetableColumn field="name" label="Customer" sortable width="180px">
    <template #default="{ row }"><strong>{{ row.name }}</strong></template>
  </VuetableColumn>
</Vuetable>
```

`VuetableCheckbox` объявляет столбец выбора строк с чекбоксом в заголовке для
выбора текущей страницы. Это сокращение для `<VuetableColumn field="__checkbox" />`.
Прежние поля `__checkbox` и `vuetable-field-checkbox` работают без изменений.
У каждой строки должен быть уникальный идентификатор: `id` по умолчанию или поле,
указанное в `track-by`. Настройка и методы выбора — в разделе
[столбец с чекбоксами](docs/declarative-columns.md#checkbox-column).

См. [декларативные столбцы](https://github.com/Artles777/vuetable-next/blob/main/docs/declarative-columns.md) для настройки во всех версиях Vue,
метаданных, приоритетов и ограничений миграции. Необязательный слот `#header`
получает `{ column, index, rows }`: типизированное readonly-представление
отображаемых строк позволяет вычислять количество и суммы; см. [контекст слотов](docs/declarative-columns.md#slots).

HTML-атрибуты ячейки заголовка задаются через `header-attrs`; для объектов полей
используется имя `headerAttrs`:

```vue
<VuetableColumn field="name" label="Customer"
  :header-attrs="{ 'data-testid': 'customer-header', 'aria-label': 'Customer name', title: 'Customer details' }" />
```

`data-*`, `aria-*` и поддерживаемые атрибуты заголовков работают в Vue 2.6, Vue 2.7
и Vue 3. Служебные маркеры, события, классы, стили и объединение ячеек настраиваются
прежними способами. Подробнее — [атрибуты заголовков](docs/declarative-columns.md#header-attributes).

### Групповые заголовки и дополнительные строки

Добавляйте подзаголовки и итоги через `beforeHeader`, `afterHeader`, `beforeFooter` и
`afterFooter`, сохраняя заголовок с сортировкой. Используйте `group-by="headerName"`
для объектов полей или `group-by="group"` для деклараций. Видимые группы корректируют
объединение ячеек и классы границ при скрытии или перестановке столбцов.
См. [компоновку таблицы](https://github.com/Artles777/vuetable-next/blob/main/docs/table-layout.md) для контекста слотов, приоритетов и выравнивания отступа под полосу прокрутки.

Для прокручиваемого тела с фиксированным заголовком задайте `table-height="300px"` и подключите
`style.css` или `structure.css`. Ширина заголовков следует видимым столбцам тела;
для объединения ячеек и отступов в пользовательских строках компоновки используйте вспомогательные функции слотов из руководства.

Объединяйте ячейки данных с помощью `cellSpan(context)`:

```js
const cellSpan = ({ rowIndex, columnIndex }) =>
  rowIndex === 0 && columnIndex === 0 ? { rowspan: 2, colspan: 2 } : null;
```

Передайте функцию как `:cell-span="cellSpan"`.
Перекрытые ячейки автоматически исключаются, в том числе в именованных слотах и декларативных
столбцах. Слоты заголовка и подвала поддерживают стандартные `rowspan` / `colspan` в своих ячейках.
См. [объединение ячеек](https://github.com/Artles777/vuetable-next/blob/main/docs/cell-spans.md)
для групп записей, подписей на несколько столбцов, смешанных блоков и правил границ.

### Закреплённые столбцы

```js
const fields = [
  { name: "customer", title: "Customer", fixed: "left", width: "180px" },
  { name: "campaign", title: "Campaign", width: "320px" },
  { name: "revenue", title: "Revenue", fixed: "right", fixedOrder: 1, width: "130px" }
];
```

Закрепляйте несколько столбцов у любого края. `fixedOrder` задаёт порядок от этого края; автоматические
позиции следуют порядку активации. `fixed-mode="in-place"` сохраняет исходные позиции.
Те же метаданные работают в `VuetableColumn`; публичные вспомогательные функции слотов выравнивают пользовательские строки.
См. [закреплённые столбцы](https://github.com/Artles777/vuetable-next/blob/main/docs/fixed-columns.md) для тем и ограничений области просмотра.

### Пользовательские поля, выбор строк и пагинация

#### Выбор строк и идентификаторы

Добавьте `"__checkbox"` в `fields` для выбора строк. По умолчанию `track-by` равен `id`, поэтому
этот prop можно не указывать, если строки уже содержат стабильные уникальные значения `id`:

```vue
<Vuetable
  :fields="['__checkbox', 'name']"
  :data="rows"
  :api-mode="false"
  @vuetable:checkbox-toggled="onSelection"
/>
```

```js
function onSelection (checked, fieldName, rowData) {
  console.log(checked, fieldName, rowData.id);
}
```

Если идентификатор хранится в другом поле, используйте `track-by="uuid"`. Стабильные идентификаторы позволяют связать выбор, раскрытые подробности и состояние
пользовательских ячеек с записью, а не с её позицией в массиве. `__handle` предоставляет значок; он не устанавливает поддержку перетаскивания.

#### Подключение пагинации

Сопутствующие компоненты пагинации подключаются явно. Удалённая таблица на Vue 3:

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

Адрес API возвращает тело ответа Axios, например:

```json
{
  "data": [{ "id": 1, "name": "Alex Morgan" }],
  "links": {
    "pagination": {
      "total": 1, "per_page": 10, "current_page": 1,
      "last_page": 1, "from": 1, "to": 1
    }
  }
}
```

`initial-page` управляет первой страницей API; `per-page` задаёт запрашиваемый размер
страницы. Поле с сортировкой передаёт её состояние на сервер. Для локальных массивов
само нажатие на сортируемый заголовок не меняет порядок массива: добавьте `local-sort`,
чтобы таблица сортировала копию `data` (исходный массив не изменяется), или управляйте
сортировкой и пагинацией в приложении через `data-manager`.

Добавьте `sort-reset`, чтобы нажатия на заголовок переключали возрастание,
убывание и сброс сортировки. Без него прежний цикл из двух состояний сохраняется.
Подробнее — в [руководстве по сортировке](docs/table-basics.md#sorting).

У `VuetablePagination` есть слоты `first`, `prev`, `page`, `next` и `last`
для своих кнопок, SVG-иконок и компонентов UI-библиотек. Каждый получает
`page`, `active`, `disabled` и `onClick`. Если слот не задан, остаётся стандартная
разметка. Например, можно заменить только Next, не меняя подключение таблицы:

```vue
<VuetablePagination ref="pagination" @vuetable-pagination:change-page="onPage">
  <template #next="{ disabled, onClick }">
    <button type="button" :disabled="disabled" @click="onClick">Next page →</button>
  </template>
</VuetablePagination>
```

Этот синтаксис работает в Vue 2.6, Vue 2.7 и Vue 3. Полный контракт слотов
и правила оформления описаны в разделе
[свои кнопки пагинации](docs/table-basics.md#custom-pagination-buttons).

#### Расширение существующих компонентов

| Существующий помощник | Эквивалент Composition API |
| --- | --- |
| `VuetableFieldMixin` | `useVuetableField` |
| `VuetableFieldCheckboxMixin` | `useVuetableFieldCheckbox` |
| `VuetablePaginationMixin` | `useVuetablePagination` |
| `VuetablePaginationInfoMixin` | `useVuetablePaginationInfo` |

Все они доступны как именованные публичные экспорты. Оба подхода работают во всех поддерживаемых версиях Vue;
Vue 2.6 требуется плагин, показанный в быстром старте. Задайте `detail-row-component`
для раскрываемого содержимого и вызывайте `table.toggleDetailRow(recordId)` на экземпляре
таблицы, чтобы переключать его отображение. Добавьте `detail-row-mode="accordion"`,
чтобы одновременно была открыта только одна строка деталей.

Сохраняйте прежние миксины или используйте composable-функции в `setup()` во всех трёх версиях Vue:
[парные примеры и подключение событий](https://github.com/Artles777/vuetable-next/blob/main/docs/mixins-and-composables.md).
Для [событий флажков](https://github.com/Artles777/vuetable-next/blob/main/docs/data-and-requests.md#checkbox-events-and-row-data)
обработчики получают `(checked, fieldName, rowData)`; при выборе всех строк передаётся только `checked`.
Используйте стабильные идентификаторы записей для [ячеек с состоянием и подробностей](https://github.com/Artles777/vuetable-next/blob/main/docs/data-and-requests.md#row-identity-and-custom-field-loading).
[Программный порядок строк](https://github.com/Artles777/vuetable-next/blob/main/docs/data-and-requests.md#row-order-and-drag-handles)
следует переданному массиву; `__handle` — значок, а не встроенная поддержка перетаскивания.
Vue 3 автоматически пропускает повторный рендеринг неизменившихся строк при обновлении только обработчиков;
необязательная фабрика `createVuetable()` специализирует конфигурацию событий, а не
возможность использовать render-функции. Для этой оптимизации фабрика не требуется.
Для компонентов с `h()` в обычном JavaScript/TypeScript импортируйте стандартную таблицу и
возвращайте `h(Vuetable, props)` из функции render/setup в Vue 3.

#### Миграция существующей таблицы

1. Замените зависимость и корневые импорты на `vuetable-next`.
2. Сохраните объекты полей, тему по умолчанию, события, подключение пагинации и методы.
3. Замените приватные импорты `vuetable-2/src/...` публичными именованными экспортами этого пакета.
4. Выполните только ту начальную настройку, которая нужна вашей версии Vue; при переносе всего
   приложения на Vue 3 адаптируйте собственные пользовательские компоненты и синтаксис, зависящий от Vue.

Режим без оформления, Tailwind, декларативные столбцы и облегчённые импорты необязательны;
существующим таблицам не нужно их применять. Подробные примеры, пограничные случаи и необязательный
[контракт событий фабрики](https://github.com/Artles777/vuetable-next/blob/main/docs/migration.md#vue-3-automatic-row-render-optimization)
описаны в расширенных руководствах и не являются предварительными условиями для примеров этого README.

## Необязательное перетаскивание

Сохраните привычный импорт таблицы. Дополнение DnD и движок перетаскивания
устанавливаются отдельно, только если они нужны приложению:

```sh
npm install vuetable-dnd sortablejs
```

```vue
<script setup>
import { ref } from "vue";
import { VuetableDraggable } from "vuetable-dnd";
import "vuetable-next/style.css";

const rows = ref([
  { id: 1, name: "Campaign A", revenue: 125 },
  { id: 2, name: "Campaign B", revenue: 250 }
]);
const fields = ref(["__handle", "name", "revenue"]);
</script>

<template>
  <VuetableDraggable
    v-model:rows="rows"
    :fields="fields"
    column-drag
  />
</template>
```

Обёртка сама хранит ref своей таблицы. `__handle` предоставляет ручки перетаскивания строк; `column-drag`
включает ручки в заголовках. В Vue 2.6/2.7 используйте `:rows.sync="rows"` вместо
именованного `v-model` для строк из Vue 3.
Для существующей таблицы подключите `useRowDrag` и/или `useColumnDrag` к её ref;
`import Vuetable from "vuetable-next"` остаётся поддерживаемым.

```vue
<script setup>
import { ref } from "vue";
import Vuetable from "vuetable-next";
import { useRowDrag, useColumnDrag } from "vuetable-dnd";
import "vuetable-next/style.css";

const table = ref(null);
const rows = ref([
  { id: 1, name: "Campaign A", revenue: 125 },
  { id: 2, name: "Campaign B", revenue: 250 }
]);
const fields = ["__handle", "name", "revenue"];

useRowDrag(table, { onReorder: event => { rows.value = event.rows; } });
useColumnDrag(table);
</script>

<template>
  <Vuetable ref="table" :fields="fields" :data="rows" :api-mode="false" track-by="id" />
</template>
```

В этом примере используется Vue 3. Оставьте только нужный контроллер: `useRowDrag`
требует обновить массив строк значением `event.rows`; `useColumnDrag(table)` хранит порядок столбцов
внутри таблицы без дополнительной привязки. Для Vue 2.7 вызывайте те же помощники в
`setup()` с `ref` из `vue`; для Vue 2.6 используйте `@vue/composition-api` после
регистрации плагина. См. [пример composable-функций](https://github.com/Artles777/vuetable-next/blob/main/docs/drag-and-drop.md#composables-an-existing-table)
для обработки загрузки, ошибок и замечаний по версиям Vue.

Массивы вызывающего кода не изменяются. Для перетаскивания строк нужны локальные несортированные данные
со стабильными уникальными идентификаторами; обновления принимаются через привязку. Перетаскивание столбцов
работает автоматически с `fields` или дочерними декларативными `<VuetableColumn>`,
остаётся в пределах непрерывных групп и не перемещает закреплённые столбцы и не пересекает их.
Для столбцов не нужны привязка порядка или обработчик изменений. Для необязательного
внешнего управления и сохранения привяжите массив `columnOrder`: в Vue 3 используется
`v-model:column-order="columnOrder"`, а в Vue 2.6/2.7 —
`:column-order.sync="columnOrder"`. В нём хранятся имена, а не определения столбцов,
поэтому пользовательские шаблоны и слоты остаются на месте. Передача массива (даже `[]`)
включает управляемый режим: приложение должно принять предлагаемое обновление.
Ручки перетаскивания указателем или касанием также поддерживают перемещение с клавиатуры.

При перетаскивании указателем место назначения обозначается маркером вставки без
перестановки исходных строк или заголовков до отпускания. При перетаскивании столбца отображается
плавающее превью видимого заголовка, ячеек и итогов вместе, а не
перемещается один заголовок. При отпускании в допустимом месте применяется
одно обновление; отменённые или устаревшие жесты сохраняют текущий порядок.
Подписи подвала не обязаны перемещаться вместе с бизнес-столбцом: демонстрация объединяет
две закреплённые служебные ячейки для `Total`, показывает тире под Campaign и сохраняет
выравнивание числовых итогов по их полям. См. [пример объединённых итогов](https://github.com/Artles777/vuetable-next/blob/main/docs/table-layout.md#merge-totals-cells-without-binding-the-label-to-a-column).
Служебные столбцы остаются на месте без кнопок перетаскивания столбцов. Настраивайте декоративные
значки через параметры таблицы `css.handleIcon` и `css.columnDragIcon`:
передавайте CSS-классы или свои Vue-компоненты SVG/значков без нового prop и
дополнительной зависимости для значков. См. [примеры пользовательских значков](https://github.com/Artles777/vuetable-next/blob/main/docs/drag-and-drop.md#custom-svg-icons).
Ручки столбцов по умолчанию появляются слева, отдельно от индикаторов сортировки;
задайте `css.columnDragPosition: 'right'`, чтобы разместить их с другой стороны.

Перетаскивание отсортированных строк по умолчанию заблокировано. Включите `sorted-row-drag="manual-on-drop"`,
чтобы предлагать ручной порядок на основе отображаемых отсортированных строк. Принимайте `event.rows`
и `event.nextSortOrder` вместе в `@reorder`; отменённые или отклонённые перемещения
сохраняют сортировку. Таблицы с объединёнными ячейками тела приостанавливают перетаскивание по обеим осям,
а не разделяют объединённый блок.

SortableJS — необязательная peer-зависимость, загружаемая при монтировании включённого контроллера.
Обычные импорты таблицы не импортируют модуль DnD или его движок. Размер распространяемого
архива и размер бандла приложения — разные показатели.
См. [перетаскивание](https://github.com/Artles777/vuetable-next/blob/main/docs/drag-and-drop.md)
для парных примеров, API, ограничений и сохранения порядка.

## TypeScript

Обычно достаточно корневого импорта. Если сборщику нужна явно указанная целевая версия:

```ts
import VuetableForVue2 from "vuetable-next/vue2";
import VuetableForVue3 from "vuetable-next/vue3";
import type { VuetableInstance } from "vuetable-next";
```

Выберите **только точку входа, соответствующую приложению**, а не обе. Обе точки входа
предоставляют экспорт по умолчанию и именованные экспорты в форматах ESM и CommonJS. Декларации корня и `/vue2`
переносимы; `/vue3` предоставляет более подробные сгенерированные типы Vue 3.
Переносимые ref из composable-функций поддерживают `.value`, реактивные входные данные и использование в шаблонах.
Для нативных типов Vue 3 `Ref`/`ComputedRef` с внутренней меткой типа или для вывода типов `watch()`
при передаче ref напрямую импортируйте из `/vue3`; с корневой точкой входа наблюдайте за геттером.
См. [примеры типизации](https://github.com/Artles777/vuetable-next/blob/main/docs/mixins-and-composables.md#typescript-ref-interop).

Публичные типы можно импортировать без добавления исполняемого кода:

```ts
import type {
  VuetableField,
  VuetableProps,
  VuetableInstance,
  VuetableColumnCellScope,
  VuetablePaginationData
} from "vuetable-next";

interface Campaign {
  id: number;
  name: string;
}

const fields: VuetableField<Campaign>[] = [{ name: "name", title: "Campaign" }];
const tableProps: VuetableProps<Campaign, Campaign[]> = {
  fields,
  apiMode: false,
  data: [{ id: 1, name: "Campaign" }],
  cellSpan: ({ row }) => row.id === 1 ? { colspan: 2 } : null
};

function campaignLabel(scope: VuetableColumnCellScope<Campaign>): string {
  return scope.row.name;
}
```

Для нативных типов столбцов, слотов и composable-функций Vue 3 используйте `import type` из
`"vuetable-next/vue3"`. Импорты только типов удаляются TypeScript; они не
загружают вторую сборку таблицы или Axios. Пакет предоставляет декларации, но не
заявляет о всеобъемлющей строгой типизации: прежние точки расширения и некоторые API строк и событий
намеренно сохраняют `any` ради совместимости. Ответам вашего API по-прежнему
нужны типы приложения и, где уместно, валидация.

Типы строк и входных данных необязательны: существующие аннотации без обобщений продолжают работать.
`VuetableInstance<Campaign>` типизирует текущие строки, а второй параметр,
например `VuetableInstance<Campaign, Campaign[]>`, также проверяет входные данные `setData()`.
`useVuetableField({ rowData: campaign })` и `useVuetableFieldCheckbox(...)`
выводят тип переданной строки. Обобщения не валидируют ответы сервера
автоматически и не выводят типы каждого слота шаблона Vue. См. [рецепты TypeScript](https://github.com/Artles777/vuetable-next/blob/main/docs/typescript.md)
для типизированных форматтеров, оболочек API-ответов, composable-функций и DnD без изменения импортов.

SFC не требуется: [примеры TypeScript с `h()` / render](https://github.com/Artles777/vuetable-next/blob/main/docs/migration.md#typescript-render-functions-without-sfcs)
используют обычную таблицу; `createVuetable()` необязателен и не создаёт render-функции.

## Демонстрации

Из рабочей копии с Node.js 22:

```sh
npm install --legacy-peer-deps --package-lock=false
npm run demo
```

Дождитесь сообщения о готовности **трёх проверенных приложений**, затем откройте выведенный HTTP-адрес и оставьте
терминал работающим. Команда упаковывает один архив, проверяет изолированные приложения-потребители Vue 2.6,
Vue 2.7 и Vue 3, затем запускает сервер с их демонстрациями; для первоначальной настройки нужен
доступ к сети. Не открывайте исходные HTML-файлы сборки как локальные файлы.
При необходимости используйте `npm run demo -- --port 8001`; эта команда никогда не останавливает существующий сервер.

Попробуйте выбор строк, замену данных, подробности и перезагрузку; изучите идентификаторы, события и ошибки
на панели текущего состояния. В [руководстве по демонстрациям](https://github.com/Artles777/vuetable-next/blob/main/demo/README.md) описаны
[декларативные столбцы](https://github.com/Artles777/vuetable-next/blob/main/demo/README.md#declarative-columns),
[стенд групповой компоновки](https://github.com/Artles777/vuetable-next/blob/main/demo/README.md#grouped-layout-playground),
[стенд закреплённых столбцов](https://github.com/Artles777/vuetable-next/blob/main/demo/README.md#pinned-columns-playground) и
[элементы управления фабрикой Vue 3](https://github.com/Artles777/vuetable-next/blob/main/demo/README.md#factory-playground).
Стенд тем также демонстрирует таблицы без оформления, со смешанными темами и с Tailwind.
**Vue runtime** выбирает версию приложения; **Feature demos** открывает
отдельный пример в той же вкладке браузера. На странице тем **All tables**
управляет фиксированными заголовками и числом строк; переключатели оформления исходной таблицы и тёмного режима расположены
рядом с отдельными превью, на которые они влияют. Стенд исходного кода Vite —
отдельный процесс разработки, а не ещё одна среда выполнения в упакованной демонстрации.

![Выбор строк в примере документации для Vue 3](https://raw.githubusercontent.com/Artles777/vuetable-next/main/docs/images/vue3-table.jpg)

<details>
<summary>Тот же упакованный компонент в Vue 2.6 и Vue 2.7</summary>

![Vue 2.6 + Composition API](https://raw.githubusercontent.com/Artles777/vuetable-next/main/docs/images/vue26-table.jpg)
![Встроенный Composition API Vue 2.7](https://raw.githubusercontent.com/Artles777/vuetable-next/main/docs/images/vue27-table.jpg)

</details>

На скриншотах — работающие примеры из документации. Оформление сайта и стеклянные
элементы относятся к документации, а не к самой библиотеке. Реальные клиентские данные не используются.

## Разработка

Прочитайте [CONTRIBUTING](https://github.com/Artles777/vuetable-next/blob/main/CONTRIBUTING.md) о настройке, проверках среды выполнения, типов и браузера, а также о PR
в `main`. Приложите сценарии воспроизведения и фактические результаты проверок, используя
[шаблон pull request](https://github.com/Artles777/vuetable-next/blob/main/.github/pull_request_template.md).

```sh
npm run test -- --run
npm run test:demo
npm run lint
npm run build
npm run check:package
```

`npm run dev` запускает разработку Vue 3 на уровне исходного кода. `dev:2` не является проверкой
совместимости с Vue 2: проверяйте упакованный пакет в каждой поддерживаемой версии Vue.
Не редактируйте сгенерированные артефакты рендеринга для фреймворков вручную.
Для локального архива выполните `npm pack` (его хук `prepack` выполняет сборку и проверки), затем
установите файл с выведенным именем в приложение, например:
`npm install /absolute/path/to/vuetable-next/vuetable-next-VERSION.tgz`.
Используется версия пакета из рабочей копии; ничего не публикуется.

## Совместимость

| Среда выполнения приложения | Заявленная поддержка | Проверенная версия | Плагин Composition API |
| --- | --- | --- | --- |
| Vue 2.6 | `^2.6.14` | `2.6.14` | Установите `@vue/composition-api` |
| Vue 2.7 | Входит в диапазон Vue 2 | `2.7.16` | Не нужен |
| Vue 3 | `^3.5.3` | `3.5.46` | Не нужен |

Обычное использование Vuetable-2 не требует переписывать таблицы, тему по умолчанию, поля, события,
методы или пагинацию: измените пути пакета и импортов, а также начальную настройку под версию Vue.
Новые возможности подключаются явно; облегчённые импорты — необязательная оптимизация объёма загрузки, а не
обязательная часть миграции. Вашим пользовательским компонентам Vue 3, слотам и render-функциям
по-прежнему требуется собственная миграция Vue; сторонние расширения нужно проверять в приложении.
См. [миграцию и публичные экспорты](https://github.com/Artles777/vuetable-next/blob/main/docs/migration.md).

`vue-demi` выбирает отдельно скомпилированные сборки без псевдонимов или исправления
зависимостей. Проверки приложений-потребителей охватывают рендеринг, реактивные данные, пользовательские поля и миксины,
выбор строк, события, подробности, методы, очистку, разрешение модулей и декларации;
для Vue 2.6 также есть проверка потребителя с webpack 4. Эти проверки не охватывают все примеры исходного проекта и все возможные интеграции.

## Ограничения и безопасность

- Vue 2.6 требует Composition API; Vue 2.7 и Vue 3 — нет.
- Отдельной сборки для подключения скриптом UMD/CDN нет: используйте поддерживаемый сборщик или модульную среду.
- Для Vue 2 известно [уведомление о безопасности фреймворка](https://github.com/advisories/GHSA-5j4c-8p2g-v4jx) с низкой степенью серьёзности; совместимость не означает, что Vue с завершённым сроком поддержки продолжает получать исправления безопасности.
- Валидируйте ответы API приложения и пользовательские интеграции; в некоторых прежних точках расширения декларации намеренно сохраняют `any`.

## Лицензия и благодарности

[MIT](https://github.com/Artles777/vuetable-next/blob/main/LICENSE) · Сопровождает Artem Alesenko.
Основано на [Vuetable-2](https://github.com/ratiw/vuetable-2); благодарим первоначальных авторов и участников.
