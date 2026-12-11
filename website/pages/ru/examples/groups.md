---
title: Группы заголовков
description: Общие заголовки соседних колонок с учётом их видимости и порядка.
---

# Группы заголовков

Общие заголовки соседних колонок с учётом их видимости и порядка.

## Пример

Clicks и Leads объединены заголовком Traffic, а Revenue относится к Finance. Кнопка Show Leads меняет видимость колонки; Split / join Traffic помещает Revenue между колонками Traffic или снова объединяет их рядом. Rename Traffic меняет название группы. Переключатели фиксированного заголовка и количества строк показывают эту же структуру с вертикальной прокруткой, дополнительными строками заголовка и итогами страницы.

<ExamplePlayground example="groups" />

## Код примера

`group-by="headerName"` использует `headerName` каждого поля для общих заголовков. Одну группу образуют только соседние видимые колонки: если между колонками с одинаковым названием группы появляется другая колонка, заголовок разбивается на отдельные части. Группировка не рассчитывает итоги и не применяет фильтры — это задачи приложения.

```js
const fields = [
  { name: 'campaign', title: 'Campaign' },
  { name: 'clicks', title: 'Clicks', headerName: 'Traffic' },
  { name: 'leads', title: 'Leads', headerName: 'Traffic' },
  { name: 'revenue', title: 'Revenue', headerName: 'Finance' }
];
```

```vue
<Vuetable group-by="headerName" :fields="fields" :data="rows" :api-mode="false" />
```

## Руководство по API

[Группы, параметры слотов и собственные заголовки](../../../docs/table-layout.md#group-columns-without-manual-spans) · [Инициализация Vue](../../../docs/getting-started.md)

## Следующий шаг

Следующий пример посвящён закреплённым колонкам при горизонтальной прокрутке.

[Закреплённые колонки →](/ru/demos/fixed-columns) · [Все примеры](/ru/demos/)
