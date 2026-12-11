import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { verifyDocumentationSite } from "../scripts/verify-docs-site.mjs";

function fixture (context) {
  const directory = mkdtempSync(join(tmpdir(), "vuetable-docs-site-"));
  context.after(() => rmSync(directory, { recursive: true, force: true }));
  mkdirSync(join(directory, "guide"));
  mkdirSync(join(directory, "assets"));
  writeFileSync(join(directory, "assets", "site.css"), "body{}");
  writeFileSync(join(directory, "index.html"), '<a href="/vuetable-next/guide/start.html#install">Start</a><link href="/vuetable-next/assets/site.css" rel="stylesheet">');
  writeFileSync(join(directory, "guide", "start.html"), '<h1 id="install">Install</h1><a href="../">Home</a>');
  return directory;
}

test("documentation links resolve beneath the Pages project base", context => {
  const result = verifyDocumentationSite({ directory: fixture(context), base: "/vuetable-next/" });
  assert.equal(result.pages, 2);
  assert.ok(result.links >= 3);
});

test("documentation checker rejects missing pages, fragments and off-base links", context => {
  const directory = fixture(context);
  for (const href of ["/vuetable-next/missing.html", "/vuetable-next/guide/start.html#missing", "/guide/start.html"]) {
    writeFileSync(join(directory, "index.html"), `<a href="${href}">Broken</a>`);
    assert.throws(() => verifyDocumentationSite({ directory, base: "/vuetable-next/" }));
  }
});

test("documentation checker follows plain demo and iframe links", context => {
  const directory = fixture(context);
  mkdirSync(join(directory, "examples"));
  writeFileSync(join(directory, "examples", "index.html"), '<script src="demo.js"></script>');
  writeFileSync(join(directory, "examples", "demo.js"), "void 0;");
  writeFileSync(join(directory, "index.html"), '<a target="_self" href="/vuetable-next/examples/">Open demo</a><iframe src="/vuetable-next/examples/" title="Demo"></iframe>');
  assert.equal(verifyDocumentationSite({ directory, base: "/vuetable-next/" }).pages, 3);
});

test("Pages deployment is explicit and restricted to canonical main", () => {
  const workflow = readFileSync(new URL("../.github/workflows/docs.yml", import.meta.url), "utf8");
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /^\s+(?:push|pull_request|pull_request_target):/m);
  assert.match(workflow, /publish:[\s\S]*?type: boolean[\s\S]*?default: false/);
  assert.match(workflow, /github\.repository == 'Artles777\/vuetable-next'/);
  assert.match(workflow, /github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /inputs\.publish/);
  assert.match(workflow, /persist-credentials: false/);
  assert.match(workflow, /pages: write/);
  assert.match(workflow, /id-token: write/);
  assert.doesNotMatch(workflow, /enablement:\s*true|npm publish|secrets\./);
  for (const match of workflow.matchAll(/uses:\s*([^\s]+)/g)) assert.match(match[1], /^actions\/[\w-]+@[0-9a-f]{40}$/);
});

test("website tooling stays private and out of the library dependency graph", () => {
  const library = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const website = JSON.parse(readFileSync(new URL("../website/package.json", import.meta.url), "utf8"));
  assert.equal(website.private, true);
  assert.equal(website.devDependencies.vitepress, "1.6.4");
  for (const dependencies of [library.dependencies, library.devDependencies, library.optionalDependencies, library.peerDependencies]) {
    assert.ok(!dependencies?.vitepress);
  }
  assert.ok(library.files.every(pattern => !pattern.startsWith("website")));
});

test("the actual npm file inventory excludes the complete documentation website", () => {
  const packed = spawnSync("npm", ["pack", "--dry-run", "--ignore-scripts", "--json"], {
    cwd: new URL("..", import.meta.url), encoding: "utf8"
  });
  assert.equal(packed.status, 0, packed.stderr);
  const [archive] = JSON.parse(packed.stdout);
  assert.ok(archive.files.some(file => file.path === "package.json"));
  for (const file of archive.files) {
    assert.doesNotMatch(file.path, /(?:^|\/)(?:website|\.vitepress|\.generated|\.github|node_modules)(?:\/|$)/,
      `${file.path} must not ship to npm`);
  }
});
