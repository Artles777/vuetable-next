import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const tooling = createRequire(new URL('../../package.json', import.meta.url));
const { JSDOM } = tooling('jsdom');
const { transformSync } = tooling('esbuild');
const themeFile = name => readFileSync(new URL(`../.vitepress/theme/${name}`, import.meta.url), 'utf8');
const compiled = transformSync(themeFile('scrollbars.ts'), { loader: 'ts', format: 'cjs' }).code;
const module = { exports: {} };
new Function('module', 'exports', compiled)(module, module.exports);
const { createSiteScrollbars } = module.exports;

function fixture (load) {
  const dom = new JSDOM('<div id="app"><div class="site-layout"><aside class="VPSidebar"></aside><div class="vp-doc"><div class="language-js"><button class="copy"></button><span class="lang">js</span><pre class="vp-code" tabindex="0"><code>long code</code></pre></div><table></table><pre></pre></div><div class="demo"><pre class="vp-code"></pre></div></div></div>');
  const listeners = new Set();
  const media = {
    matches: false,
    addEventListener: (event, listener) => listeners.add(listener),
    removeEventListener: (event, listener) => listeners.delete(listener)
  };
  const instances = new Map();
  const created = [];
  let failure;
  const OverlayScrollbars = (initialization, options) => {
    if (!options) return instances.get(initialization);
    const target = initialization.target;
    const instance = {
      updates: 0, destroyed: false,
      update () { this.updates++; },
      destroy () { this.destroyed = true; instances.delete(target); },
      state () { return { destroyed: this.destroyed }; }
    };
    instances.set(target, instance);
    created.push({ initialization, options, instance });
    if (failure === target) throw new Error('partial initialization');
    return instance;
  };
  const controller = createSiteScrollbars(dom.window.document, media, load ?? (async () => ({ OverlayScrollbars })));
  return {
    dom, media, listeners, instances, created, controller,
    failAt: target => { failure = target; },
    force: async active => {
      media.matches = active;
      for (const listener of listeners) listener();
      await controller.reconcile();
    },
    close () { controller.destroy(); dom.window.close(); }
  };
}

test('only body, documented code and sidebar receive wrapper-free axis-specific instances', async () => {
  const state = fixture();
  try {
    await state.controller.reconcile();
    assert.equal(state.created.length, 3);
    for (const { initialization, options } of state.created) {
      assert.equal(initialization.elements.viewport, initialization.target);
      assert.equal(options.scrollbars.theme, 'os-theme-site');
      assert.equal(options.scrollbars.autoHide, 'never');
      assert.deepEqual(options.overflow, initialization.target.matches('pre') ? { x: 'scroll', y: 'hidden' } : { x: 'hidden', y: 'scroll' });
    }
    const document = state.dom.window.document;
    assert.equal(document.querySelector('pre').tabIndex, 0);
    assert.equal(document.querySelector('#app').parentElement, document.body);
    assert.deepEqual([...document.querySelector('.language-js').children].map(node => node.tagName), ['BUTTON', 'SPAN', 'PRE']);
  } finally { state.close(); }
});

test('navigation updates retained instances, deduplicates concurrent reconciliation and removes stale targets', async () => {
  const state = fixture();
  try {
    await Promise.all([state.controller.reconcile(), state.controller.reconcile()]);
    const body = state.instances.get(state.dom.window.document.body);
    const oldPre = state.dom.window.document.querySelector('pre');
    const oldInstance = state.instances.get(oldPre);
    oldPre.remove();
    state.dom.window.document.querySelector('.vp-doc').insertAdjacentHTML('beforeend', '<pre class="vp-code" tabindex="0"><code>new</code></pre>');
    await state.controller.reconcile();
    assert.equal(state.created.length, 4);
    assert.equal(state.instances.size, 3);
    assert.equal(oldInstance.destroyed, true);
    assert.equal(state.instances.get(state.dom.window.document.body), body);
    assert.ok(body.updates > 0);
    state.controller.destroy();
    assert.equal(state.instances.size, 0);
    assert.equal(state.listeners.size, 0);
  } finally { state.close(); }
});

test('forced colors skips loading, destroys custom instances and restores them when disabled', async () => {
  const state = fixture();
  try {
    await state.force(true);
    assert.equal(state.created.length, 0);
    await state.force(false);
    assert.equal(state.instances.size, 3);
    await state.force(true);
    assert.equal(state.instances.size, 0);
    await state.force(false);
    assert.equal(state.instances.size, 3);
  } finally { state.close(); }
});

test('SCROLL-001 body locked before loading keeps only code and sidebar instances', async () => {
  const state = fixture();
  try {
    state.dom.window.document.body.style.overflow = 'hidden';
    await state.controller.reconcile();
    assert.equal(state.instances.size, 2);
    assert.equal(state.instances.has(state.dom.window.document.body), false);
    assert.equal(state.created.length, 2);
  } finally { state.close(); }
});

test('SCROLL-001 body lock destroys only body and unlock recreates it without duplicates', async () => {
  const state = fixture();
  const flush = () => new Promise(resolve => state.dom.window.setTimeout(resolve, 0));
  try {
    await state.controller.reconcile();
    const document = state.dom.window.document;
    const original = new Map(state.instances);
    document.body.style.overflow = 'hidden';
    await flush();
    assert.equal(original.get(document.body).destroyed, true);
    assert.equal(state.instances.has(document.body), false);
    for (const [target, instance] of original) {
      if (target !== document.body) assert.equal(state.instances.get(target), instance);
    }
    await state.controller.reconcile();
    assert.equal(state.created.length, 3);
    document.body.style.removeProperty('overflow');
    await flush();
    assert.equal(state.instances.size, 3);
    assert.notEqual(state.instances.get(document.body), original.get(document.body));
    document.body.style.color = 'red';
    await flush();
    assert.equal(state.created.length, 4);
    document.body.style.overflowY = 'hidden';
    await flush();
    assert.equal(state.instances.size, 2);
    document.body.style.removeProperty('overflow-y');
    await flush();
    assert.equal(state.instances.size, 3);
    assert.equal(state.created.length, 5);
  } finally { state.close(); }
});

test('SCROLL-001 disposed observer cannot recreate instances on body unlock', async () => {
  const state = fixture();
  try {
    await state.controller.reconcile();
    state.dom.window.document.body.style.overflow = 'hidden';
    await new Promise(resolve => state.dom.window.setTimeout(resolve, 0));
    state.controller.destroy();
    state.dom.window.document.body.style.removeProperty('overflow');
    await new Promise(resolve => state.dom.window.setTimeout(resolve, 0));
    assert.equal(state.instances.size, 0);
    assert.equal(state.created.length, 3);
  } finally { state.close(); }
});

test('import rejection leaves native fallback and is not retried on navigation', async () => {
  let calls = 0;
  const state = fixture(async () => { calls++; throw new Error('offline'); });
  try {
    await state.controller.reconcile();
    await state.controller.reconcile();
    assert.equal(calls, 1);
    assert.equal(state.instances.size, 0);
  } finally { state.close(); }
});

test('initialization errors destroy partial and previously successful instances', async () => {
  const state = fixture();
  try {
    state.failAt(state.dom.window.document.querySelector('pre'));
    await state.controller.reconcile();
    assert.ok(state.created.length >= 2);
    assert.equal(state.instances.size, 0);
    assert.ok(state.created.every(({ instance }) => instance.destroyed));
    await state.controller.reconcile();
    assert.equal(state.instances.size, 0);
  } finally { state.close(); }
});

test('late import after unmount or forced colors cannot initialize targets', async () => {
  for (const unmount of [true, false]) {
    let resolve;
    let calls = 0;
    const state = fixture(() => new Promise(ready => { resolve = ready; }));
    const pending = state.controller.reconcile();
    if (unmount) state.controller.destroy();
    else state.media.matches = true;
    resolve({ OverlayScrollbars: () => { calls++; } });
    await pending;
    assert.equal(calls, 0);
    state.close();
  }
});

test('site imports package CSS first and reconciles after mount/content updates without router replacement', () => {
  const index = themeFile('index.ts');
  assert.ok(index.indexOf('overlayscrollbars/styles/overlayscrollbars.css') < index.indexOf('./style.css'));
  const layout = themeFile('SiteLayout.vue');
  assert.match(layout, /onMounted\(/);
  assert.match(layout, /onContentUpdated\(/);
  assert.match(layout, /nextTick\(/);
  assert.match(layout, /onBeforeUnmount\(/);
  assert.doesNotMatch(layout, /router\.|afterEach|beforeEach/);
  assert.match(themeFile('scrollbars.ts'), /import\("overlayscrollbars"\)/);
});

test('rounded glass and focus are scoped, supported and preserve forced-color native focus', () => {
  const postcss = tooling('postcss');
  const styles = postcss.parse(themeFile('style.css'));
  const rules = [];
  styles.walkRules(rule => rules.push(rule));
  assert.ok(rules.some(rule => rule.selector === '.os-theme-site' && rule.nodes.some(node => node.prop === '--os-size' && node.value === '14px')));
  assert.ok(rules.some(rule => rule.selector === ".site-layout .vp-doc div[class*='language-']" && rule.nodes.some(node => node.prop === 'border-radius')));
  assert.ok(rules.filter(rule => rule.selector === ".site-layout .vp-doc div[class*='language-']").every(rule => !rule.nodes.some(node => node.prop === 'backdrop-filter')));
  assert.ok(rules.some(rule => rule.selector.includes(':has(> pre.vp-code:focus-visible)') && rule.nodes.some(node => node.prop === 'box-shadow')));
  for (const rule of rules.filter(rule => rule.nodes.some(node => node.prop === 'outline' && node.value === 'none'))) {
    assert.equal(rule.selector, ".site-layout .vp-doc div[class*='language-'] > pre.vp-code:focus-visible");
    const ancestors = [];
    for (let parent = rule.parent; parent; parent = parent.parent) ancestors.push(parent.params);
    assert.ok(ancestors.includes('selector(:has(> pre.vp-code:focus-visible))'));
    assert.ok(ancestors.includes('(forced-colors: none)'));
  }
  assert.doesNotMatch(themeFile('style.css'), /::-webkit-scrollbar|scrollbar-color|scrollbar-width/);
});
