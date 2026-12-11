import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const tooling = createRequire(new URL('../../package.json', import.meta.url));
const postcss = tooling('postcss');
const customStyles = postcss.parse(readFileSync(new URL('../.vitepress/theme/style.css', import.meta.url), 'utf8'));

function nativeStyles(component) {
  const source = readFileSync(new URL(`../node_modules/vitepress/dist/client/theme-default/components/${component}.vue`, import.meta.url), 'utf8');
  return postcss.parse(source.match(/<style scoped>([\s\S]*?)<\/style>/)[1]);
}

function declarations(stylesheets, selectors, width) {
  const result = {};
  for (const stylesheet of stylesheets) {
    stylesheet.walkRules(rule => {
      if (!selectors.includes(rule.selector)) return;
      for (let parent = rule.parent; parent; parent = parent.parent) {
        if (parent.type !== 'atrule') continue;
        if (parent.name !== 'media') return;
        const condition = parent.params.match(/^\((min|max)-width: (\d+)px\)$/);
        const range = parent.params.match(/^\(width < (\d+)px\)$/);
        if (range) {
          if (width >= Number(range[1])) return;
        } else {
          if (!condition) return;
          const boundary = Number(condition[2]);
          if (condition[1] === 'min' ? width < boundary : width > boundary) return;
        }
      }
      rule.walkDecls(declaration => { result[declaration.prop] = declaration.value; });
    });
  }
  return result;
}

const navStyles = nativeStyles('VPNav');
const localNavStyles = nativeStyles('VPLocalNav');
const contentStyles = nativeStyles('VPContent');

for (const width of [320, 639, 640, 767, 768, 940, 959, 959.5, 960, 1024, 1279, 1280, 1440]) {
  test(`navigation positioning contract at ${width}px`, () => {
    const nav = declarations([navStyles, customStyles], ['.VPNav', '.site-layout .VPNav'], width);
    const localNav = declarations([localNavStyles, customStyles], ['.VPLocalNav', '.site-layout .VPLocalNav'], width);
    assert.equal(nav.position, width < 960 ? 'sticky' : 'fixed');
    assert.equal(nav.top, 'var(--vp-layout-top-height, 0px)');
    assert.equal(localNav.position, 'sticky');
    assert.equal(localNav.top, 'var(--vp-nav-height)');
    assert.equal(nav['z-index'], 'var(--vp-z-index-nav)');
    assert.equal(localNav['z-index'], 'var(--vp-z-index-local-nav)');
    for (const variant of ['', '.has-sidebar', '.is-home']) {
      const selectors = ['.VPContent', `.VPContent${variant}`, '.site-layout .VPContent', `.site-layout .VPContent${variant}`];
      assert.deepEqual(
        declarations([contentStyles, customStyles], selectors, width),
        declarations([contentStyles], selectors, width)
      );
    }
    if (width >= 960) {
      assert.deepEqual(nav, declarations([navStyles], ['.VPNav'], width));
      assert.deepEqual(localNav, declarations([localNavStyles], ['.VPLocalNav'], width));
    }
  });
}
