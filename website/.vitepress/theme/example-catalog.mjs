import { runtimes } from './demos.mjs';

export const catalog = [
  { slug: 'basic', title: { en: 'Your first table', ru: 'Первая таблица' }, directory: '' },
  { slug: 'sorting', title: { en: 'Sorting', ru: 'Сортировка' }, directory: '' },
  { slug: 'selection', title: { en: 'Row selection', ru: 'Выбор строк' }, directory: '' },
  { slug: 'pagination', title: { en: 'Pagination', ru: 'Пагинация' }, directory: '' },
  { slug: 'columns', title: { en: 'Declarative columns', ru: 'Декларативные колонки' }, directory: '' },
  { slug: 'groups', title: { en: 'Grouped headers', ru: 'Группы заголовков' }, directory: '' },
  { slug: 'fixed-columns', title: { en: 'Fixed columns', ru: 'Закреплённые колонки' }, directory: '' },
  { slug: 'merged-cells', title: { en: 'Merged cells', ru: 'Объединение ячеек' }, directory: '' },
  { slug: 'details', title: { en: 'Detail rows', ru: 'Строки деталей' }, directory: '' },
  { slug: 'themes', title: { en: 'Themes', ru: 'Темы' }, directory: 'themes/' },
  { slug: 'drag-and-drop', title: { en: 'Drag-and-drop', ru: 'Перетаскивание' }, directory: 'dnd/' },
  { slug: 'factory', title: { en: 'Vue 3 factory', ru: 'Фабрика Vue 3' }, directory: 'factory/', vue3Only: true },
  { slug: 'filtering', title: { en: 'Column filters', ru: 'Фильтры колонок' }, directory: '' },
];

const featureSources = {
  basic: ['test/consumers/docs-browser.cjs', 'demo/showcase.html', 'test/consumers/browser.cjs', 'test/consumers/spans-browser.cjs'],
  sorting: ['test/consumers/docs-browser.cjs', 'demo/showcase.html', 'test/consumers/browser.cjs', 'test/consumers/spans-browser.cjs'],
  selection: ['test/consumers/docs-browser.cjs', 'demo/showcase.html', 'test/consumers/browser.cjs', 'test/consumers/spans-browser.cjs'],
  pagination: ['test/consumers/docs-browser.cjs', 'demo/showcase.html', 'test/consumers/browser.cjs', 'test/consumers/spans-browser.cjs'],
  columns: ['test/consumers/browser.cjs', 'demo/showcase.html', 'test/consumers/docs-browser.cjs', 'test/consumers/spans-browser.cjs'],
  groups: ['test/consumers/browser.cjs', 'demo/showcase.html', 'test/consumers/docs-browser.cjs', 'test/consumers/spans-browser.cjs'],
  'fixed-columns': ['test/consumers/browser.cjs', 'demo/showcase.html', 'test/consumers/docs-browser.cjs', 'test/consumers/spans-browser.cjs'],
  'merged-cells': ['test/consumers/spans-browser.cjs', 'demo/showcase.html', 'test/consumers/browser.cjs', 'test/consumers/docs-browser.cjs'],
  details: ['test/consumers/details-browser.cjs', 'demo/showcase.html', 'test/consumers/browser.cjs', 'test/consumers/docs-browser.cjs'],
  themes: ['test/consumers/themes.cjs', 'demo/themes.html', 'demo/tailwind-utilities.css'],
  'drag-and-drop': ['test/consumers/dnd-browser.cjs', 'demo/dnd.html'],
  factory: ['test/consumers/factory-showcase.cjs', 'demo/factory.html'],
  filtering: ['test/consumers/filters-browser.cjs', 'test/consumers/filters-state.cjs', 'demo/showcase.html'],
};

for (const example of catalog) {
  example.sources = [...featureSources[example.slug], 'scripts/verify-consumers.mjs'];
}

export const exampleSourceFiles = Object.freeze([...new Set(catalog.flatMap(example => example.sources))]);

function findExample (slug) {
  const example = catalog.find(item => item.slug === slug);
  if (!example) throw new RangeError(`Unknown example: ${slug}`);
  return example;
}

export function exampleSourceLinks (base, slug) {
  return findExample(slug).sources.map(file => ({
    path: file,
    local: `${base}example-sources/${file}.txt`,
    github: `https://github.com/Artles777/vuetable-next/blob/main/${file}`,
  }));
}

export function exampleRoute (slug, language = 'en') {
  return `${language === 'ru' ? '/ru' : ''}/demos/${findExample(slug).slug}`;
}

export function exampleRuntimes (slug) {
  return runtimes.filter(runtime => !findExample(slug).vue3Only || runtime.id === 'vue-3');
}

export function exampleCode (runtime, slug) {
  if (!exampleRuntimes(slug).some(item => item.id === runtime)) {
    throw new RangeError(`${runtime} is not available for ${slug}`);
  }
  const directory = runtime === 'vue-3' ? 'vue3' : 'vue2';
  return `https://github.com/Artles777/vuetable-next/blob/main/scripts/stackblitz/examples/${directory}/${slug}/App.vue`;
}

export function exampleSandbox (base, runtime, slug, { sortReset = false, theme = 'light', language = 'en' } = {}) {
  if (!exampleRuntimes(slug).some(item => item.id === runtime)) {
    throw new RangeError(`${runtime} is not available for ${slug}`);
  }
  const query = new URLSearchParams({ theme: theme === 'dark' ? 'dark' : 'light', lang: language === 'ru' ? 'ru' : 'en' });
  if (slug === 'sorting' && sortReset) query.set('sort-reset', '1');
  return `${base}sandboxes/${runtime}/${slug}/?${query}`;
}

export function exampleSource (base, runtime, slug, theme = 'light', language = 'en') {
  const example = findExample(slug);
  if (!exampleRuntimes(slug).some(item => item.id === runtime)) {
    throw new RangeError(`${runtime} is not available for ${slug}`);
  }
  const query = new URLSearchParams({ embed: 'docs', example: slug, theme: theme === 'dark' ? 'dark' : 'light', lang: language === 'ru' ? 'ru' : 'en' });
  return `${base}examples/${runtime}/${example.directory}?${query}`;
}

export function previewMessage (event, expected) {
  if (!expected.source || event.origin !== expected.origin || event.source !== expected.source) return null;
  const data = event.data;
  if (!data || data.type !== 'vuetable-docs-size' || data.example !== expected.example) return null;
  if (!Number.isInteger(data.height) || data.height < 180 || data.height > 4000) return null;
  if (typeof data.ready !== 'boolean' || typeof data.error !== 'boolean') return null;
  return { height: data.height, ready: data.ready, error: data.error };
}
