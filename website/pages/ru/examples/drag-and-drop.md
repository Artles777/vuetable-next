---
title: Перетаскивание
description: Перетаскивание строк и колонок с управлением порядком из приложения.
---

# Перетаскивание

Перетаскивание строк и колонок с управлением порядком из приложения.

## Пример

Вкладки Wrapper, Composables и Declarative показывают три способа подключения с отдельным порядком строк и колонок. Маркеры позволяют перемещать строки и доступные для перестановки колонки. Во встроенном примере включён режим Sorted rows → manual on drop: принятое перемещение строки сбрасывает сортировку и сохраняет ручной порядок, а отмена сохраняет сортировку. Отключение этого режима в Advanced возвращает стандартное поведение библиотеки: при активной сортировке строки нельзя перетаскивать. Кнопка Clear sorting снимает это ограничение. В Advanced также доступны загрузка, управление обновлениями из приложения, фиксированный заголовок и ограничения групп и закреплённых колонок.

<ExamplePlayground example="drag-and-drop" />

## Код примера

Обёртка Vue 3 связывает локальные строки через `v-model:rows`; в Vue 2 используется `:rows.sync`. `track-by` задаёт поле, по которому таблица определяет запись после изменения порядка строк. Модуль `vuetable-dnd` требует отдельной установки SortableJS. Для таблицы без перетаскивания эти зависимости не нужны. Обёртка не заменяет загрузку данных в API-режиме. Закреплённые края, группы колонок и объединённые ячейки ограничивают допустимые перемещения.

```vue
<script setup lang="ts">
import { ref } from "vue";
import { VuetableDraggable } from "vuetable-dnd";
import "vuetable-next/style.css";

const rows = ref([
  { id: 1, name: "Campaign A", clicks: 50, leads: 4 },
  { id: 2, name: "Campaign B", clicks: 90, leads: 7 }
]);
const fields = ref([
  "__handle",
  { name: "name", title: "Campaign" },
  { name: "clicks", title: "Clicks", group: "Traffic" },
  { name: "leads", title: "Leads", group: "Traffic" }
]);
</script>

<template>
  <VuetableDraggable
    v-model:rows="rows"
    :fields="fields"
    column-drag
    track-by="id"
  />
</template>
```

## Руководство по API

[Обёртка, инициализация Vue и границы перетаскивания](../../../docs/drag-and-drop.md#wrapper-no-table-ref) · [Инициализация Vue](../../../docs/getting-started.md)

## Следующий шаг

Следующий пример посвящён дополнительной фабрике компонентов для Vue 3.

[Фабрика Vue 3 →](/ru/demos/factory) · [Все примеры](/ru/demos/)
