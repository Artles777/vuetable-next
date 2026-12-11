import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { sourceRoutes, withSourceAnchors, rewriteMarkdown } from '../scripts/prepare.mjs';

test('translated headings retain source anchors and code remains byte-identical', () => {
  const original = '# Guide\n\n## Setup\n\n```js\nconst title = "# Code";\n```\n\n## Setup\n';
  const translated = '# Руководство\n\n## Установка\n\n```js\nconst title = "# Code";\n```\n\n## Настройка\n';
  const result = withSourceAnchors(translated, original, 'docs/start.md');
  assert.match(result, /# Руководство \{#guide\}/);
  assert.match(result, /## Установка \{#setup\}/);
  assert.match(result, /## Настройка \{#setup-1\}/);
  assert.match(result, /const title = "# Code";/);
  assert.throws(() => withSourceAnchors(translated.replace('const title', 'let title'), original, 'docs/start.md'), /code examples differ/);
  assert.throws(() => withSourceAnchors(translated.replace('## Настройка', '### Настройка'), original, 'docs/start.md'), /heading structure differs/);
});

test('Russian internal links stay local, preserve anchors and leave code imports alone', () => {
  const routes = new Map([['README.md', '/ru/overview'], ['docs/start.md', '/ru/guide/start']]);
  const result = rewriteMarkdown('[Начало](start.md#install) [Обзор](../README.md)\n\n```js\nimport Vuetable from "vuetable-next";\n```', 'docs/README.md', routes);
  assert.match(result, /\(\/ru\/guide\/start#install\)/);
  assert.match(result, /\(\/ru\/overview\)/);
  assert.match(result, /from "vuetable-next"/);
});

test('every documentation source has a full Russian counterpart with unchanged code and structure', async () => {
  const root = new URL('../../', import.meta.url);
  const docs = (await readdir(new URL('docs/', root))).filter(name => name.endsWith('.md')).map(name => `docs/${name}`);
  for (const [source] of sourceRoutes(docs)) {
    const original = await readFile(new URL(source, root), 'utf8');
    const translation = await readFile(new URL(`website/translations/ru/${source}`, root), 'utf8');
    assert.match(translation, /[А-Яа-яЁё]/u, `${source} needs translated prose`);
    assert.ok(withSourceAnchors(translation, original, source));
  }
});

test('header exposes language, theme and GitHub separately without a pause control', async () => {
  const layout = await readFile(new URL('../.vitepress/theme/SiteLayout.vue', import.meta.url), 'utf8');
  const config = await readFile(new URL('../.vitepress/config.mts', import.meta.url), 'utf8');
  const css = await readFile(new URL('../.vitepress/theme/style.css', import.meta.url), 'utf8');
  assert.doesNotMatch(layout, /motionPaused|Pause motion|Resume motion/);
  assert.match(config, /root: \{ label: 'English', lang: 'en-US' \}/);
  assert.match(config, /label: 'Русский', lang: 'ru-RU'/);
  assert.match(config, /icon: 'github'/);
  assert.match(config, /text: 'Changelog', link: '\/changelog'/);
  assert.match(config, /item\.link === '\/changelog' \? 'Изменения'/);
  assert.doesNotMatch(config, /text: `Source v/);
  assert.match(css, /--vp-nav-height: 64px/);
  assert.doesNotMatch(css, /\.VPNavBarMenu \{[\s\S]*?position: fixed/);
});
