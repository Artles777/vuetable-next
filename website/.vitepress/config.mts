import { defineConfig } from 'vitepress';
import { readFileSync } from 'node:fs';
import { githubSlug, validateBase } from '../scripts/prepare.mjs';

const base = validateBase(process.env.DOCS_BASE_PATH);
const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));

const configuration = defineConfig({
  title: 'Vuetable Next',
  description: 'One familiar data-table API for Vue 2.6, Vue 2.7 and Vue 3.',
  lang: 'en-US',
  base,
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${base}images/vuetable-mark.svg` }],
  ],
  srcDir: '.generated',
  outDir: '.vitepress/dist',
  cacheDir: '.vitepress/cache',
  cleanUrls: true,
  lastUpdated: false,
  markdown: {
    anchor: { slugify: githubSlug },
    headers: { slugify: githubSlug },
    toc: { slugify: githubSlug },
  },
  themeConfig: {
    logo: { src: '/images/vuetable-mark.svg', alt: 'Vuetable Next' },
    search: { provider: 'local', options: { locales: { ru: { translations: {
      button: { buttonText: 'Поиск', buttonAriaLabel: 'Поиск по документации' },
      modal: {
        displayDetails: 'Показать подробности', resetButtonTitle: 'Очистить поиск', backButtonTitle: 'Назад', noResultsText: 'Ничего не найдено',
        footer: { selectText: 'выбрать', selectKeyAriaLabel: 'Enter', navigateText: 'перемещаться', navigateUpKeyAriaLabel: 'Вверх', navigateDownKeyAriaLabel: 'Вниз', closeText: 'закрыть', closeKeyAriaLabel: 'Escape' },
      },
    } } } } },
    nav: [
      { text: 'Documentation', link: '/guide/' },
      { text: 'Examples', link: '/demos/' },
      { text: 'Changelog', link: '/changelog' },
    ],
    sidebar: [
      { text: 'Start here', items: [
        { text: 'Installation & first table', link: '/guide/getting-started' },
        { text: 'Documentation home', link: '/guide/' },
      ] },
      { text: 'Style & data', items: [
        { text: 'Themes & unstyled mode', link: '/guide/theming' },
        { text: 'Data & requests', link: '/guide/data-and-requests' },
        { text: 'Selective imports & bundle size', link: '/guide/bundle-size' },
      ] },
      { text: 'Build your table', items: [
        { text: 'Table basics', link: '/guide/table-basics' },
        { text: 'Column filters', link: '/guide/filtering' },
        { text: 'Accessibility', link: '/guide/accessibility' },
        { text: 'Declarative columns', link: '/guide/declarative-columns' },
        { text: 'Layout & grouped headers', link: '/guide/table-layout' },
        { text: 'Fixed columns', link: '/guide/fixed-columns' },
        { text: 'Cell spans', link: '/guide/cell-spans' },
        { text: 'Optional drag-and-drop', link: '/guide/drag-and-drop' },
      ] },
      { text: 'Extend & migrate', items: [
        { text: 'Mixins & composables', link: '/guide/mixins-and-composables' },
        { text: 'TypeScript recipes', link: '/guide/typescript' },
        { text: 'Migration', link: '/guide/migration' },
        { text: 'Package overview', link: '/overview' },
      ] },
      { text: 'Examples', items: [
        { text: 'Example catalog', link: '/demos/' },
        { text: '01 · Your first table', link: '/demos/basic' },
        { text: '02 · Sorting', link: '/demos/sorting' },
        { text: '03 · Row selection', link: '/demos/selection' },
        { text: '04 · Pagination', link: '/demos/pagination' },
        { text: '05 · Declarative columns', link: '/demos/columns' },
        { text: '06 · Grouped headers', link: '/demos/groups' },
        { text: '07 · Fixed columns', link: '/demos/fixed-columns' },
        { text: '08 · Merged cells', link: '/demos/merged-cells' },
        { text: '09 · Detail rows', link: '/demos/details' },
        { text: '10 · Themes', link: '/demos/themes' },
        { text: '11 · Drag-and-drop', link: '/demos/drag-and-drop' },
        { text: '12 · Vue 3 factory', link: '/demos/factory' },
        { text: '13 · Column filters', link: '/demos/filtering' },
      ] },
      { text: 'Explore & contribute', items: [
        { text: 'Demo guide', link: '/demos/guide' },
        { text: 'GitHub Pages site', link: '/guide/github-pages' },
        { text: 'Design system', link: '/design-system' },
        { text: 'Contributing', link: '/contributing' },
        { text: 'Changelog', link: '/changelog' },
      ] },
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/Artles777/vuetable-next' }],
    footer: {
      message: 'MIT license · Vue 2.6, Vue 2.7 and Vue 3',
      copyright: `Vuetable Next · Documentation v${version}`,
    },
  },
});

const labels: Record<string, string> = {
  Documentation: 'Документация', Examples: 'Примеры',
  'Example catalog': 'Каталог примеров',
  Accessibility: 'Доступность',
  '01 · Your first table': '01 · Первая таблица', '02 · Sorting': '02 · Сортировка',
  '03 · Row selection': '03 · Выбор строк', '04 · Pagination': '04 · Пагинация',
  '05 · Declarative columns': '05 · Декларативные колонки', '06 · Grouped headers': '06 · Группы заголовков',
  '07 · Fixed columns': '07 · Закреплённые колонки', '08 · Merged cells': '08 · Объединение ячеек',
  '09 · Detail rows': '09 · Строки деталей', '10 · Themes': '10 · Темы', '11 · Drag-and-drop': '11 · Перетаскивание', '12 · Vue 3 factory': '12 · Фабрика Vue 3',
  '13 · Column filters': '13 · Фильтры колонок', 'Column filters': 'Фильтры колонок',
  'Start here': 'Начало работы', 'Documentation home': 'Обзор документации', 'Package overview': 'Обзор пакета', 'Installation & first table': 'Установка и первая таблица',
  'Style & data': 'Стили и данные', 'Themes & unstyled mode': 'Темы и режим без стилей', 'Data & requests': 'Данные и запросы', 'Selective imports & bundle size': 'Выборочные импорты и размер',
  'Build your table': 'Возможности таблицы', 'Table basics': 'Основы работы', 'Declarative columns': 'Декларативные колонки', 'Layout & grouped headers': 'Макет и группы заголовков', 'Fixed columns': 'Закреплённые колонки', 'Cell spans': 'Объединение ячеек', 'Optional drag-and-drop': 'Перетаскивание',
  'Extend & migrate': 'Расширение и миграция', 'Mixins & composables': 'Миксины и composables', 'TypeScript recipes': 'Рецепты TypeScript', Migration: 'Миграция',
  'Explore & contribute': 'Примеры и участие', 'Live playground': 'Интерактивные примеры', 'Demo guide': 'Руководство по демо', 'GitHub Pages site': 'Сайт на GitHub Pages', 'Design system': 'Дизайн-система', Contributing: 'Участие в разработке', Changelog: 'История изменений',
};
const theme = configuration.themeConfig!;
const localLink = (link?: string) => link?.startsWith('/') && !link.startsWith('/examples/') ? `/ru${link}` : link;
configuration.locales = {
  root: { label: 'English', lang: 'en-US' },
  ru: {
    label: 'Русский', lang: 'ru-RU', description: 'Единый API таблиц для Vue 2.6, Vue 2.7 и Vue 3.',
    themeConfig: {
      langMenuLabel: 'Выбрать язык', darkModeSwitchLabel: 'Цветовая тема', darkModeSwitchTitle: 'Включить тёмную тему', lightModeSwitchTitle: 'Включить светлую тему',
      sidebarMenuLabel: 'Разделы', returnToTopLabel: 'Наверх', docFooter: { prev: 'Назад', next: 'Далее' }, outline: { label: 'На этой странице' },
      nav: (theme.nav || []).map(item => 'link' in item ? { ...item, text: item.link === '/changelog' ? 'Изменения' : labels[item.text] || item.text, link: localLink(item.link)! } : item),
      sidebar: (Array.isArray(theme.sidebar) ? theme.sidebar : []).map(group => ({ ...group, text: labels[group.text!] || group.text, items: group.items?.map(item => ({ ...item, text: labels[item.text!] || item.text, link: localLink(item.link) })) })),
      footer: { message: 'Лицензия MIT · Vue 2.6, Vue 2.7 и Vue 3', copyright: `Vuetable Next · Документация v${version}` },
    },
  },
};

export default configuration;
