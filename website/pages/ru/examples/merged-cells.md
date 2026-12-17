---
title: Объединение ячеек
description: Объединение ячеек основной части таблицы по вертикали, горизонтали и в прямоугольные блоки.
---

# Объединение ячеек

Объединение ячеек основной части таблицы по вертикали, горизонтали и в прямоугольные блоки.

## Пример

Во встроенном примере показаны вертикальное объединение одинаковых значений Region, горизонтальная строка отчёта и блок два на два с декларативными колонками. Hide Leads и Reorder columns меняют видимый набор и порядок колонок, а Reverse rows — порядок отображаемых строк. Объединённые области пересчитываются для этой структуры. Fixed header включает вертикальную прокрутку, а Disable merges отключает объединение ячеек основной части таблицы. В вертикальном примере также есть собственная строка итогов с объединёнными ячейками.

<ExamplePlayground example="merged-cells" />

## Код примера

Функция `cellSpan` в коде объединяет соседние ячейки с одинаковым значением `region`. Её координаты относятся к отображаемым строкам и видимым полям, а не к ID записей или исходному набору данных. Результат задаёт положительные целые размеры `rowspan` или `colspan` либо `null` для обычной ячейки. Перекрытые ячейки исключаются автоматически; нулевые размеры не используются как заполнители. Области объединения ограничены отображаемыми строками и видимыми колонками и не пересекают границы закреплённых областей.

```ts
import type {
  VuetableCellSpan,
  VuetableCellSpanContext,
  VuetableCellSpanCallback
} from "vuetable-next";

interface Campaign {
  id: number;
  region: string;
  campaign: string;
  clicks: number;
}

const cellSpan: VuetableCellSpanCallback<Campaign> = context => {
  if (context.field.name === "region") {
    let end = context.rowIndex + 1;
    while (end < context.rows.length && context.rows[end].region === context.row.region) end++;
    return { rowspan: end - context.rowIndex };
  }
  return null;
};
```

```vue
<vuetable :fields="fields" :data="displayedRows" :api-mode="false" :cell-span="cellSpan" />
```

## Руководство по API

[Callback объединения, границы и ограничения](../../../docs/cell-spans.md#callback-contract) · [Инициализация Vue](../../../docs/getting-started.md)

## Следующий шаг

Следующий пример раскрывает подробности записей в режиме аккордеона над автоматически отсортированными локальными данными.

[Строки деталей →](/ru/demos/details) · [Все примеры](/ru/demos/)
