import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createDemoHandler, loadManifest, parsePort } from "../scripts/serve-demo.mjs";

function fixture (context) {
  const root = mkdtempSync(join(tmpdir(), "vuetable-demo-test-"));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const consumers = [
    { name: "vue-2.6", version: "2.6.14" },
    { name: "vue-2.7", version: "2.7.16" },
    { name: "vue-3", version: "3.5.46" }
  ].map(consumer => {
    const directory = join(root, consumer.name);
    mkdirSync(directory);
    for (const asset of ["index.html", "browser.js", "browser.css"]) {
      writeFileSync(join(directory, asset), `${consumer.name}:${asset}`);
    }
    writeFileSync(join(directory, "package.json"), "PRIVATE");
    return { ...consumer, directory };
  });
  const manifest = join(root, "consumers.json");
  const metadata = { schemaVersion: 1, packageVersion: "1.0.10", consumers };
  writeFileSync(manifest, JSON.stringify(metadata));
  return { root, manifest, metadata };
}

async function request (handler, url, method = "GET") {
  const response = { status: 200, headers: {}, body: "" };
  await handler({ url, method }, {
    writeHead (status, headers = {}) {
      response.status = status;
      response.headers = headers;
    },
    end (body = "") { response.body = String(body); }
  });
  return response;
}

test("ports accept CLI overrides and reject invalid or ambiguous options", () => {
  assert.equal(parsePort([], {}), 8000);
  assert.equal(parsePort([], { PORT: "8123" }), 8123);
  assert.equal(parsePort(["--port", "8001"], { PORT: "8123" }), 8001);
  assert.equal(parsePort(["--port=8001"], {}), 8001);
  for (const value of ["", "0", "65536", "-1", "1.5", "8000oops"]) {
    assert.throws(() => parsePort([], { PORT: value }), /port/i);
  }
  for (const args of [["--port"], ["--host", "0.0.0.0"], ["--port", "8001", "--port=8002"]]) {
    assert.throws(() => parsePort(args, {}), /port|argument/i);
  }
});

test("manifest requires exactly three unique runtimes inside its owned root", context => {
  const { root, manifest, metadata } = fixture(context);
  const loaded = loadManifest(manifest, root);
  assert.equal(loaded.packageVersion, "1.0.10");
  assert.equal(loaded.consumers.size, 3);
  for (const consumers of [metadata.consumers.slice(0, 2), [...metadata.consumers.slice(0, 2), metadata.consumers[0]]]) {
    writeFileSync(manifest, JSON.stringify({ ...metadata, consumers }));
    assert.throws(() => loadManifest(manifest, root), /manifest/i);
  }
  metadata.consumers[0].directory = tmpdir();
  writeFileSync(manifest, JSON.stringify(metadata));
  assert.throws(() => loadManifest(manifest, root), /directory/i);
});

test("manifest rejects directories symlinked outside its owned root", context => {
  const { root, manifest, metadata } = fixture(context);
  const directory = join(root, "outside");
  symlinkSync(tmpdir(), directory);
  metadata.consumers[0].directory = directory;
  writeFileSync(manifest, JSON.stringify(metadata));
  assert.throws(() => loadManifest(manifest, root), /directory/i);
});

test("known routes serve only the HTML, browser bundle and CSS", async context => {
  const { root, manifest } = fixture(context);
  const handler = createDemoHandler(() => loadManifest(manifest, root));
  assert.equal((await request(handler, "/")).headers.Location, "/vue-3/");
  assert.equal((await request(handler, "/vue-2.6")).headers.Location, "/vue-2.6/");
  for (const runtime of ["vue-2.6", "vue-2.7", "vue-3"]) {
    for (const [path, asset] of [["", "index.html"], ["index.html", "index.html"], ["browser.js", "browser.js"], ["browser.css", "browser.css"]]) {
      const response = await request(handler, `/${runtime}/${path}?cache=1`);
      assert.equal(response.status, 200);
      assert.equal(response.body, `${runtime}:${asset}`);
      assert.equal(response.headers["X-Content-Type-Options"], "nosniff");
    }
  }
  assert.match((await request(handler, "/vue-3/browser.js")).headers["Content-Type"], /javascript/);
  assert.equal((await request(handler, "/vue-3/browser.css", "HEAD")).body, "");
  const denied = await request(handler, "/vue-3/", "POST");
  assert.equal(denied.status, 405);
  assert.equal(denied.headers.Allow, "GET, HEAD");
});

test("server denies traversal, unknown assets, directories and symlinks", async context => {
  const { root, manifest, metadata } = fixture(context);
  const handler = createDemoHandler(() => loadManifest(manifest, root));
  for (const path of ["/consumers.json", "/vue-3/package.json", "/vue-3/node_modules/", "/vue-3/../consumers.json", "/vue-3/%2e%2e/consumers.json", "/vue-3/%2f..%2fpackage.json", "/vue-3/%5c..%5cpackage.json", "/vue-3/%00", "/vue-3/%ZZ", "http://localhost/vue-3/"]) {
    assert.equal((await request(handler, path)).status, 404, path);
  }
  const css = join(metadata.consumers[2].directory, "browser.css");
  rmSync(css);
  symlinkSync(join(metadata.consumers[2].directory, "package.json"), css);
  assert.equal((await request(handler, "/vue-3/browser.css")).status, 404);
  rmSync(css);
  mkdirSync(css);
  assert.equal((await request(handler, "/vue-3/browser.css")).status, 404);
  rmSync(css, { recursive: true });
  assert.equal((await request(handler, "/vue-3/browser.css")).status, 404);
});

test("reserved port reports preparation until consumers finish verification", async () => {
  const response = await request(createDemoHandler(() => null), "/vue-3/");
  assert.equal(response.status, 503);
  assert.match(response.body, /prepar/i);
});

test("showcase preserves fixture controls, runtime placeholders and navigation", () => {
  const html = readFileSync(new URL("./showcase.html", import.meta.url), "utf8");
  for (const id of ["table", "status", "result", "replace", "select", "clear", "reload", "detail"]) {
    assert.equal(html.split(`id="${id}"`).length, 2, `${id} must appear exactly once`);
  }
  for (const runtime of ["vue-2.6", "vue-2.7", "vue-3"]) {
    assert.ok(html.includes(`href="/${runtime}/"`));
  }
  assert.ok(html.includes("{{VUE_VERSION}}"));
  assert.ok(html.includes('{{RUNTIME_PATH}}/browser.css'));
  assert.ok(html.includes('{{RUNTIME_PATH}}/browser.js'));
  assert.match(html, /example styles/);
  assert.match(html, /name="viewport"/);
});
