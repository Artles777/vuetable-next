# Фильтры колонок

Фильтрация включается явно через `filter` у колонки. Таблица управляет данными
и критериями, а селекты, кнопки и сообщения подключает приложение. Настройка
сама по себе не рисует контролы. Без фильтров прежнее поведение таблицы и
API-запросов сохраняется. Поддерживаются Vue 2.6, Vue 2.7 и Vue 3,
объектные `fields` и декларативные `VuetableColumn`.

[Попробовать интерактивную демку](https://github.com/Artles777/vuetable-next/blob/main/website/pages/examples/filtering.md):
выберите Vue 2.6, Vue 2.7 или Vue 3, затем нажмите **StackBlitz**,
чтобы редактировать независимую копию. Демка показывает локальные массивы,
mock API, пагинацию data-manager, сортировку и управляемое состояние фильтров.

## Локальный массив

Пример для Vue 3; вариант с `.sync` для Vue 2 приведён ниже.

```vue
<Vuetable v-model:column-filters="filters"
  :api-mode="false" :data="rows" :fields="fields" local-sort>
  <template #filter="{ field, value, options, disabled, setValue }">
    <AppMultiSelect :label="field.title || field.name" :model-value="value"
      :options="options" :disabled="disabled" @update:model-value="setValue" />
  </template>
</Vuetable>
```

```js
import { ref } from 'vue';
const filters = ref({ status: ['new'] });
const fields = [
  { name: 'name', sortField: 'name' },
  { name: 'status', filter: { options: [
    { value: 'new', label: 'New' },
    { value: 'confirmed', label: 'Confirmed' }
  ] } }
];
```

`AppMultiSelect` — компонент UI-кита вашего приложения или его адаптер, не
экспорт и не зависимость Vuetable. Зарегистрируйте его в приложении и согласуйте
привязку с API выбранного компонента. Для контролов Vue 2 это часто
`:value="value"` и `@input="setValue"` вместо `model-value`.
Контрол должен передавать scalar-значения вариантов, а не объекты options.
Внешние контролы можно привязать напрямую к `filters`; при изменении критерия
заменяйте состояние целиком.

Внутри одной колонки выбранные значения объединяются через **ИЛИ**, между
колонками — через **И**. Пустая выборка снимает ограничение. Фильтруется полный
массив, затем применяется `local-sort`, если он включён. Исходный массив и
записи не мутируют, автоматическая пагинация массива не добавляется.

Значения — строки, конечные числа и boolean. `0`, `false`, `''` допустимы,
`1` отличается от `'1'`. Используется raw-значение `name`, включая вложенные
пути, а не formatter или `sortField`. Null, отсутствующие поля, объекты и массивы
по умолчанию не совпадают. Чистый `predicate(value, selected, row, field)`
переопределяет локальное сопоставление; в API/manager-режиме он не вызывается.

Варианты задаёт приложение. Запросов за options/facets нет; текущая API-страница
не считается полным списком вариантов. Исчезнувшее из options выбранное
значение остаётся в принятом состоянии до очистки. Отображение таких значений
и подписи к ним определяет приложение.

## Управляемое состояние

В Vue 3 используйте `ref` с именованным `v-model`:

```vue
<script setup>
import { ref } from 'vue';
const filters = ref({ status: ['new'] });
</script>

<template>
  <Vuetable v-model:column-filters="filters"
    :fields="fields" :data="rows" :api-mode="false" />
</template>
```

В Vue 2.6/2.7 тот же prop привязывается через `.sync` к реактивному полю `data`:

```vue
<Vuetable :column-filters.sync="filters"
  :fields="fields" :data="rows" :api-mode="false" />
```

Обе формы слушают `update:columnFilters` и заменяют состояние родителя.
Это событие всегда без `event-prefix`, в том числе у `createVuetable`.
Обычный `v-model` без аргумента не используется. `initialColumnFilters` —
только однократное начальное значение; для двусторонней связи нужен `columnFilters`.

Для проверки или отклонения предложений используйте writable computed-модель
либо явный controlled API:

```vue
<Vuetable :fields="fields" :data="rows" :api-mode="false"
  :column-filters="filters" @vuetable:filter-change="acceptFilters" />
```

```js
function acceptFilters(next, metadata) {
  filters.value = next;
}
```

В Vue 3 обработчик присваивает `filters.value = next`, в Vue 2 —
`this.filters = next`. Переданный `columnFilters`, даже `{}`, — единственный
источник истины. Таблица предлагает изменение и ждёт принятия через prop;
отказ не меняет данные и страницу. Принятие prop не повторяет model update или
`filter-change`. Используйте неизменяемые замены состояния.

Без `columnFilters` состоянием владеет таблица; `initialColumnFilters` копируется
однократно. Позднее изменение initial prop не сбрасывает выбор. Дубликаты и
перестановка равнозначных значений не вызывают дополнительных загрузок.

### Методы и события

- `setColumnFilter(field, values): boolean` — предложить выбор одного поля.
- `clearColumnFilters(field?): boolean` — очистить одно поле или все.
- `columnFilters` на instance — readonly-снимок принятого состояния.
- `update:columnFilters(next)` — для именованного `v-model` Vue 3 и `.sync` Vue 2.
  Отправляется перед `filter-change`, один раз на новое допустимое предложение,
  но не при инициализации, равнозначном выборе или обычном внешнем обновлении prop.
- `vuetable:filter-change(next, {reason, field, previous})` — предложение;
  reason: `set`, `clear`, `clear-all`, `configuration`.
- `vuetable:filter-error(error)` — ошибка контракта, не транспортный load-error;
  `code` и `message` объясняют неверные значения, режим или коллизию параметров.

Возврат `true` означает новое допустимое предложение, а не принятие родителем
или завершение HTTP. `false` — no-op или недоступная/неверная операция.
События `filter-change` и `filter-error` используют текущий `event-prefix`,
включая фабрику на Vue 3. Событие `update:columnFilters` остаётся без префикса.

Принятое изменение сбрасывает страницу на `firstPage`, сохраняет сортировку и
запускает одно обновление. `refresh()` и `reload()` сохраняют фильтры;
refresh сбрасывает страницу, reload — нет. Initial filters включены в обычную
начальную загрузку и учитывают `:load-on-start="false"`. `resetData()` не очищает фильтры.

## Существующие метаданные filter

В описаниях полей, созданных до появления фильтров колонок, свойство `filter`
могло хранить данные самого приложения. Таблица включает фильтрацию только для
обычного объекта, у которого `options` — массив записей `{ value, label }`:
`value` — строка, конечное число или boolean, `label` — строка. Пустой массив
`options` тоже подходит.

- Любое другое значение, например `filter: 'text'`, `filter: true` или
  `{ type: 'select' }`, игнорируется. Колонка отображается, загружается и передаёт
  API-параметры как раньше, остальные колонки можно фильтровать.
- Состояние фильтра для колонки с такими метаданными считается ошибкой, а не
  поводом показать данные без фильтра: `filter-error` сообщает
  `invalid-field-filter`, и таблица не загружает данные, пока вы не исправите
  состояние или настройку.
- Распознанная настройка проверяется. Пустой `param`, `predicate`, который не
  является функцией, и повторяющиеся значения вариантов дают `invalid-field-filter`.
- Поля-компоненты, специальные поля вроде `__sequence` и поля с одинаковыми
  именами не поддерживают фильтрацию. Их настройки не мешают загрузке API или
  менеджера без фильтров. Активное состояние для такого именованного поля
  блокирует загрузку без автоматического удаления условий; очистите это состояние,
  чтобы возобновить загрузку. Используйте уникальные имена обычных полей данных.

Inline-предикаты в явном default-слоте колонок Vue 2 поддерживаются. Объявления
колонок стабильны при внутренних перерисовках таблицы, а изменения реактивных
вариантов и входных данных предиката обновляют локальный результат.

При `:api-mode="false"` без `data-manager` значение `data`, равное null или
отсутствующее, означает ожидание локальных строк. Фильтры можно выбрать заранее:
они применятся при поступлении массива. При переключении активного локального
фильтра в API-режим сохраняется последний показанный результат, пока запрос
выполняется или завершается ошибкой; исходный массив без фильтра не публикуется
повторно. Явный вызов `setData` по-прежнему задаёт новые данные.

## API

В API-режиме таблица передаёт критерии серверу, не фильтрует результат повторно;
total и pagination принадлежат серверу. По умолчанию параметр — имя поля,
значение — массив. `filter.param` переименовывает параметр.

```vue
<Vuetable api-url="/records" :fields="fields"
  :http-options="{ paramsSerializer: { indexes: null } }" />
```

Этот существующий Axios serializer даёт повторяющиеся ключи:
`status=new&status=confirmed`. Глобальный формат Axios не меняется. Выбирайте
кодировку по контракту вашего backend.

### Объекты и URLSearchParams

Фильтры добавляются к параметрам запроса, которые приложение уже использует,
поэтому от контейнера зависит, как передаются несколько выбранных значений:

| Параметры запроса | Для `status` выбраны `new` и `confirmed` |
| --- | --- |
| Обычный объект (по умолчанию) | Один массив, `{ status: ['new', 'confirmed'] }`; его сериализует Axios или ваш `httpFetch` |
| `URLSearchParams`, который вернула функция `queryParams` | Повторяющиеся записи, `status=new&status=confirmed`, без serializer |

```js
const queryParams = (sortOrder, page, perPage) =>
  new URLSearchParams({ page: String(page), per_page: String(perPage) });
```

`URLSearchParams` хранит текст, поэтому числа и boolean преобразуются в строки.
Таблица работает с копией и не изменяет возвращённый вами экземпляр.

Собственный `httpFetch` получает тот же контейнер в `httpOptions.params`. Если он
переносит обычный объект в URL, добавляйте каждый элемент массива отдельно:
одиночный `set(name, String(value))` склеит их через запятую:

```js
for (const [name, value] of Object.entries(httpOptions.params)) {
  for (const item of Array.isArray(value) ? value : [value]) {
    url.searchParams.append(name, String(item));
  }
}
```

### Своё преобразование и коллизии

Необязательный whole-state `filterParams` полностью заменяет default mapping:

```js
const filterParams = filters => ({ criteria: JSON.stringify(filters) });
```

```vue
<Vuetable api-url="/records" :fields="fields" :filter-params="filterParams" />
```

Mapper синхронный: возвращает record из scalar/массивов, не Promise, вложенный
объект или уже URL-encoded строку. Для пустого состояния не вызывается;
пустые фильтры не добавляют параметры. Прежний приоритет queryParams/appendParams
сохраняется. Новый параметр не может перекрыть их, два активных default-фильтра
не могут занять один key: `filter-param-collision` блокирует неоднозначный запрос.
Переименуйте key или задайте mapper. Очистка удаляет только filter-owned params,
не параметры, которые приложение продолжает задавать независимо.

Устаревший ответ не перекрывает новые критерии, даже если следующий запрос
заблокирован ошибкой. Обработайте `filter-error` или выведите ошибку через
`filterSummary`: таблица сама не добавляет баннер с сообщением.

## Data manager и готовые страницы

При включённой фильтрации manager получает дополнительный context:

```js
function dataManager(sortOrder, pagination, context) {
  const selected = context?.columnFilters.status ?? [];
  const filtered = selected.length
    ? allRows.filter(row => selected.includes(row.status)) : allRows.slice();
  return makePage(sortRows(filtered, sortOrder), pagination);
}
```

`makePage`/`sortRows` — функции приложения. Manager фильтрует полный набор до
сортировки/пагинации, возвращает реальный total. Его результат повторно не
обрабатывается. Старые callbacks с двумя аргументами работают как раньше.
Передавайте manager не-массивный источник data: массив сохраняет прежний приоритет.

При массиве вместе с manager и при готовом локальном объекте страницы без manager
применение недоступно; приложение может объяснить причину через `disabled` и
`disabledReason` в слоте. Для zero-based manager
вычисляйте offset как `(current_page - firstPage) * per_page`: legacy `from`
по-прежнему рассчитан для однобазовых страниц.

## Слоты, компоновка и подписи

```vue
<VuetableColumn field="status" :filter="statusFilter">
  <template #filter="{ value, setValue, clear, disabled }">
    <button type="button" :disabled="disabled" @click="setValue(['new'])">New</button>
    <button type="button" :disabled="!value.length" @click="clear()">Clear</button>
  </template>
</VuetableColumn>
```

Приоритет: `filter-{field}` → декларативный `#filter` → общий `filter`.
Встроенного контрола по умолчанию нет. Строка появляется только при явно
переданном подходящем слоте видимой фильтруемой колонки; остальные ячейки пустые
для сохранения выравнивания. Пустой результат слота не включает fallback.
Scope: `field`, `value`, `options`, `disabled`, `disabledReason`,
`labels`, `setValue(values)`, `clear()`. Как вынести контрол в компонент, показано
в разделе [с помощниками и без них](#reusable-controls-with-and-without-helpers).

Полный custom `tableHeader` заменяет и обычные заголовки, и строку фильтров.
В layout-scope доступен `filtering.getFilter(name)`; используйте его контролы
вместе с прежними `getCellProps`/gutter helpers. `filtering.state`, `activeFilters`,
`error` и set/clear используют тот же controller, не создавая второй системы.

Необязательный слот `filterSummary` получает `VuetableFilteringScope` напрямую.
Без слота нет обёртки, сводки, кнопки сброса или сообщения об ошибке. UI задаёт
приложение, в том числе для сброса критериев скрытых колонок:

```vue
<template #filterSummary="{ activeFilters, clearColumnFilters, error }">
  <AppButton v-if="activeFilters.length" @click="clearColumnFilters()">Clear filters</AppButton>
  <p v-if="error" role="alert">{{ error.message }}</p>
</template>
```

`AppButton` тоже принадлежит приложению. Этот слот независим от `tableHeader`.
Для внешних фильтров можно менять модель напрямую или вызывать set/clear
методы экземпляра: фильтрация работает и без слотов.

Полный пример собственного заголовка со строкой фильтров. Для fixed header
импортируйте/зарегистрируйте `VuetableColGutter` вместе с `Vuetable`.

```vue
<template #tableHeader="{ visibleFields, getCellProps, filtering, isFixedHeader, scrollVisible }">
  <tr>
    <th v-for="field in visibleFields" :key="field.name" v-bind="getCellProps(field, 'header')">
      {{ field.title || field.name }}
    </th>
    <VuetableColGutter v-if="isFixedHeader && scrollVisible" />
  </tr>
  <tr>
    <td v-for="field in visibleFields" :key="field.name" v-bind="getCellProps(field, 'header')">
      <template v-if="filtering.getFilter(field.name)">
        <button v-for="option in filtering.getFilter(field.name).options" :key="typeof option.value + ':' + String(option.value)"
          type="button" :disabled="filtering.getFilter(field.name).disabled"
          @click="filtering.setColumnFilter(field.name, [option.value])">{{ option.label }}</button>
        <button type="button" @click="filtering.clearColumnFilters(field.name)">Clear</button>
      </template>
    </td>
    <VuetableColGutter v-if="isFixedHeader && scrollVisible" />
  </tr>
</template>
```

Скрытие/перестановка/закрепление колонки сохраняет фильтр; внешний сброс или ваш
слот `filterSummary` позволяет очистить скрытые критерии. Удаление конфигурации деактивирует фильтр и предлагает
очистку владельцу controlled state.

У `filterLabels` один ключ, `unavailable`: это текст, который возвращается в
`disabledReason`, когда фильтрация невозможна в текущем режиме данных. Подписи,
кнопки сброса и остальные сообщения задают ваши контролы; они же отвечают за
свою доступность.

Ячейки слотов поддерживают обычные, fixed и grouped headers, а также
unstyled/themes. Необязательный CSS-ключ `filterCellClass` оформляет ячейки строки
фильтров. Для контролов внутри них используйте классы своего приложения.

### Зарезервированные имена слотов

В таблице с фильтруемой колонкой `filter`, `filter-{field}` и `filterSummary` —
слоты фильтрации. Слоты ячеек тела называются по имени поля, поэтому не называйте
колонки такой таблицы `filter`, `filterSummary` или именами, начинающимися с
`filter-`.

- Колонка с именем `filterSummary` сохраняет собственный слот ячейки, а сводка в
  этой таблице не выводится. Покажите активные фильтры вне таблицы.
- Если колонка должна называться `filter`, не используйте общий слот `filter`:
  задайте каждой фильтруемой колонке слот `filter-{field}` или декларативный
  `#filter`.

Таблицы без фильтруемых колонок могут и дальше использовать `filter` и
`filter-{field}` как обычные имена слотов ячеек.

## Переиспользуемые контролы с помощниками и без них

`VuetableFilterMixin` и `useVuetableFilter` не добавляют новых возможностей
фильтрации. Они лишь избавляют от передачи scope слота в ваши компоненты
фильтров. Все варианты ниже управляют одной и той же колонкой `status` из раздела
[«Локальный массив»](#local-arrays).

### Прямой слот

Простой контрол для одной колонки достаточно описать в слоте:

```vue
<template #filter-status="{ value, options, disabled, setValue, clear }">
  <button v-for="option in options" :key="typeof option.value + ':' + String(option.value)"
    type="button" :disabled="disabled" :aria-pressed="String(value.includes(option.value))"
    @click="setValue([option.value])">{{ option.label }}</button>
  <button type="button" :disabled="!value.length" @click="clear()">Clear</button>
</template>
```

### Переиспользуемый компонент без помощника

Родитель передаёт scope слота одним prop:

```vue
<template #filter-status="scope">
  <StatusFilter :filter="scope" />
</template>
```

**`StatusFilter.vue`**

```vue
<template>
  <div>
    <button v-for="option in filter.options" :key="typeof option.value + ':' + String(option.value)"
      type="button" :disabled="filter.disabled" :aria-pressed="String(filter.value.includes(option.value))"
      @click="filter.setValue([option.value])">{{ option.label }}</button>
    <button type="button" :disabled="!filter.value.length" @click="filter.clear()">Clear</button>
    <p v-if="filter.disabledReason" role="status">{{ filter.disabledReason }}</p>
  </div>
</template>

<script>
export default {
  props: {
    filter: { type: Object, required: true }
  }
};
</script>
```

Универсальному контролу, который не должен знать о Vuetable, передавайте обычные
props и события:

```vue
<template #filter-status="{ value, options, disabled, setValue, clear }">
  <ChoiceButtons :value="value" :options="options" :disabled="disabled"
    @choose="setValue" @clear="clear()" />
</template>
```

`ChoiceButtons` — компонент вашего приложения. Он отправляет событие `choose` с
массивом значений вариантов и событие `clear`.

### Тот же компонент с миксином

Родитель указывает только имя колонки:

```vue
<template #filter-status>
  <StatusFilter field-name="status" />
</template>
```

В `StatusFilter.vue` миксин заменяет prop `filter`:

```vue
<script>
import { VuetableFilterMixin } from 'vuetable-next';

export default {
  mixins: [VuetableFilterMixin]
};
</script>
```

Разметка остаётся прежней, меняются только имена:

| Без помощника | С миксином или composable-функцией |
| --- | --- |
| `filter.value` | `filterValue` |
| `filter.value.length > 0` | `filterActive` |
| `filter.options` | `filterOptions` |
| `filter.disabled` | `filterDisabled` |
| `filter.disabledReason` | `filterDisabledReason` |
| `filter.setValue(values)` | `setFilterValue(values)` |
| `filter.clear()` | `clearFilter()` |

Кроме того, `filterAvailable` сообщает компоненту, есть ли у его колонки фильтр.
См. [полный компонент, вариант с composable-функцией и список привязок](mixins-and-composables.md#5-column-filter-mixin--composable).

### Что выбрать

- **Прямой слот:** простой контрол, который нужен в одном месте.
- **Props и события:** универсальный UI-компонент, который работает и тестируется
  без таблицы.
- **Миксин или composable-функция:** компоненты фильтров приложения для нескольких
  колонок или таблиц. Шаблоны родителей короче, но компонент зависит от Vuetable
  и требует контекста таблицы.

### Явная передача filtering scope

Внутри слота таблицы помощник сам находит ближайшую таблицу. Необязательный prop
`filtering` задаёт таблицу явно, например при вложенных таблицах:

```vue
<template #filterSummary="filtering">
  <StatusFilter field-name="status" :filtering="filtering" />
</template>
```

В примере scope передан явно, но сам контрол по-прежнему выводится внутри таблицы.
`filterSummary` предоставляет scope напрямую, а `tableHeader` — в свойстве
`filtering`. Этот scope доступен только в шаблоне слота: передавайте его контролам,
которые выводятся там же, и не копируйте в состояние родителя.

Компонент рядом с таблицей не является её потомком, поэтому помощник не получит в
нём контекст этой таблицы через injection. Scope слота не виден за пределами слота,
а у table ref нет свойства `filtering`. Для такого контрола используйте обычные
props и события: свяжите его со своей controlled-моделью `columnFilters` или
вызывайте публичные методы `setColumnFilter`/`clearColumnFilters` через table ref.

## Перетаскивание

Необязательное дополнение [`vuetable-dnd`](drag-and-drop.md) учитывает фильтры так:

- **Колонки:** для перетаскивания в таблице со строкой фильтров нужен
  `vuetable-dnd` 1.0.2 или новее. Версия 1.0.1 отключает перетаскивание колонок,
  если такая строка есть. Фильтры вне таблицы или в `filterSummary` не добавляют
  строку заголовка и работают с обеими версиями. Собственный `tableHeader`
  по-прежнему не поддерживается.
- **Строки:** перетаскивание отключено, пока фильтр скрывает записи: положение
  скрытых записей было бы неоднозначным. Чтобы менять порядок, очистите фильтры.
- `VuetableDraggable` принимает те же props, модель, события и слоты фильтрации,
  что и таблица.

## TypeScript

Через существующие table entries доступны `VuetableColumnFilters`, `VuetableFilterValue`,
`VuetableFilterOption`, `VuetableColumnFilter`, `VuetableFilterParams`,
`VuetableFilterParamValue`, `VuetableFilterParamsMapper`, `VuetableFilterChangeMeta`,
`VuetableDataManagerContext`, `VuetableFilterError`, `VuetableFilterLabels`,
`VuetableFilterScope`, `VuetableFilteringScope`. Readonly-массивы принимаются без casts;
runtime-импорт для типов не нужен. `VuetableFilterMixin` и `useVuetableFilter` —
необязательные runtime-экспорты полных entry.

В TypeScript задавайте тип модели явно, чтобы принимать неизменяемые снимки:

```ts
import { ref } from 'vue';
import type { VuetableColumnFilters } from 'vuetable-next';

const filters = ref<VuetableColumnFilters>({ status: ['new'] });
```

[Пример](../website/pages/examples/filtering.md) · [Данные и запросы](data-and-requests.md) · [Декларативные колонки](declarative-columns.md) · [Миксин и composable-функция фильтра](mixins-and-composables.md#5-column-filter-mixin--composable)
