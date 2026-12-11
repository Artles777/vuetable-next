const assert = require("node:assert/strict");

module.exports = function assertFooter (root, fields, context) {
  const cells = [...root.querySelectorAll("tfoot tr > td")];
  assert.equal(cells.length, fields.length - 1, `${context}: exactly one merged service cell`);
  assert.equal(cells[0].colSpan, 2, `${context}: Total spans handle and checkbox`);
  assert.equal(cells[0].textContent.trim(), "Total", `${context}: Total stays at the leading edge`);
  assert.ok(cells[0].classList.contains("vuetable-fixed-left"), `${context}: Total is pinned left`);
  assert.ok(cells[0].classList.contains("vuetable-fixed-footer"), `${context}: span uses footer fixed styling`);
  assert.equal(cells[0].style.position, "sticky", `${context}: Total remains sticky`);
  assert.equal(cells[0].style.left, "0px", `${context}: Total remains at the left edge`);
  assert.deepEqual(cells.map(cell => cell.getAttribute("data-dnd-footer")), [fields[0], ...fields.slice(2)], `${context}: footer follows business field order without covered service cells`);
  assert.equal(cells.reduce((width, cell) => width + cell.colSpan, 0), fields.length, `${context}: footer covers every visible column`);
  const totals = { name: "—", clicks: "828", leads: "108", revenue: "4500" };
  for (const cell of cells.slice(1)) {
    assert.equal(cell.colSpan, 1, `${context}: business totals remain individual cells`);
    assert.equal(cell.textContent.trim(), totals[cell.getAttribute("data-dnd-footer")], `${context}: value stays with its field`);
  }
  return cells;
};
