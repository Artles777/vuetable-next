# Рецепты TypeScript

[Указатель документации](README.md) · [Обзор пакета](../README.md#typescript)

## Содержание

- [Сохранение существующего использования](#keep-existing-usage)
- [Типизация строк и входных данных](#type-rows-and-data-payloads)
- [Типизация форматтеров](#type-formatters)
- [Вывод типов строк composable-функций](#infer-composable-rows)
- [Типизация перетаскивания](#type-drag-and-drop)
- [Совместимость и границы](#compatibility-and-boundaries)

## Совместимость с существующим кодом

Новые импорты исполняемого кода, props, плагины или настройки сборки не требуются. JavaScript и
существующие аннотации TypeScript без обобщений продолжают работать. Все приведённые ниже примеры
используют обычную точку входа пакета; импорты только типов не добавляют исполняемого кода.

```ts
import Vuetable from "vuetable-next";
import type { VuetableField, VuetableProps } from "vuetable-next";

const fields: VuetableField[] = [{ name: "name", title: "Campaign" }];
const props: VuetableProps = { fields, apiMode: false };
```

## Типизация строк и входных данных

Первый параметр описывает отображаемую строку. Необязательный второй параметр
описывает входные данные, которые могут отличаться от массива при использовании
`data-path`, преобразования или оболочки ответа, определяемой приложением.

```ts
import type { VuetableInstance, VuetableProps } from "vuetable-next";

interface Campaign {
  id: number;
  name: string;
  clicks: number;
}

const rows: Campaign[] = [{ id: 1, name: "Campaign", clicks: 100 }];
const props: VuetableProps<Campaign, Campaign[]> = {
  apiMode: false,
  data: rows,
  fields: [{ name: "name", sortField: "name" }, "clicks"],
  localSort: true,
  detailRowMode: "accordion",
  cellSpan: ({ row, columnIndex }) =>
    row.id === 1 && columnIndex === 0 ? { colspan: 2 } : null
};

function updateTable(table: VuetableInstance<Campaign, Campaign[]>) {
  table.setData(rows);
  const firstName: string | undefined = table.tableData?.[0]?.name;
  return firstName;
}
```

При использовании только `VuetableInstance<Campaign>` строки типизированы, но `setData()` остаётся
нестрого типизированным ради совместимости с существующими оболочками ответов. Укажите второй параметр,
когда приложению известна структура входных данных:

```ts
interface CampaignPayload {
  data: Campaign[];
}

function updateEnvelope(table: VuetableInstance<Campaign, CampaignPayload>) {
  table.setData({ data: rows });
}
```

`localSort` принимает логическое значение, а `detailRowMode` — только `"multiple"`
(по умолчанию) или `"accordion"`; другие значения считаются ошибкой типов.

Согласуйте эту структуру с фактическими `data-path` и конфигурацией транспорта. Аннотация
типа не настраивает способ чтения оболочки ответа.

## Типизация форматтеров

Используйте необязательный второй параметр поля для значения, передаваемого форматтеру.
Второй аргумент форматтера — **экземпляр таблицы**, а не текущая строка.

```ts
import type { VuetableField } from "vuetable-next";

const clicks: VuetableField<Campaign, number> = {
  name: "clicks",
  title: "Clicks",
  formatter(value, table) {
    const first: Campaign | undefined = table.tableData?.[0];
    return `${value.toLocaleString()} (${first?.name ?? ""})`;
  }
};
```

`VuetableField` и `VuetableField<Campaign>` сохраняют прежний гибкий
контракт форматтера. Имена полей остаются строками, включая специальные и динамические
поля; по одному имени поля библиотека не определяет тип его значения.
Используйте `VuetableColumnCellScope<Campaign>`, чтобы явно описать строку слота
декларативной ячейки, если редактор не может вывести её тип.

## Вывод типов строк composable-функций

Вызывайте composable-функции внутри `setup()` компонента. Передача типизированного `rowData`
сохраняет его структуру в возвращаемом вычисляемом ref, включая строки, допускающие null:

```ts
import { useVuetableField, useVuetableFieldCheckbox } from "vuetable-next";

function useCampaignCell(campaign: Campaign) {
  const field = useVuetableField({ rowData: campaign });
  const name: string | undefined = field.rowData.value?.name;
  return { field, name };
}

function useCampaignSelection(campaign: Campaign) {
  const selection = useVuetableFieldCheckbox({ rowData: campaign });
  return () => selection.isSelected(campaign);
}
```

Помощникам флажков нужен контекст, предоставленный таблицей через `vuetable`, или явно переданный
контекст `vuetable`. Типизация не устраняет это требование времени выполнения. Для пользовательских
контекстов существующий первый параметр обобщения сохраняет свой смысл; необязательный
второй параметр задаёт строку:

```ts
import type { VuetableFieldContext } from "vuetable-next";

interface CampaignContext extends VuetableFieldContext<Campaign> {
  currency: string;
}

function useContextCell(campaign: Campaign, table: CampaignContext) {
  return useVuetableField<CampaignContext, Campaign>({
    rowData: campaign,
    vuetable: table
  });
}
```

Vue 2.6 по-прежнему требует плагин Composition API. Для нативных refs Vue 3 и
прямого `watch()` по ref используйте существующую точку входа `/vue3`; переносимые refs поддерживают
`.value` и наблюдение через геттер. См. [совместимость ref](mixins-and-composables.md#typescript-ref-interop).

## Типизация перетаскивания

DnD остаётся необязательным. Существующие обобщения строк передают тип строки в `canDrag` и
`onReorder`; дополнительные параметры при вызове не нужны:

```ts
import type { RowDragOptions } from "vuetable-dnd";

function rowDragOptions(acceptRows: (rows: Campaign[]) => void): RowDragOptions<Campaign> {
  return {
    canDrag: campaign => campaign.clicks > 0,
    onReorder: event => acceptRows(event.rows)
  };
}
```

`VuetableDraggableProps<Campaign>` также передаёт тип строки своему обратному вызову `cellSpan`.
Обобщения перетаскивания столбцов описывают определения полей приложения.
См. [примеры DnD](drag-and-drop.md) для интеграции через обёртку и ref.

## Совместимость и границы

- Публичные контракты строк и входных данных общие для корневой и явных точек входа Vue.
- Существующие глобальная регистрация, миксины, props времени выполнения и фабрики компонентов
  не меняются. Обобщения отдельных интерфейсов не превращают `new Vuetable()`
  или каждый шаблон Vue в обобщённый компонент.
- Динамические словари расширений, прежние значения форматтеров по умолчанию, произвольные данные
  событий и адаптеры для разных версий Vue намеренно остаются нестрого типизированными.
- Серверному JSON по-прежнему нужна валидация на стороне приложения. Аннотации TypeScript
  описывают данные, но не проверяют их во время выполнения.
- Ошибки в явно типизированных строках или входных данных — полезная диагностика. Не указывайте
  необязательные обобщения, если сохраняете намеренно динамическую интеграцию.
