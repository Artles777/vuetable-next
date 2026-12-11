import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, test } from 'node:test';
import { runtimes } from '../.vitepress/theme/demos.mjs';

const tooling = createRequire(new URL('../../package.json', import.meta.url));
const { JSDOM } = tooling('jsdom');
const { parse, compileScript, compileStyle } = tooling('@vue/compiler-sfc');
const { transformSync } = tooling('esbuild');
const dom = new JSDOM('<div id="app"></div>', { url: 'https://example.test/docs/' });
const globals = ['window', 'document', 'Element', 'HTMLElement', 'SVGElement', 'Node'];
const savedGlobals = globals.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
for (const name of globals) Object.defineProperty(globalThis, name, { configurable: true, value: dom.window[name] });
const Vue = tooling('vue');
const filename = new URL('../.vitepress/theme/HeroPreview.vue', import.meta.url);
const { descriptor, errors } = parse(readFileSync(filename, 'utf8'), { filename: filename.pathname });
assert.deepEqual(errors, []);
const script = compileScript(descriptor, { id: 'hero-preview-test', inlineTemplate: true });
const compiled = transformSync(script.content, { loader: 'ts', format: 'cjs' }).code;

function readyDocument (frame) {
  if (!frame.contentDocument.documentElement) frame.contentDocument.write('<!doctype html><html><body></body></html>');
  frame.contentDocument.documentElement.dataset.heroTheme = 'light';
  frame.contentDocument.documentElement.innerHTML = '<head></head><body><p id="status">PASS: mounted package root without runtime errors</p><table></table></body>';
}

function mountHero () {
  const isDark = Vue.ref(false);
  const site = Vue.ref({ base: '/docs/' });
  const lang = Vue.ref('en-US');
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(name => {
    if (name === 'vitepress') return { useData: () => ({ isDark, site, lang }) };
    if (name === './demos.mjs') return { runtimes };
    return tooling(name);
  }, module, module.exports);
  const app = Vue.createApp(module.exports.default);
  app.mount('#app');
  const frames = () => [...document.querySelectorAll('iframe')];
  for (const frame of frames()) readyDocument(frame);
  const choose = async index => {
    document.querySelectorAll('.runtime-button')[index].click();
    await Vue.nextTick();
  };
  const load = async frame => {
    frame.dispatchEvent(new dom.window.Event('load'));
    await Vue.nextTick();
  };
  return { app, isDark, site, lang, frames, choose, load, component: module.exports.default };
}

after(() => {
  dom.window.close();
  for (const [name, descriptor] of savedGlobals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
});

test('hero reuses the documentation glass controls without a sliding pill or local button overrides', async () => {
  const hero = mountHero();
  try {
    const group = document.querySelector('.runtime-switch');
    assert.ok(group.classList.contains('example-runtimes'));
    assert.equal(group.getAttribute('role'), 'group');
    assert.equal(group.getAttribute('aria-label'), 'Vue version for the example');
    assert.equal(document.querySelector('.runtime-pill'), null);
    const buttons = [...group.querySelectorAll('button')];
    assert.equal(buttons.length, runtimes.length);
    for (const [index, button] of buttons.entries()) {
      assert.ok(button.classList.contains('example-runtime'));
      assert.equal(button.type, 'button');
      assert.equal(button.textContent.trim(), runtimes[index].label);
      await hero.choose(index);
      assert.deepEqual(buttons.map(item => item.getAttribute('aria-pressed')), buttons.map((_, selected) => String(selected === index)));
    }
    const css = descriptor.styles[0].content;
    assert.doesNotMatch(css, /\.runtime-(?:pill|button)/);
    assert.match(css, /\.runtime-switch\s*\{ margin-bottom: 8px; \}/);
    const shared = readFileSync(new URL('../.vitepress/theme/style.css', import.meta.url), 'utf8');
    assert.match(shared, /\.example-runtimes\s*\{[^}]*display: flex;[^}]*flex-wrap: wrap;[^}]*border: 0;[^}]*background: transparent;[^}]*box-shadow: none;/);
    assert.deepEqual(compileStyle({ source: shared, id: 'shared-runtime-test' }).errors, []);
  } finally { hero.app.unmount(); }
});

test('Russian hero labels update without remounting runtime frames or translating code identifiers', async () => {
  const hero = mountHero();
  try {
    const original = hero.frames();
    hero.lang.value = 'ru-RU';
    await Vue.nextTick();
    assert.deepEqual(hero.frames(), original);
    assert.match(document.querySelector('.table-label').textContent, /Кампании/);
    assert.match(document.querySelector('.full-page-link').textContent, /Открыть полный пример/);
    assert.match(document.querySelector('pre').textContent, /createApp\(App\)/);
    assert.match(document.querySelector('.preview-status').textContent, /Загружаем таблицу…/);
    assert.equal(document.querySelector('.frame-viewport').getAttribute('aria-busy'), 'true');
    await hero.load(original[2]);
    assert.equal(document.querySelector('.preview-status'), null);
    assert.equal(document.querySelector('.status-dot'), null);
    assert.equal(document.querySelector('.frame-viewport').getAttribute('aria-busy'), 'false');
  } finally { hero.app.unmount(); }
});

test('all runtimes eagerly mount once; switching preserves frame nodes, state and load status', async () => {
  const hero = mountHero();
  try {
    const original = hero.frames();
    assert.equal(original.length, 3);
    for (const [index, frame] of original.entries()) {
      assert.equal(frame.getAttribute('loading'), 'eager');
      assert.equal(frame.getAttribute('src'), `/docs/examples/${runtimes[index].id}/?embed=hero&theme=light`);
      const input = frame.contentDocument.createElement('input');
      input.type = 'checkbox';
      input.checked = true;
      frame.contentDocument.body.append(input);
      await hero.load(frame);
    }
    for (const index of [0, 1, 2, 0, 2]) {
      await hero.choose(index);
      assert.deepEqual(hero.frames(), original);
      assert.equal(document.querySelector('.frame-viewport').getAttribute('aria-busy'), 'false');
      assert.equal(document.querySelector('.preview-status'), null);
      assert.equal(original[index].contentDocument.querySelector('input').checked, true);
      for (const [frameIndex, frame] of original.entries()) {
        assert.equal(frame.style.display === 'none', frameIndex !== index);
        assert.equal(frame.getAttribute('aria-hidden'), String(frameIndex !== index));
        assert.equal(frame.hasAttribute('inert'), frameIndex !== index);
        assert.equal(frame.getAttribute('tabindex'), frameIndex === index ? '0' : '-1');
      }
      assert.equal(document.querySelectorAll('[aria-pressed="true"]').length, 1);
    }
    assert.equal(document.querySelector('iframe').closest('.frame-viewport').querySelectorAll('iframe').length, 3);
    assert.doesNotMatch(readFileSync(filename, 'utf8'), /<Transition\b|preview-enter/);
  } finally { hero.app.unmount(); }
});

test('only the selected runtime load affects its status; detached nodes cannot mark it loaded', async () => {
  const hero = mountHero();
  try {
    const original = hero.frames();
    assert.equal(original.length, 3);
    await hero.choose(0);
    await hero.load(original[2]);
    assert.equal(document.querySelector('.frame-viewport').getAttribute('aria-busy'), 'true');
    await hero.load(original[0]);
    assert.equal(document.querySelector('.frame-viewport').getAttribute('aria-busy'), 'false');
    hero.site.value = { base: '/new-base/' };
    await Vue.nextTick();
    assert.equal(document.querySelector('.frame-viewport').getAttribute('aria-busy'), 'true');
    await hero.load(original[0]);
    assert.equal(document.querySelector('.frame-viewport').getAttribute('aria-busy'), 'true');
    readyDocument(hero.frames()[0]);
    await hero.load(hero.frames()[0]);
    assert.equal(document.querySelector('.frame-viewport').getAttribute('aria-busy'), 'false');
  } finally { hero.app.unmount(); }
});

test('HERO-R04: runtime failure or missing readiness shows an error; ready frames show no announcement', async () => {
  const hero = mountHero();
  try {
    const frame = hero.frames()[2];
    const sources = hero.frames().map(item => item.src);
    for (const markup of [
      '<p id="status">FAIL: runtime crashed</p><table></table>',
      '<p id="status">FAIL: mount failed</p>',
      '<p id="status">PASS: mounted package root without runtime errors</p>',
      '<table></table>',
      '<p id="status">Loading…</p><table></table>',
      '<p id="status">PASS: something else</p><table></table>',
    ]) {
      readyDocument(frame);
      await hero.load(frame);
      assert.equal(document.querySelector('.preview-status'), null);
      frame.contentDocument.body.innerHTML = markup;
      await hero.load(frame);
      assert.doesNotMatch(document.querySelector('.preview-status').textContent, /preview loaded|Loading/);
      assert.match(document.querySelector('.preview-status').textContent, /Could not load the table/);
      assert.equal(document.querySelector('.status-dot').classList.contains('is-loaded'), false);
      assert.equal(document.querySelector('.frame-viewport').getAttribute('aria-busy'), 'false');
      await hero.choose(0);
      await hero.choose(2);
      assert.doesNotMatch(document.querySelector('.preview-status').textContent, /preview loaded|Loading/);
      assert.equal(hero.frames()[2], frame);
      assert.deepEqual(hero.frames().map(item => item.src), sources);
    }
    readyDocument(frame);
    await hero.load(frame);
    assert.equal(document.querySelector('.preview-status'), null);
    assert.equal(document.querySelector('.status-dot'), null);
    assert.equal(document.querySelector('.frame-viewport').getAttribute('aria-busy'), 'false');
  } finally { hero.app.unmount(); }
});

test('HERO-R04: inaccessible iframe documents report unavailable without throwing', async () => {
  const hero = mountHero();
  try {
    const frame = hero.frames()[2];
    for (const get of [
      () => null,
      () => { throw new dom.window.DOMException('Blocked', 'SecurityError'); },
    ]) {
      Object.defineProperty(frame, 'contentDocument', { configurable: true, get });
      await hero.load(frame);
      assert.match(document.querySelector('.preview-status').textContent, /Could not load the table/);
      assert.equal(document.querySelector('.status-dot').classList.contains('is-loaded'), false);
      assert.equal(document.querySelector('.frame-viewport').getAttribute('aria-busy'), 'false');
    }
  } finally { hero.app.unmount(); }
});

test('theme changes update the existing embed document without navigating or clearing state', async () => {
  const hero = mountHero();
  try {
    const original = hero.frames();
    assert.equal(original.length, 3);
    const sources = original.map(frame => frame.src);
    for (const frame of original) {
      frame.contentDocument.documentElement.dataset.heroTheme = 'light';
      frame.contentDocument.body.dataset.selection = 'preserved';
      await hero.load(frame);
    }
    for (const dark of [true, false]) {
      hero.isDark.value = dark;
      await Vue.nextTick();
      assert.deepEqual(hero.frames(), original);
      assert.deepEqual(original.map(frame => frame.src), sources);
      for (const frame of original) {
        assert.equal(frame.contentDocument.documentElement.dataset.heroTheme, dark ? 'dark' : 'light');
        assert.equal(frame.contentDocument.body.dataset.selection, 'preserved');
      }
      assert.equal(document.querySelector('.frame-viewport').getAttribute('aria-busy'), 'false');
    }
    hero.isDark.value = true;
    await Vue.nextTick();
    original[0].contentDocument.documentElement.dataset.heroTheme = 'light';
    await hero.load(original[0]);
    assert.equal(original[0].contentDocument.documentElement.dataset.heroTheme, 'dark');
    Object.defineProperty(original[1], 'contentDocument', { configurable: true, get () { throw new dom.window.DOMException('Blocked', 'SecurityError'); } });
    hero.isDark.value = false;
    await Vue.nextTick();
    assert.deepEqual(original.map(frame => frame.src), sources);
  } finally { hero.app.unmount(); }
});

test('scenario captions, connection snippets and full-page link follow selection; scoped CSS and SSR compile', async () => {
  const hero = mountHero();
  try {
    for (const [index, scenario] of ['Orders', 'Teams', 'Campaigns'].entries()) {
      await hero.choose(index);
      assert.ok(document.querySelector('.table-label').textContent.includes(scenario));
      const code = document.querySelector('pre').textContent;
      assert.ok(code.includes('from "vuetable-next"'));
      assert.equal(code.includes('@vue/composition-api'), index === 0);
      assert.equal(code.includes('createApp'), index === 2);
      assert.equal(document.querySelector('.full-page-link').getAttribute('href'), `/docs/demos/basic?runtime=${runtimes[index].id}`);
      assert.equal(document.querySelector('.full-page-link').getAttribute('target'), '_self');
      assert.ok(hero.frames()[index].title.includes(scenario));
    }
    assert.equal(descriptor.styles.length, 1);
    assert.equal(descriptor.styles[0].scoped, true);
    assert.deepEqual(compileStyle({ source: descriptor.styles[0].content, id: 'hero-preview-test', scoped: true }).errors, []);
    const { renderToString } = tooling('@vue/server-renderer');
    const html = await renderToString(Vue.createSSRApp(hero.component));
    assert.equal((html.match(/<iframe\b/g) || []).length, 3);
  } finally { hero.app.unmount(); }
});
