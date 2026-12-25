import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, test } from 'node:test';
import { catalog, exampleRoute, exampleRuntimes, exampleSource, previewMessage } from '../.vitepress/theme/example-catalog.mjs';
import { rewriteTarget, sourceRoutes, withSourceAnchors } from '../scripts/prepare.mjs';
import * as examples from '../.vitepress/theme/example-catalog.mjs';

const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const slugs = ['basic', 'sorting', 'selection', 'pagination', 'columns', 'groups', 'fixed-columns', 'merged-cells', 'details', 'themes', 'drag-and-drop', 'factory', 'filtering'];

test('sandbox links preserve runtime, feature and sorting mode without depending on GitHub main', () => {
  for (const slug of slugs) {
    for (const runtime of exampleRuntimes(slug)) {
      for (const base of ['/', '/vuetable-next/']) {
        const link = examples.exampleSandbox(base, runtime.id, slug, { sortReset: true, theme: 'dark', language: 'ru' });
        const url = new URL(link, 'https://docs.test');
        assert.equal(url.pathname, `${base}sandboxes/${runtime.id}/${slug}/`);
        assert.equal(url.searchParams.get('example'), null);
        assert.equal(url.searchParams.get('theme'), 'dark');
        assert.equal(url.searchParams.get('lang'), 'ru');
        assert.equal(url.searchParams.get('sort-reset'), slug === 'sorting' ? '1' : null);
      }
    }
  }
  assert.throws(() => examples.exampleSandbox('/', 'vue-2.6', 'factory'), /not available/);
  assert.throws(() => examples.exampleSandbox('/', 'unknown', 'sorting'), /not available/);
  assert.throws(() => examples.exampleSandbox('/', 'vue-3', 'unknown'), /Unknown example/);
});

test('every feature links its actual sources locally and to GitHub main', () => {
  const expected = {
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
    assert.deepEqual(example.sources, [...expected[example.slug], 'scripts/verify-consumers.mjs']);
    for (const base of ['/', '/vuetable-next/']) {
      assert.deepEqual(examples.exampleSourceLinks(base, example.slug), example.sources.map(file => ({
        path: file, local: `${base}example-sources/${file}.txt`,
        github: `https://github.com/Artles777/vuetable-next/blob/main/${file}`,
      })));
    }
    for (const file of example.sources) assert.ok(read(file).length, file);
  }
  assert.throws(() => examples.exampleSourceLinks('/', 'unknown'), /Unknown example/);
});

test('editable source links select the matching Vue component', () => {
  for (const example of catalog) {
    for (const runtime of exampleRuntimes(example.slug)) {
      const directory = runtime.id === 'vue-3' ? 'vue3' : 'vue2';
      assert.equal(examples.exampleCode(runtime.id, example.slug), `https://github.com/Artles777/vuetable-next/blob/main/scripts/stackblitz/examples/${directory}/${example.slug}/App.vue`);
    }
  }
  assert.throws(() => examples.exampleCode('vue-2.6', 'factory'), /not available/);
  assert.throws(() => examples.exampleCode('unknown', 'sorting'), /not available/);
  assert.throws(() => examples.exampleCode('vue-3', 'unknown'), /Unknown example/);
});

test('every overview feature includes the full browser entry chain', () => {
  assert.match(read('demo/showcase.html'), /<script src="\{\{RUNTIME_PATH\}\}\/browser\.js"><\/script>/u);
  for (const companion of ['docs-browser.cjs', 'spans-browser.cjs', 'details-browser.cjs']) {
    assert.ok(read('test/consumers/browser.cjs').includes(`require("./${companion}")`));
  }
  for (const slug of ['basic', 'sorting', 'selection', 'pagination', 'columns', 'groups', 'fixed-columns', 'merged-cells']) {
    const example = catalog.find(item => item.slug === slug);
    for (const file of ['demo/showcase.html', 'test/consumers/browser.cjs', 'test/consumers/docs-browser.cjs', 'test/consumers/spans-browser.cjs']) {
      assert.ok(example.sources.includes(file), `${slug}: missing ${file}`);
    }
  }
});

test('filtering joins the overview bundle and the localized navigation', () => {
  assert.match(read('scripts/verify-consumers.mjs'), /require\("\.\/browser\.cjs"\);\\nrequire\("\.\/filters-browser\.cjs"\);/u);
  assert.match(read('scripts/verify-consumers.mjs'), /entryPoints: \[join\(directory, "overview-browser\.cjs"\)\]/u);
  const config = read('website/.vitepress/config.mts');
  assert.ok(config.includes("{ text: 'Column filters', link: '/guide/filtering' }"));
  assert.ok(config.includes("{ text: '13 · Column filters', link: '/demos/filtering' }"));
  assert.ok(config.includes("'Column filters': 'Фильтры колонок'"));
  assert.ok(config.includes("'13 · Column filters': '13 · Фильтры колонок'"));
});

test('catalog is progressive, local and available on the supported runtimes only', () => {
  assert.deepEqual(catalog.map(item => item.slug), slugs);
  for (const example of catalog) {
    assert.ok(example.title.en);
    assert.match(example.title.ru, /[А-Яа-яЁё]/u);
    assert.equal(exampleRoute(example.slug), `/demos/${example.slug}`);
    assert.equal(exampleRoute(example.slug, 'ru'), `/ru/demos/${example.slug}`);
    assert.deepEqual(exampleRuntimes(example.slug).map(item => item.id), example.slug === 'factory'
      ? ['vue-3'] : ['vue-2.6', 'vue-2.7', 'vue-3']);
  }
  assert.throws(() => exampleRoute('unknown'), /Unknown example/);
  assert.throws(() => exampleRuntimes('unknown'), /Unknown example/);
});

test('preview URLs isolate one real feature and preserve the site base, locale and theme', () => {
  const directories = { themes: 'themes/', 'drag-and-drop': 'dnd/', factory: 'factory/' };
  for (const example of catalog) {
    assert.equal(example.directory, directories[example.slug] || '');
    for (const runtime of exampleRuntimes(example.slug)) {
      for (const base of ['/', '/vuetable-next/']) {
        for (const theme of ['light', 'dark']) {
          for (const language of ['en', 'ru']) {
            assert.equal(exampleSource(base, runtime.id, example.slug, theme, language),
              `${base}examples/${runtime.id}/${example.directory}?embed=docs&example=${example.slug}&theme=${theme}&lang=${language}`);
          }
        }
      }
    }
  }
  assert.throws(() => exampleSource('/', 'vue-2.6', 'factory'), /not available/);
  assert.throws(() => exampleSource('/', 'unknown', 'basic'), /not available/);
  assert.throws(() => exampleSource('/', 'vue-3', '../basic'), /Unknown example/);
});

test('resize messages require the exact origin, current frame, feature and bounded integer height', () => {
  const source = {};
  const expected = { origin: 'https://example.test', source, example: 'sorting' };
  const event = { origin: expected.origin, source, data: { type: 'vuetable-docs-size', example: 'sorting', height: 640, ready: true, error: false } };
  assert.deepEqual(previewMessage(event, expected), { height: 640, ready: true, error: false });
  for (const height of [180, 4000]) assert.equal(previewMessage({ ...event, data: { ...event.data, height } }, expected).height, height);
  for (const height of [179, 4001, -1, 0, 640.5, '640', NaN, Infinity, null, undefined]) {
    assert.equal(previewMessage({ ...event, data: { ...event.data, height } }, expected), null);
  }
  for (const invalid of [
    { ...event, origin: 'https://other.test' },
    { ...event, source: {} },
    { ...event, source: null },
    { ...event, data: null },
    { ...event, data: 'vuetable-docs-size' },
    { ...event, data: { ...event.data, type: 'ready' } },
    { ...event, data: { ...event.data, example: 'selection' } },
    { ...event, data: { ...event.data, ready: 'true' } },
    { ...event, data: { ...event.data, ready: undefined } },
    { ...event, data: { ...event.data, error: 0 } },
    { ...event, data: { ...event.data, error: undefined } },
  ]) assert.equal(previewMessage(invalid, expected), null);
  assert.equal(previewMessage({ ...event, source: null }, { ...expected, source: null }), null);
});

test('every page embeds its feature variants, preserves EN/RU headings and exact canonical code, and links API guides', () => {
  const canonical = ['table-basics', 'declarative-columns', 'table-layout', 'fixed-columns', 'cell-spans', 'theming', 'drag-and-drop', 'migration', 'filtering']
    .map(name => read(`docs/${name}.md`));
  const [vue2FilterScript, vue3FilterScript] = ['vue2', 'vue3']
    .map(directory => read(`scripts/stackblitz/examples/${directory}/filtering/FilterChoices.vue`).match(/^<script>\n[\s\S]*?^<\/script>$/m)?.[0]);
  assert.ok(vue3FilterScript, 'FilterChoices.vue must expose a canonical script');
  assert.equal(vue2FilterScript, vue3FilterScript, 'Vue 2 and Vue 3 FilterChoices scripts must stay equal');
  for (const slug of slugs) {
    const english = read(`website/pages/examples/${slug}.md`);
    const russian = read(`website/pages/ru/examples/${slug}.md`);
    const allowed = slug === 'filtering' ? [...canonical, vue3FilterScript] : canonical;
    assert.ok(withSourceAnchors(russian, english, `examples/${slug}.md`));
    for (const page of [english, russian]) {
      assert.deepEqual([...page.matchAll(/<ExamplePlayground example="([^"]+)"(\s+sort-reset)?\s*\/>/g)].map(match => [match[1], Boolean(match[2])]),
        slug === 'sorting' ? [[slug, false], [slug, true]] : [[slug, false]]);
      assert.doesNotMatch(page, /<DemoPlayground|<iframe/);
      assert.match(page, /\]\((?:\.\.\/){3,4}docs\/[a-z-]+\.md(?:#[a-z\d-]+)?\)/);
      const snippets = [...page.matchAll(/^```[^\n]*\n([\s\S]*?)^```/gm)].map(match => match[1].trimEnd());
      assert.ok(snippets.length > 0);
      for (const snippet of snippets) assert.ok(allowed.some(source => source.includes(snippet)), `${slug} must use a known canonical snippet`);
    }
    const docs = ['table-basics', 'declarative-columns', 'table-layout', 'fixed-columns', 'cell-spans', 'theming', 'drag-and-drop', 'migration', 'getting-started', 'accessibility', 'typescript', 'filtering', 'mixins-and-composables'];
    for (const [page, prefix] of [[english, ''], [russian, '/ru']]) {
      const routes = new Map([...sourceRoutes(docs.map(name => `docs/${name}.md`))].map(([source, route]) => [source, `${prefix}${route}`]));
      for (const match of page.matchAll(/\]\(([^)]*docs\/[^)]+)\)/g)) {
        assert.ok(rewriteTarget(match[1], `website/pages/examples/${slug}.md`, routes).startsWith(`${prefix}/guide/`), `${slug}: ${match[1]} must resolve from the canonical English source`);
      }
    }
  }
});

test('indexes link every feature in learning order without the legacy homepage iframe', () => {
  for (const [locale, directory] of [['en', ''], ['ru', 'ru/']]) {
    const index = read(`website/pages/${directory}demos/index.md`);
    assert.doesNotMatch(index, /<DemoPlayground|<iframe/);
    let previous = -1;
    for (const slug of slugs) {
      const position = index.indexOf(`](${exampleRoute(slug, locale)})`);
      assert.ok(position > previous, `${locale}: ${slug} must follow the previous step`);
      previous = position;
    }
  }
  const config = read('website/.vitepress/config.mts');
  const navigation = config.match(/nav: \[([\s\S]*?)\n {4}\]/)[1];
  assert.deepEqual([...navigation.matchAll(/text: '([^']+)'/g)].map(match => match[1]), ['Documentation', 'Examples', 'Changelog']);
  assert.doesNotMatch(navigation, /Standalone|\/examples\//);
  assert.ok(config.indexOf("link: '/guide/getting-started'") < config.indexOf("link: '/overview'"));
  assert.match(read('website/.vitepress/theme/index.ts'), /app\.component\("ExamplePlayground", ExamplePlayground\)/);
});

const tooling = createRequire(new URL('../../package.json', import.meta.url));
const { JSDOM } = tooling('jsdom');
const { parse, compileScript, compileStyle } = tooling('@vue/compiler-sfc');
const { transformSync } = tooling('esbuild');
const dom = new JSDOM('<div id="app"></div>', { url: 'https://example.test/docs/' });
const globals = ['window', 'document', 'Element', 'HTMLElement', 'SVGElement', 'Node'];
const savedGlobals = globals.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
for (const name of globals) Object.defineProperty(globalThis, name, { configurable: true, value: dom.window[name] });
const Vue = tooling('vue');
const filename = new URL('../.vitepress/theme/ExamplePlayground.vue', import.meta.url);
const { descriptor, errors } = parse(readFileSync(filename, 'utf8'), { filename: filename.pathname });
assert.deepEqual(errors, []);
const compiled = transformSync(compileScript(descriptor, { id: 'example-test', inlineTemplate: true }).content, { loader: 'ts', format: 'cjs' }).code;

function createExample (example = 'sorting', sortReset = false) {
  const isDark = Vue.ref(false);
  const lang = Vue.ref('en-US');
  const selected = Vue.ref(example);
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(name => {
    if (name === 'vitepress') return { useData: () => ({ isDark, lang, site: Vue.ref({ base: '/docs/' }) }) };
    if (name === './example-catalog.mjs') return examples;
    return tooling(name);
  }, module, module.exports);
  const component = module.exports.default;
  const app = Vue.createApp({ render: () => Vue.h(component, { example: selected.value, sortReset }) });
  return { app, component, isDark, lang, selected, frame: () => document.querySelector('iframe') };
}

async function mountExample (example = 'sorting', sortReset = false) {
  const preview = createExample(example, sortReset);
  preview.app.mount('#app');
  await Vue.nextTick();
  return preview;
}

after(() => {
  dom.window.close();
  for (const [name, original] of savedGlobals) {
    if (original) Object.defineProperty(globalThis, name, original);
    else delete globalThis[name];
  }
});

test('component compiles scoped responsive styling', () => {
  const compiledStyle = compileStyle({ source: descriptor.styles[0].content, filename: filename.pathname, id: 'example-test', scoped: true });
  assert.deepEqual(compiledStyle.errors, []);
  assert.match(compiledStyle.code, /\.example-playground\[data-v-example-test\]\s*\{[^}]*overflow: hidden/);
  assert.match(sharedCss, /--ds-glass: var\(--ds-if-light, rgba\(255, 255, 255, \.78\)\) var\(--ds-if-dark, rgba\(17, 23, 43, \.78\)\);/);
});

const sharedCss = read('website/design-system/design-system.css');
const siteCss = read('website/.vitepress/theme/style.css');

test('decorative star turns in paused quarters while controls keep the shared shine, transition, lift and press', () => {
  assert.ok(descriptor.template.content.includes('class="ds-heading-mark" aria-hidden="true"'));
  assert.doesNotMatch(descriptor.styles[0].content, /@keyframes|animation:|transition:/);
  assert.match(sharedCss, /\.ds-heading-mark\s*\{[^}]*display: inline-block;[^}]*width: 1em;[^}]*height: 1em;[^}]*animation: ds-quarter-turn 16s [^;]+ infinite;/);
  const turns = sharedCss.match(/@keyframes ds-quarter-turn\s*\{([\s\S]*?)\n\}/)?.[1];
  assert.ok(turns);
  for (const [stops, angle] of [['0%, 14%', 0], ['25%, 39%', 90], ['50%, 64%', 180], ['75%, 89%', 270], ['100%', 360]]) {
    assert.ok(turns.includes(`${stops} { transform: rotate(${angle}deg); }`));
  }
  assert.match(sharedCss, /\.ds-button::before, \.ds-tab::before\s*\{[^}]*pointer-events: none; background: var\(--ds-shine\); transform: translateX\(-75%\);/);
  assert.match(sharedCss, /--ds-shine-peak: var\(--ds-if-light, rgba\(255, 255, 255, \.26\)\) var\(--ds-if-dark, rgba\(255, 255, 255, \.07\)\);/);
  assert.match(sharedCss, /\n:root, \.light, \.dark \{ --ds-shine: linear-gradient\(105deg, transparent 38%, var\(--ds-shine-peak\) 49%, transparent 61%\); \}/, 'nested schemes resolve their own peak');
  for (const name of ['--ds-shine:', '--ds-shine-peak:']) assert.equal(sharedCss.split(name).length, 2, `${name} has one definition`);
  assert.match(siteCss, /\.VPButton::before\s*\{[^}]*background: var\(--ds-shine\);/, 'the homepage button and shared controls use one shine');
  assert.match(siteCss, /\.VPButton:is\(:hover, :focus-visible\)::before \{ animation: ds-button-shine 650ms ease-out; \}/);
  const active = [...sharedCss.matchAll(/([^{}]*\[aria-pressed="true"\][^{}]*)\{([^}]*)\}/g)].filter(([, , body]) => /color:/.test(body) && !body.includes('Highlight'));
  assert.equal(active.length, 1, 'toggles, tabs and current links share one active rule');
  assert.match(active[0][1], /:is\(\[aria-pressed="true"\], \[aria-selected="true"\], \[aria-current="page"\]\)/);
  assert.equal(active[0][2].trim(), 'background: var(--ds-accent-soft); border-color: var(--ds-accent); color: var(--ds-accent);');
  assert.doesNotMatch(sharedCss, /bevel|inset 0 -\d/, 'controls have no glossy bevel or bottom bar');
  assert.match(sharedCss, /:is\(\.ds-button, \.ds-tab, \.ds-field, \.ds-band\):focus-visible \{ outline: 3px solid/);
  const reduced = sharedCss.slice(sharedCss.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(reduced, /\.ds-button, \.ds-tab,[^{]*\.ds-button::before, \.ds-tab::before, \.ds-heading-mark[^{]*\{ animation: none !important; transition: none !important; \}/);
  assert.match(reduced, /\.ds-button, \.ds-tab, \.ds-heading-mark[^{]*\{ transform: none !important; \}/);
  assert.doesNotMatch(reduced, /background(?:-image|-color)?:|box-shadow:/);
});

test('glass panels stay translucent and runtime choices have no enclosing frame', () => {
  const template = descriptor.template.content;
  for (const classes of ['example-playground ds-panel', 'example-toolbar ds-band', 'example-runtimes ds-tabs', 'example-runtime ds-tab', 'example-footer ds-band', 'example-sources ds-band']) {
    assert.ok(template.includes(`class="${classes}"`), classes);
  }
  const css = descriptor.styles[0].content;
  assert.doesNotMatch(css, /backdrop-filter|--example-glass|\.example-runtime|(?<![\w-])background: (?:linear|rgb)/, 'the component keeps layout only');
  assert.doesNotMatch(sharedCss.match(/\.ds-actions, \.ds-tabs\s*\{([^}]+)\}/)[1], /border|background|box-shadow/);
  assert.match(sharedCss, /\.ds-panel\s*\{[^}]*background: var\(--ds-glass\);/);
  assert.match(sharedCss, /\.ds-band\s*\{ background: linear-gradient/);
  const blurred = [...sharedCss.matchAll(/([^{}]+)\{[^{}]*backdrop-filter: blur\(6px\);[^{}]*\}/g)].map(match => match[1].trim());
  assert.deepEqual(blurred, ['.ds-band'], 'panels can contain tables and must never blur');
  assert.match(css, /\.example-sources a:focus-visible\s*\{ outline: 2px/);
});

test('translucent selected runtime palettes retain AA contrast in both themes at peak shine', () => {
  const luminance = channels => channels.map(channel => channel / 255)
    .map(channel => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4)
    .reduce((sum, channel, index) => sum + channel * [.2126, .7152, .0722][index], 0);
  const rgb = hex => hex.match(/[\da-f]{2}/gi).map(channel => parseInt(channel, 16));
  const token = (name, scheme) => [...sharedCss.matchAll(new RegExp(`--ds-${name}: var\\(--ds-if-light, (.+?)\\) var\\(--ds-if-dark, (.+?)\\);`, 'g'))].at(-1)[scheme + 1];
  const rgba = (name, scheme) => token(name, scheme).match(/[\d.]+/g).map(Number);
  const blend = (base, overlay) => base.map((channel, index) => channel * (1 - overlay[3]) + overlay[index] * overlay[3]);
  const contrast = (background, foreground) => {
    const values = [luminance(background), luminance(foreground)].sort((first, second) => first - second);
    return (values[1] + .05) / (values[0] + .05);
  };
  const docsBackdrop = Number(siteCss.match(/\.site-backdrop:not\(\.is-home\) \{ opacity: ([\d.]+); \}/)[1]);
  for (const index of [0, 1]) {
    const page = rgb(token('bg', index));
    const painted = [page, ...['glow-violet', 'glow-cyan', 'orbit-violet', 'orbit-cyan'].map(name => blend(page, rgba(name, index)))];
    const tint = rgba('accent-soft', index);
    assert.ok(tint[3] < .25, 'selection remains a translucent tint, not a solid block');
    for (const [name, backdrop] of [...painted.map(color => ['accent', color]), ['text', [0, 0, 0]], ['text', [255, 255, 255]]]) {
      const surface = blend(backdrop, rgba('glass', index));
      assert.ok(contrast(blend(surface, tint), rgb(token(name, index))) >= 4.5, `theme ${index}: ${name} must retain AA over ${backdrop}`);
    }

    const shine = rgba('shine-peak', index);
    assert.ok(shine[3] > 0, `theme ${index}: the shine stays visible`);
    const glows = painted.slice(0, 3);
    const orbits = ['orbit-violet', 'orbit-cyan'].map(name => rgba(name, index)).map(color => blend(page, [...color.slice(0, 3), color[3] * docsBackdrop]));
    const surfaces = {
      page: glows,
      panel: painted.map(color => blend(color, rgba('glass', index))),
      band: [...glows, ...orbits].map(color => blend(blend(color, rgba('glass', index)), tint))
    };
    for (const [surface, colors] of Object.entries(surfaces)) {
      for (const color of colors) {
        const ratio = contrast(blend(blend(color, tint), shine), rgb(token('accent', index)));
        assert.ok(ratio >= 4.5, `theme ${index}: selected text on the ${surface} drops to ${ratio.toFixed(2)} at peak shine`);
      }
    }
    const unselected = contrast(blend(page, shine), rgb(token('text', index)));
    assert.ok(unselected >= 4.5, `theme ${index}: unselected text drops to ${unselected.toFixed(2)} at peak shine`);
  }
});

test('link tabs keep the shared button look inside VitePress content in every state', () => {
  const vitepressCss = readFileSync(createRequire(import.meta.url).resolve('vitepress/dist/client/theme-default/styles/components/vp-doc.css'), 'utf8');
  assert.match(vitepressCss, /\.vp-doc a:hover \{\s*color: var\(--vp-c-brand-2\);/, 'the competing theme rule is part of the checked cascade');
  const compare = (first, second) => first[0] - second[0] || first[1] - second[1] || first[2] - second[2];
  const specificity = selector => {
    const total = [0, 0, 0];
    const add = weight => weight.forEach((value, index) => { total[index] += value; });
    const plain = selector.replace(/:(is|not|where)\(((?:[^()]|\([^()]*\))*)\)/g, (match, name, list) => {
      if (name !== 'where') add(list.split(',').map(item => specificity(item.trim())).sort(compare).at(-1));
      return '';
    });
    add([/#[\w-]+/g, /\.[\w-]+|\[[^\]]+\]|(?<!:):(?!:)[\w-]+/g, /(?:^|[\s>+~])[a-z][\w-]*|::[\w-]+/gi].map(pattern => (plain.match(pattern) || []).length));
    return total;
  };
  assert.deepEqual(specificity('.vp-doc a:hover'), [0, 2, 1]);
  assert.deepEqual(specificity(':is(.ds-tab, a.ds-tab):not([aria-disabled="true"])::before'), [0, 2, 2]);
  const rules = [];
  for (const css of [vitepressCss, sharedCss, siteCss]) {
    tooling('postcss').parse(css).walkRules(rule => {
      const media = rule.parent.name === 'media' ? rule.parent.params : '';
      if (rule.parent.name !== 'keyframes' && ['', '(hover: hover) and (pointer: fine)', '(forced-colors: active)'].includes(media)) rules.push({ rule, media });
    });
  }
  const cascaded = (element, property, { hover = false, forcedColors = false } = {}) => {
    let winner = { weight: [0, 0, 0] };
    for (const { rule, media } of rules) {
      if (media.includes('forced-colors') && !forcedColors) continue;
      const value = rule.nodes.findLast(node => node.prop === property)?.value;
      if (!value) continue;
      for (const selector of rule.selectors) {
        if (selector.includes('::') || !element.matches(selector.replaceAll(':hover', hover ? ':not(.idle)' : '.idle'))) continue;
        const weight = specificity(selector);
        if (compare(weight, winner.weight) >= 0) winner = { weight, value };
      }
    }
    return winner.value;
  };
  const content = document.createElement('div');
  content.className = 'vp-doc';
  content.innerHTML = '<a href="#a" class="ds-tab" aria-current="page"></a><button class="ds-tab" aria-pressed="true"></button><a href="#b" class="ds-tab"></a><button class="ds-tab" aria-pressed="false"></button><a href="#c"></a>';
  document.body.append(content);
  try {
    const [selectedLink, selectedButton, link, button, plainLink] = content.children;
    assert.equal(cascaded(plainLink, 'color', { hover: true }), 'var(--vp-c-brand-2)', 'ordinary content links keep the theme hover');
    for (const hover of [false, true]) {
      assert.equal(cascaded(selectedLink, 'color', { hover }), 'var(--ds-accent)', `selected link, hover=${hover}`);
      assert.equal(cascaded(link, 'color', { hover }), 'var(--ds-text)', `neutral link, hover=${hover}`);
      for (const property of ['color', 'background', 'border-color', 'font-weight', 'text-decoration', 'transition']) {
        assert.equal(cascaded(selectedLink, property, { hover }), cascaded(selectedButton, property, { hover }), `selected ${property}, hover=${hover}`);
        assert.equal(cascaded(link, property, { hover }), cascaded(button, property, { hover }), `neutral ${property}, hover=${hover}`);
      }
    }
    for (const hover of [false, true]) {
      for (const element of [selectedLink, selectedButton]) assert.equal(cascaded(element, 'border-color', { forcedColors: true, hover }), 'Highlight', 'forced colors still mark the selection');
    }
  } finally {
    content.remove();
  }
});

test('caption and toolbar keep balanced vertical spacing on desktop and mobile in both locales', async () => {
  const style = document.createElement('style');
  style.textContent = descriptor.styles[0].content;
  document.head.append(style);
  const mobileStyle = document.createElement('style');
  mobileStyle.textContent = [...style.sheet.cssRules]
    .filter(rule => rule.conditionText === '(max-width: 480px)')
    .map(rule => [...rule.cssRules].map(nested => nested.cssText).join('\n'))
    .join('\n');
  const preview = await mountExample('columns');
  try {
    for (const mobile of [false, true]) {
      if (mobile) document.head.append(mobileStyle);
      for (const locale of ['en-US', 'ru-RU']) {
        preview.lang.value = locale;
        await Vue.nextTick();
        for (const selector of ['.example-caption', '.example-toolbar']) {
          const computed = window.getComputedStyle(document.querySelector(selector));
          assert.equal(computed.paddingTop, computed.paddingBottom, `${selector}: ${locale}, mobile=${mobile}`);
          assert.ok(parseFloat(computed.paddingTop) > 0);
          assert.equal(computed.paddingLeft, mobile ? '12px' : '20px');
          assert.equal(computed.paddingRight, mobile ? '12px' : '20px');
          assert.ok(!computed.height || computed.height === 'auto', 'bands must grow with wrapped content');
        }
        const caption = document.querySelector('.example-caption p');
        assert.ok(caption.textContent.trim());
        const computed = window.getComputedStyle(caption);
        assert.equal(computed.marginTop, '0px');
        assert.equal(computed.marginBottom, '0px');
        assert.notEqual(computed.whiteSpace, 'nowrap');
        assert.equal(window.getComputedStyle(document.querySelector('.example-toolbar')).flexWrap, 'wrap');
      }
    }
  } finally {
    preview.app.unmount();
    mobileStyle.remove();
    style.remove();
  }
});

test('every playground exposes only StackBlitz and GitHub links without moving Reload', async () => {
  for (const slug of slugs) {
    const preview = await mountExample(slug);
    try {
      for (const language of ['en-US', 'ru-RU']) {
        preview.lang.value = language;
        await Vue.nextTick();
        const section = document.querySelector('.example-sources');
        assert.ok(section);
        assert.deepEqual([...section.querySelectorAll('a')].map(link => link.textContent.trim()), ['StackBlitz', 'GitHub']);
        assert.equal(section.querySelector('.example-sandbox').getAttribute('href'), examples.exampleSandbox('/docs/', 'vue-3', slug, { language: language === 'ru-RU' ? 'ru' : 'en' }));
        const primaryGithub = section.querySelector('.example-primary-github');
        assert.equal(primaryGithub.getAttribute('href'), examples.exampleCode('vue-3', slug));
        assert.equal(primaryGithub.closest('details'), null);
        assert.equal(section.querySelector('details'), null);
        assert.ok(document.querySelector('.example-footer > .example-reload'));
        assert.equal(section.querySelector('.example-reload'), null);
      }
    } finally { preview.app.unmount(); }
  }
});

test('sort-reset opts in only the sorting preview and preserves the default URL', async () => {
  for (const [example, reset, suffix] of [
    ['sorting', false, ''], ['sorting', true, '&sort-reset=1'], ['basic', true, ''],
  ]) {
    const preview = await mountExample(example, reset);
    try {
      assert.equal(preview.frame().getAttribute('src'), `/docs/examples/vue-3/?embed=docs&example=${example}&theme=light&lang=en${suffix}`);
      preview.selected.value = 'selection';
      await Vue.nextTick();
      assert.doesNotMatch(preview.frame().src, /sort-reset/);
    } finally { preview.app.unmount(); }
  }
});

test('two sorting playgrounds isolate iframe messages, runtime selection and reloads', async () => {
  const { component } = createExample();
  const app = Vue.createApp({ render: () => Vue.h('div', [
    Vue.h(component, { example: 'sorting' }),
    Vue.h(component, { example: 'sorting', sortReset: true }),
  ]) });
  app.mount('#app');
  await Vue.nextTick();
  try {
    const sections = [...document.querySelectorAll('.example-playground')];
    const first = sections[0].querySelector('iframe');
    const second = sections[1].querySelector('iframe');
    assert.notEqual(first.contentWindow, second.contentWindow);
    assert.doesNotMatch(first.src, /sort-reset/);
    assert.match(second.src, /&sort-reset=1$/);
    window.dispatchEvent(new dom.window.MessageEvent('message', {
      source: first.contentWindow, origin: window.location.origin,
      data: { type: 'vuetable-docs-size', example: 'sorting', height: 600, ready: true, error: false },
    }));
    await Vue.nextTick();
    assert.equal(first.style.height, '600px');
    assert.equal(second.style.height, '220px');
    assert.equal(sections[0].querySelector('[role="status"]'), null);
    assert.ok(sections[1].querySelector('[role="status"]'));
    sections[1].querySelector('.example-runtime').click();
    await Vue.nextTick();
    assert.equal(sections[0].querySelector('iframe'), first);
    assert.notEqual(sections[1].querySelector('iframe'), second);
    assert.match(sections[1].querySelector('iframe').src, /vue-2.6\/.*&sort-reset=1$/);
    assert.equal(sections[1].querySelector('.example-primary-github').getAttribute('href'), examples.exampleCode('vue-2.6', 'sorting'));
    assert.match(sections[1].querySelector('.example-sandbox').getAttribute('href'), /vue-2.6\/sorting\/.*&sort-reset=1$/);
    assert.equal(sections[0].querySelector('.example-primary-github').getAttribute('href'), examples.exampleCode('vue-3', 'sorting'));
    const resetFrame = sections[1].querySelector('iframe');
    sections[1].querySelector('.example-reload').click();
    await Vue.nextTick();
    assert.equal(sections[0].querySelector('iframe'), first);
    assert.notEqual(sections[1].querySelector('iframe'), resetFrame);
    assert.equal(sections[1].querySelector('iframe').src, resetFrame.src);
  } finally { app.unmount(); }
});

test('loading reserves the last ready height across reload, runtime, theme and locale changes', async () => {
  for (const [example, measuredHeight] of [['basic', 285], ['fixed-columns', 900]]) {
    const preview = await mountExample(example);
    const send = (height, ready = true, error = false, source = preview.frame().contentWindow) => window.dispatchEvent(new dom.window.MessageEvent('message', {
      source, origin: window.location.origin,
      data: { type: 'vuetable-docs-size', example, height, ready, error },
    }));
    try {
      send(180, false);
      await Vue.nextTick();
      assert.equal(preview.frame().style.height, '220px');
      send(measuredHeight);
      await Vue.nextTick();
      for (const change of [
        () => document.querySelector('.example-reload').click(),
        () => document.querySelectorAll('.example-runtime')[0].click(),
        () => { preview.isDark.value = true; },
        () => { preview.lang.value = 'ru-RU'; },
      ]) {
        const previous = preview.frame();
        change();
        await Vue.nextTick();
        assert.notEqual(preview.frame(), previous);
        assert.equal(preview.frame().style.height, `${measuredHeight}px`);
        send(220, false);
        send(180, true, false, previous.contentWindow);
        preview.frame().dispatchEvent(new dom.window.Event('load'));
        await Vue.nextTick();
        assert.equal(preview.frame().style.height, `${measuredHeight}px`);
        assert.equal(document.querySelector('.example-viewport').getAttribute('aria-busy'), 'true');
        send(measuredHeight);
        await Vue.nextTick();
      }
      send(180, true, true);
      await Vue.nextTick();
      assert.equal(preview.frame().style.height, `${measuredHeight}px`);
      send(180);
      await Vue.nextTick();
      assert.equal(preview.frame().style.height, `${measuredHeight}px`);
      document.querySelector('.example-reload').click();
      await Vue.nextTick();
      send(240);
      await Vue.nextTick();
      assert.equal(preview.frame().style.height, '240px');
      send(360);
      await Vue.nextTick();
      assert.equal(preview.frame().style.height, '360px');
    } finally { preview.app.unmount(); }
  }
});

test('first visit renders an honest loading placeholder until bridge readiness', async () => {
  const { renderToString } = tooling('@vue/server-renderer');
  const markup = await renderToString(createExample('basic').app);
  assert.match(markup, /Loading table…/);
  assert.match(markup, /class="example-loading"/);
  assert.doesNotMatch(markup, /<iframe|<table/);
  const preview = await mountExample('basic');
  try {
    assert.equal(document.querySelector('.example-loading').textContent.trim(), 'Loading table…');
    preview.frame().dispatchEvent(new dom.window.Event('load'));
    await Vue.nextTick();
    assert.ok(document.querySelector('.example-loading'));
    window.dispatchEvent(new dom.window.MessageEvent('message', {
      source: preview.frame().contentWindow, origin: window.location.origin,
      data: { type: 'vuetable-docs-size', example: 'basic', height: 285, ready: true, error: false },
    }));
    await Vue.nextTick();
    assert.equal(document.querySelector('.example-loading'), null);
  } finally { preview.app.unmount(); }
});

test('ready footer reserves the loading status slot and keeps reload in its own column', async () => {
  const style = document.createElement('style');
  style.textContent = descriptor.styles[0].content;
  document.head.append(style);
  const preview = await mountExample('basic');
  try {
    const button = document.querySelector('.example-reload');
    const loadingText = document.querySelector('[role="status"]').textContent.trim();
    assert.equal(window.getComputedStyle(document.querySelector('.example-footer')).display, 'grid');
    assert.equal(window.getComputedStyle(button).gridColumn, '2');
    window.dispatchEvent(new dom.window.MessageEvent('message', {
      source: preview.frame().contentWindow, origin: window.location.origin,
      data: { type: 'vuetable-docs-size', example: 'basic', height: 285, ready: true, error: false },
    }));
    await Vue.nextTick();
    assert.equal(document.querySelector('.example-reload'), button);
    const reserved = document.querySelector('.example-status-placeholder');
    assert.ok(reserved);
    assert.equal(reserved.textContent.trim(), loadingText);
    assert.equal(reserved.getAttribute('aria-hidden'), 'true');
    assert.equal(window.getComputedStyle(reserved).visibility, 'hidden');
    assert.equal(window.getComputedStyle(button).gridColumn, '2');
  } finally {
    preview.app.unmount();
    style.remove();
  }
});

test('DOCS-R03 SSR omits the iframe until the parent message listener is registered', async () => {
  const { renderToString } = tooling('@vue/server-renderer');
  assert.doesNotMatch(await renderToString(createExample().app), /<iframe/);
  const add = window.addEventListener;
  let registered = false;
  let framePresentAtRegistration;
  window.addEventListener = function (type, listener, ...options) {
    if (type === 'message') {
      framePresentAtRegistration = Boolean(document.querySelector('iframe'));
      registered = true;
    }
    return add.call(this, type, listener, ...options);
  };
  const preview = createExample();
  try {
    preview.app.mount('#app');
    await Vue.nextTick();
    assert.equal(registered, true);
    assert.equal(framePresentAtRegistration, false);
    window.dispatchEvent(new dom.window.MessageEvent('message', {
      source: preview.frame().contentWindow, origin: window.location.origin,
      data: { type: 'vuetable-docs-size', example: 'sorting', height: 600, ready: true, error: false },
    }));
    preview.frame().dispatchEvent(new dom.window.Event('load'));
    await Vue.nextTick();
    assert.equal(document.querySelector('[role="status"]'), null);
    assert.equal(document.querySelector('.example-status-dot'), null);
    assert.equal(document.querySelector('.example-viewport').getAttribute('aria-busy'), 'false');
  } finally {
    preview.app.unmount();
    window.addEventListener = add;
  }
});

test('mount honors only a whitelisted, supported runtime from the page query', async () => {
  try {
    for (const [requested, example, expected] of [
      ['vue-2.6', 'basic', 'vue-2.6'],
      ['vue-2.7', 'basic', 'vue-2.7'],
      ['vue-3', 'basic', 'vue-3'],
      ['unknown', 'basic', 'vue-3'],
      ['../../other', 'basic', 'vue-3'],
      ['vue-2.6', 'factory', 'vue-3'],
    ]) {
      dom.reconfigure({ url: `https://example.test/docs/demos/${example}?runtime=${encodeURIComponent(requested)}` });
      const preview = await mountExample(example);
      try {
        await Vue.nextTick();
        assert.ok(preview.frame().getAttribute('src').startsWith(`/docs/examples/${expected}/`));
        assert.equal(document.querySelector('.example-runtime[aria-pressed="true"]').textContent.trim(), exampleRuntimes(example).find(item => item.id === expected).label);
      } finally { preview.app.unmount(); }
    }
  } finally { dom.reconfigure({ url: 'https://example.test/docs/' }); }
});

test('real component resizes only its current iframe and reloads for runtime, theme and locale', async () => {
  const preview = await mountExample();
  try {
    assert.match(preview.frame().src, /vue-3\/\?embed=docs&example=sorting&theme=light&lang=en$/);
    assert.equal(preview.frame().style.height, '220px');
    assert.match(document.querySelector('[role="status"]').textContent, /Loading/);
    preview.frame().dispatchEvent(new dom.window.Event('load'));
    await Vue.nextTick();
    assert.match(document.querySelector('[role="status"]').textContent, /Loading table…/);
    assert.doesNotMatch(document.querySelector('[role="status"]').textContent, /PASS|ready|verified/i);
    assert.equal(document.querySelector('.example-viewport').getAttribute('aria-busy'), 'true');
    const send = (source, origin = window.location.origin) => window.dispatchEvent(new dom.window.MessageEvent('message', {
      source, origin, data: { type: 'vuetable-docs-size', example: 'sorting', height: 900, ready: true, error: false },
    }));
    send(preview.frame().contentWindow, 'https://other.test');
    await Vue.nextTick();
    assert.equal(preview.frame().style.height, '220px');
    send(preview.frame().contentWindow);
    await Vue.nextTick();
    assert.equal(preview.frame().style.height, '900px');
    assert.equal(document.querySelector('[role="status"]'), null);
    assert.equal(document.querySelector('.example-status-dot'), null);
    assert.equal(document.querySelector('.example-viewport').getAttribute('aria-busy'), 'false');
    const stale = preview.frame().contentWindow;
    document.querySelectorAll('.example-runtime')[0].click();
    await Vue.nextTick();
    assert.match(preview.frame().src, /vue-2\.6\//);
    send(stale);
    await Vue.nextTick();
    assert.equal(preview.frame().style.height, '900px');
    preview.isDark.value = true;
    preview.lang.value = 'ru-RU';
    await Vue.nextTick();
    assert.match(preview.frame().src, /theme=dark&lang=ru$/);
    assert.match(preview.frame().title, /Сортировка/);
    preview.selected.value = 'factory';
    await Vue.nextTick();
    assert.match(preview.frame().src, /vue-3\/factory\//);
    assert.equal(document.querySelectorAll('.example-runtime').length, 1);
  } finally { preview.app.unmount(); }
});

test('failure offers an actual reload; unknown features render no misleading preview', async () => {
  const preview = await mountExample();
  try {
    const previous = preview.frame();
    previous.dispatchEvent(new dom.window.Event('error'));
    await Vue.nextTick();
    assert.match(document.querySelector('[role="status"]').textContent, /Could not load the table/);
    document.querySelector('.example-reload').click();
    await Vue.nextTick();
    assert.notEqual(preview.frame(), previous);
    assert.match(document.querySelector('[role="status"]').textContent, /Loading/);
    previous.dispatchEvent(new dom.window.Event('load'));
    await Vue.nextTick();
    assert.match(document.querySelector('[role="status"]').textContent, /Loading/);
    preview.selected.value = 'missing';
    await Vue.nextTick();
    assert.equal(preview.frame(), null);
    assert.match(document.querySelector('[role="status"]').textContent, /not available/);
  } finally { preview.app.unmount(); }
});

test('bridge readiness is required and runtime errors stay visible until an explicit reload', async () => {
  const preview = await mountExample();
  const send = data => window.dispatchEvent(new dom.window.MessageEvent('message', {
    source: preview.frame().contentWindow, origin: window.location.origin,
    data: { type: 'vuetable-docs-size', example: 'sorting', height: 600, ...data },
  }));
  try {
    preview.frame().dispatchEvent(new dom.window.Event('load'));
    send({ ready: false, error: false });
    await Vue.nextTick();
    assert.match(document.querySelector('[role="status"]').textContent, /Loading table…/);
    assert.equal(document.querySelector('.example-viewport').getAttribute('aria-busy'), 'true');
    send({ ready: 'true', error: false, height: 950 });
    await Vue.nextTick();
    assert.equal(preview.frame().style.height, '220px');
    assert.match(document.querySelector('[role="status"]').textContent, /Loading table…/);
    send({ ready: true, error: false, example: 'selection', height: 950 });
    await Vue.nextTick();
    assert.equal(preview.frame().style.height, '220px');
    send({ ready: true, error: false });
    preview.frame().dispatchEvent(new dom.window.Event('load'));
    await Vue.nextTick();
    assert.equal(document.querySelector('[role="status"]'), null);
    assert.equal(document.querySelector('.example-viewport').getAttribute('aria-busy'), 'false');
    send({ ready: true, error: true });
    await Vue.nextTick();
    assert.match(document.querySelector('[role="status"]').textContent, /Could not load the table/);
    send({ ready: true, error: false });
    await Vue.nextTick();
    assert.match(document.querySelector('[role="status"]').textContent, /Could not load the table/);
    document.querySelector('.example-reload').click();
    await Vue.nextTick();
    send({ ready: true, error: false, height: 180 });
    await Vue.nextTick();
    assert.equal(document.querySelector('[role="status"]'), null);
    assert.equal(document.querySelector('.example-viewport').getAttribute('aria-busy'), 'false');
    assert.equal(preview.frame().style.height, '220px');
  } finally { preview.app.unmount(); }
});

test('Russian copy stays concise and ready tables show no status or dot', async () => {
  const preview = await mountExample();
  try {
    preview.lang.value = 'ru-RU';
    await Vue.nextTick();
    assert.equal(document.querySelector('[role="status"]').textContent.trim(), 'Загружаем таблицу…');
    assert.equal(document.querySelector('.example-caption').textContent.trim(), 'Сравните этот пример в разных версиях Vue.');
    assert.equal(document.querySelector('.example-reload').textContent.trim(), 'Загрузить заново');
    assert.match(document.querySelector('.example-note').textContent, /элементы управления.*на английском/);
    assert.match(document.querySelector('.example-note').textContent, /Смена версии Vue или темы сбрасывает пример/);
    const frame = preview.frame();
    frame.dispatchEvent(new dom.window.Event('load'));
    await Vue.nextTick();
    assert.equal(document.querySelector('[role="status"]').textContent.trim(), 'Загружаем таблицу…');
    assert.equal(document.querySelector('.example-viewport').getAttribute('aria-busy'), 'true');
    window.dispatchEvent(new dom.window.MessageEvent('message', {
      source: frame.contentWindow, origin: window.location.origin,
      data: { type: 'vuetable-docs-size', example: 'sorting', height: 600, ready: true, error: false },
    }));
    await Vue.nextTick();
    assert.equal(preview.frame(), frame);
    assert.equal(document.querySelector('[role="status"]'), null);
    assert.equal(document.querySelector('.example-status-dot'), null);
    assert.equal(document.querySelector('.example-viewport').getAttribute('aria-busy'), 'false');
    frame.dispatchEvent(new dom.window.Event('error'));
    await Vue.nextTick();
    assert.equal(document.querySelector('[role="status"]').textContent.trim(), 'Не удалось загрузить таблицу. Попробуйте ещё раз.');
    preview.selected.value = 'factory';
    await Vue.nextTick();
    assert.equal(document.querySelector('.example-caption').textContent.trim(), 'Фабрика доступна только в Vue 3.');
  } finally { preview.app.unmount(); }
});

test('unmount removes the size-message listener', async () => {
  const added = [];
  const removed = [];
  const add = window.addEventListener;
  const remove = window.removeEventListener;
  window.addEventListener = function (type, listener, ...options) { if (type === 'message') added.push(listener); return add.call(this, type, listener, ...options); };
  window.removeEventListener = function (type, listener, ...options) { if (type === 'message') removed.push(listener); return remove.call(this, type, listener, ...options); };
  try {
    const preview = await mountExample();
    preview.app.unmount();
    assert.equal(added.length, 1);
    assert.deepEqual(removed, added);
  } finally {
    window.addEventListener = add;
    window.removeEventListener = remove;
  }
});
