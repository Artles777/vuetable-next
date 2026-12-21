---
title: Выбор строк
description: Выбор отдельных строк или всех строк текущей страницы с помощью чекбоксов.
---

# Выбор строк

Выбор отдельных строк или всех строк текущей страницы с помощью чекбоксов.

## Пример

Чекбокс строки выбирает отдельную запись, а чекбокс заголовка устанавливает или снимает выбор для всей текущей страницы. Счётчик выбранных записей отражает эти изменения, кнопка Clear selection очищает выбор.

<ExamplePlayground example="selection" />

## Код примера

Поле `__checkbox` добавляет чекбоксы. `track-by="id"` связывает выбор с ID записей, а не с позициями в массиве. В коде также задан `sortField`, но сортировка для выбора строк не требуется.

Событие `vuetable:checkbox-toggled` передаёт `checked`, `fieldName` и `rowData`. Событие `vuetable:checkbox-toggled-all` передаёт только `checked`, без данных отдельной строки.

```js
const fields = [
  "__checkbox",
  { name: "name", title: "Customer", sortField: "name" },
  { name: "email", title: "Email", width: "240px" }
];
const rows = [{ id: 1, name: "Alex Morgan", email: "alex@example.com" }];
```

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

## Руководство по API

Нативные чекбоксы имеют доступные имена и сохраняют checked/indeterminate.
Через `ariaLabels.selectAllRows` и `ariaLabels.selectRow` можно локализовать
подписи. В собственных checkbox-компонентах подписи inputs и клавиатурное
управление реализует приложение. См. [доступность](../../../docs/accessibility.md).

[Выбор, стабильные ключи и параметры событий](../../../docs/table-basics.md#selection-and-record-identity) · [Инициализация Vue](../../../docs/getting-started.md)

## Следующий шаг

Следующий пример посвящён локальной пагинации и переключению страниц.

[Пагинация →](/ru/demos/pagination) · [Все примеры](/ru/demos/)
