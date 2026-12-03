const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const tooling = createRequire(join(process.argv[2], "package.json"));
const consumer = createRequire(join(process.argv[3] || __dirname, "package.json"));
const { JSDOM } = tooling("jsdom");
const dom = new JSDOM(readFileSync(join(process.argv[2], "demo/themes.html"), "utf8"), {
  url: "http://localhost/",
  pretendToBeVisual: true
});
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}
for (const name of ["requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name].bind(dom.window) });
}
const Vue = consumer("vue");
const warnings = [];
if (Vue.config) Vue.config.warnHandler = message => warnings.push(message);
const { buildSync } = tooling("esbuild");
const bundle = buildSync({
  stdin: { contents: readFileSync(join(process.argv[2], "test/consumers/themes.cjs"), "utf8"), resolveDir: process.argv[3] || __dirname },
  bundle: true,
  platform: "node",
  format: "cjs",
  write: false,
  packages: "external",
  loader: { ".css": "empty" }
});
const loadDemo = new Function("require", bundle.outputFiles[0].text);
loadDemo(name => name.endsWith(".css") ? undefined : consumer(name));

async function verify () {
  const settle = async () => {
    await Vue.nextTick();
    await new Promise(resolve => setTimeout(resolve, 0));
    await Vue.nextTick();
  };
  const result = () => JSON.parse(document.getElementById("themes-result").textContent);
  const toggle = async name => {
    await document.getElementById(`themes-${name}-toggle`).onclick();
    await settle();
  };
  const rowCounts = () => Array.from(document.querySelectorAll(".vuetable-body-wrapper"), body => body.querySelectorAll("tbody tr").length);
  await settle();
  assert.equal(result().rows, 2);
  await toggle("fixed");
  await toggle("many");
  assert.equal(result().fixed, true);
  assert.equal(result().rows, 20, JSON.stringify({ result: result(), warnings }));
  assert.deepEqual(rowCounts(), [20, 20, 20]);
  assert.equal(document.querySelectorAll(".vuetable-head-wrapper").length, 3);
  const tailwindTable = document.getElementById("themes-tailwind-surface");
  const checkbox = tailwindTable.querySelector("tbody input[type=checkbox]");
  checkbox.checked = true;
  checkbox.dispatchEvent(new Event("change", { bubbles: true }));
  await settle();
  assert.deepEqual(result().selected, [1]);
  const sortHeader = Array.from(tailwindTable.querySelectorAll("thead th")).find(header => header.textContent.includes("Campaign"));
  sortHeader.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await settle();
  const { tailwind } = consumer("vuetable-next/themes/tailwind");
  assert.ok(tailwind.table.ascendingClass.split(" ").every(name => sortHeader.classList.contains(name)));
  await toggle("dark");
  await toggle("unstyled");
  assert.equal(result().dark, true);
  assert.equal(result().unstyled, false);
  assert.ok(tailwindTable.classList.contains("dark"));
  assert.equal(document.querySelectorAll(".vuetable-root.vuetable-unstyled").length, 1);
  assert.ok(tailwind.table.ascendingClass.split(" ").every(name => sortHeader.classList.contains(name)));
  assert.deepEqual(result().selected, [1]);
  await toggle("many");
  await toggle("fixed");
  assert.equal(result().rows, 2);
  assert.equal(result().fixed, false);
  assert.equal(document.querySelectorAll(".vuetable-head-wrapper").length, 0);
  assert.deepEqual(result().errors, []);
  assert.deepEqual(warnings, []);
  console.log(`PASS theme demo toggles, selection and sorting: Vue ${Vue.version}`);
  dom.window.close();
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
