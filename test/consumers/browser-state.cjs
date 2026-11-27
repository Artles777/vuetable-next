const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { join } = require("node:path");
const tooling = createRequire(join(process.argv[2], "package.json"));
const { JSDOM } = tooling("jsdom");
const dom = new JSDOM(`<!doctype html><html><body>
  <div id="table"></div><div id="status"></div><pre id="result"></pre>
  <button id="replace"></button><button id="select"></button>
  <button id="clear"></button><button id="reload"></button><button id="detail"></button>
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
  console.log(`PASS browser selection state on Vue ${Vue.version}`);
}

verify().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => dom.window.close());
