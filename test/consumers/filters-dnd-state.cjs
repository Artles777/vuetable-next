const assert = require("node:assert/strict");
const { realpathSync } = require("node:fs");
const { createRequire } = require("node:module");
const { isAbsolute, join, relative } = require("node:path");

assert.ok(process.argv[2] && process.argv[3], "Usage: node filters-dnd-state.cjs <toolingRoot> <consumerPath>");
const tooling = createRequire(join(realpathSync(process.argv[2]), "package.json"));
const consumerPath = realpathSync(process.argv[3]);
const consumer = createRequire(join(consumerPath, "package.json"));
for (const name of ["vuetable-next", "vuetable-dnd"]) {
  const installed = relative(join(consumerPath, "node_modules"), realpathSync(consumer.resolve(`${name}/package.json`)));
  assert.ok(!installed.startsWith("..") && !isAbsolute(installed), `${name} must be a packed installation, not a source alias`);
}
const { JSDOM } = tooling("jsdom");
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/", pretendToBeVisual: true });
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent", "KeyboardEvent", "CustomEvent"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}
for (const name of ["requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name].bind(dom.window) });
}
let scrolling = false;
Object.defineProperty(dom.window.HTMLElement.prototype, "scrollHeight", {
  configurable: true, get () { return scrolling && this.classList.contains("vuetable-body-wrapper") ? 400 : 0; }
});
const Vue = consumer("vue");
const composition = consumer("vue-demi");
composition.install();
const { VuetableDraggable } = consumer("vuetable-dnd");
const legacy = Vue.version.startsWith("2.");
const originalOrder = ["name", "status", "region", "amount"];
const movedOrder = ["name", "region", "status", "amount"];
const filterOptions = {
  status: [{ value: "new", label: "New" }, { value: "confirmed", label: "Confirmed" }],
  region: [{ value: "eu", label: "Europe" }, { value: "us", label: "America" }]
};
const read = holder => holder && typeof holder === "object" && "value" in holder ? holder.value : holder;
const settle = async () => {
  await composition.nextTick();
  await new Promise(resolve => setTimeout(resolve, 10));
  await composition.nextTick();
};
async function until (condition, message, diagnostic = () => null) {
  for (let attempt = 0; attempt < 100; attempt++) {
    await settle();
    if (condition()) return;
  }
  assert.fail(`${message}${diagnostic() ? ` (${diagnostic().message})` : ""}`);
}

async function mount ({ filtered = false, grouped = false, fixed = false, controlled = false, handle = false } = {}) {
  const definitions = originalOrder.map(name => ({
    name, title: name[0].toUpperCase() + name.slice(1), group: name === "amount" ? "Totals" : "Details",
    ...filtered && filterOptions[name] ? { filter: { options: filterOptions[name] } } : {}
  }));
  const fields = handle ? ["__handle", ...definitions] : definitions;
  const state = composition.reactive({
    rows: [
      { id: 1, name: "Ada", status: "new", region: "eu", amount: 10 },
      { id: 2, name: "Grace", status: "confirmed", region: "us", amount: 20 },
      { id: 3, name: "Lin", status: "new", region: "us", amount: 30 }
    ],
    filters: {}, order: originalOrder.slice(), acceptFilters: true, acceptOrder: true
  });
  const events = { filters: [], changes: [], orders: [], columns: [] };
  const errors = [];
  const listeners = {
    "update:rows": next => { state.rows = next; },
    "update:columnOrder": next => { events.orders.push([...next]); if (controlled && state.acceptOrder) state.order = [...next]; },
    "column-reorder": event => { events.columns.push([...event.order]); },
    "update:columnFilters": next => { events.filters.push(JSON.parse(JSON.stringify(next))); if (state.acceptFilters) state.filters = next; },
    "vuetable:filter-change": (_next, metadata) => { events.changes.push([metadata.reason, metadata.field]); }
  };
  const reference = composition.ref(null);
  const component = { render (createElement) {
    const element = legacy ? createElement : Vue.h;
    const control = (scope, slot, value) => {
      const attributes = { type: "button", "data-filter": scope.field.name, "data-slot": slot };
      const apply = () => scope.setValue([value]);
      return element("button", legacy ? { attrs: attributes, on: { click: apply } } : { ...attributes, onClick: apply }, scope.value.join(",") || "All");
    };
    const slots = filtered ? {
      filter: scope => control(scope, "general", "new"),
      "filter-region": scope => control(scope, "region", "eu"),
      filterSummary: scope => element("p", { class: "summary" }, `Active filters: ${scope.activeFilters.length}`)
    } : {};
    const props = {
      rows: state.rows, fields, columnDrag: true,
      ...filtered ? { columnFilters: state.filters } : {},
      ...grouped ? { groupBy: "group" } : {},
      ...fixed ? { tableHeight: "200px" } : {},
      ...controlled ? { columnOrder: state.order } : {}
    };
    if (legacy) return element(VuetableDraggable, { ref: "draggable", props, on: listeners, scopedSlots: slots });
    return element(VuetableDraggable, {
      ...props, ref: reference,
      ...Object.fromEntries(Object.entries(listeners).map(([name, handler]) => [`on${name[0].toUpperCase()}${name.slice(1)}`, handler]))
    }, slots);
  } };
  const container = document.createElement("div");
  document.body.appendChild(container);
  let app;
  let instance;
  if (legacy) {
    Vue.config.errorHandler = error => errors.push(error);
    instance = new Vue(component).$mount(container);
  } else {
    app = Vue.createApp(component);
    app.config.errorHandler = error => errors.push(error);
    instance = app.mount(container);
  }
  const draggable = () => legacy ? instance.$refs.draggable : reference.value;
  const table = () => draggable().table;
  const root = () => table().$el;
  const head = () => root().querySelector(fixed ? ".vuetable-head-wrapper > table > thead" : ".vuetable-body-wrapper > table > thead");
  const leaf = () => head().children[grouped ? 1 : 0];
  const filterRow = () => head().children[grouped ? 2 : 1] || null;
  const columnHandles = () => [...leaf().querySelectorAll(".vuetable-column-drag-handle")];
  const columnsReady = () => read(draggable().columns.ready) === true;
  const press = async (identity, key) => {
    const button = columnHandles().find(candidate => candidate.getAttribute("data-column-identity") === identity);
    assert.ok(button && !button.disabled, `${identity} has an enabled column handle`);
    button.focus();
    button.dispatchEvent(new KeyboardEvent("keydown", { key, altKey: true, bubbles: true }));
    await settle();
  };
  await settle();
  return {
    state, events, errors, draggable, table, root, head, leaf, filterRow, columnHandles, columnsReady, press,
    columnError: () => read(draggable().columns.error),
    rowReady: () => read(draggable().ready) === true,
    rowError: () => read(draggable().error),
    order: () => Array.from(table().tableFields, field => field.name).filter(name => originalOrder.includes(name)),
    identities: () => columnHandles().map(button => button.getAttribute("data-column-identity")),
    controls: () => [...filterRow().children].filter(cell => !cell.classList.contains("vuetable-th-gutter"))
      .map(cell => cell.querySelector("[data-filter]")?.getAttribute("data-filter") || null),
    visibleRows: () => Array.from(table().tableData, row => row.id),
    enabledRowHandles: () => [...root().querySelectorAll("tbody .vuetable-drag-handle")].filter(button => !button.disabled),
    destroy () {
      if (legacy) { const element = instance.$el; instance.$destroy(); element.remove(); }
      else { app.unmount(); container.remove(); }
    }
  };
}

async function verifyColumns (layout) {
  const { filtered, grouped, fixed, gutter } = layout;
  const label = `FILTER-DND-01 Vue ${Vue.version} ${filtered ? "filter row" : "no filters"}${grouped ? " + groups" : ""}${fixed ? " + fixed header" : ""}${gutter ? " + scrollbar gutter" : ""}`;
  scrolling = !!gutter;
  const fixture = await mount(layout);
  const verifyHeader = order => {
    assert.equal(fixture.columnError(), null, `${label}: no column diagnostic`);
    assert.equal(fixture.head().children.length, 1 + Number(grouped) + Number(filtered), `${label}: rendered header rows`);
    assert.equal(fixture.root().querySelectorAll(".vuetable-filter-row").length, Number(filtered), `${label}: rendered filter rows`);
    assert.deepEqual(fixture.order(), order, `${label}: table column order`);
    assert.deepEqual(fixture.identities(), order, `${label}: every leaf header owns its handle`);
    if (grouped) assert.ok(fixture.head().children[0].classList.contains("vuetable-header-groups"), `${label}: group row stays first`);
    if (!filtered) return;
    assert.ok(fixture.filterRow().classList.contains("vuetable-filter-row"), `${label}: filter row follows the leaf headers`);
    assert.equal(fixture.filterRow().querySelector(".vuetable-column-drag-handle"), null, `${label}: filter cells are not draggable headers`);
    assert.deepEqual(fixture.controls(), order.map(name => filterOptions[name] ? name : null), `${label}: controls stay under their columns`);
    for (const row of [fixture.leaf(), fixture.filterRow()]) {
      assert.equal(row.querySelectorAll(".vuetable-th-gutter").length, Number(!!gutter), `${label}: header rows share the gutter`);
    }
  };
  try {
    if (gutter) await until(() => fixture.leaf().querySelector(".vuetable-th-gutter"), `${label}: scrollbar gutter must render`);
    await until(fixture.columnsReady, `${label}: column controller must become ready`, fixture.columnError);
    verifyHeader(originalOrder);
    await fixture.press("status", "ArrowRight");
    await until(fixture.columnsReady, `${label}: column controller must stay ready after a move`, fixture.columnError);
    assert.deepEqual(fixture.events.columns, [movedOrder], `${label}: one keyboard move`);
    assert.deepEqual(fixture.events.orders, [movedOrder], `${label}: one order update`);
    verifyHeader(movedOrder);
    if (grouped) {
      await fixture.press("status", "ArrowRight");
      assert.deepEqual(fixture.events.columns, [movedOrder], `${label}: columns stay inside their group`);
      verifyHeader(movedOrder);
    }
    assert.deepEqual(fixture.errors, [], label);
    console.log(`PASS ${label}`);
  } finally {
    fixture.destroy();
    scrolling = false;
  }
}

async function verifyProposals () {
  const label = `FILTER-DND-02 Vue ${Vue.version} controlled column proposals`;
  const fixture = await mount({ filtered: true, controlled: true });
  try {
    await until(fixture.columnsReady, `${label}: ready with a filter row`);
    fixture.state.acceptOrder = false;
    await fixture.press("status", "ArrowRight");
    assert.deepEqual(fixture.events.orders, [movedOrder], `${label}: the owner receives a proposal`);
    assert.deepEqual(fixture.order(), originalOrder, `${label}: a rejected proposal changes nothing`);
    fixture.state.acceptOrder = true;
    await until(fixture.columnsReady, `${label}: ready after rejection`);
    await fixture.press("status", "ArrowRight");
    await until(() => fixture.columnsReady() && fixture.order()[1] === "region", `${label}: accepted order must render`);
    assert.deepEqual(fixture.events.orders, [movedOrder, movedOrder], label);
    assert.deepEqual(fixture.identities(), movedOrder, label);
    assert.deepEqual(fixture.controls(), [null, "region", "status", null], label);
    assert.deepEqual(fixture.errors, [], label);
    console.log(`PASS ${label}`);
  } finally { fixture.destroy(); }
}

async function verifyRows () {
  const label = `FILTER-DND-03 Vue ${Vue.version} wrapper model, slots and row blocking`;
  const fixture = await mount({ filtered: true, handle: true });
  const { state, events } = fixture;
  const control = name => fixture.filterRow().querySelector(`[data-filter="${name}"]`);
  const summary = () => fixture.root().querySelector(".summary")?.textContent;
  try {
    await until(() => fixture.rowReady() && fixture.columnsReady(), `${label}: both controllers start ready without active filters`, () => fixture.rowError() || fixture.columnError());
    assert.equal(fixture.enabledRowHandles().length, 3, label);
    assert.equal(control("status").getAttribute("data-slot"), "general", `${label}: general filter slot is forwarded`);
    assert.equal(control("region").getAttribute("data-slot"), "region", `${label}: field filter slot is forwarded`);
    assert.equal(summary(), "Active filters: 0", `${label}: summary slot is forwarded`);

    control("status").click();
    await until(() => fixture.visibleRows().length === 2, `${label}: accepted model must filter rows`);
    assert.deepEqual(events.filters, [{ status: ["new"] }], `${label}: model update is forwarded once`);
    assert.deepEqual(events.changes, [["set", "status"]], `${label}: filter-change is forwarded once`);
    assert.deepEqual(fixture.visibleRows(), [1, 3], label);
    assert.equal(control("status").textContent.trim(), "new", `${label}: slot receives the accepted value`);
    assert.equal(summary(), "Active filters: 1", label);
    await until(() => !fixture.rowReady(), `${label}: a filtered subset must block row dragging`);
    assert.equal(fixture.rowError(), null, `${label}: blocking is not an error`);
    assert.equal(fixture.draggable().move(0, 1), false, `${label}: subset rows cannot move`);
    assert.equal(fixture.enabledRowHandles().length, 0, `${label}: subset rows have no enabled handles`);
    assert.deepEqual(state.rows.map(row => row.id), [1, 2, 3], `${label}: source order is untouched`);

    await until(fixture.columnsReady, `${label}: columns stay ready while rows are filtered`);
    await fixture.press("status", "ArrowRight");
    await until(() => fixture.columnsReady() && fixture.order()[1] === "region", `${label}: columns move while rows are filtered`);
    assert.deepEqual(fixture.visibleRows(), [1, 3], `${label}: moving a column keeps its filter`);

    state.acceptFilters = false;
    control("region").click();
    await settle();
    assert.deepEqual(events.filters[1], { status: ["new"], region: ["eu"] }, `${label}: rejected proposal still reaches the owner`);
    assert.deepEqual(fixture.visibleRows(), [1, 3], `${label}: rejected proposal changes nothing`);
    state.acceptFilters = true;

    state.filters = { status: ["new", "confirmed"] };
    await until(() => fixture.visibleRows().length === 3 && fixture.rowReady(), `${label}: a filter that hides nothing allows row dragging`);
    state.filters = {};
    await until(() => summary() === "Active filters: 0" && fixture.rowReady(), `${label}: clearing filters restores row dragging`);
    assert.equal(fixture.draggable().move(0, 1), true, `${label}: rows move again`);
    await until(() => fixture.visibleRows()[0] === 2, `${label}: accepted row order must render`);
    assert.deepEqual(state.rows.map(row => row.id), [2, 1, 3], label);
    assert.deepEqual(fixture.visibleRows(), [2, 1, 3], label);
    assert.equal(events.filters.length, 2, `${label}: owner updates are not echoed`);
    assert.deepEqual(fixture.errors, [], label);
    console.log(`PASS ${label}`);
  } finally { fixture.destroy(); }
}

async function verify () {
  for (const filtered of [true, false]) {
    for (const grouped of [false, true]) {
      for (const fixed of [false, true]) await verifyColumns({ filtered, grouped, fixed });
    }
  }
  await verifyColumns({ filtered: true, grouped: true, fixed: true, gutter: true });
  await verifyProposals();
  await verifyRows();
}
verify().then(() => dom.window.close(), error => { console.error(error); dom.window.close(); process.exitCode = 1; });
