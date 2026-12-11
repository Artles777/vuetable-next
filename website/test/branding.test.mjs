import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { githubSlug, validateBase } from '../scripts/prepare.mjs';

const tooling = createRequire(new URL('../../package.json', import.meta.url));
const { JSDOM } = tooling('jsdom');
const { transformSync } = tooling('esbuild');
const configUrl = new URL('../.vitepress/config.mts', import.meta.url);

test('compact hero embeds the unchanged canonical vector logo without external content', () => {
  const hero = new JSDOM(readFileSync(new URL('../../docs/images/hero.svg', import.meta.url), 'utf8'), { contentType: 'image/svg+xml' }).window.document;
  const mark = new JSDOM(readFileSync(new URL('../assets/vuetable-mark.svg', import.meta.url), 'utf8'), { contentType: 'image/svg+xml' }).window.document;
  assert.equal(hero.documentElement.getAttribute('viewBox'), '0 0 1200 350');
  const embedded = hero.querySelector('svg svg');
  assert.equal(embedded.getAttribute('viewBox'), mark.documentElement.getAttribute('viewBox'));
  assert.equal(embedded.getAttribute('fill'), mark.documentElement.getAttribute('fill'));
  assert.deepEqual([...embedded.children].map(node => node.outerHTML.replace(/\s+</g, '<')), [...mark.documentElement.children].map(node => node.outerHTML.replace(/\s+</g, '<')));
  assert.equal(hero.querySelector('image, script, foreignObject, [href], [style]'), null);
  const runtimeButtons = hero.querySelector('#runtime-buttons');
  assert.equal(runtimeButtons.getAttribute('fill'), 'url(#runtime-glass)');
  assert.equal(runtimeButtons.getAttribute('stroke'), 'url(#edge)');
  assert.deepEqual([...runtimeButtons.children].map(node => node.getAttribute('rx')), ['7', '7', '7']);
  for (const id of hero.documentElement.getAttribute('aria-labelledby').split(' ')) assert.ok(hero.getElementById(id)?.textContent);
  const ids = [...hero.querySelectorAll('[id]')].map(node => node.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const element of hero.querySelectorAll('*')) {
    for (const attribute of element.attributes) {
      for (const reference of attribute.value.matchAll(/url\(#([^)]*)\)/g)) assert.ok(hero.getElementById(reference[1]));
    }
  }
  assert.match(hero.querySelector('desc').textContent, /Vue 2\.6, Vue 2\.7 and Vue 3/);
  assert.doesNotMatch(hero.documentElement.textContent, /vuetable-2|v\d+\.\d+\.\d+/);
});

for (const base of ['/', '/vuetable-next/', '/preview/docs/']) {
  test(`favicon shares the canonical logo at base ${base} for both locales`, () => {
    const compiled = transformSync(readFileSync(configUrl, 'utf8'), {
      loader: 'ts', format: 'cjs', define: { 'import.meta.url': JSON.stringify(configUrl.href) },
    }).code;
    const module = { exports: {} };
    new Function('require', 'module', 'exports', 'process', compiled)(name => {
      if (name === 'vitepress') return { defineConfig: config => config };
      if (name === '../scripts/prepare.mjs') return { githubSlug, validateBase };
      return tooling(name);
    }, module, module.exports, { env: { DOCS_BASE_PATH: base } });
    const config = module.exports.default;
    assert.deepEqual(Object.keys(config.locales), ['root', 'ru']);
    assert.deepEqual(config.head, [['link', { rel: 'icon', type: 'image/svg+xml', href: `${base}images/vuetable-mark.svg` }]]);
    for (const locale of Object.values(config.locales)) assert.equal(locale.head, undefined);
    assert.equal(config.themeConfig.logo.src, '/images/vuetable-mark.svg');
  });
}
