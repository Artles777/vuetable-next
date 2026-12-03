import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import process from "node:process";
import { JSDOM } from "jsdom";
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
    for (const asset of ["index.html", "browser.js", "browser.css", "factory-showcase.html", "factory-showcase.js", "factory-showcase.css"]) {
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

for (const template of ["showcase.html", "themes.html", "factory.html"]) {
  test(`${template} retains runtime and feature navigation`, context => {
    const dom = new JSDOM(readFileSync(new URL(template, import.meta.url), "utf8"));
    context.after(() => dom.window.close());
    const document = dom.window.document;
    const runtimeNavigation = document.querySelector('nav[aria-label="Vue runtime"]');
    assert.ok(runtimeNavigation, "Missing Vue runtime navigation");
    assert.deepEqual([...runtimeNavigation.querySelectorAll("a")].map(link => link.textContent.trim()), ["Vue 2.6", "Vue 2.7", "Vue 3"]);
    const featureNavigation = document.querySelector('nav[aria-label="Demo section"]');
    assert.ok(featureNavigation, "Missing demo section navigation");
    assert.deepEqual([...featureNavigation.querySelectorAll("a")].map(link => link.textContent.trim()), ["Overview", "Unstyled + Tailwind", "Factory playground"]);
    assert.ok(runtimeNavigation.textContent.includes("Vue runtime"), "Runtime choices need a visible group label");
    assert.ok(featureNavigation.classList.contains("demo-feature-navigation"), "Feature links must be visually separate from runtime tabs");
    assert.equal(featureNavigation.classList.contains("demo-navigation"), false);
    assert.ok(featureNavigation.textContent.includes("Feature demos"), "Feature links need an explicit purpose");
    assert.equal(document.querySelector("header nav"), runtimeNavigation);
    for (const link of document.querySelectorAll("nav a")) assert.equal(link.hasAttribute("target"), false);
  });
}

test("theme controls identify their scope and stay with the affected preview", context => {
  const dom = new JSDOM(readFileSync(new URL("themes.html", import.meta.url), "utf8"));
  context.after(() => dom.window.close());
  const document = dom.window.document;
  const rawCard = document.querySelector("#themes-raw").closest(".demo-card");
  const tailwindCard = document.querySelector("#themes-tailwind-surface");
  assert.equal(document.querySelector("#themes-unstyled-toggle").closest(".demo-card"), rawCard);
  assert.equal(document.querySelector("#themes-dark-toggle").closest(".demo-card"), tailwindCard);
  const globalControls = document.querySelector('[role="group"][aria-label="All tables"]');
  assert.ok(globalControls, "Shared controls need an All tables label");
  assert.ok(globalControls.textContent.includes("All tables"));
  assert.ok(globalControls.contains(document.querySelector("#themes-fixed-toggle")));
  assert.ok(globalControls.contains(document.querySelector("#themes-many-toggle")));
  assert.equal(globalControls.querySelectorAll("button").length, 2);
});

test("dark preview keeps the Tailwind card and explanatory copy readable without changing raw tables", context => {
  const dom = new JSDOM(readFileSync(new URL("themes.html", import.meta.url), "utf8"));
  context.after(() => dom.window.close());
  const document = dom.window.document;
  const card = document.querySelector("#themes-tailwind-surface");
  const rawCard = document.querySelector("#themes-raw").closest(".demo-card");
  const rawBackground = dom.window.getComputedStyle(rawCard).backgroundColor;
  card.classList.add("dark");
  assert.equal(dom.window.getComputedStyle(card).backgroundColor, "rgb(15, 23, 42)");
  assert.equal(dom.window.getComputedStyle(card).color, "rgb(226, 232, 240)");
  assert.equal(dom.window.getComputedStyle(card.querySelector(".demo-note")).color, "rgb(203, 213, 225)");
  assert.equal(dom.window.getComputedStyle(rawCard).backgroundColor, rawBackground);
});

test("generated demo navigation preserves runtimes, sections and same-tab routes", {
  skip: !process.env.VUETABLE_NAV_MANIFEST && "Set VUETABLE_NAV_MANIFEST to verified consumer output"
}, async context => {
  const manifest = process.env.VUETABLE_NAV_MANIFEST;
  const metadata = loadManifest(manifest, dirname(manifest));
  const handler = createDemoHandler(() => metadata);
  for (const runtime of ["vue-2.6", "vue-2.7", "vue-3"]) {
    for (const section of runtime === "vue-3" ? ["", "themes/", "factory/"] : ["", "themes/"]) {
      const path = `/${runtime}/${section}`;
      const response = await request(handler, path);
      assert.equal(response.status, 200, path);
      const dom = new JSDOM(response.body, { url: `http://localhost${path}` });
      context.after(() => dom.window.close());
      const document = dom.window.document;
      const runtimeNavigation = document.querySelector('nav[aria-label="Vue runtime"]');
      const featureNavigation = document.querySelector('nav[aria-label="Demo section"]');
      assert.ok(runtimeNavigation, path);
      assert.ok(featureNavigation, path);
      const expectedSection = section === "themes/" ? "themes/" : "";
      assert.deepEqual([...runtimeNavigation.querySelectorAll("a")].map(link => link.getAttribute("href")), [
        `/vue-2.6/${expectedSection}`, `/vue-2.7/${expectedSection}`, `/vue-3/${section}`
      ], path);
      assert.equal(runtimeNavigation.querySelectorAll('[aria-current="page"]').length, 1, path);
      assert.equal(runtimeNavigation.querySelector('[aria-current="page"]').getAttribute("data-demo-runtime"), runtime, path);
      assert.deepEqual([...featureNavigation.querySelectorAll("a")].map(link => link.getAttribute("href")), [
        `/${runtime}/`, `/${runtime}/themes/`, ...(runtime === "vue-3" ? ["/vue-3/factory/"] : [])
      ], path);
      assert.equal(featureNavigation.querySelectorAll('[aria-current="page"]').length, 1, path);
      assert.equal(featureNavigation.querySelector('[aria-current="page"]').getAttribute("href"), path, path);
      for (const link of document.querySelectorAll("nav a")) {
        assert.equal(link.hasAttribute("target"), false, path);
        assert.equal((await request(handler, link.getAttribute("href"))).status, 200, link.href);
      }
    }
  }
});

test("theme routes serve each verified runtime and reject unrelated files", async context => {
  const { root, manifest, metadata } = fixture(context);
  for (const consumer of metadata.consumers) {
    for (const asset of ["themes.html", "themes.js", "themes.css"]) {
      writeFileSync(join(consumer.directory, asset), `${consumer.name}:${asset}`);
    }
  }
  const handler = createDemoHandler(() => loadManifest(manifest, root));
  for (const consumer of metadata.consumers) {
    assert.equal((await request(handler, `/${consumer.name}/themes`)).headers.Location, `/${consumer.name}/themes/`);
    assert.equal((await request(handler, `/${consumer.name}/themes/`)).body, `${consumer.name}:themes.html`);
    assert.equal((await request(handler, `/${consumer.name}/themes/themes.js`)).status, 200);
    assert.equal((await request(handler, `/${consumer.name}/themes/themes.css`)).status, 200);
    assert.equal((await request(handler, `/${consumer.name}/themes/package.json`)).status, 404);
  }
});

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

test("factory routes expose only Vue 3 showcase assets with the same file guards", async context => {
  const { root, manifest, metadata } = fixture(context);
  const handler = createDemoHandler(() => loadManifest(manifest, root));
  assert.equal((await request(handler, "/vue-3/factory")).headers.Location, "/vue-3/factory/");
  for (const [path, asset, type] of [["", "factory-showcase.html", "html"], ["index.html", "factory-showcase.html", "html"], ["factory-showcase.js", "factory-showcase.js", "javascript"], ["factory-showcase.css", "factory-showcase.css", "css"]]) {
    const response = await request(handler, `/vue-3/factory/${path}?cache=1`);
    assert.equal(response.status, 200);
    assert.equal(response.body, `vue-3:${asset}`);
    assert.ok(response.headers["Content-Type"].includes(type));
    assert.equal(response.headers["X-Content-Type-Options"], "nosniff");
  }
  assert.equal((await request(handler, "/vue-3/factory/", "HEAD")).body, "");
  assert.equal((await request(handler, "/vue-3/factory/", "POST")).status, 405);
  for (const path of ["/vue-2.6/factory/", "/vue-2.7/factory/", "/vue-3/factory/package.json", "/vue-3/factory/../package.json", "/vue-3/factory/%2e%2e/browser.js", "/vue-3/factory/factory.html"]) {
    assert.equal((await request(handler, path)).status, 404, path);
  }
  const bundle = join(metadata.consumers[2].directory, "factory-showcase.js");
  rmSync(bundle);
  symlinkSync(join(metadata.consumers[2].directory, "package.json"), bundle);
  assert.equal((await request(handler, "/vue-3/factory/factory-showcase.js")).status, 404);
});

test("fresh packed interactive factory supports controls and measured listener comparison", {
  skip: !process.env.VUETABLE_FACTORY_CONSUMER && "Run through verify-consumers.mjs for the fresh packed UI smoke check"
}, async context => {
  const directory = process.env.VUETABLE_FACTORY_CONSUMER;
  const dom = new JSDOM(readFileSync(join(directory, "factory-showcase.html"), "utf8"), { runScripts: "outside-only", pretendToBeVisual: true, url: "http://localhost/vue-3/factory/" });
  context.after(() => dom.window.close());
  const errors = [];
  dom.window.addEventListener("error", event => errors.push(event.error));
  dom.window.eval(readFileSync(join(directory, "factory-showcase.js"), "utf8"));
  const document = dom.window.document;
  const settle = () => new Promise(resolve => setTimeout(resolve, 20));
  const click = async selector => { const control = document.querySelector(selector); assert.ok(control, selector); control.click(); await settle(); };
  await settle();
  assert.equal(document.querySelectorAll("#orders tbody tr").length, 4);
  assert.match(document.querySelector("#page-summary").textContent, /1–4 of 12/);
  await click('#orders tbody input[type="checkbox"]');
  assert.match(document.querySelector("#selection-summary").textContent, /1 selected/);
  assert.equal(document.querySelector('#orders tbody input[type="checkbox"]').checked, true);
  assert.equal(document.querySelector('#orders thead input[type="checkbox"]').indeterminate, true);
  await click('#orders thead input[type="checkbox"]');
  assert.match(document.querySelector("#selection-summary").textContent, /4 selected/);
  assert.ok([...document.querySelectorAll('#orders tbody input[type="checkbox"]')].every(input => input.checked));
  await click("#clear-selection");
  assert.match(document.querySelector("#selection-summary").textContent, /0 selected/);
  await click("#next-page");
  assert.match(document.querySelector("#page-summary").textContent, /5–8 of 12/);
  await click("#previous-page");
  const select = document.querySelector("#per-page");
  select.value = "6";
  select.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
  await settle();
  assert.equal(document.querySelectorAll("#orders tbody tr").length, 6);
  await click("#orders th.sortable");
  assert.match(document.querySelector("#sort-summary").textContent, /asc/);
  assert.match(document.querySelector("#orders tbody tr").textContent, /Amelia Brooks/);
  await click("#orders th.sortable");
  assert.match(document.querySelector("#sort-summary").textContent, /desc/);
  assert.match(document.querySelector("#orders tbody tr").textContent, /Sophia Martin/);
  await click('#orders button[data-action="detail"]');
  assert.match(document.querySelector("#orders .vuetable-detail-row").textContent, /Table ref connected/);
  await click('#orders button[data-action="custom"]');
  assert.match(document.querySelector("#event-log").textContent, /orders:row-action/);
  await click("#run-comparison");
  assert.equal(document.querySelector("#factory-delta").textContent, "0");
  assert.equal(document.querySelector("#generic-delta").textContent, "0");
  await click("#generic-comparison tbody tr");
  assert.match(document.querySelector("#latest-handler").textContent, /Generic listener revision 5/);
  await click("#factory-comparison tbody tr");
  assert.match(document.querySelector("#latest-handler").textContent, /5/);
  await click("#run-comparison");
  assert.equal(document.querySelector("#generic-delta").textContent, "0");
  assert.equal(document.querySelector("#factory-delta").textContent, "0");
  await click("#generic-comparison tbody tr");
  assert.match(document.querySelector("#latest-handler").textContent, /Generic listener revision 10/);
  await click("#factory-comparison tbody tr");
  assert.match(document.querySelector("#latest-handler").textContent, /10/);
  assert.match(document.querySelector("#runtime-status").textContent, /No runtime errors/);
  assert.ok(document.querySelectorAll("#event-log li").length <= 12);
  assert.match(document.querySelector("#ref-status").textContent, /Public ref verified/);
  assert.deepEqual(errors, []);
  for (const runtime of ["vue-2.6", "vue-2.7", "vue-3"]) assert.ok(document.querySelector(`a[href="/${runtime}/"]`));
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
