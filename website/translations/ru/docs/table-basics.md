# Основы работы с таблицей

[Главная документации](README.md) · [Установка](getting-started.md) · [Данные и HTTP](data-and-requests.md)

Здесь описаны основные настройки таблицы. Примеры продолжают
[первую таблицу](getting-started.md). Префикс событий таблицы по умолчанию — `vuetable:`.

## Содержание

- [Поля и строки](#fields-and-rows)
- [Атрибуты заголовков](#header-attributes)
- [Сортировка](#sorting)
  - [Автоматическая локальная сортировка](#automatic-local-sorting)
- [Выбор строк и идентификаторы записей](#selection-and-record-identity)
- [Пагинация](#pagination)
- [Раскрываемые строки и пользовательские ячейки](#detail-rows-and-custom-cells)
  - [Режим аккордеона для строк деталей](#accordion-detail-rows)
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

После третьего нажатия `sortOrder` пуст. С `local-sort` таблица восстанавливает
переданный порядок строк; локальный `data-manager` может вернуть исходный порядок; в режиме API стандартная сериализация передаёт пустое
значение сортировки. Если задан `sort-params`, этот обработчик получает пустой
массив и, как прежде, сам формирует параметр запроса.

### Слоты иконок сортировки

Scoped-слот `sort-icon` заменяет стандартную иконку сортировки. В его scope
доступны `field`, `sortField`, `direction`, `sorted` и `sortIndex` — позиция с нуля в
активной мультисортировке или `false`. Старый `index` сохранён с тем же значением;
это не индекс отображаемой колонки. Для отдельной колонки можно указать
слот `sort-icon-{field}`; он имеет приоритет над общим слотом.

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false">
  <template #sort-icon="{ direction, sorted, sortIndex }">
    <span aria-hidden="true" class="my-sort-icon">{{ sorted ? direction : 'none' }} {{ sortIndex === false ? '' : sortIndex + 1 }}</span>
  </template>
</Vuetable>
```

Слот заменяет только иконку: нажатия и состояние сортировки по-прежнему
обрабатывает таблица. Без слота продолжают работать CSS-настройки и
`css.renderIcon`.
Пропс работает в Vue 2.6, Vue 2.7 и Vue 3, в том числе с `createVuetable` и
`VuetableDraggable`. При сортировке нескольких колонок с клавишей-модификатором
такой цикл уже действует для каждой колонки — это поведение не меняется.

### Автоматическая локальная сортировка

Сортируемый заголовок сам по себе не переставляет локальный массив. Добавьте
необязательный пропс `local-sort`, и таблица будет сортировать полученный массив `data`:

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false" local-sort sort-reset />
```

- Таблица показывает отсортированную **копию**; ваш массив `data` и его записи
  не переставляются и не изменяются.
- Начальный `sort-order`, нажатия на заголовки, `sort-reset`, сортировка по
  нескольким колонкам с клавишей-модификатором, `clearSortOrder()`, замена `data`
  и реактивные изменения записей приводят к повторной сортировке.
- Значения берутся из `sortField` (поддерживаются пути через точку, например
  `customer.name`), а не из результата форматтера. Числа сравниваются как числа,
  строки — по кодам символов (`"B"` раньше `"a"`), объекты `Date` — по времени,
  строки с датами не разбираются. `null`, `undefined` и `NaN` идут последними
  при сортировке по возрастанию и первыми — по убыванию. Равные значения сохраняют
  исходный порядок.
- Выбор строк и открытые детали следуют за значениями `track-by` после сортировки.
- По умолчанию `local-sort` выключен, не действует в API-режиме и для объекта
  `data`, читаемого через `data-path`, и игнорируется с предупреждением, если задан
  `data-manager`. Разбиение на страницы он не выполняет; для собственного
  сравнения, собственной фильтрации или клиентских страниц используйте `data-manager`.
  См. работающий [стенд фабрики](../demo/README.md#factory-playground) с сортировкой
  и разбиением на страницы на стороне приложения.
- Фильтры по значениям колонок тоже работают с локальным массивом и применяются
  до сортировки; см. [фильтры колонок](filtering.md).

## Классы ячеек и контекст formatter

`cellClass` — основное имя для определений полей и декларативных колонок.
Старый `dataClass` поддерживается. Если заданы оба, `cellClass` имеет приоритет,
пока не равен `undefined`. Явные `null`, `false`, `""` и `[]` не переключают
обратно на `dataClass`; проигравший callback не вызывается.

Оба свойства принимают статическое значение или callback
`(value, row, rowIndex, field)`. Поддерживаются строки, карты логических значений,
вложенные readonly-массивы, `false`, `null` и `undefined`. Нормализацию выполняет
Vue; общие классы, классы колонки и группы сохраняются. Callback получает исходное
значение, не результат formatter; для поля-компонента с объектом в `name` — `null`.

```js
const fields = [{
  name: "amount",
  cellClass: (value, row) => ["amount", value < 0 && "negative", [row.status === "late" ? "overdue" : null]]
}];
```

Formatter сохраняет старые аргументы `(value, table)` и дополнительно может
получить `(row, field)` третьим и четвёртым аргументами.

```js
const fields = [{
  name: "amount",
  formatter: (value, table, row, field) => `${row.currency} ${value} (${field.name})`
}];
```

Для строгой типизации исходного значения и поля используйте
`VuetableField<Row, Value>`, `VuetableCellClass<Row, Value>` и
`VuetableFormatter<Row, Value>`. См. [рецепты TypeScript](typescript.md).

## Доступность

Во встроенных сортируемых заголовках есть управление с клавиатуры; `aria-sort`
указывается только у основного отсортированного заголовка. Чекбоксы имеют
доступные имена, пагинация обозначает текущую страницу и недоступные действия,
а информация о страницах работает как status-region.

Через `ariaLabels` / `aria-labels` можно локализовать встроенные подписи.
Пользовательские заголовки, слоты и кнопки раскрытия деталей сохраняют
ответственность за собственную разметку. См. [доступность](accessibility.md):
клавиатура, локализация, собственные контролы и ограничения fixed-header.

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

### Режим аккордеона для строк деталей

По умолчанию одновременно может быть открыто несколько строк деталей. Задайте
`detail-row-mode="accordion"`, чтобы открытой оставалась не больше чем одна:

```vue
<Vuetable
  ref="table"
  :fields="fields"
  :data="rows"
  :api-mode="false"
  track-by="id"
  :detail-row-component="OrderDetail"
  detail-row-mode="accordion"
  @vuetable:row-clicked="({ data }) => $refs.table.toggleDetailRow(data.id)"
/>
```

- `showDetailRow(id)` и `toggleDetailRow(id)` закрывают ранее открытую запись,
  прежде чем открыть другую; повторное переключение открытой записи закрывает её.
- `hideDetailRow(id)` для неоткрытой записи ничего не меняет.
- При переключении таблицы из `multiple` в `accordion` остаётся открытой только
  последняя открытая запись. Обратное переключение не открывает закрытые записи.
- Открытая запись определяется по значению `track-by`, поэтому она остаётся
  открытой после сортировки и замены данных, пока эта запись присутствует.
- Значение по умолчанию `multiple` сохраняет прежнее поведение.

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
