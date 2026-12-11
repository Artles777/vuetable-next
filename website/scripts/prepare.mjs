import { copyFile, lstat, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { exampleSourceFiles } from '../.vitepress/theme/example-catalog.mjs';

const repositoryUrl = 'https://github.com/Artles777/vuetable-next';
const imageNames = ['hero.svg', 'vue26-table.jpg', 'vue27-table.jpg', 'vue3-table.jpg'];
const defaultRoot = fileURLToPath(new URL('../../', import.meta.url));

async function prepareExampleSources(root) {
  async function checkPath(relative, create = false) {
    let current = root;
    const segments = relative.split('/');
    for (const [index, segment] of segments.entries()) {
      current = path.join(current, segment);
      if (create) await mkdir(current).catch(error => {
        if (error.code !== 'EEXIST') throw error;
      });
      const stat = await lstat(current);
      if (stat.isSymbolicLink()) throw new Error(`Example source path must not be a symlink: ${relative}`);
      if ((create || index < segments.length - 1) ? !stat.isDirectory() : !stat.isFile()) {
        throw new Error(`Example source path must be a regular file or directory: ${relative}`);
      }
    }
    return current;
  }
  const sources = [];
  for (const file of exampleSourceFiles) {
    const source = await checkPath(file);
    const content = await readFile(source);
    new TextDecoder('utf-8', { fatal: true }).decode(content);
    sources.push([file, content]);
  }
  const destination = await checkPath('website/.generated/public/example-sources', true);
  for (const entry of await readdir(destination)) await rm(path.join(destination, entry), { recursive: true, force: true });
  for (const [file, content] of sources) {
    const target = path.join(destination, `${file}.txt`);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content);
  }
}

export function githubSlug(value) {
  return value.trim().toLowerCase().replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '').replace(/\s/g, '-');
}

export function validateBase(value = '/vuetable-next/') {
  if (!/^\/(?:[A-Za-z0-9_-]+\/)*$/.test(value)) {
    throw new Error('DOCS_BASE_PATH must be a canonical slash path, for example /vuetable-next/ or /.');
  }
  return value;
}

export function sourceRoutes(docs) {
  return new Map([
    ['README.md', '/overview'],
    ['CHANGELOG.md', '/changelog'],
    ['CONTRIBUTING.md', '/contributing'],
    ['demo/README.md', '/demos/guide'],
    ...docs.map(source => [source, source === 'docs/README.md' ? '/guide/' : `/guide/${path.posix.basename(source, '.md')}`]),
  ]);
}

export function rewriteTarget(target, source, routes) {
  if (!target || target.startsWith('#') || target.startsWith('?')) return target;
  if (target.startsWith('/') && [...routes.values()].some(route => target.split(/[?#]/)[0] === route)) return target;
  let destination = target;
  let absoluteSource = false;
  for (const prefix of [`${repositoryUrl}/blob/main/`, 'https://raw.githubusercontent.com/Artles777/vuetable-next/main/']) {
    if (target.startsWith(prefix)) {
      destination = target.slice(prefix.length);
      absoluteSource = true;
      break;
    }
  }
  if (!absoluteSource && /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(target)) return target;
  const [, pathname, suffix] = destination.match(/^([^?#]*)([\s\S]*)$/);
  let decodedPath;
  try { decodedPath = decodeURIComponent(pathname); } catch { return target; }
  const resolved = path.posix.normalize(absoluteSource || decodedPath.startsWith('/')
    ? decodedPath.replace(/^\/+/, '')
    : path.posix.join(path.posix.dirname(source), decodedPath));
  if (routes.has(resolved)) return routes.get(resolved) + suffix;
  if (imageNames.some(name => resolved === `docs/images/${name}`)) {
    return `/images/${path.posix.basename(resolved)}${suffix}`;
  }
  if (absoluteSource) return target;
  return `${repositoryUrl}/blob/main/${resolved.split('/').map(encodeURIComponent).join('/')}${suffix}`;
}

function rewriteProse(prose, source, routes) {
  const rewrite = target => rewriteTarget(target, source, routes);
  return prose
    .replace(/(!?\[[^\]\n]*\]\(\s*)(<[^>\n]+>|[^\s()]+(?:\([^()]*\)[^\s()]*)*)/g,
      (match, prefix, target) => prefix + (target.startsWith('<') ? `<${rewrite(target.slice(1, -1))}>` : rewrite(target)))
    .replace(/^( {0,3}\[[^\]\n]+\]:\s*)(<[^>\n]+>|\S+)/gm,
      (match, prefix, target) => prefix + (target.startsWith('<') ? `<${rewrite(target.slice(1, -1))}>` : rewrite(target)))
    .replace(/(\b(?:src|href)\s*=\s*)(["'])([^"']+)\2/g,
      (match, prefix, quote, target) => `${prefix}${quote}${rewrite(target)}${quote}`);
}

export function rewriteMarkdown(markdown, source, routes) {
  let fence;
  let prose = '';
  let result = '';
  function flushProse() {
    const markers = [...prose.matchAll(/(?<!\\)`+/g)];
    let cursor = 0;
    for (let index = 0; index < markers.length; index += 1) {
      const opening = markers[index];
      const closingIndex = markers.findIndex((marker, candidate) => candidate > index && marker[0].length === opening[0].length);
      if (closingIndex < 0) continue;
      const closing = markers[closingIndex];
      result += rewriteProse(prose.slice(cursor, opening.index), source, routes);
      cursor = closing.index + closing[0].length;
      result += prose.slice(opening.index, cursor);
      index = closingIndex;
    }
    result += rewriteProse(prose.slice(cursor), source, routes);
    prose = '';
  }
  for (const line of markdown.split(/(?<=\n)/)) {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})([^\r\n]*)/);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = undefined;
      result += line;
    } else if (marker) {
      flushProse();
      fence = marker[1];
      result += line;
    } else if (/^(?: {4}|\t)/.test(line)) {
      flushProse();
      result += line;
    } else {
      prose += line;
    }
  }
  flushProse();
  return result;
}

export function withSourceAnchors(translation, original, source) {
  function structure(markdown) {
    let fence;
    const headings = [];
    const blocks = [];
    for (const [index, line] of markdown.split('\n').entries()) {
      const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
      if (fence) {
        blocks[blocks.length - 1] += `\n${line}`;
        if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = undefined;
      } else if (marker) {
        fence = marker[1];
        blocks.push(line);
      } else {
        const heading = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
        if (heading) headings.push({ index, level: heading[1], text: heading[2] });
      }
    }
    return { headings, blocks };
  }
  const expected = structure(original);
  const actual = structure(translation);
  if (JSON.stringify(expected.blocks) !== JSON.stringify(actual.blocks)) throw new Error(`Translated code examples differ from source: ${source}`);
  if (expected.headings.length !== actual.headings.length || expected.headings.some((heading, index) => heading.level !== actual.headings[index].level)) {
    throw new Error(`Translated heading structure differs from source: ${source}`);
  }
  const lines = translation.split('\n');
  const used = new Map();
  for (const [index, heading] of expected.headings.entries()) {
    const explicit = heading.text.match(/\s*\{#([^}]+)\}$/);
    const slug = explicit?.[1] || githubSlug(heading.text);
    const count = used.get(slug) || 0;
    used.set(slug, count + 1);
    const anchor = count ? `${slug}-${count}` : slug;
    const target = actual.headings[index];
    lines[target.index] = `${target.level} ${target.text.replace(/\s*\{#[^}]+\}$/, '')} {#${anchor}}`;
  }
  return lines.join('\n');
}

export async function prepare({ root = defaultRoot } = {}) {
  await prepareExampleSources(root);
  const website = path.join(root, 'website');
  const generated = path.join(website, '.generated');
  const docs = (await readdir(path.join(root, 'docs'), { withFileTypes: true }))
    .filter(entry => entry.isFile() && entry.name.endsWith('.md'))
    .map(entry => `docs/${entry.name}`).sort();
  const routes = sourceRoutes(docs);
  async function findPages(directory, prefix = '') {
    const result = [];
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (!prefix && entry.name === 'ru') continue;
      if (entry.isSymbolicLink()) throw new Error(`Website pages must not be symlinks: ${entry.name}`);
      const relative = `${prefix}${entry.name}`;
      if (entry.isDirectory()) result.push(...await findPages(path.join(directory, entry.name), `${relative}/`));
      else if (entry.isFile() && entry.name.endsWith('.md')) result.push(relative);
    }
    return result.sort();
  }
  const pages = await findPages(path.join(website, 'pages'));
  const pageRoutes = new Map(pages.map(page => [
    `website/pages/${page}`,
    page.startsWith('examples/') ? `/demos/${path.posix.basename(page, '.md')}` : `/${page.replace(/index\.md$/, '').replace(/\.md$/, '')}`,
  ]));
  const allRoutes = new Map([...routes, ...pageRoutes]);
  if (new Set(allRoutes.values()).size !== allRoutes.size) throw new Error('Documentation routes must be unique');
  const destinations = new Set();
  for (const [source, route] of routes) {
    const destination = path.join(generated, `${route.endsWith('/') ? `${route}index` : route}.md`);
    destinations.add(destination);
    await mkdir(path.dirname(destination), { recursive: true });
    const markdown = await readFile(path.join(root, source), 'utf8');
    await writeFile(destination, rewriteMarkdown(markdown, source, allRoutes));
  }
  for (const [source, route] of pageRoutes) {
    const destination = path.join(generated, `${route.endsWith('/') ? `${route}index` : route}.md`);
    destinations.add(destination);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, rewriteMarkdown(await readFile(path.join(root, source), 'utf8'), source, allRoutes));
  }
  async function removeRetiredPages(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (directory === generated && ['public', 'ru'].includes(entry.name)) continue;
      const filename = path.join(directory, entry.name);
      if (entry.isDirectory()) await removeRetiredPages(filename);
      else if (entry.isFile() && entry.name.endsWith('.md') && !destinations.has(filename)) await rm(filename);
    }
  }
  await removeRetiredPages(generated);
  const translations = path.join(website, 'translations/ru');
  const hasTranslations = await lstat(translations).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (hasTranslations) {
    const localizedRoutes = new Map([...allRoutes].map(([source, route]) => [source, `/ru${route}`]));
    const translatedPages = [];
    for (const [source] of routes) {
      const route = localizedRoutes.get(source);
      const original = await readFile(path.join(root, source), 'utf8');
      const translated = await readFile(path.join(translations, source), 'utf8');
      translatedPages.push([`${route.endsWith('/') ? `${route}index` : route}.md`, rewriteMarkdown(withSourceAnchors(translated, original, source), source, localizedRoutes)]);
    }
    for (const [source] of pageRoutes) {
      const route = localizedRoutes.get(source);
      const page = source.slice('website/pages/'.length);
      const original = await readFile(path.join(root, source), 'utf8');
      const translated = await readFile(path.join(website, 'pages/ru', page), 'utf8');
      translatedPages.push([`${route.endsWith('/') ? `${route}index` : route}.md`, rewriteMarkdown(withSourceAnchors(translated, original, source), source, localizedRoutes)]);
    }
    await rm(path.join(generated, 'ru'), { recursive: true, force: true });
    for (const [page, content] of translatedPages) {
      const destination = path.join(generated, page);
      await mkdir(path.dirname(destination), { recursive: true });
      await writeFile(destination, content);
    }
  }
  await mkdir(path.join(generated, 'public/images'), { recursive: true });
  await copyFile(path.join(website, 'assets/vuetable-mark.svg'), path.join(generated, 'public/images/vuetable-mark.svg'));
  for (const name of imageNames) {
    const source = path.join(root, 'docs/images', name);
    const stat = await lstat(source).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
    if (!stat) continue;
    if (!stat.isFile()) throw new Error(`Documentation image must be a regular file: ${name}`);
    await copyFile(source, path.join(generated, 'public/images', name));
  }
  return { generated, routes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await prepare();
}
