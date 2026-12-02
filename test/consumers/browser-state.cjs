const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { join } = require("node:path");
const tooling = createRequire(join(process.argv[2], "package.json"));
const { JSDOM } = tooling("jsdom");
const dom = new JSDOM(`<!doctype html><html><body>
  <div id="table"></div><div id="status"></div><pre id="result"></pre>
  <button id="replace"></button><button id="select"></button>
  <button id="clear"></button><button id="reload"></button><button id="detail"></button>
  <div id="columns-table"></div><div id="columns-status"></div><pre id="columns-result"></pre>
  <button id="columns-reorder" aria-pressed="false"></button><button id="columns-toggle" aria-pressed="true"></button><button id="columns-update"></button>
  <div id="layout-table"></div><div id="layout-status"></div><pre id="layout-result"></pre>
  <button id="layout-hide" aria-pressed="true"></button><button id="layout-reorder" aria-pressed="false"></button><button id="layout-caption" aria-pressed="false"></button>
  <button id="layout-fixed" aria-pressed="false"></button><button id="layout-overflow" aria-pressed="false"></button>
  <div id="pinned-container"><div id="pinned-table"></div></div><div id="pinned-status"></div><pre id="pinned-result"></pre>
  <button id="pinned-left" aria-pressed="true"></button><button id="pinned-right" aria-pressed="true"></button><button id="pinned-hide" aria-pressed="true"></button>
  <button id="pinned-reorder" aria-pressed="false"></button><button id="pinned-fixed" aria-pressed="false"></button><button id="pinned-narrow" aria-pressed="false"></button><button id="pinned-declarations" aria-pressed="false"></button>
  <button id="pinned-preserve" aria-pressed="false"></button>
  <button id="pinned-ranks" aria-pressed="false"></button>
</body></html>`, { url: "http://localhost/", pretendToBeVisual: true });
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}
for (const name of ["requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name].bind(dom.window) });
}
require.extensions[".css"] = () => {};

async function verify () {
  const Vue = require("vue");
  require("./browser.cjs");
  await Vue.nextTick();
  const rows = [{ id: 1, code: "First row", amount: 100 }, { id: 2, code: "Second row", amount: 200 }];
  function assertState (selected, events, message) {
    assert.deepEqual(JSON.parse(document.getElementById("result").textContent), {
      vue: Vue.version,
      rows,
      selected,
      events,
      errors: []
    }, message);
    assert.deepEqual(Array.from(document.querySelectorAll("tbody input[type=checkbox]"), checkbox => checkbox.checked),
      rows.map(row => selected.includes(row.id)), `${message}: rendered row selection`);
    assert.ok(Array.from(document.querySelectorAll("tbody input[type=checkbox]"), checkbox => !checkbox.indeterminate)
      .every(Boolean), `${message}: row checkboxes must never show page-level indeterminate state`);
    const header = document.querySelector("thead input[type=checkbox]");
    assert.equal(header.checked, selected.length > 0, `${message}: rendered header selection`);
    assert.equal(header.indeterminate, selected.length > 0 && selected.length < rows.length,
      `${message}: rendered partial selection`);
  }
  async function changeCheckbox (selector, checked) {
    const element = document.querySelector(selector);
    assert.ok(element, `Missing control: ${selector}`);
    element.checked = checked;
    element.dispatchEvent(new window.Event("change", { bubbles: true }));
    await Vue.nextTick();
    await Vue.nextTick();
  }
  assertState([], 0, "Initial report");
  await changeCheckbox("tbody input[type=checkbox]", true);
  assertState([1], 0, "Native row checkbox must refresh JSON without counting a custom event");
  await changeCheckbox("thead input[type=checkbox]", true);
  assertState([1, 2], 0, "Native header select-all must refresh JSON");
  await changeCheckbox("thead input[type=checkbox]", false);
  assertState([], 0, "Native header clear must refresh JSON");
  document.getElementById("select").click();
  await Vue.nextTick();
  assertState([1], 1, "Custom selection must increment only the custom-event counter");
  await changeCheckbox("thead input[type=checkbox]", true);
  assertState([1, 2], 1, "Native selection must preserve the custom-event counter");
  await changeCheckbox("thead input[type=checkbox]", false);
  assertState([], 1, "Native clearing must preserve the custom-event counter");
  assert.equal(document.getElementById("status").textContent, "PASS: mounted package root without runtime errors");
  const amountButton = document.getElementById("columns-toggle");
  assert.equal(amountButton.getAttribute("aria-pressed"), "true");
  for (const visible of [false, true]) {
    amountButton.click();
    await Vue.nextTick();
    await Vue.nextTick();
    assert.equal(amountButton.getAttribute("aria-pressed"), String(visible));
    assert.equal(JSON.parse(document.getElementById("columns-result").textContent).amountVisible, visible);
    assert.equal(document.getElementById("columns-table").textContent.includes("$125.00"), visible);
  }
  const layoutRoot = () => document.getElementById("layout-table");
  const groupSpans = () => Array.from(layoutRoot().querySelectorAll(".vuetable-header-groups th[scope=colgroup]"), cell => [cell.textContent.trim(), cell.colSpan]);
  async function layoutClick (name) {
    const button = document.getElementById(`layout-${name}`);
    const previous = button.getAttribute("aria-pressed");
    button.click();
    await Vue.nextTick();
    await Vue.nextTick();
    assert.equal(button.getAttribute("aria-pressed"), String(previous !== "true"));
  }
  assert.deepEqual(groupSpans(), [["", 1], ["Traffic", 2], ["Finance", 1]]);
  assert.equal(document.getElementById("layout-hide").getAttribute("aria-pressed"), "true");
  await layoutClick("hide");
  assert.equal(document.getElementById("layout-hide").getAttribute("aria-pressed"), "false");
  assert.equal(layoutRoot().querySelector('[data-layout-row="subheader"]').textContent.includes("Conversions"), false);
  assert.deepEqual(groupSpans(), [["", 1], ["Traffic", 1], ["Finance", 1]]);
  await layoutClick("hide");
  await layoutClick("reorder");
  assert.deepEqual(groupSpans(), [["", 1], ["Traffic", 1], ["Finance", 1], ["Traffic", 1]]);
  await layoutClick("caption");
  assert.deepEqual(groupSpans(), [["", 1], ["Audience", 1], ["Finance", 1], ["Audience", 1]]);
  await layoutClick("fixed");
  assert.equal(layoutRoot().querySelectorAll(".vuetable-head-wrapper thead").length, 1);
  assert.equal(layoutRoot().querySelectorAll('[data-layout-row="subheader"]').length, 1);
  assert.equal(layoutRoot().querySelectorAll('[data-layout-row="totals"]').length, 1);
  await layoutClick("overflow");
  assert.equal(layoutRoot().querySelectorAll("tbody > tr").length, 20);
  assert.deepEqual(JSON.parse(document.getElementById("layout-result").textContent).errors, []);
  const pinnedState = () => JSON.parse(document.getElementById("pinned-result").textContent);
  function assertPinnedCells (count) {
    const root = document.getElementById("pinned-table");
    const rows = [
      root.querySelector("thead tr:not(.vuetable-header-groups)"),
      root.querySelector("tbody tr"),
      root.querySelector('[data-pinned-row="header"]'),
      root.querySelector('[data-pinned-row="footer"]')
    ];
    for (const row of rows) {
      assert.ok(row, "Pinned demo row is rendered");
      const cells = row.querySelectorAll(".vuetable-fixed-column");
      assert.equal(cells.length, count);
      assert.ok(Array.from(cells).every(cell => cell.style.position === "sticky" && (cell.style.left !== "" || cell.style.right !== "")));
    }
  }
  async function pinnedClick (name) {
    const button = document.getElementById(`pinned-${name}`);
    const previous = button.getAttribute("aria-pressed");
    button.click();
    await Vue.nextTick();
    await Vue.nextTick();
    assert.equal(button.getAttribute("aria-pressed"), String(previous !== "true"));
  }
  assert.equal(pinnedState().visible.filter(field => field.fixed === "left").length, 2);
  assert.equal(pinnedState().visible.filter(field => field.fixed === "right").length, 2);
  assertPinnedCells(4);
  await pinnedClick("reorder");
  assert.deepEqual(pinnedState().visible.map(field => field.name), ["id", "customer", "channel", "country", "clicks", "leads", "cost", "revenue"]);
  await pinnedClick("preserve");
  assert.deepEqual(pinnedState().visible.map(field => field.name), ["id", "channel", "revenue", "customer", "country", "clicks", "cost", "leads"]);
  await pinnedClick("preserve");
  await pinnedClick("reorder");
  await pinnedClick("ranks");
  assert.deepEqual(pinnedState().visible.map(field => field.name), ["customer", "id", "channel", "country", "clicks", "leads", "revenue", "cost"]);
  await pinnedClick("ranks");
  await pinnedClick("hide");
  assertPinnedCells(3);
  for (const name of ["reorder", "fixed", "narrow", "declarations"]) await pinnedClick(name);
  assertPinnedCells(3);
  for (const name of ["left", "right"]) await pinnedClick(name);
  assertPinnedCells(0);
  assert.equal(pinnedState().visible.length, 7);
  assert.equal(pinnedState().visible.some(field => field.fixed), false);
  for (const name of ["left", "right", "hide"]) await pinnedClick(name);
  assert.equal(pinnedState().visible.length, 8);
  assert.equal(pinnedState().visible.filter(field => field.fixed === "left").length, 2);
  assert.equal(pinnedState().visible.filter(field => field.fixed === "right").length, 2);
  assertPinnedCells(4);
  assert.deepEqual(pinnedState().errors, []);
  console.log(`PASS pinned-column demo controls on Vue ${Vue.version}`);
  console.log(`PASS grouped-layout demo controls on Vue ${Vue.version}`);
  console.log(`PASS browser selection state on Vue ${Vue.version}`);
}

verify().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => dom.window.close());
