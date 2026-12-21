---
title: Пагинация
description: Подключение элементов пагинации к таблице с локальным разбиением данных на страницы.
---

# Пагинация

Подключение элементов пагинации к таблице с локальным разбиением данных на страницы.

## Пример

Во встроенной таблице 18 клиентов отображаются на шести страницах по три клиента. Пагинация меняет видимые строки и индикатор Page, в котором общее число страниц берётся из метаданных пагинации. Переход Previous недоступен на первой странице, а Next — на последней. Переключатель Custom buttons включает свои кнопки и SVG-иконки через scoped-слоты, не сбрасывая текущую страницу. Пример показывает пагинацию без сортируемых заголовков и запросов к внешнему API.

<ExamplePlayground example="pagination" />

## Код примера

Событие `vuetable:pagination-data` передаёт метаданные в `setPaginationData()` компонентов пагинации, а обработчик `vuetable-pagination:change-page` вызывает `table.changePage()`. В коде используются ссылки Vue 3; в Vue 2 те же методы компонентов доступны через `this.$refs`. Во встроенном примере `dataManager` выделяет страницу из локального массива и возвращает метаданные пагинации; компонент переключения страниц получает их от таблицы.

```js
function onPagination (data) {
  pagination.value?.setPaginationData(data);
  paginationInfo.value?.setPaginationData(data);
}

function onPage (page) {
  table.value?.changePage(page);
}
```

```vue
  <VuetablePaginationInfo ref="paginationInfo" />
  <VuetablePagination ref="pagination" @vuetable-pagination:change-page="onPage" />
```

## Руководство по API

Встроенная навигация доступна с клавиатуры, обозначает `aria-current="page"` и
недоступные действия; `ariaLabels` позволяет локализовать подписи.
`VuetablePaginationDropdown` подписывает select, а `VuetablePaginationInfo`
предоставляет status-region. В собственных кнопках используйте нативный
`disabled`, текущее состояние и доступную подпись из значений слота.
См. [доступность](../../../docs/accessibility.md).

[Связь пагинации и полные примеры](../../../docs/table-basics.md#pagination) · [Свои кнопки и свойства слотов](../../../docs/table-basics.md#custom-pagination-buttons) · [Инициализация Vue](../../../docs/getting-started.md)

## Следующий шаг

Следующий пример посвящён объявлению колонок и слотам ячеек в шаблоне Vue.

[Декларативные колонки →](/ru/demos/columns) · [Все примеры](/ru/demos/)
