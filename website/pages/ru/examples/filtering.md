---
title: Фильтры колонок
description: Контролы приложения для фильтрации локальных массивов и серверной пагинации.
---

# Фильтры колонок

Выберите несколько статусов и регион: внутри колонки работает ИЛИ, между
колонками — И. Нажмите на любой заголовок Name, Status, Region или Amount для сортировки; повторное
нажатие меняет направление. Текущая сортировка и состояния контролов видны в демке.

**Data mode** меняет обработку тех же записей, а не реализацию фильтров:

- **Local array:** таблица фильтрует и сортирует полный массив в памяти.
  Локальную сортировку можно отключить отдельно; автоматической локальной пагинации нет.
- **Mock API:** обработчик в браузере имитирует backend: сначала фильтрует и
  сортирует весь набор, затем возвращает страницу. Настоящего обращения к серверу нет.
- **Data manager:** callback вашего приложения получает фильтры, сортировку и
  пагинацию, затем возвращает нужную страницу. HTTP-запросов в этом режиме нет.

Previous/Next переключают страницы API и manager. Controlled state означает,
что родитель принимает или отклоняет изменения фильтров; переключатель принятия
нужен только в этом режиме. Скрытие Status сохраняет его активный фильтр;
Clear filters очищает в том числе скрытые колонки. Fixed header ограничивает
высоту тела таблицы: прокрутите его, чтобы увидеть неподвижную шапку.

Контролы демки принадлежат приложению, а не таблице. Подключайте селекты своего
UI-кита через слоты или привязывайте внешние контролы к модели фильтров.

**Control implementation** переключает две реализации одних и тех же чипов.
**VuetableFilterMixin** (по умолчанию) использует компонент на основе публичного миксина.
**Filter slot** выводит чипы напрямую из scope слота. При переключении сохраняются
режим данных, сортировка, страница и фильтры.

<ExamplePlayground example="filtering" />

Переключатель выше выбирает **Vue 2.6**, **Vue 2.7** или **Vue 3**.
Кнопка **StackBlitz** открывает редактируемый независимый пример
для выбранной версии Vue вместе с упакованной библиотекой — публикация в npm не нужна.
Прямые ссылки: [Vue 2.6](https://artles777.github.io/vuetable-next/sandboxes/vue-2.6/filtering/?lang=ru) ·
[Vue 2.7](https://artles777.github.io/vuetable-next/sandboxes/vue-2.7/filtering/?lang=ru) ·
[Vue 3](https://artles777.github.io/vuetable-next/sandboxes/vue-3/filtering/?lang=ru).

## Компонент с миксином

В проекте StackBlitz вариант с миксином находится в `FilterChoices.vue`. Его скрипт
одинаков для Vue 2.6, 2.7 и 3:

```js
import { VuetableFilterMixin } from "vuetable-next";

export default {
  name: "FilterChoices",
  mixins: [VuetableFilterMixin],
  props: {
    label: { type: String, required: true },
    unavailableLabel: { type: String, default: "" }
  },
  methods: {
    async toggleChoice (value, event) {
      const input = event.target;
      if (!this.filterDisabled) {
        this.setFilterValue(input.checked ? [...this.filterValue, value] : this.filterValue.filter(selected => selected !== value));
      }
      await this.$nextTick();
      input.checked = this.filterValue.includes(value);
    }
  }
};
```

После `$nextTick()` флажок возвращается к текущему значению фильтра, если
controlled-родитель отклонил изменение.

`App.vue` выводит этот компонент внутри слота `filter` и передаёт `field-name` и
`filtering`. Слот предоставляет scope одной колонки, поэтому `App.vue` оборачивает его
в объект с `getFilter(name)`. Без `filtering` миксин использует ближайшую таблицу.

Превью на этой странице использует эквивалентный компонент на render-функции.
Composable-функции в демке нет; см.
[Фильтр столбца: миксин и composable-функция](../../../docs/mixins-and-composables.md#5-column-filter-mixin--composable).

## Код примера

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

`AppMultiSelect` — компонент вашего UI-кита или адаптер, не экспорт Vuetable.
Согласуйте привязку значения/события с API компонента. Настройка `filter` сама
по себе не рисует контрол. Автоматическая локальная пагинация не
добавляется; API/manager-результат не фильтруется повторно.

В Vue 2.6/2.7 используйте `:column-filters.sync="filters"` с реактивным полем
`data`. `initial-column-filters` задаёт только однократное начальное значение.

Для перетаскивания колонок в таблице со строкой фильтров нужен `vuetable-dnd`
1.0.2 или новее. Перетаскивание строк отключено, пока фильтры скрывают записи; см.
[фильтры и перетаскивание](../../../docs/filtering.md#drag-and-drop).

[Полный API фильтров](../../../docs/filtering.md) · [Все примеры](/ru/demos/)
