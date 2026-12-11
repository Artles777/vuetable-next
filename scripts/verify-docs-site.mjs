import assert from "node:assert/strict";
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import { dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

export function verifyDocumentationSite ({ directory, base = "/vuetable-next/" }) {
  assert.match(base, /^\/(?:[A-Za-z0-9_-]+\/)*$/, "Use an absolute trailing-slash documentation base");
  const root = resolve(directory);
  const documents = new Map();
  const htmlFiles = [];
  const failures = [];
  let links = 0;
  function walk (current) {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      assert.ok(!entry.isSymbolicLink(), `Unexpected symlink in public site: ${relative(root, path)}`);
      if (entry.isDirectory()) walk(path);
      else if (extname(entry.name) === ".html") htmlFiles.push(path);
    }
  }
  function readDocument (path) {
    if (!documents.has(path)) {
      const dom = new JSDOM(readFileSync(path, "utf8"));
      documents.set(path, dom);
    }
    return documents.get(path).window.document;
  }
  walk(root);
  assert.ok(htmlFiles.length > 0 && existsSync(join(root, "index.html")), "Build the documentation site first");
  try {
    for (const path of htmlFiles) {
      const page = relative(root, path).split("\\").join("/");
      const pageUrl = new URL(`${base}${page}`, "https://docs.invalid");
      for (const element of readDocument(path).querySelectorAll("a[href], link[href], script[src], img[src], iframe[src], source[src]")) {
        const href = element.getAttribute("href") ?? element.getAttribute("src");
        if (!href || /^(?:https?:|mailto:|tel:|data:|blob:)/i.test(href)) continue;
        links += 1;
        try {
          const target = new URL(href, pageUrl);
          assert.equal(target.origin, pageUrl.origin, "Unsupported local link protocol");
          assert.ok(target.pathname.startsWith(base), "Link escapes the GitHub Pages project base");
          const pathname = decodeURIComponent(target.pathname.slice(base.length));
          let file = resolve(root, pathname || "index.html");
          assert.ok(!relative(root, file).startsWith("..") && !isAbsolute(relative(root, file)), "Link escapes the site output");
          if (existsSync(file) && lstatSync(file).isDirectory()) file = join(file, "index.html");
          else if (!existsSync(file) && !extname(file) && existsSync(`${file}.html`)) file += ".html";
          assert.ok(existsSync(file) && lstatSync(file).isFile(), "Linked file does not exist");
          if (target.hash && extname(file) === ".html") {
            const fragment = decodeURIComponent(target.hash.slice(1));
            assert.ok(readDocument(file).getElementById(fragment) || readDocument(file).getElementsByName(fragment).length, `Missing anchor #${fragment}`);
          }
        } catch (error) {
          failures.push(`${page}: ${href} — ${error.message}`);
        }
      }
    }
  } finally {
    for (const dom of documents.values()) dom.window.close();
  }
  assert.equal(failures.length, 0, `Documentation link checks failed:\n${failures.join("\n")}`);
  return { pages: htmlFiles.length, links };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const result = verifyDocumentationSite({ directory: join(root, "website/.vitepress/dist"), base: process.env.DOCS_BASE_PATH || "/vuetable-next/" });
  console.log(`PASS documentation: ${result.pages} HTML pages, ${result.links} local links and resources`);
}
