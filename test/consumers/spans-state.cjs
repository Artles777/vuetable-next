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
const fixture = require("./spans-browser.cjs");
const settle = () => new Promise(resolve => setTimeout(resolve, 40));
const bodyRows = kind => [...document.querySelectorAll(`#spans-${kind} tbody tr[item-index]`)];
const assertGrid = (kind, width) => {
  const rows = bodyRows(kind);
  const occupied = rows.map(() => Array(width).fill(false));
  rows.forEach((row, rowIndex) => {
    let column = 0;
    for (const cell of row.cells) {
      while (occupied[rowIndex][column]) column++;
      assert.ok(column + cell.colSpan <= width, `${kind}: colspan exceeds displayed grid`);
      assert.ok(rowIndex + cell.rowSpan <= rows.length, `${kind}: rowspan exceeds displayed grid`);
      for (let vertical = rowIndex; vertical < rowIndex + cell.rowSpan; vertical++) {
        for (let horizontal = column; horizontal < column + cell.colSpan; horizontal++) {
          assert.equal(occupied[vertical][horizontal], false, `${kind}: overlapping cell at ${vertical}/${horizontal}`);
          occupied[vertical][horizontal] = true;
        }
      }
      column += cell.colSpan;
    }
  });
  assert.ok(occupied.every(row => row.every(Boolean)), `${kind}: holes in merged grid`);
};
const click = async id => { document.getElementById(id).click(); await settle(); };
async function verify () {
  await settle();
  assert.equal(bodyRows("vertical").length, 6);
  assert.equal(bodyRows("vertical")[0].cells[0].rowSpan, 3);
  assert.equal(bodyRows("vertical")[1].cells.length, 4);
  assert.equal(bodyRows("horizontal")[0].cells[0].colSpan, 3);
  assert.match(bodyRows("horizontal")[0].querySelector("strong").textContent, /consolidated report/);
  assert.equal(bodyRows("block")[0].cells[0].rowSpan, 2);
  assert.equal(bodyRows("block")[0].cells[0].colSpan, 2);
  const total = document.querySelector("[data-span-total]");
  assert.equal(total.rowSpan, 2);
  assert.equal(total.colSpan, 2);
  for (const kind of ["vertical", "horizontal", "block"]) assertGrid(kind, kind === "horizontal" ? 4 : 5);
  for (const id of ["spans-hide", "spans-reorder", "spans-sort", "spans-fixed"]) {
    await click(id);
    for (const kind of ["vertical", "horizontal", "block"]) assertGrid(kind, kind === "horizontal" ? 3 : 4);
  }
  assert.match(bodyRows("vertical")[0].textContent, /South/);
  await click("spans-off");
  for (const kind of ["vertical", "horizontal", "block"]) {
    assert.ok(bodyRows(kind).every(row => row.cells.length === (kind === "horizontal" ? 3 : 4)));
    assert.ok(bodyRows(kind).every(row => [...row.cells].every(cell => cell.colSpan === 1 && cell.rowSpan === 1)));
  }
  await click("spans-off");
  for (const kind of ["vertical", "horizontal", "block"]) assertGrid(kind, kind === "horizontal" ? 3 : 4);
  assert.deepEqual(fixture.errors, []);
  console.log(`PASS packed cell spans ${require("vue").version}: object, named-slot and factory/declarative grids; hide, reorder, reverse, fixed header, disable/restore, two-row totals.`);
}
verify().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => dom.window.close());
