const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const tooling = createRequire(join(process.argv[2], "package.json"));
const { JSDOM } = tooling("jsdom");
const dom = new JSDOM(readFileSync(join(process.argv[2], "demo/showcase.html"), "utf8"), { pretendToBeVisual: true, url: "http://localhost/" });
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}
for (const name of ["requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name].bind(dom.window) });
}
const fixture = require("./details-browser.cjs");
const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
const settle = async () => { for (let count = 0; count < 3; count += 1) await frame(); };
const state = () => JSON.parse(document.getElementById("details-result").textContent);
const bodyRows = () => [...document.querySelectorAll("#details-table tbody tr[item-index]")];
const details = () => [...document.querySelectorAll("#details-table [data-detail]")].map(element => Number(element.getAttribute("data-detail")));
const detailRow = id => document.querySelector(`#details-table [data-detail="${id}"]`).closest("tr");
const click = async id => { document.getElementById(id).click(); await settle(); };
const header = title => [...document.querySelectorAll("#details-table th")].find(cell => cell.textContent.trim() === title);
async function sortKeepingDetails (title) {
  const open = details().map(id => [id, detailRow(id)]);
  const expected = open.map(([id]) => id).sort();
  header(title).click();
  await frame();
  assert.deepEqual(details().sort(), expected, `sorting by ${title} never duplicates an open detail`);
  await settle();
  assert.deepEqual(details().sort(), expected, `sorting by ${title} keeps every open detail`);
  for (const [id, element] of open) assert.ok(detailRow(id) === element, `sorting by ${title} keeps the detail row element of record ${id}`);
}
async function verify () {
  await settle();
  const original = fixture.source.map(row => ({ ...row }));
  assert.deepEqual(state().errors, []);
  assert.equal(state().mode, "accordion");
  assert.deepEqual(state().rows, [4, 2, 6, 1, 3, 5], "initial sort-order is applied locally");
  bodyRows()[0].click();
  await settle();
  bodyRows()[1].click();
  await settle();
  assert.deepEqual(details(), [2], "accordion keeps one detail");
  bodyRows()[0].click();
  await settle();
  assert.deepEqual(state().open, [4]);
  await click("details-open");
  assert.deepEqual(details(), [5], "opening every detail leaves the last one in accordion mode");
  await click("details-mode");
  assert.equal(state().mode, "multiple");
  await click("details-open");
  assert.equal(details().length, 6);
  for (let count = 0; count < 3; count += 1) await sortKeepingDetails("Name");
  assert.deepEqual(state().order, []);
  await click("details-mode");
  assert.deepEqual(state().open, [3], "switching to accordion keeps the last opened detail");
  await sortKeepingDetails("Name");
  assert.deepEqual(state().rows, [1, 5, 3, 6, 2, 4]);
  assert.deepEqual(details(), [3], "the open detail follows its record after sorting");
  await sortKeepingDetails("Name");
  await sortKeepingDetails("Name");
  assert.deepEqual(state().order, []);
  assert.deepEqual(state().rows, [1, 2, 3, 4, 5, 6], "sort-reset restores the input order");
  header("Team").click();
  await settle();
  header("Amount").dispatchEvent(new window.MouseEvent("click", { bubbles: true, altKey: true }));
  await settle();
  assert.deepEqual(state().order, ["team asc", "amount asc"]);
  assert.deepEqual(state().rows, [3, 6, 1, 4, 5, 2], "multi-sort orders by team then amount");
  await click("details-shuffle");
  assert.deepEqual(state().source, [2, 3, 4, 5, 6, 1]);
  assert.deepEqual(state().rows, [3, 6, 1, 4, 5, 2], "replaced data is re-sorted");
  await click("details-reset");
  assert.deepEqual(state().rows, [2, 3, 4, 5, 6, 1]);
  assert.deepEqual(fixture.source, original, "source records are never mutated");
  assert.match(document.getElementById("details-status").textContent, /Accordion details · open: 3 · sorted by input order · Vue /);
  assert.deepEqual(state().errors, []);
  console.log(`PASS details accordion + local sort on Vue ${require("vue").version}`);
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
