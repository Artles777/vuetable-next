# Декларативные столбцы

[Оглавление документации](README.md) · [Обзор пакета](../README.md)

## Содержание

- [Настройка Vue](#runtime-setup)
- [Минимальный SFC для всех трёх версий Vue](#minimal-sfc-all-three-runtimes)
- [Столбец с чекбоксами](#checkbox-column)
- [Свойства и нормализованные поля](#props-and-normalized-fields)
- [Атрибуты заголовков](#header-attributes)
- [Слоты](#slots)
- [Совместное использование API и приоритеты](#both-apis-and-precedence)
- [Условные столбцы и циклы с ключами](#conditional-columns-and-keyed-loops)
- [Функции рендеринга](#render-functions)
- [Границы миграции](#migration-boundaries)

---

`VuetableColumn` — необязательный компонент-маркер для объявления столбцов Vuetable, а не компонент,
монтируемый для каждой ячейки. Оставьте существующие таблицы с `fields` без изменений
или объявляйте столбцы в слоте таблицы по умолчанию. Оба API используют один
и тот же механизм рендеринга таблицы. Декларации настраивают столбцы и шаблоны
их ячеек и заголовков через собственный API Vuetable.

## Настройка Vue

Используйте корневой импорт во всех трёх поддерживаемых версиях Vue. `VuetableColumn`
— именованный экспорт; `Vuetable` остаётся экспортом по умолчанию.
Установите пакет и его обычные peer-зависимости среды выполнения, как описано
в [основном README](../README.md#install).

### Vue 2.6

Установите `@vue/composition-api` в приложении и зарегистрируйте его **до монтирования**.
Дополнительного плагина специально для столбцов нет.

```sh
npm install @vue/composition-api
```

```js
// main.js
import Vue from "vue";
import VueCompositionAPI from "@vue/composition-api";
import App from "./App.vue";

Vue.use(VueCompositionAPI);
new Vue({ render: createElement => createElement(App) }).$mount("#app");
```

### Vue 2.7

Используйте тот же `App.vue` на Options API, приведённый ниже. Composition API встроен:
не импортируйте и не устанавливайте `@vue/composition-api` и не импортируйте `vue-demi` вручную.

```js
// main.js
import Vue from "vue";
import App from "./App.vue";

new Vue({ render: createElement => createElement(App) }).$mount("#app");
```

### Vue 3

Тот же `App.vue` на Options API работает и здесь; также можно использовать
[пример исходного кода со script-setup](../demo/vue3/index.vue).
Плагин Composition API и ручной импорт `vue-demi` не нужны.

```js
// main.js
import { createApp } from "vue";
import App from "./App.vue";

createApp(App).mount("#app");
```

## Минимальный SFC для всех трёх версий Vue

```vue
<!-- App.vue -->
<template>
  <Vuetable :data="rows" :api-mode="false" track-by="id">
    <VuetableColumn field="name" label="Customer" sortable width="180px">
      <template #header="{ column, index, rows }">
        <span>{{ index + 1 }}. {{ column.title }} ({{ rows.length }})</span>
      </template>
      <template #default="{ row, index, column }">
        <strong :title="column.title">{{ row.name }} (#{{ index + 1 }})</strong>
      </template>
    </VuetableColumn>
    <VuetableColumn field="amount" label="Amount" sortable sort-field="amount">
      <template #header="{ column, rows }">
        <span>{{ column.title }} (${{ totalAmount(rows).toFixed(2) }})</span>
      </template>
      <template #default="{ row }">${{ row.amount.toFixed(2) }}</template>
    </VuetableColumn>
  </Vuetable>
</template>

<script>
import Vuetable, { VuetableColumn } from "vuetable-next";
import "vuetable-next/style.css";

export default {
  components: { Vuetable, VuetableColumn },
  data () {
    return {
      rows: [
        { id: 1, name: "Alex Morgan", amount: 125 },
        { id: 2, name: "Sam Rivera", amount: 240 }
      ]
    };
  },
  methods: {
    totalAmount (displayedRows) {
      return displayedRows.reduce((total, row) => total + row.amount, 0);
    }
  }
};
</script>
```

Для глобальных компонентов существующий плагин из экспорта по умолчанию также
регистрирует `vuetable-column`: используйте `Vue.use(Vuetable)` в Vue 2 (после
Composition API в 2.6) или `createApp(App).use(Vuetable).mount("#app")` в Vue 3.
Затем используйте `<vuetable>` / `<vuetable-column>` без локальной регистрации
компонентов. При любом способе импортируйте таблицу стилей один раз. Явные точки
входа `/vue2` и `/vue3` тоже предоставляют маркер; обычным приложениям не нужны
псевдонимы точек входа или дополнительные импорты вспомогательных средств.

## Столбец с чекбоксами {#checkbox-column}

`VuetableCheckbox` объявляет встроенный столбец выбора строк. Он использует те же
нативные чекбоксы и состояние выбора, что и `__checkbox`. Чекбокс в заголовке
выбирает или снимает выбор со строк текущей страницы.

```vue
<script>
import Vuetable, { VuetableColumn, VuetableCheckbox } from "vuetable-next";

export default {
  components: { Vuetable, VuetableColumn, VuetableCheckbox },
  data: () => ({
    rows: [{ id: 1, name: "Alex Morgan" }, { id: 2, name: "Sam Rivera" }]
  })
};
</script>

<template>
  <Vuetable :data="rows" :api-mode="false" track-by="id">
    <VuetableCheckbox width="48px" />
    <VuetableColumn field="name" label="Name" />
  </Vuetable>
</template>
```

Пример работает во Vue 2.6, Vue 2.7 и Vue 3 с настройкой среды, описанной выше.
Во Vue 3 компоненты можно импортировать в `<script setup>`. Плагин таблицы также
регистрирует `vuetable-checkbox` глобально. Облегчённые точки входа таблицы
экспортируют компонент для локальной регистрации, без установки плагина.

Это сокращение для `<VuetableColumn field="__checkbox" />`: указывать `field`
не нужно. Доступны настройки расположения и оформления колонки: `width`,
`visible`, `fixed`, `fixed-order`, `group`, `header-attrs`, `header-class`,
`cell-class` и `class`. Компонент не объявляет поле данных и не включает сортировку.
Выберите один способ объявления столбца выбора — добавлять оба одновременно не нужно.

Прежние `fields: ["__checkbox", "name"]` и
`fields: ["vuetable-field-checkbox", "name"]` менять не требуется.
`VuetableFieldCheckbox` остаётся компонентом ячейки, а не объявлением столбца.
Этот новый способ записи не добавляет слоты чекбокса или отдельную модель выбора.
Выбор по-прежнему использует ключ `track-by` и методы таблицы `selectId(id)`,
`unselectId(id)`, `isSelectedRow(id)`, `clearSelectedValues()`. При изменении
чекбокса отправляются прежние события `vuetable:checkbox-toggled` и
`vuetable:checkbox-toggled-all`.

## Свойства и нормализованные поля

| Свойство декларации | Значение / соответствие API полей |
| --- | --- |
| `field` | **Обязательная строка**; соответствует нормализованному `column.name`, включая поддерживаемые пути через точку. Используйте уникальное поле для каждой декларации. |
| `label` | Подпись заголовка, соответствует `column.title`; без неё действует существующий резервный заголовок из имени поля. |
| `sortable` | Включает сортировку по `field`; логическое значение, для отключения используйте `:sortable="false"`. |
| `sort-field` | Ключ сортировки, соответствует `column.sortField`; используйте для другого поля сортировки на сервере. |
| `width` | Строка ширины CSS, например `180px` или `20%`; соответствует `column.width`. |
| `fixed` | Необязательное `left` или `right`; закрепляет столбец с измеренными накопленными смещениями. См. [закреплённые столбцы](fixed-columns.md). |
| `fixed-order` | Необязательное положительное целое число: позиция на стороне закрепления, считая от края. Если не задано, используется порядок активации. |
| `group` | Необязательное строковое/числовое значение группы; используйте `group-by="group"` для отображения сгруппированных заголовков. |
| `filter` | Необязательный фильтр столбца `{ options, param, predicate }`; сам по себе контрол не добавляет. См. [фильтры колонок](filtering.md). |
| `visible` | Логическая видимость, по умолчанию столбец видим; для скрытия используйте `:visible="false"`. |
| `header-class` | Классы заголовка, соответствует `column.titleClass`. |
| `header-attrs` | Необязательный объект HTML-атрибутов заголовка, соответствует `column.headerAttrs`. |
| `cell-class` | Классы ячеек тела: основной `column.cellClass` и совместимый алиас `column.dataClass`. |
| `class` | Обычная привязка класса применяется к заголовку и телу и объединяется с соответствующими классами выше. |

`cell-class` принимает вложенные readonly-массивы классов Vue и функции
`(value, row, rowIndex, field)` с исходным значением до форматирования.
Основной `cellClass` сохраняется вместе с совместимым алиасом `dataClass`.
См. [классы ячеек](table-basics.md#cell-classes-and-formatter-context) и
[доступность](accessibility.md) для требований к пользовательским заголовкам.

Используйте логические привязки Vue, а не строки вроде `visible="false"`.
В функциях рендеринга используйте свойства в camelCase, например `sortField`,
`headerClass`, `cellClass`. Сортировка по-прежнему использует существующий контракт
сортировки/событий/данных Vuetable. Шаблон ячейки форматирует вывод, но не меняет
исходное значение для сортировки.

## Атрибуты заголовков

Свойство `header-attrs` передаёт атрибуты на созданную таблицей ячейку заголовка
`<th>`, в том числе когда её содержимое задано через слот `header`:

```vue
<VuetableColumn
  field="name"
  label="Customer"
  sortable
  :header-attrs="{
    'data-testid': 'customer-header',
    'aria-label': 'Customer name',
    title: 'Sort customers by name',
    scope: 'col'
  }"
/>
```

Для полей, описанных объектами, используется свойство `headerAttrs`:

```js
const fields = [{
  name: "name",
  title: "Customer",
  sortField: "name",
  headerAttrs: {
    "data-testid": "customer-header",
    "aria-label": "Customer name",
    title: "Sort customers by name",
    scope: "col"
  }
}];
```

Оба способа работают в Vue 2.6, Vue 2.7 и Vue 3, включая `createVuetable()`.
В render-функциях используется имя `headerAttrs`. Если передан явный массив
`fields`, атрибуты берутся из него: совпадающие декларации задают только шаблоны,
а не заменяют метаданные полей.

### Допустимые значения и ограничения

- Поддерживаются `data-*`, `aria-*`, `title`, `scope`, `abbr`, `headers`,
  `role`, `tabindex`, `lang` и `dir`. Имена приводятся к нижнему регистру.
- Значения — строки, конечные числа или boolean. Числа и boolean преобразуются
  в строки: например, `aria-hidden: false` даёт `aria-hidden="false"` во всех
  поддерживаемых версиях Vue. Значение `null` или `undefined` удаляет атрибут.
- Передавайте обычный объект; допускается объект с null-прототипом. Функции,
  массивы, сложные значения атрибутов и неподдерживаемые имена игнорируются.
  Это набор HTML-атрибутов, а не callback и не объект свойств Vue VNode.
- Через этот объект нельзя заменить служебные `data-vuetable*`, `id`,
  обработчики событий, HTML-содержимое, `class`, `style`, размеры и объединение
  ячеек. Для оформления используйте `header-class` / `titleClass`, `width`,
  видимость колонок и [настройки компоновки](table-layout.md). Для действий
  в заголовке используйте существующие события или слот, а не `onClick` в `headerAttrs`.

Замена объекта обновляет атрибуты, а `null` или `{}` очищает их. Изменения уже
существующих ключей также реактивны. Для добавления и удаления ключей в Vue 2
нужны `Vue.set` / `Vue.delete` либо замена объекта целиком. Такие обновления не
сбрасывают видимость, порядок колонок или выбор строк. Если свойство не задано,
дополнительные атрибуты не добавляются.

Атрибуты применяются только к заголовкам отдельных колонок: не к группам,
ячейке под полосу прокрутки, телу или футеру таблицы. Они работают как
с обычным, так и с фиксированным заголовком.

### Компоненты заголовков

Встроенные заголовки с флажком, номером строки и ручкой перетаскивания
поддерживают эти атрибуты, включая HTML-подсказку `title`. Содержимое заголовка
при этом не меняется. Если ваш компонент использует `inheritAttrs: false`,
передайте `$attrs` на корневой `<th>`. Атрибуты, совпадающие с объявленными props
компонента, нужно передавать на HTML-элемент явно.

В частности, таблица уже передаёт prop `title` для **содержимого** заголовка.
Текст HTML-подсказки своего компонента возьмите из `rowField.headerAttrs.title`
и привяжите к нативному `<th title="…">`, не заменяя prop содержимого. Для слота
внутри стандартного заголовка ничего дополнительно передавать не нужно:
таблица сама добавит атрибуты на окружающий `<th>`.

В TypeScript тип можно импортировать так:
`import type { VuetableHeaderAttrs } from "vuetable-next"`.

## Слоты

| Слот `VuetableColumn` | Контекст |
| --- | --- |
| `default` | `{ row, index, column }`: данные строки, индекс строки с нуля, нормализованное поле таблицы. |
| `header` | `{ column, index, rows }`: нормализованное поле таблицы, индекс столбца с нуля и текущие отображаемые строки. |
| `filter` | Ваш контрол для столбца с `filter`; контекст описан в руководстве [фильтры колонок](filtering.md#slots-layout-and-labels). |

`rows` — типизированное readonly-представление текущего массива `tableData`,
а не замороженная во время выполнения копия или новый массив. До загрузки данных
и в пустой таблице это `[]`. При использовании `dataManager` сюда попадают строки,
возвращённые для отображения; в API-режиме — только текущая страница, а не весь
набор данных и не выбранные строки. Используйте `rows` для чистых вычислений,
например количества и суммы из примера выше. Не изменяйте массив или его записи
и не выполняйте запросы при рендеринге заголовка.
`index` по-прежнему обозначает индекс столбца; контекст слота `default` не изменился.

`column` — не исходные свойства декларации: используйте `column.name`
и `column.title`, а не `column.field` и `column.label`. При отсутствии шаблона
используется существующий рендеринг; **присутствующий, но пустой** шаблон отображает
пустое содержимое, а не резервный вариант. Шаблоны заголовков настраивают содержимое
встроенного заголовка; обработку сортировки и отображение её иконок по-прежнему выполняет таблица.

## Совместное использование API и приоритеты

1. Если **свойство `fields` не задано**, декларации определяют состав, порядок
   и метаданные. Стабильные ключи позволяют сопоставить столбцы при перестановке деклараций.
2. Явный массив `fields` является определяющим, **включая `[]`**. Совпадающие
   декларации предоставляют только шаблоны: они не могут добавлять столбцы, менять
   порядок, переопределять заголовки, ширину, ключи сортировки, классы или видимость из `fields`.
   Порядок отображения закреплённых столбцов — отдельная настройка таблицы:
   по умолчанию закреплённые столбцы перемещаются к своему краю;
   `fixed-mode="in-place"` сохраняет точный исходный порядок. Декларации не могут
   переопределять стороны закрепления явно заданных полей.
3. Существующие компонентные поля и именованные слоты ячеек сохраняют приоритет
   над декларативными шаблонами ячеек. Используйте их существующий контекст
   (`rowData`, `rowIndex`, `rowField`), а не новый контекст деклараций. Они также
   сохраняют существующий рендеринг заголовка: шаблон `#header` совпадающей декларации
   игнорируется. Используйте обычное поле с шаблонами декларации, когда через
   `VuetableColumn` нужно настроить и ячейку, и её заголовок.
4. Собственные `tableHeader` / `headerRows` сохраняют существующий контракт.
   Новый слот заголовка столбца поддерживается встроенной строкой заголовков;
   внедрение шаблонов в пользовательские реализации заголовков не гарантируется.

Например, здесь `fields` определяет порядок с Amount первым и обе подписи;
декларация Customer предоставляет только шаблон ячейки:

```vue
<Vuetable
  :api-mode="false"
  :data="rows"
  :fields="[{ name: 'amount', title: 'Total' }, { name: 'name', title: 'Account' }]"
>
  <VuetableColumn field="name" label="Ignored caption">
    <template #default="{ row }"><strong>{{ row.name }}</strong></template>
  </VuetableColumn>
</Vuetable>
```

Существующий `<template #name="{ rowData }">...</template>` на уровне таблицы имеет
приоритет над шаблоном ячейки по умолчанию этой декларации. Чтобы снова передать
управление столбцами декларациям, не задавайте `fields`, а не присваивайте `[]`.

## Условные столбцы и циклы с ключами

Размещайте маркеры непосредственно в слоте таблицы по умолчанию, в плоских массивах
или фрагментах Vue 3. Не прячьте их внутри DOM-обёрток или произвольных компонентов:
Vuetable не выполняет функцию рендеринга другого компонента для поиска маркеров.
Фильтруйте коллекцию, а не сочетайте `v-if` и `v-for` на одном маркере:
их приоритет отличается в Vue 2 и Vue 3.

```vue
<Vuetable :api-mode="false" :data="rows">
  <VuetableColumn
    v-for="entry in enabledColumns"
    :key="entry.field"
    :field="entry.field"
    :label="entry.label"
    :visible="entry.visible"
  >
    <template #default="{ row, column }">{{ row[column.name] }}</template>
  </VuetableColumn>
  <VuetableColumn v-if="showNotes" key="notes" field="notes" label="Notes" />
</Vuetable>
```

Здесь `enabledColumns` — отфильтрованный массив объектов `{ field, label, visible }`
вашего приложения, а `showNotes` — логическое значение. Измените порядок элементов массива,
например на обратный, сохранив стабильные ключи `field`, чтобы поменять порядок столбцов.
Реактивно обновляйте подписи, значения строк или захваченные переменные заголовков:
шаблоны ячеек и заголовков должны использовать актуальные значения.
`visible` скрывает объявленный столбец; `v-if` удаляет его декларацию.
Существующие императивные изменения видимости сохраняются, пока значение `visible`
этой декларации не изменится. При дублирующихся полях используется первая декларация
и выводится диагностическое сообщение, если `silent` его не подавляет.

## Функции рендеринга

Импортируйте `Vuetable, { VuetableColumn }` из `vuetable-next`. В Vue 2 передавайте
свойства и scoped-слоты через данные VNode:

```js
render (createElement) {
  return createElement(Vuetable, { props: { apiMode: false, data: this.rows } }, [
    createElement(VuetableColumn, {
      key: "name",
      props: { field: "name", label: "Customer", sortable: true },
      scopedSlots: {
        default: ({ row }) => createElement("strong", row.name),
        header: ({ column }) => createElement("span", column.title)
      }
    })
  ]);
}
```

В Vue 3 используйте функции слотов как дочерние элементы (`h` берётся из `vue`):

```js
render () {
  return h(Vuetable, { apiMode: false, data: this.rows }, {
    default: () => [h(VuetableColumn, { key: "name", field: "name", label: "Customer", sortable: true }, {
      default: ({ row }) => h("strong", row.name),
      header: ({ column }) => h("span", column.title)
    })]
  });
}
```

См. [общую тестовую фикстуру функций рендеринга](../test/consumers/browser.cjs)
и [инструкции интерактивной проверки](../demo/README.md#declarative-columns).

## Границы миграции

- Декларативные столбцы и `rows` в заголовке подключаются по желанию. Существующие
  `fields`, компоненты полей, слоты, пагинация, выбор и строки с подробностями
  продолжают работать без миграции ради этой возможности; новых зависимостей нет.
- Если выбраны декларации, существующие `fields` можно оставить рядом с ними.
  Удаляйте `fields` только когда декларации покрывают ту же конфигурацию и порядок столбцов.
