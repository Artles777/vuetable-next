import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rename, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { githubSlug, prepare, rewriteMarkdown, rewriteTarget, sourceRoutes, validateBase } from '../scripts/prepare.mjs';
import { catalog } from '../.vitepress/theme/example-catalog.mjs';

const sourceFiles = [...new Set(catalog.flatMap(example => example.sources || []))];

async function seedSources(root) {
  for (const file of sourceFiles) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), `// Исходник ${file}\r\n<script>not executed</script>\n`);
  }
}

const routes = sourceRoutes(['docs/README.md', 'docs/theming.md']);

test('heading IDs preserve existing GitHub fragments', () => {
  assert.equal(githubSlug('Vue 2.6'), 'vue-26');
  assert.equal(githubSlug('1. Install and connect'), '1-install-and-connect');
  assert.equal(githubSlug('3. Pagination controls: mixin → composable'), '3-pagination-controls-mixin--composable');
});

test('canonical source files map to stable site routes', () => {
  assert.equal(routes.get('README.md'), '/overview');
  assert.equal(routes.get('docs/README.md'), '/guide/');
  assert.equal(routes.get('docs/theming.md'), '/guide/theming');
  assert.equal(routes.get('demo/README.md'), '/demos/guide');
  assert.equal(routes.get('CHANGELOG.md'), '/changelog');
  assert.equal(routes.get('CONTRIBUTING.md'), '/contributing');
});

test('links resolve from the original source and preserve queries and hashes', () => {
  assert.equal(rewriteTarget('theming.md?mode=dark#try-the-demo', 'docs/README.md', routes), '/guide/theming?mode=dark#try-the-demo');
  assert.equal(rewriteTarget('../README.md#install', 'docs/README.md', routes), '/overview#install');
  assert.equal(rewriteTarget('docs/theming.md', 'README.md', routes), '/guide/theming');
  assert.equal(rewriteTarget('../src/index.ts#L1', 'docs/README.md', routes), 'https://github.com/Artles777/vuetable-next/blob/main/src/index.ts#L1');
  assert.equal(rewriteTarget('#contents', 'docs/README.md', routes), '#contents');
  assert.equal(rewriteTarget('https://example.com/docs/theming.md', 'README.md', routes), 'https://example.com/docs/theming.md');
});

test('own GitHub main links become local routes but other refs remain external', () => {
  assert.equal(rewriteTarget('https://github.com/Artles777/vuetable-next/blob/main/docs/theming.md?plain=1#styling', 'README.md', routes), '/guide/theming?plain=1#styling');
  assert.equal(rewriteTarget('https://github.com/Artles777/vuetable-next/blob/v1/docs/theming.md', 'README.md', routes), 'https://github.com/Artles777/vuetable-next/blob/v1/docs/theming.md');
  assert.equal(rewriteTarget('https://raw.githubusercontent.com/Artles777/vuetable-next/main/docs/images/hero.svg', 'README.md', routes), '/images/hero.svg');
  assert.equal(rewriteTarget('images/private.png', 'docs/README.md', routes), 'https://github.com/Artles777/vuetable-next/blob/main/docs/images/private.png');
});

test('Markdown links, reference definitions and HTML images rewrite without touching code', () => {
  const markdown = '[Theme](theming.md "Guide")\n[reference]: ../README.md#install\n<img src="images/hero.svg" alt="Hero">\n`[Theme](theming.md)`\n```md\n[Theme](theming.md)\n```\n~~~md\n[Theme](theming.md)\n~~~\n';
  const result = rewriteMarkdown(markdown, 'docs/README.md', routes);
  assert.ok(result.includes('[Theme](/guide/theming "Guide")'));
  assert.ok(result.includes('[reference]: /overview#install'));
  assert.ok(result.includes('src="/images/hero.svg"'));
  assert.ok(result.includes('`[Theme](theming.md)`'));
  assert.ok(result.includes('```md\n[Theme](theming.md)\n```'));
  assert.ok(result.includes('~~~md\n[Theme](theming.md)\n~~~'));
});

test('multi-backtick and multiline inline examples stay literal', () => {
  const markdown = 'Example ``code ` [Theme](theming.md)`` and [Theme](theming.md).\nExample `code\n[Theme](theming.md)` and [Theme](theming.md).\n';
  assert.equal(rewriteMarkdown(markdown, 'docs/README.md', routes), 'Example ``code ` [Theme](theming.md)`` and [Theme](/guide/theming).\nExample `code\n[Theme](theming.md)` and [Theme](/guide/theming).\n');
});

test('base accepts only canonical slash paths', () => {
  assert.equal(validateBase(), '/vuetable-next/');
  assert.equal(validateBase('/'), '/');
  assert.equal(validateBase('/preview/docs/'), '/preview/docs/');
  for (const base of ['', 'https://example.com/', '//other/', '/docs', '/a/../', '/a//b/', '/%2e/', '/a?x/', '/a\\b/']) {
    assert.throws(() => validateBase(base), /DOCS_BASE_PATH/);
  }
});

for (const change of ['deletion', 'rename']) {
  test(`prepare reconciles document ${change} and preserves exported demos and assets`, async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'vuetable-docs-'));
    try {
      await mkdir(path.join(root, 'docs/images'), { recursive: true });
      await mkdir(path.join(root, 'demo'), { recursive: true });
      await mkdir(path.join(root, 'website/pages/demos'), { recursive: true });
      await mkdir(path.join(root, 'website/pages/examples'), { recursive: true });
      await mkdir(path.join(root, 'website/assets'), { recursive: true });
      await mkdir(path.join(root, 'website/.generated/public/examples/vue-3'), { recursive: true });
      for (const [source, content] of Object.entries({
        'README.md': '# Full overview\n\nBeginning\n\nEnd\n',
        'CHANGELOG.md': '# Changes\n', 'CONTRIBUTING.md': '# Contribute\n',
        'docs/README.md': '# Guides\n[Theme](theming.md)\n',
        'docs/theming.md': '# Theme\n', 'demo/README.md': '# Demo guide\n',
        'docs/retired.md': '# Retired\n',
        'website/pages/index.md': '# Home\n', 'website/pages/demos/index.md': '# Demos\n',
        'website/pages/examples/basic.md': '# Basic\n[Theme](/guide/theming)\n',
        'docs/images/hero.svg': '<svg/>', 'docs/images/not-allowed.env': 'private',
        'website/assets/vuetable-mark.svg': '<svg viewBox="0 0 40 40"/>',
        'website/assets/not-allowed.env': 'private',
        'website/.generated/public/examples/vue-3/index.html': 'exported-demo',
        'website/.generated/public/examples/vue-3/README.md': '# Example\n',
      })) await writeFile(path.join(root, source), content);
      await seedSources(root);
      await prepare({ root });
      assert.equal(await readFile(path.join(root, 'website/.generated/guide/retired.md'), 'utf8'), '# Retired\n');
      assert.equal(await readFile(path.join(root, 'website/.generated/demos/basic.md'), 'utf8'), '# Basic\n[Theme](/guide/theming)\n');
      await rm(path.join(root, 'website/pages/examples/basic.md'));
      await writeFile(path.join(root, 'website/.generated/guide/asset.svg'), '<svg/>');
      if (change === 'deletion') await rm(path.join(root, 'docs/retired.md'));
      else await rename(path.join(root, 'docs/retired.md'), path.join(root, 'docs/renamed.md'));
      await prepare({ root });
      await assert.rejects(readFile(path.join(root, 'website/.generated/guide/retired.md')), /ENOENT/);
      await assert.rejects(readFile(path.join(root, 'website/.generated/demos/basic.md')), /ENOENT/);
      if (change === 'rename') {
        assert.equal(await readFile(path.join(root, 'website/.generated/guide/renamed.md'), 'utf8'), '# Retired\n');
      }
      await prepare({ root });
      assert.equal(await readFile(path.join(root, 'website/.generated/overview.md'), 'utf8'), '# Full overview\n\nBeginning\n\nEnd\n');
      assert.match(await readFile(path.join(root, 'website/.generated/guide/index.md'), 'utf8'), /\/guide\/theming/);
      assert.equal(await readFile(path.join(root, 'website/.generated/public/examples/vue-3/index.html'), 'utf8'), 'exported-demo');
      assert.equal(await readFile(path.join(root, 'website/.generated/public/examples/vue-3/README.md'), 'utf8'), '# Example\n');
      assert.equal(await readFile(path.join(root, 'website/.generated/guide/asset.svg'), 'utf8'), '<svg/>');
      assert.equal(await readFile(path.join(root, 'website/.generated/public/images/hero.svg'), 'utf8'), '<svg/>');
      assert.equal(await readFile(path.join(root, 'website/.generated/public/images/vuetable-mark.svg'), 'utf8'), '<svg viewBox="0 0 40 40"/>');
      await assert.rejects(readFile(path.join(root, 'website/.generated/public/images/not-allowed.env')), /ENOENT/);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
}

test('prepare publishes only exact UTF-8 allowlisted sources and bounds cleanup', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'vuetable-sources-'));
  try {
    for (const directory of ['docs', 'website/pages', 'website/assets', 'website/.generated/public/example-sources']) {
      await mkdir(path.join(root, directory), { recursive: true });
    }
    for (const file of ['README.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'demo/README.md', 'website/assets/vuetable-mark.svg']) {
      await mkdir(path.dirname(path.join(root, file)), { recursive: true });
      await writeFile(path.join(root, file), '# Fixture');
    }
    await seedSources(root);
    const output = path.join(root, 'website/.generated/public/example-sources');
    await writeFile(path.join(output, 'stale.txt'), 'stale');
    await writeFile(path.join(root, 'website/.generated/public/keep.txt'), 'keep');
    await writeFile(path.join(root, '.env.local'), 'secret');
    await prepare({ root });
    assert.ok(sourceFiles.length > 0);
    for (const file of sourceFiles) assert.deepEqual(await readFile(path.join(output, `${file}.txt`)), await readFile(path.join(root, file)));
    assert.deepEqual((await readdir(output)).sort(), ['demo', 'scripts', 'test']);
    await assert.rejects(readFile(path.join(output, 'stale.txt')), /ENOENT/);
    await assert.rejects(readFile(path.join(output, '.env.local.txt')), /ENOENT/);
    assert.equal(await readFile(path.join(root, 'website/.generated/public/keep.txt'), 'utf8'), 'keep');
    await writeFile(path.join(root, 'demo/showcase.html'), new Uint8Array([0xff, 0xfe]));
    await assert.rejects(prepare({ root }), /encoded data|encoding/i);
    await seedSources(root);
    await rm(path.join(root, 'demo/showcase.html'));
    await assert.rejects(prepare({ root }), /ENOENT/);
    await seedSources(root);
    await rm(path.join(root, 'demo/showcase.html'));
    await symlink(path.join(root, '.env.local'), path.join(root, 'demo/showcase.html'));
    await assert.rejects(prepare({ root }), /symlink|regular file/i);
    await rm(path.join(root, 'demo/showcase.html'));
    await seedSources(root);
    await rename(path.join(root, 'test'), path.join(root, 'real-test'));
    await symlink(path.join(root, 'real-test'), path.join(root, 'test'));
    await assert.rejects(prepare({ root }), /symlink/i);
    await rm(path.join(root, 'test'));
    await rename(path.join(root, 'real-test'), path.join(root, 'test'));
    await rm(output, { recursive: true });
    await symlink(path.join(root, 'demo'), output);
    await assert.rejects(prepare({ root }), /symlink/i);
    assert.ok(await readFile(path.join(root, 'demo/showcase.html')));
  } finally { await rm(root, { recursive: true, force: true }); }
});
