const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { join } = require("node:path");
const { JSDOM } = createRequire(join(process.argv[2], "package.json"))("jsdom");
const example = process.argv[3];
const sortReset = process.argv[4] === "reset";
const dom = new JSDOM('<section id="docs-example" hidden><div id="docs-table"></div><pre id="docs-example-state" hidden></pre></section>', {
  url: `http://localhost/?embed=docs&example=${example}&lang=ru${sortReset ? "&sort-reset=1" : ""}`, pretendToBeVisual: true
});
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}
for (const name of ["requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name].bind(dom.window) });
}
require.extensions[".css"] = () => {};

async function verify () {
  const Vue = require("vue");
  const fixture = require("./docs-browser.cjs");
  const settle = async () => { await Vue.nextTick(); await Vue.nextTick(); await Vue.nextTick(); };
  const state = () => JSON.parse(document.getElementById("docs-example-state").textContent);
  await settle();
  assert.equal(document.getElementById("docs-example").hidden, false);
  assert.equal(state().example, example);
  assert.equal(document.querySelectorAll("table").length, 1);
  assert.deepEqual([...document.querySelectorAll("th")].map(cell => cell.textContent.trim()).filter(Boolean),
    example === "sorting" || example === "pagination" ? ["Name", "Amount"] : ["Name", "Email"]);
  assert.equal(state().rows.length, example === "pagination" ? 3 : example === "sorting" ? 6 : 4);
  if (example === "sorting") {
    const reset = document.querySelector(".actions > button");
    assert.equal(reset.textContent.trim(), "Reset sorting");
    const header = [...document.querySelectorAll("th")].find(cell => cell.textContent.trim() === "Amount");
    assert.equal(document.querySelectorAll("th svg.sort-icon").length, 2);
    assert.equal(header.querySelector("svg").getAttribute("data-direction"), "none");
    header.click();
    await settle();
    assert.equal(header.querySelector("svg").getAttribute("data-direction"), "asc");
    assert.deepEqual(state().rows.map(row => row.amount), [65, 80, 125, 190, 240, 310]);
    header.click();
    await settle();
    assert.equal(header.querySelector("svg").getAttribute("data-direction"), "desc");
    assert.deepEqual(state().rows.map(row => row.amount), [310, 240, 190, 125, 80, 65]);
    header.click();
    await settle();
    assert.equal(header.querySelector("svg").getAttribute("data-direction"), sortReset ? "none" : "asc");
    if (sortReset) assert.deepEqual(state().rows.map(row => row.id), [1, 2, 3, 4, 5, 6]);
    else assert.deepEqual(state().rows.map(row => row.amount), [65, 80, 125, 190, 240, 310]);
    header.click();
    await settle();
    assert.equal(header.querySelector("svg").getAttribute("data-direction"), sortReset ? "asc" : "desc");
    assert.deepEqual(state().rows.map(row => row.amount), sortReset ? [65, 80, 125, 190, 240, 310] : [310, 240, 190, 125, 80, 65]);
    reset.click();
    await settle();
    assert.equal(header.querySelector("svg").getAttribute("data-direction"), "none");
    assert.deepEqual(state().rows.map(row => row.id), [1, 2, 3, 4, 5, 6]);
    assert.deepEqual(fixture.rows.map(row => row.id), [1, 2, 3, 4, 5, 6], "local-sort must not mutate the source array");
  }
  if (example === "selection") {
    assert.equal(document.querySelector("button").textContent.trim(), "Clear selection");
    assert.equal(document.querySelector('[role="status"]').textContent.trim(), "Selected: 0");
    const checkbox = document.querySelector("tbody input");
    checkbox.checked = true;
    checkbox.dispatchEvent(new window.Event("change", { bubbles: true }));
    await settle();
    assert.deepEqual(state().selected, [1]);
    assert.match(document.querySelector('[role="status"]').textContent, /Selected: 1/);
    document.querySelector("button").click();
    await settle();
    assert.deepEqual(state().selected, []);
    assert.equal(document.querySelector('[role="status"]').textContent.trim(), "Selected: 0");
  }
  if (example === "pagination") {
    const navigation = label => {
      const link = document.querySelector(`.demo-pagination [aria-label="${label} page"]`);
      assert.ok(link, "The example must use the library paginator");
      return link;
    };
    const verifyPage = page => {
      assert.equal(state().page, page);
      assert.equal(document.querySelector('[role="status"]').textContent.trim(), `Page ${page} of 6`);
      assert.deepEqual(state().rows.map(row => row.id), [page * 3 - 2, page * 3 - 1, page * 3]);
    };
    verifyPage(1);
    navigation("Previous").click();
    await settle();
    verifyPage(1);
    for (let page = 2; page <= 6; page++) {
      navigation("Next").click();
      await settle();
      verifyPage(page);
    }
    navigation("Next").click();
    await settle();
    verifyPage(6);
    for (let page = 5; page >= 1; page--) {
      navigation("Previous").click();
      await settle();
      verifyPage(page);
    }
    navigation("Last").click();
    await settle();
    verifyPage(6);
    navigation("First").click();
    await settle();
    verifyPage(1);
    const toggle = document.querySelector('button[aria-pressed]');
    assert.equal(toggle.textContent.trim(), "Custom buttons");
    assert.equal(toggle.getAttribute("aria-pressed"), "false");
    [...document.querySelectorAll(".demo-pagination a")].find(link => link.textContent.trim() === "3").click();
    await settle();
    verifyPage(3);
    const pager = fixture.owner.$refs.docsPager;
    toggle.click();
    await settle();
    assert.equal(fixture.owner.$refs.docsPager, pager, "Toggling must reuse the paginator");
    assert.equal(toggle.getAttribute("aria-pressed"), "true");
    verifyPage(3);
    assert.equal(document.querySelectorAll(".demo-pagination a").length, 0);
    assert.equal(document.querySelector('.demo-pagination button[aria-current="page"]').textContent.trim(), "3");
    for (const label of ["Previous", "Next"]) assert.ok(navigation(label).querySelector("svg"));
    navigation("Next").click();
    await settle();
    verifyPage(4);
    navigation("Last").click();
    await settle();
    verifyPage(6);
    for (const label of ["Next", "Last"]) {
      assert.equal(navigation(label).disabled, true);
      navigation(label).click();
      await settle();
      verifyPage(6);
    }
    navigation("First").click();
    await settle();
    verifyPage(1);
    for (const label of ["Previous", "First"]) {
      assert.equal(navigation(label).disabled, true);
      navigation(label).click();
      await settle();
      verifyPage(1);
    }
    document.querySelector('.demo-pagination button[aria-label="Page 3"]').click();
    await settle();
    verifyPage(3);
    navigation("Previous").click();
    await settle();
    verifyPage(2);
    toggle.click();
    await settle();
    assert.equal(toggle.getAttribute("aria-pressed"), "false");
    assert.equal(fixture.owner.$refs.docsPager, pager);
    verifyPage(2);
    assert.equal(document.querySelectorAll(".demo-pagination button").length, 0);
    navigation("Next").click();
    await settle();
    verifyPage(3);
  }
  assert.deepEqual(fixture.errors, []);
  console.log(`PASS integrated ${example}${example === "sorting" ? sortReset ? " reset" : " double" : ""} example on Vue ${Vue.version}`);
}

verify().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => dom.window.close());
