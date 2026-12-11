const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readFileSync, realpathSync } = require("node:fs");
const { createRequire } = require("node:module");
const { join, relative, isAbsolute } = require("node:path");

assert.ok(process.argv[2] && process.argv[3], "Usage: node dnd-loading.cjs <toolingRoot> <consumerPath>");
const tooling = createRequire(join(realpathSync(process.argv[2]), "package.json"));
const consumerPath = realpathSync(process.argv[3]);
const consumer = createRequire(join(consumerPath, "package.json"));
const packagePath = realpathSync(consumer.resolve("vuetable-next/package.json"));
const installed = relative(join(consumerPath, "node_modules"), packagePath);
assert.ok(!installed.startsWith("..") && !isAbsolute(installed), "Use a real packed installation inside consumerPath/node_modules, not a source alias");
const { JSDOM } = tooling("jsdom");
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/", pretendToBeVisual: true });
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent", "KeyboardEvent", "CustomEvent"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}
for (const name of ["requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name].bind(dom.window) });
}
const Vue = consumer("vue");
const composition = consumer("vue-demi");
composition.install();
const { Vuetable, VuetableColumn } = consumer("vuetable-next");
const { VuetableDraggable, useRowDrag, useColumnDrag } = consumer("vuetable-dnd");
const Sortable = consumer("sortablejs");
const legacy = Vue.version.startsWith("2.");
const overlays = ".vuetable-dnd-insertion-marker, .vuetable-column-drag-preview, [data-vuetable-column-drag-image], [data-vuetable-column-drag-style], .vuetable-dnd-source";
const fields = ["__handle", "name", "score", "region"];
const records = revision => [
  { id: 2, name: "Ada", score: 10 + revision },
  { id: 1, name: "Grace", score: 20 + revision },
  { id: 3, name: "Lin", score: 30 + revision },
  { id: 4, name: "Margaret", score: 40 + revision }
];
const settle = async () => {
  await composition.nextTick();
  await new Promise(resolve => setTimeout(resolve, 20));
  await composition.nextTick();
};
const key = (handle, axis) => handle.dispatchEvent(new KeyboardEvent("keydown", { key: axis === "row" ? "ArrowDown" : "ArrowRight", altKey: true, bubbles: true }));

async function fixture (integration) {
  const rows = composition.ref(records(0));
  const loading = composition.ref(true);
  const fixed = composition.ref(false);
  const sortOrder = composition.ref([]);
  const columnOrder = composition.ref([]);
  const reference = composition.ref(null);
  const events = { row: [], column: [] };
  const updates = { row: 0, column: 0 };
  const errors = [];
  const rowEvent = event => {
    events.row.push(event);
    rows.value = event.rows;
    if (event.nextSortOrder) sortOrder.value = event.nextSortOrder;
  };
  const columnEvent = event => {
    events.column.push(event);
    if (integration === "composable") columnOrder.value = event.order;
  };
  let rowController;
  let columnController;
  const component = composition.defineComponent({ setup () {
    if (legacy) {
      const owner = composition.getCurrentInstance();
      const syncReference = () => { reference.value = owner.proxy.$refs.table || null; };
      composition.onMounted(syncReference);
      composition.onUpdated(syncReference);
    }
    const table = composition.computed(() => integration === "composable" ? reference.value : reference.value?.table);
    if (integration === "composable") {
      rowController = useRowDrag(table, { loading, sortedRowDrag: "manual-on-drop", onReorder: rowEvent });
      columnController = useColumnDrag(table, { loading, onReorder: columnEvent });
    }
    const listeners = {
      reorder: rowEvent,
      "column-reorder": columnEvent,
      "update:rows": () => { updates.row++; },
      "update:columnOrder": order => { updates.column++; columnOrder.value = order; }
    };
    return () => {
      const props = {
        ...integration === "composable" ? { apiMode: false, data: rows.value } : { rows: rows.value, loading: loading.value, columnDrag: true, sortedRowDrag: "manual-on-drop" },
        ...integration === "declarative" ? {} : { fields },
        sortOrder: sortOrder.value, columnOrder: columnOrder.value, tableHeight: fixed.value ? "180px" : null
      };
      const target = integration === "composable" ? Vuetable : VuetableDraggable;
      const declarations = () => fields.map(field => composition.h(VuetableColumn, legacy ? { key: field, props: { field, sortable: field === "name" } } : { key: field, field, sortable: field === "name" }));
      if (legacy) return composition.h(target, { ref: "table", props, on: listeners }, integration === "declarative" ? declarations() : undefined);
      return Vue.h(target, { ref: reference, ...props, onReorder: rowEvent, onColumnReorder: columnEvent,
        "onUpdate:rows": listeners["update:rows"], "onUpdate:columnOrder": listeners["update:columnOrder"] }, integration === "declarative" ? { default: declarations } : undefined);
    };
  } });
  const container = document.createElement("div");
  document.body.appendChild(container);
  let instance;
  let app;
  if (legacy) {
    instance = new Vue({ render: createElement => createElement(component), errorCaptured (error) { errors.push(error); return false; } }).$mount(container);
  } else {
    app = Vue.createApp(component);
    app.config.errorHandler = error => errors.push(error);
    instance = app.mount(container);
  }
  await settle();
  const table = () => integration === "composable" ? reference.value : reference.value.table;
  const controller = axis => integration === "composable" ? axis === "row" ? rowController : columnController : axis === "row" ? reference.value : reference.value.columns;
  const root = axis => table().$el.querySelector(axis === "row" ? "tbody" : fixed.value ? ".vuetable-head-wrapper thead tr:last-child" : ".vuetable-body-wrapper thead tr:last-child");
  const handles = axis => [...root(axis).querySelectorAll(axis === "row" ? ".vuetable-drag-handle" : ".vuetable-column-drag-handle")];
  const orders = () => ({ rows: rows.value.map(row => row.id), columns: table().tableFields.map(field => field.name) });
  const destroy = () => { if (legacy) { const element = instance.$el; instance.$destroy(); element.remove(); } else { app.unmount(); container.remove(); } };
  return { rows, loading, fixed, sortOrder, events, updates, errors, controller, root, handles, orders, destroy, table };
}

function pointer (state, axis) {
  const root = state.root(axis);
  const cells = [...root.children].filter(cell => cell.matches(axis === "row" ? "tr[item-index]" : "th:not(.vuetable-th-gutter)"));
  const bounds = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height, width, height, x: left, y: top, toJSON () {} });
  root.getBoundingClientRect = () => bounds(0, 0, 400, axis === "row" ? 160 : 40);
  state.table().$el.querySelectorAll(".vuetable-body-wrapper, .vuetable-head-wrapper").forEach(wrapper => { wrapper.getBoundingClientRect = () => bounds(0, 0, 400, 200); });
  cells.forEach((cell, index) => { cell.getBoundingClientRect = () => axis === "row" ? bounds(0, index * 40, 400, 40) : bounds(index * 100, 0, 100, 40); });
  document.elementFromPoint = (clientX, clientY) => cells.find(cell => {
    const rectangle = cell.getBoundingClientRect();
    return clientX >= rectangle.left && clientX <= rectangle.right && clientY >= rectangle.top && clientY <= rectangle.bottom;
  }) || document.body;
  const item = cells[axis === "row" ? 0 : 1];
  const destination = cells[axis === "row" ? 1 : 2];
  const driver = Sortable.get(root);
  const start = axis === "row" ? { clientX: 50, clientY: 10 } : { clientX: 110, clientY: 20 };
  const end = axis === "row" ? { clientX: 50, clientY: 50 } : { clientX: 225, clientY: 20 };
  const handle = item.querySelector("button");
  const begin = () => {
    (handle || item).dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0, ...start }));
    const event = new MouseEvent("dragstart", { bubbles: true, cancelable: true, ...start });
    Object.defineProperty(event, "dataTransfer", { value: { setData () {}, setDragImage () {} } });
    item.dispatchEvent(event);
  };
  const move = () => destination.dispatchEvent(new MouseEvent("dragover", { bubbles: true, cancelable: true, ...end }));
  const release = () => destination.dispatchEvent(new MouseEvent("drop", { bubbles: true, cancelable: true, ...end }));
  return { driver, item, begin, move, release, root, nodes: [...root.childNodes] };
}

async function start (state, axis, label) {
  const gesture = pointer(state, axis);
  assert.ok(gesture.driver, `${label}: real Sortable driver`);
  gesture.begin();
  for (let attempt = 0; attempt < 25 && Sortable.active !== gesture.driver; attempt++) await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(Sortable.active, gesture.driver, `${label}: native drag really started`);
  gesture.move();
  assert.equal(document.querySelector(".vuetable-dnd-insertion-marker")?.style.display, "block", `${label}: a real drop candidate is active`);
  assert.deepEqual([...gesture.root.childNodes].filter(node => node !== Sortable.clone && node !== Sortable.ghost), gesture.nodes, `${label}: stable DOM until drop`);
  return gesture;
}

async function verify () {
  const entry = consumer.resolve(`vuetable-dnd/${legacy ? "vue2" : "vue3"}`);
  const digest = createHash("sha256").update(readFileSync(entry)).digest("hex");
  console.log(`PACK-LOADING fixture Vue=${Vue.version} package=${consumer("vuetable-next/package.json").version} entrySha256=${digest} consumerPath=${consumerPath}`);
  for (const integration of ["wrapper", "composable", "declarative"]) {
    const label = `PACK-LOADING Vue ${Vue.version} ${integration}`;
    const state = await fixture(integration);
    const added = [];
    const removed = [];
    const windowAdded = [];
    const windowRemoved = [];
    const add = document.addEventListener;
    const remove = document.removeEventListener;
    const windowAdd = window.addEventListener;
    const windowRemove = window.removeEventListener;
    document.addEventListener = function (...args) { added.push(args); return add.apply(this, args); };
    document.removeEventListener = function (...args) { removed.push(args); return remove.apply(this, args); };
    window.addEventListener = function (...args) { windowAdded.push(args); return windowAdd.apply(this, args); };
    window.removeEventListener = function (...args) { windowRemoved.push(args); return windowRemove.apply(this, args); };
    let expectedRows = [2, 1, 3, 4];
    let expectedColumns = ["vuetable-field-handle", "name", "score", "region"];
    const counts = { row: 0, column: 0 };
    const clean = () => {
      assert.equal(Sortable.active ?? null, null, `${label}: no active driver`);
      assert.equal(Sortable.dragged ?? null, null, `${label}: no retained dragged item`);
      assert.equal(Sortable.ghost ?? null, null, `${label}: no fallback ghost`);
      assert.equal(Sortable.clone ?? null, null, `${label}: no retained clone`);
      assert.equal(document.querySelector(overlays), null, `${label}: no gesture decoration`);
    };
    const unchanged = () => {
      assert.deepEqual(state.orders(), { rows: expectedRows, columns: expectedColumns }, label);
      for (const axis of ["row", "column"]) assert.equal(state.events[axis].length, counts[axis], `${label}: exactly ${counts[axis]} ${axis} proposals`);
    };
    const blocked = async () => {
      for (const axis of ["row", "column"]) {
        assert.equal(composition.unref(state.controller(axis).ready), false, `${label}: ${axis} paused`);
        assert.equal(state.controller(axis).move(axis === "row" ? 0 : 1, axis === "row" ? 1 : 2), false, `${label}: imperative ${axis} blocked`);
        state.handles(axis).forEach(handle => { assert.equal(handle.disabled, true, label); key(handle, axis); });
        const attempted = pointer(state, axis);
        attempted.begin();
        attempted.move();
        attempted.release();
      }
      await settle();
      unchanged();
      clean();
    };
    try {
      await blocked();
      state.loading.value = false;
      await settle();
      for (let cycle = 0; cycle < 3; cycle++) {
        for (const axis of ["row", "column"]) {
          state.sortOrder.value = [{ field: "name", direction: "asc" }];
          await settle();
          const sortSnapshot = JSON.stringify(state.sortOrder.value);
          const snapshot = JSON.stringify(state.rows.value);
          const retainedHandles = state.handles(axis);
          const gesture = await start(state, axis, label);
          state.loading.value = true;
          await settle();
          clean();
          retainedHandles.forEach(handle => key(handle, axis));
          gesture.release();
          gesture.driver.options.onEnd({ item: gesture.item });
          await blocked();
          assert.equal(JSON.stringify(state.rows.value), snapshot, `${label}: loading leaves rows intact`);
          assert.equal(JSON.stringify(state.sortOrder.value), sortSnapshot, `${label}: loading leaves sorting intact`);
          state.rows.value = records(cycle + 1);
          expectedRows = [2, 1, 3, 4];
          const replacement = state.rows.value;
          const replacementSnapshot = JSON.stringify(replacement);
          state.fixed.value = !state.fixed.value;
          await settle();
          gesture.release();
          await blocked();
          state.loading.value = false;
          await settle();
          gesture.release();
          gesture.driver.options.onEnd({ item: gesture.item });
          await settle();
          assert.equal(state.rows.value, replacement, `${label}: stale drop preserves replacement identity`);
          assert.equal(JSON.stringify(replacement), replacementSnapshot, `${label}: stale drop preserves replacement values`);
          assert.equal(JSON.stringify(state.sortOrder.value), sortSnapshot, `${label}: stale drop preserves sorting`);
          assert.equal(!!state.table().$el.querySelector(".vuetable-head-wrapper"), state.fixed.value, `${label}: fixed header transition`);
          unchanged();
          for (const recovered of ["row", "column"]) {
            assert.equal(composition.unref(state.controller(recovered).ready), true, `${label}: ${recovered} recovered`);
            assert.equal(state.handles(recovered).length, recovered === "row" ? 4 : 3, `${label}: no duplicate handles`);
            state.handles(recovered).forEach(handle => assert.equal(handle.disabled, false, label));
            for (const input of ["imperative", "keyboard", "pointer"]) {
              if (input === "imperative") assert.equal(state.controller(recovered).move(recovered === "row" ? 0 : 1, recovered === "row" ? 1 : 2), true, label);
              else if (input === "keyboard") key(state.handles(recovered)[0], recovered);
              else (await start(state, recovered, label)).release();
              counts[recovered]++;
              if (recovered === "row") expectedRows = [expectedRows[1], expectedRows[0], ...expectedRows.slice(2)];
              else expectedColumns = [expectedColumns[0], expectedColumns[2], expectedColumns[1], ...expectedColumns.slice(3)];
              await settle();
              unchanged();
              clean();
            }
          }
          assert.deepEqual(state.sortOrder.value, [], `${label}: accepted manual row move clears sorting`);
        }
      }
      assert.equal(state.updates.row, integration === "composable" ? 0 : counts.row - 6, `${label}: no duplicate row updates`);
      assert.equal(state.updates.column, integration === "composable" ? 0 : counts.column, `${label}: no duplicate column updates`);
      assert.deepEqual(state.errors, [], `${label}: no runtime errors`);
      console.log(`PASS ${label}: initial pause, 6 interrupted gestures, replacement/fixed headers, 36 accepted moves`);
    } finally {
      Sortable.active?._onDrop(new MouseEvent("mouseup"));
      state.destroy();
      await settle();
      document.addEventListener = add;
      document.removeEventListener = remove;
      window.addEventListener = windowAdd;
      window.removeEventListener = windowRemove;
      delete document.elementFromPoint;
    }
    clean();
    const capture = options => typeof options === "boolean" ? options : !!options?.capture;
    const gestureEvents = ["mousemove", "pointermove", "touchmove", "dragover", "mouseup", "pointerup", "touchend", "drop", "touchcancel", "keydown"];
    for (const [name, listener] of added.filter(call => capture(call[2]) && gestureEvents.includes(call[0]))) {
      assert.equal(removed.filter(call => call[0] === name && call[1] === listener && capture(call[2])).length,
        added.filter(call => call[0] === name && call[1] === listener && capture(call[2])).length, `${label}: capture listener ${name} is balanced`);
    }
    for (const [name, listener] of windowAdded.filter(call => ["blur", "resize"].includes(call[0]))) {
      assert.equal(windowRemoved.filter(call => call[0] === name && call[1] === listener).length,
        windowAdded.filter(call => call[0] === name && call[1] === listener).length, `${label}: window listener ${name} is balanced`);
    }
  }
}
verify().then(() => dom.window.close(), error => { console.error(error); dom.window.close(); process.exitCode = 1; });
