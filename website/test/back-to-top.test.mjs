import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, test } from 'node:test';

const tooling = createRequire(new URL('../../package.json', import.meta.url));
const { JSDOM } = tooling('jsdom');
const { parse, compileScript, compileStyle } = tooling('@vue/compiler-sfc');
const { transformSync } = tooling('esbuild');
const dom = new JSDOM('<a class="VPSkipLink" href="#VPContent">Skip</a><main id="VPContent"></main><div id="app"></div>');
const globalNames = ['window', 'document', 'Element', 'HTMLElement', 'SVGElement', 'Node', 'ResizeObserver', 'MutationObserver'];
const savedGlobals = globalNames.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
for (const name of globalNames) Object.defineProperty(globalThis, name, { configurable: true, writable: true, value: dom.window[name] });
const Vue = tooling('vue');
const filename = new URL('../.vitepress/theme/BackToTop.vue', import.meta.url);
const { descriptor, errors } = parse(readFileSync(filename, 'utf8'), { filename: filename.pathname });
assert.deepEqual(errors, []);
const script = compileScript(descriptor, { id: 'back-to-top-test', inlineTemplate: true });
const compiled = transformSync(script.content, { loader: 'ts', format: 'cjs' }).code;

function loadComponent (lang, route, onContentUpdated) {
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(name => {
    if (name === 'vitepress') return { useData: () => ({ lang }), useRoute: () => route, onContentUpdated };
    return tooling(name);
  }, module, module.exports);
  return module.exports.default;
}

function mountButton ({ height = 3000, viewport = 1000, offset = 0, reduced = false } = {}) {
  document.body.style.overflow = '';
  document.documentElement.style.overflow = '';
  let pageHeight = height;
  let viewportHeight = viewport;
  let scrollOffset = offset;
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, get: () => pageHeight });
  Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => viewportHeight });
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollOffset });
  const frames = new Map();
  let frameId = 0;
  window.requestAnimationFrame = callback => { frames.set(++frameId, callback); return frameId; };
  window.cancelAnimationFrame = id => frames.delete(id);
  window.matchMedia = query => { assert.equal(query, '(prefers-reduced-motion: reduce)'); return { matches: reduced }; };
  const scrollCalls = [];
  window.scrollTo = options => { scrollCalls.push(options); };
  const observers = [];
  globalThis.ResizeObserver = class {
    targets = [];
    disconnected = false;
    constructor (callback) { this.callback = callback; observers.push(this); }
    observe (target) { this.targets.push(target); }
    disconnect () { this.disconnected = true; }
  };
  const lang = Vue.ref('en-US');
  const route = Vue.reactive({ path: '/guide' });
  let contentUpdated;
  const app = Vue.createApp(loadComponent(lang, route, callback => { contentUpdated = callback; }));
  app.mount('#app');
  const flush = async () => {
    await Vue.nextTick();
    await Promise.resolve();
    const queued = [...frames.values()];
    frames.clear();
    queued.forEach(callback => callback());
    await Vue.nextTick();
  };
  const scroll = async value => {
    scrollOffset = value;
    window.dispatchEvent(new window.Event('scroll'));
    await flush();
  };
  return {
    app, lang, route, frames, observers, scrollCalls, flush, scroll,
    contentUpdated: () => contentUpdated(),
    resize: value => { viewportHeight = value; window.dispatchEvent(new window.Event('resize')); },
    contentHeight: (value, notify = true) => {
      pageHeight = value;
      if (notify) observers.forEach(observer => observer.callback([]));
    },
    button: () => document.querySelector('.site-back-to-top')
  };
}

after(() => {
  dom.window.close();
  for (const [name, descriptor] of savedGlobals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
});

test('uses page scroll: requires 60% of scrollable distance AND one viewport scrolled', async () => {
  const fixture = mountButton({ height: 5000 });
  try {
    await fixture.flush();
    assert.equal(fixture.button(), null);
    await fixture.scroll(2399);
    assert.equal(fixture.button(), null);
    await fixture.scroll(2400);
    assert.ok(fixture.button());
    fixture.contentHeight(2500);
    await fixture.scroll(999);
    assert.equal(fixture.button(), null);
    await fixture.scroll(1000);
    assert.ok(fixture.button());
  } finally { fixture.app.unmount(); }
});

test('short and non-scrollable pages never show a button', async () => {
  for (const height of [800, 1000, 1800]) {
    const fixture = mountButton({ height, offset: Math.max(0, height - 1000) });
    try { await fixture.flush(); assert.equal(fixture.button(), null); }
    finally { fixture.app.unmount(); }
  }
});

test('recalculates on resize, content height updates, VitePress content and route changes', async () => {
  const fixture = mountButton({ offset: 1200 });
  try {
    await fixture.flush();
    assert.ok(fixture.button());
    fixture.resize(1300);
    await fixture.flush();
    assert.equal(fixture.button(), null);
    fixture.resize(1000);
    await fixture.flush();
    assert.ok(fixture.button());
    fixture.contentHeight(5000);
    await fixture.flush();
    assert.equal(fixture.button(), null);
    fixture.contentHeight(3000);
    await fixture.flush();
    assert.ok(fixture.button());
    fixture.contentHeight(5000, false);
    fixture.route.path = '/other';
    await fixture.flush();
    assert.equal(fixture.button(), null);
    fixture.contentHeight(3000, false);
    fixture.contentUpdated();
    await fixture.flush();
    assert.ok(fixture.button());
    assert.ok(fixture.observers[0].targets.includes(document.body));
    assert.ok(fixture.observers[0].targets.includes(document.documentElement));
  } finally { fixture.app.unmount(); }
});

test('body/root scroll locks hide the button without needing another scroll event', async () => {
  const fixture = mountButton({ offset: 1200 });
  try {
    await fixture.flush();
    assert.ok(fixture.button());
    for (const element of [document.body, document.documentElement]) {
      element.style.overflow = 'hidden';
      await fixture.flush();
      assert.equal(fixture.button(), null);
      element.style.overflow = '';
      await fixture.flush();
      assert.ok(fixture.button());
    }
  } finally { fixture.app.unmount(); }
});

test('localized accessible SVG button returns native page scroll to top and retains sensible focus', async () => {
  const fixture = mountButton({ offset: 1200 });
  try {
    await fixture.flush();
    assert.equal(fixture.button().getAttribute('aria-label'), 'Back to top');
    assert.equal(fixture.button().type, 'button');
    assert.equal(fixture.button().querySelector('svg').getAttribute('aria-hidden'), 'true');
    fixture.lang.value = 'ru-RU';
    await Vue.nextTick();
    assert.equal(fixture.button().getAttribute('aria-label'), 'Наверх');
    fixture.button().focus();
    fixture.button().click();
    assert.deepEqual(fixture.scrollCalls, [{ top: 0, behavior: 'smooth' }]);
    assert.equal(document.activeElement, document.querySelector('.VPSkipLink'));
    await fixture.scroll(0);
    assert.equal(fixture.button(), null);
    assert.equal(document.activeElement, document.querySelector('.VPSkipLink'));
  } finally { fixture.app.unmount(); }
});

test('reduced motion uses immediate scrolling', async () => {
  const fixture = mountButton({ offset: 1200, reduced: true });
  try {
    await fixture.flush();
    fixture.button().click();
    assert.deepEqual(fixture.scrollCalls, [{ top: 0, behavior: 'instant' }]);
  } finally { fixture.app.unmount(); }
});

test('coalesces scroll frames and cleans up listeners, observers and queued work', async () => {
  const fixture = mountButton();
  await fixture.flush();
  for (let index = 0; index < 20; index++) window.dispatchEvent(new window.Event('scroll'));
  assert.equal(fixture.frames.size, 1);
  fixture.app.unmount();
  assert.equal(fixture.frames.size, 0);
  assert.ok(fixture.observers.every(observer => observer.disconnected));
  window.dispatchEvent(new window.Event('scroll'));
  window.dispatchEvent(new window.Event('resize'));
  document.body.style.overflow = 'hidden';
  fixture.contentUpdated();
  await fixture.flush();
  assert.equal(fixture.frames.size, 0);
});

test('styles are scoped, safely layered, have a focus indicator and no lift animation; layout integrates once', () => {
  assert.ok(descriptor.styles.every(style => style.scoped));
  const css = descriptor.styles.map(style => style.content).join('\n');
  assert.deepEqual(compileStyle({ source: css, filename: filename.pathname, id: 'back-to-top-test', scoped: true }).errors, []);
  assert.match(css, /:focus-visible/);
  assert.match(css, /safe-area-inset-bottom/);
  assert.match(css, /safe-area-inset-right/);
  assert.match(css, /z-index: 19/);
  assert.doesNotMatch(css, /transform|animation|scroll-behavior/);
  const layout = readFileSync(new URL('../.vitepress/theme/SiteLayout.vue', import.meta.url), 'utf8');
  assert.equal((layout.match(/<BackToTop[\s>]/g) || []).length, 1);
});

test('SSR renders no floating control and does not access browser globals', async () => {
  const component = loadComponent(Vue.ref('en-US'), Vue.reactive({ path: '/guide' }), () => {});
  const { renderToString } = tooling('vue/server-renderer');
  const browserGlobals = ['window', 'document', 'ResizeObserver', 'MutationObserver'];
  const currentGlobals = browserGlobals.map(name => [name, globalThis[name]]);
  try {
    for (const name of browserGlobals) globalThis[name] = undefined;
    assert.match(await renderToString(Vue.createSSRApp(component)), /^<!--(?:v-if)?-->$/);
  } finally {
    for (const [name, value] of currentGlobals) globalThis[name] = value;
  }
});
