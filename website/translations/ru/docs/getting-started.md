# Установка и первая таблица

[Главная документации](README.md) · [Обзор пакета](../README.md)

## Содержание

- [Установка](#install)
- [Vue 3](#vue-3)
- [Vue 2.6](#vue-26)
- [Vue 2.7](#vue-27)
- [Выбор импортов и стилей](#choose-your-imports-and-styles)
- [Следующие шаги](#next-steps)

## Установка

Установите пакет в существующее приложение Vue:

```sh
npm install vuetable-next@latest
```

Тег `latest` устанавливает последнюю опубликованную версию из npm; lock-файл закрепляет
установленную версию. В руководствах могут быть описаны изменения, которых ещё нет в npm.
См. [историю выпусков](../CHANGELOG.md)
и [поддерживаемые версии Vue](../README.md#compatibility).

## Vue 3

В `App.vue` задайте поля и массив строк, затем передайте их таблице.
Данные в примере хранятся локально, а внешний вид задают стандартные стили браузера:

```vue
<script setup>
import Vuetable from "vuetable-next";

const fields = [
  { name: "name", title: "Customer" },
  { name: "email", title: "Email" }
];
const rows = [
  { id: 1, name: "Alex Morgan", email: "alex@example.com" },
  { id: 2, name: "Sam Rivera", email: "sam@example.com" }
];
</script>

<template>
  <Vuetable unstyled :fields="fields" :data="rows" :api-mode="false" track-by="id" />
</template>
```

Смонтируйте приложение в `main.js`:

```js
import { createApp } from "vue";
import App from "./App.vue";

createApp(App).mount("#app");
```

Компонент регистрируется локально через `<script setup>`. Чтобы вместо этого зарегистрировать все сопутствующие
компоненты глобально, импортируйте корневой плагин `Vuetable` в точке
входа и вызовите `createApp(App).use(Vuetable).mount("#app")`.

## Vue 2.6

Установите и зарегистрируйте плагин Composition API до монтирования приложения:

```sh
npm install @vue/composition-api
```

`main.js`:

```js
import Vue from "vue";
import VueCompositionAPI from "@vue/composition-api";
import App from "./App.vue";

Vue.use(VueCompositionAPI);
new Vue({ render: createElement => createElement(App) }).$mount("#app");
```

`App.vue`:

```vue
<template>
  <Vuetable unstyled :fields="fields" :data="rows" :api-mode="false" track-by="id" />
</template>

<script>
import Vuetable from "vuetable-next";

export default {
  components: { Vuetable },
  data () {
    return {
      fields: [
        { name: "name", title: "Customer" },
        { name: "email", title: "Email" }
      ],
      rows: [
        { id: 1, name: "Alex Morgan", email: "alex@example.com" },
        { id: 2, name: "Sam Rivera", email: "sam@example.com" }
      ]
    };
  }
};
</script>
```

## Vue 2.7

Используйте приведённый выше `App.vue` для Vue 2.6, но не устанавливайте и не регистрируйте
`@vue/composition-api`: в Vue 2.7 этот API встроен.

`main.js`:

```js
import Vue from "vue";
import App from "./App.vue";

new Vue({ render: createElement => createElement(App) }).$mount("#app");
```

Для глобальной регистрации в любой из поддерживаемых версий Vue 2 импортируйте корневой плагин `Vuetable`
и вызовите `Vue.use(Vuetable)` до создания корневого экземпляра.

## Выбор импортов и стилей

- **Существующие таблицы:** сохраните корневой импорт, уберите `unstyled` из примеров,
  импортируйте `vuetable-next/style.css` и подключите существующую таблицу стилей Semantic UI.
  Таблица стилей библиотеки не является полной темой Semantic UI.
- **Собственный дизайн:** оставьте `unstyled`. Простой таблице не нужен CSS библиотеки;
  импортируйте `vuetable-next/structure.css` для фиксированных заголовков, прокрутки или закреплённых столбцов.
- **Tailwind:** используйте `unstyled`, необязательный пресет классов и сгенерированный
  CSS утилитарных классов. Следуйте [настройке Tailwind](theming.md#tailwind-css).
- **Импорт только компонента для нужной версии Vue:** используйте `/vue2/table` или `/vue3/table` для локальной
  регистрации. Эти точки входа с компонентом не являются плагинами для `Vue.use` или
  `app.use`. См. [варианты импортов](bundle-size.md#choose-an-entry).

Оформление не зависит от версии Vue и загрузки данных. Изменение
темы не требует менять поля или HTTP-транспорт.

## Следующие шаги

1. Изучите [поля, выбор строк, сортировку и пагинацию](table-basics.md).
2. Подключите [удалённые данные и HTTP](data-and-requests.md) или продолжайте использовать локальные данные.
3. Выберите [стили и значения по умолчанию приложения](theming.md).
4. Изучите [шаблонные столбцы](declarative-columns.md), [групповую компоновку](table-layout.md)
   и [закреплённые столбцы](fixed-columns.md).
5. Запустите [локальные интерактивные демонстрации](../demo/README.md).

Заменяете существующую установку `vuetable-2`? Начните с [миграции](migration.md),
а не с переписывания определений таблиц.
