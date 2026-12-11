---
title: Темы
description: Сравнение стандартного оформления, CSS приложения и дополнительного пресета Tailwind.
---

# Темы

Сравнение стандартного оформления, CSS приложения и дополнительного пресета Tailwind.

## Пример

В примере представлены таблицы со стандартным оформлением, без него и с Tailwind. Кнопка Raw table: unstyled отключает и возвращает стандартное оформление во втором варианте; Fixed headers и More rows меняют режим заголовка и количество строк во всех вариантах. Tailwind preview: dark mode управляет тёмным оформлением только варианта Tailwind. Тема документации меняет окружающую страницу встроенного примера независимо от этого переключателя Tailwind.

<ExamplePlayground example="themes" />

## Код примера

В коде для Vue 3 импортируются точка входа только для таблицы и `structure.css`, а `unstyled` отключает стандартное визуальное оформление, сохраняя структурные правила расположения. Для Vue 2 используется точка входа `vuetable-next/vue2/table`. `unstyled` не сбрасывает CSS. Дополнительный пресет Tailwind требует генерации служебных классов в приложении; в коде ниже этот пресет не подключён.

```vue
<script setup>
import Vuetable from "vuetable-next/vue3/table"
import "vuetable-next/structure.css"

const fields = ["name", "revenue"]
const rows = [{ id: 1, name: "Campaign", revenue: 120 }]
</script>

<template>
  <Vuetable unstyled :api-mode="false" :fields="fields" :data="rows" />
</template>
```

## Руководство по API

[Режим без стилей и рецепты оформления](../../../docs/theming.md#unstyled-instances) · [Инициализация Vue](../../../docs/getting-started.md)

## Следующий шаг

Следующий пример посвящён дополнительному перетаскиванию строк и колонок.

[Перетаскивание →](/ru/demos/drag-and-drop) · [Все примеры](/ru/demos/)
