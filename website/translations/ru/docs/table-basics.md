# Основы работы с таблицей

[Главная документации](README.md) · [Установка](getting-started.md) · [Данные и HTTP](data-and-requests.md)

Здесь описаны основные настройки таблицы. Примеры продолжают
[первую таблицу](getting-started.md). Префикс событий таблицы по умолчанию — `vuetable:`.

## Содержание

- [Поля и строки](#fields-and-rows)
- [Атрибуты заголовков](#header-attributes)
- [Сортировка](#sorting)
- [Выбор строк и идентификаторы записей](#selection-and-record-identity)
- [Пагинация](#pagination)
- [Раскрываемые строки и пользовательские ячейки](#detail-rows-and-custom-cells)
- [Прокрутка и компоновка](#scrolling-and-layout)

## Поля и строки

Используйте строки для простых имён полей или объекты для метаданных:

```js
const fields = [
  "__checkbox",
  { name: "name", title: "Customer", sortField: "name" },
  { name: "email", title: "Email", width: "240px" }
];
const rows = [{ id: 1, name: "Alex Morgan", email: "alex@example.com" }];
```

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false" track-by="id" />
```

`api-mode` по умолчанию равен `true`; отключайте его при передаче локальных строк. Для API
замените `data` на `api-url` и следуйте [формату ответа](data-and-requests.md#get-post-and-response-shape).

Поля могут использовать `titleClass` и `dataClass` для классов заголовка и тела. Prop таблицы
`row-class` принимает строку классов или обратный вызов, получающий `(row, index)`.
Классы приложения остаются активны в режиме `unstyled`.

Для шаблонов рядом с метаданными столбцов используйте [VuetableColumn](declarative-columns.md).
Если вы уже описываете поля объектами, менять этот способ не нужно.

### Атрибуты заголовков

В объекте поля можно задать `headerAttrs` для ячейки заголовка `<th>`, например
`headerAttrs: { "data-testid": "customer-header", "aria-label": "Customer name", title: "Customer details" }`.
Для декларативных колонок используется `:header-attrs="attributes"`. Существующие
таблицы менять не нужно. Эти атрибуты не применяются к строкам и ячейкам тела.
Допустимые имена, реактивные обновления, встроенные и пользовательские компоненты
описаны в разделе [атрибуты заголовков](declarative-columns.md#header-attributes).

## Сортировка

Задайте `sortField` в определении поля, чтобы включить сортировку по нажатию на заголовок.
В режиме API таблица передаёт параметры сортировки с запросом, а сервер сортирует данные.

По умолчанию повторные нажатия переключают сортировку между возрастанием и убыванием.
Пропс `sort-reset` добавляет третий шаг — сброс сортировки:
по возрастанию → по убыванию → без сортировки → по возрастанию.

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false" sort-reset />
```

После третьего нажатия `sortOrder` пуст. Локальный `data-manager` может вернуть
исходный порядок строк; в режиме API стандартная сериализация передаёт пустое
значение сортировки. Если задан `sort-params`, этот обработчик получает пустой
массив и, как прежде, сам формирует параметр запроса.
Пропс работает в Vue 2.6, Vue 2.7 и Vue 3, в том числе с `createVuetable` и
`VuetableDraggable`. При сортировке нескольких колонок с клавишей-модификатором
такой цикл уже действует для каждой колонки — это поведение не меняется.

Для локального массива сортируемый заголовок сам по себе не включает
сортировку данных и разбиение на страницы. Этими операциями управляет приложение, обычно через `data-manager`.
См. работающий [стенд фабрики](../demo/README.md#factory-playground) для
сортировки и разбиения на страницы на стороне приложения; тот же подход с data-manager применим
не только к таблицам, созданным фабрикой.

## Выбор строк и идентификаторы записей

Включите `"__checkbox"` в `fields`. Выбор отдельной строки отправляет
`vuetable:checkbox-toggled` с `(checked, fieldName, rowData)`; выбор всех строк отправляет
`vuetable:checkbox-toggled-all` только с `checked`.

```vue
<Vuetable
  :fields="fields"
  :data="rows"
  :api-mode="false"
  track-by="id"
  @vuetable:checkbox-toggled="onSelection"
/>
```

```js
function onSelection (checked, fieldName, rowData) {
  console.log(checked, fieldName, rowData.id);
}
```

По умолчанию `track-by` равен `id`. В примере он указан явно, чтобы показать, какое поле служит идентификатором.
Используйте стабильный уникальный идентификатор при выборе строк, открытии подробностей или сохранении
пользовательских ячеек с состоянием. См. [идентификаторы записей и их отсутствие](data-and-requests.md#row-identity-and-custom-field-loading)
и [данные событий флажков](data-and-requests.md#checkbox-events-and-row-data).

## Пагинация

Элементы управления пагинацией — сопутствующие компоненты, которые не добавляются к
таблице автоматически. Передайте им данные пагинации таблицы, затем направьте изменения страницы обратно в
таблицу. Пример режима API для Vue 3:

```vue
<script setup>
import { ref } from "vue";
import Vuetable, { VuetablePagination, VuetablePaginationInfo } from "vuetable-next";

const table = ref(null);
const pagination = ref(null);
const paginationInfo = ref(null);
const fields = [{ name: "name", title: "Customer", sortField: "name" }];

function onPagination (data) {
  pagination.value?.setPaginationData(data);
  paginationInfo.value?.setPaginationData(data);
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
  <VuetablePaginationInfo ref="paginationInfo" />
  <VuetablePagination ref="pagination" @vuetable-pagination:change-page="onPage" />
</template>
```

Адрес API должен возвращать [строки и метаданные пагинации](data-and-requests.md#get-post-and-response-shape).
Подключите [тему по умолчанию или собственные стили пагинации](theming.md#pagination-and-extensions).
Для refs Options API Vue 2 и пользовательских элементов управления используйте
[примеры миксинов и composable-функций](mixins-and-composables.md#3-pagination-controls-mixin--composable).
Для другой первой страницы или API с нумерацией от нуля см. [начальную страницу](data-and-requests.md#initial-page-in-api-mode).

### Свои кнопки пагинации

У `VuetablePagination` есть пять необязательных scoped-слотов: `first`, `prev`,
`page`, `next` и `last`. Каждый слот заменяет кнопку целиком: можно использовать
обычный `button`, SVG или компонент из вашей UI-библиотеки. Слот `page` вызывается
для каждого видимого номера страницы. Если слот не задан, остаются прежние
ссылки, классы иконок и оформление. Подключение пагинации к таблице не меняется.

| Свойство слота | Тип | Значение |
| --- | --- | --- |
| `page` | `number` | Целевая страница с учётом `first-page`; Previous и Next не выходят за границы диапазона. |
| `active` | `boolean` | Номер соответствует текущей странице; для кнопок навигации всегда `false`. |
| `disabled` | `boolean` | Переход недоступен на границе диапазона или данные пагинации ещё не получены. |
| `onClick` | `() => void` | Запрашивает переход через прежнее событие смены страницы; при `disabled` ничего не делает. |

Передачу данных через `setPaginationData()` и обработчик `onPage()` оставьте как в примере выше:

```vue
<VuetablePagination ref="pagination" unstyled @vuetable-pagination:change-page="onPage">
  <template #prev="{ disabled, onClick }">
    <button type="button" :disabled="disabled" aria-label="Previous page" @click="onClick">
      Previous
    </button>
  </template>
  <template #page="{ page, active, onClick }">
    <button type="button" :aria-current="active ? 'page' : undefined" @click="onClick">
      {{ page }}
    </button>
  </template>
  <template #next="{ disabled, onClick }">
    <button type="button" :disabled="disabled" aria-label="Next page" @click="onClick">
      Next
    </button>
  </template>
</VuetablePagination>
```

Здесь заменены Previous, номера страниц и Next, а First и Last сохранили
стандартное оформление. Слоты `#first` и `#last` работают так же. Внутрь своей
кнопки можно поместить SVG или компонент иконки. Классы, стили фокуса,
подписи и атрибут `disabled` задаёт приложение. Привяжите `onClick` один раз:
библиотека не добавляет обработчик нажатия к вашей разметке автоматически.
Кнопка текущей страницы остаётся доступной для нажатия, как и в стандартной пагинации.

Этот синтаксис слотов работает в Vue 2.6, Vue 2.7 и Vue 3. В Vue 2 также можно
написать `slot="next" slot-scope="{ disabled, onClick }"` на `template`.
Для самих слотов в шаблоне плагин Composition API не нужен. В render-функциях
на TypeScript контекст можно типизировать через
`import type { VuetablePaginationSlotScope } from "vuetable-next"`.
Эти слоты относятся к `VuetablePagination`, а не к `VuetablePaginationDropdown`.

## Раскрываемые строки и пользовательские ячейки

Используйте `detail-row-component` для компонента подробностей и
`toggleDetailRow(rowId)` экземпляра таблицы, чтобы открыть или закрыть его. Идентификатор — значение `track-by`,
а не позиция строки в массиве. При замене данных той же записи
сохраняйте её идентификатор; см. [пользовательские поля с состоянием и подробности](data-and-requests.md#stateful-custom-fields-and-details).

Для компонентов пользовательских полей выберите [подходящий миксин или composable-функцию](mixins-and-composables.md#choose-the-matching-helper).
Для встроенных шаблонов ячеек и заголовков используйте [декларативные столбцы](declarative-columns.md).
Для обычных компонентов TypeScript см. [примеры render-функций](migration.md#typescript-render-functions-without-sfcs).

## Прокрутка и компоновка

Задайте `table-height="300px"` для прокручиваемого тела и фиксированного заголовка. Подключите
`vuetable-next/style.css` для совместимого оформления или
`vuetable-next/structure.css` для собственной темы. Ширина ячеек тела определяет столбцы фиксированного
заголовка; внутреннее место под полосу прокрутки учитывается отдельно.

- [Дополнительные строки заголовка, подзаголовков и подвала, а также группы столбцов](table-layout.md)
- [Разделители групп и публичные помощники компоновки](table-layout.md#group-columns-without-manual-spans)
- [Закрепление слева и справа, порядок и ограничения области просмотра](fixed-columns.md)

Для объединения ячеек, отступа под полосу прокрутки и оформления закреплённых ячеек используйте публичные вспомогательные функции слотов
вместо жёстко заданного числа столбцов или позиционных CSS-селекторов.
