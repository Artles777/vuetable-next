---
title: Декларативные колонки
description: Описание колонок, содержимого заголовков и формата ячеек в шаблоне Vue.
---

# Декларативные колонки

Описание колонок, содержимого заголовков и формата ячеек в шаблоне Vue.

## Пример

Колонки Customer и Amount используют слоты заголовков и ячеек; суммы в Amount отображаются в денежном формате. Кнопка Reorder columns меняет порядок колонок на обратный, Show Amount column скрывает и показывает Amount, а Update caption + rows обновляет заголовок Customer и значения строк. Переключатель Header attributes добавляет и убирает HTML-подсказки и data/ARIA-атрибуты заголовков, не меняя компоновку таблицы. Наведите указатель на заголовок, чтобы увидеть подсказку.

<ExamplePlayground example="columns" />

В каждом заголовке показано количество из `rows.length` слота `#header`: только
отображаемые строки, а не выбранные записи или весь набор данных API. Общие
исходники примеров для Vue 2 и Vue 3 используют один и тот же небольшой счётчик.

## Код примера

`VuetableColumn` описывает колонку внутри `Vuetable`; слот по умолчанию получает `row` для форматирования ячеек. Оба компонента импортируются и регистрируются; в Vue 3 импорты в `script setup` доступны в шаблоне без отдельной регистрации. Объявления колонок — альтернатива `fields`, а не обязательный переход на новый API. `sortable` и `sort-field` включают взаимодействие с заголовком, но локальные строки сортирует приложение.

```vue
    <VuetableColumn field="name" label="Customer" sortable width="180px">
      <template #header="{ column, index, rows }">
        <span>{{ index + 1 }}. {{ column.title }} ({{ rows.length }})</span>
      </template>
      <template #default="{ row, index, column }">
        <strong :title="column.title">{{ row.name }} (#{{ index + 1 }})</strong>
      </template>
    </VuetableColumn>
```

## Руководство по API

[Объявления, видимость, слоты и приоритеты](../../../docs/declarative-columns.md#minimal-sfc-all-three-runtimes) · [Атрибуты заголовков](../../../docs/declarative-columns.md#header-attributes) · [Инициализация Vue](../../../docs/getting-started.md)

## Следующий шаг

Следующий пример посвящён общим заголовкам для связанных колонок.

[Группы заголовков →](/ru/demos/groups) · [Все примеры](/ru/demos/)
