const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const assertFooter = require("./dnd-footer-fixture.cjs");
const tooling = createRequire(join(process.argv[2], "package.json"));
const consumer = createRequire(join(process.argv[3] || __dirname, "package.json"));
const { JSDOM } = tooling("jsdom");
const dom = new JSDOM(readFileSync(join(process.argv[2], "demo/dnd.html"), "utf8"), {
  url: "http://localhost/",
  pretendToBeVisual: true
});
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent", "KeyboardEvent", "CustomEvent"]) {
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
  stdin: { contents: readFileSync(join(process.argv[2], "test/consumers/dnd-browser.cjs"), "utf8"), resolveDir: process.argv[3] || __dirname },
  bundle: true,
  platform: "node",
  format: "cjs",
  write: false,
  packages: "external",
  loader: { ".css": "empty" }
});
new Function("require", bundle.outputFiles[0].text)(name => name.endsWith(".css") ? undefined : consumer(name));

async function verify () {
  const settle = async () => {
    await Vue.nextTick();
    await new Promise(resolve => setTimeout(resolve, 20));
    await Vue.nextTick();
  };
  const result = () => JSON.parse(document.getElementById("dnd-result").textContent);
  const toggle = async name => {
    await document.getElementById(`dnd-${name}`).onclick();
    await settle();
  };
  const table = name => document.getElementById(`dnd-${name}`) || document.querySelector(`[data-dnd-demo="${name}"]`);
  const assertFooters = context => {
    for (const name of ["wrapper", "composable", "declarative"]) assertFooter(table(name), result().columns[name], `${name}: ${context}`);
  };
  const columnHandle = (name, identity) => {
    const handles = [...table(name).querySelectorAll(".vuetable-column-drag-handle")].filter(handle => handle.getAttribute("data-column-identity") === identity);
    assert.equal(handles.length, 1, `PACK-UX-03 ${name}: expected one handle for ${identity}`);
    assert.equal(handles[0].disabled, false, `PACK-UX-03 ${name}: disabled handle for ${identity}`);
    return handles[0];
  };
  const moveRow = async name => {
    const handle = table(name).querySelector("tbody .vuetable-drag-handle");
    assert.ok(handle && !handle.disabled, `missing enabled row handle: ${name}`);
    handle.focus();
    handle.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", altKey: true, bubbles: true }));
    await settle();
  };
  const moveColumn = async (name, direction = "ArrowRight") => {
    const header = [...table(name).querySelectorAll("thead th")].find(cell => cell.textContent.includes("Clicks"));
    const handle = header?.querySelector("button");
    assert.ok(handle && !handle.disabled, `missing enabled column handle: ${name}`);
    handle.focus();
    handle.dispatchEvent(new KeyboardEvent("keydown", { key: direction, altKey: true, bubbles: true }));
    await settle();
  };
  await settle();
  for (const name of ["wrapper", "composable", "declarative"]) {
    assertFooter(table(name), result().columns[name], `${name}: initial footer`);
    assert.equal(result().constraints, false);
    assert.equal(table(name).querySelectorAll(".vuetable-column-drag-handle").length, 4);
    assert.deepEqual([...table(name).querySelectorAll(".vuetable-column-drag-handle")].map(button => button.getAttribute("data-column-identity")), ["name", "clicks", "leads", "revenue"]);
    assert.equal(table(name).querySelector("th.vuetable-th-component-handle .vuetable-column-drag-handle"), null);
    assert.equal(table(name).querySelector("th.vuetable-th-component-checkbox .vuetable-column-drag-handle"), null);
    assert.equal(table(name).querySelectorAll(".vuetable-drag-handle i.demo-row-icon").length, 8);
    assert.equal(table(name).querySelectorAll(".vuetable-column-drag-handle i.demo-column-icon").length, 4);
    assert.equal(table(name).querySelectorAll("tbody tr[item-index]").length, 8);
    const checkbox = table(name).querySelector("tbody input[type=checkbox]");
    checkbox.click();
    await settle();
    assert.equal(checkbox.checked, true, `${name}: checkbox selects its campaign`);
    assert.equal(table(name).querySelectorAll(".vuetable-detail-row").length, 0, `${name}: checkbox must not open details`);
    const campaign = table(name).querySelector("tbody tr[item-index] .vuetable-td-name");
    campaign.click();
    await settle();
    assert.equal(table(name).querySelectorAll(".vuetable-detail-row").length, 1, `${name}: Campaign click opens details`);
    assert.match(campaign.closest("tr").nextElementSibling.textContent, /Details: Campaign 1 \(#1\)/);
    assert.equal(table(name).querySelector(".vuetable-detail-row .vuetable-drag-handle"), null, `${name}: details are not independent records`);
    assert.equal(campaign.closest("tr").querySelector(".vuetable-drag-handle").disabled, false, `${name}: expanded parent remains draggable`);
    await moveRow(name);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await settle();
    assert.deepEqual(result()[name].slice(0, 3), [2, 1, 3]);
    const moved = table(name).querySelectorAll("tbody tr[item-index]")[1];
    assert.equal(moved.querySelector("input[type=checkbox]").checked, true);
    assert.ok(moved.nextElementSibling.matches(".vuetable-detail-row"), `${name}: details stay adjacent to reordered parent`);
    assert.match(moved.nextElementSibling.textContent, /Details: Campaign 1 \(#1\)/);
    assert.equal(table(name).querySelectorAll(".vuetable-detail-row").length, 1, `${name}: one expanded detail after the row transition`);
    await moveColumn(name);
    assert.deepEqual(result().columns[name].slice(3, 5), ["leads", "clicks"], JSON.stringify({ name, result: result() }));
    assertFooter(table(name), result().columns[name], `${name}: numeric column reorder`);
    assert.ok(table(name).querySelector("tbody tr[item-index]").textContent.includes("11"));
  }
  await toggle("controlled");
  await toggle("reject");
  const before = result();
  await moveRow("wrapper");
  await moveColumn("wrapper", "ArrowLeft");
  assert.deepEqual(result().wrapper, before.wrapper);
  assert.deepEqual(result().columns.wrapper, before.columns.wrapper);
  assertFooters("controlled rejection");
  await toggle("reject");
  await toggle("controlled");
  await toggle("fixed");
  for (const name of ["wrapper", "composable", "declarative"]) {
    assert.ok(table(name).querySelector(".vuetable-head-wrapper"));
    await moveColumn(name, "ArrowLeft");
    assert.deepEqual(result().columns[name].slice(3, 5), ["clicks", "leads"]);
    assertFooter(table(name), result().columns[name], `${name}: fixed header reorder`);
  }
  assert.equal(document.querySelectorAll("[data-declarative-name]").length, 8);
  await toggle("disabled");
  assert.ok([...document.querySelectorAll(".vuetable-drag-handle")].every(handle => handle.disabled || !handle.isConnected));
  assert.equal(document.querySelectorAll(".vuetable-column-drag-handle").length, 12);
  assert.ok([...document.querySelectorAll(".vuetable-column-drag-handle")].every(handle => handle.disabled));
  await toggle("disabled");
  await toggle("loading");
  assertFooters("loading");
  assert.ok([...document.querySelectorAll(".vuetable-drag-handle")].every(handle => handle.disabled || !handle.isConnected));
  assert.equal(document.querySelectorAll(".vuetable-column-drag-handle").length, 12);
  assert.ok([...document.querySelectorAll(".vuetable-column-drag-handle")].every(handle => handle.disabled));
  await toggle("loading");
  await toggle("constraints");
  for (const name of ["wrapper", "composable", "declarative"]) {
    assert.equal(table(name).querySelectorAll(".vuetable-column-drag-handle").length, 3);
    assert.equal(table(name).querySelector('.vuetable-column-drag-handle[data-column-identity="revenue"]'), null);
    const before = result().columns[name];
    columnHandle(name, "name").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", altKey: true, bubbles: true }));
    await settle();
    assert.deepEqual(result().columns[name], before);
    await moveColumn(name);
    assert.deepEqual(result().columns[name].slice(3, 5), ["leads", "clicks"]);
    assertFooter(table(name), result().columns[name], `${name}: constrained reorder`);
    assert.ok(table(name).querySelector('tfoot [data-dnd-footer="revenue"]').classList.contains("vuetable-fixed-right"), `${name}: constrained Revenue total stays pinned right`);
  }
  await toggle("constraints");
  for (const name of ["wrapper", "composable", "declarative"]) {
    assert.equal(table(name).querySelectorAll(".vuetable-column-drag-handle").length, 4);
    const expected = result().columns[name].slice();
    for (let step = 0; step < 3; step++) {
      columnHandle(name, "name").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", altKey: true, bubbles: true }));
      await settle();
      const position = expected.indexOf("name");
      expected.splice(position + 1, 0, expected.splice(position, 1)[0]);
      assert.deepEqual(result().columns[name], expected, `PACK-UX-03 ${name}: order after move ${step + 1}`);
      assert.deepEqual([...table(name).querySelectorAll(".vuetable-column-drag-handle")].map(handle => handle.getAttribute("data-column-identity")), expected.slice(2), `PACK-UX-03 ${name}: handles after move ${step + 1}`);
      assertFooter(table(name), expected, `PACK-UX-03 ${name}: footer after move ${step + 1}`);
      for (const identity of expected.slice(2)) columnHandle(name, identity);
    }
    assert.deepEqual(result().columns[name].slice(2), ["clicks", "leads", "revenue", "name"]);
  }
  await toggle("icons");
  assert.equal(document.querySelectorAll(".vuetable-drag-handle i.demo-row-icon, .vuetable-column-drag-handle i.demo-column-icon").length, 0);
  assert.ok([...document.querySelectorAll(".vuetable-drag-handle, .vuetable-column-drag-handle")].every(handle => handle.textContent.trim() === "⠿"));
  await toggle("icons");
  assert.equal(document.querySelectorAll(".vuetable-drag-handle i.demo-row-icon").length, 24);
  assert.equal(document.querySelectorAll(".vuetable-column-drag-handle i.demo-column-icon").length, 12);
  if (Vue.version.startsWith("2.")) {
    const { compileToFunctions } = tooling("vue-template-compiler/build.js");
    const { VuetableDraggable } = consumer("vuetable-dnd");
    const { VuetableColumn } = consumer("vuetable-next");
    for (const mode of ["fields-internal", "declarations-internal", "declarations-controlled"]) {
      const declarative = mode !== "fields-internal";
      const controlled = mode === "declarations-controlled";
      const source = declarative
        ? `<VuetableDraggable :rows.sync="rows" ${controlled ? ':column-order.sync="columnOrder"' : ""} column-drag><VuetableColumn field="__handle"/><VuetableColumn field="name" label="Name"><template #default="{ row }"><strong>{{ row.name }}</strong></template></VuetableColumn><VuetableColumn field="cost" label="Cost"/></VuetableDraggable>`
        : '<VuetableDraggable :rows.sync="rows" :fields="fields" column-drag/>';
      const compiled = compileToFunctions(source);
      const target = document.createElement("div");
      document.body.appendChild(target);
      const instance = new Vue({
        ...compiled,
        components: { VuetableDraggable, VuetableColumn },
        data: () => ({ columnOrder: [], fields: ["__handle", "name", "cost"], rows: [{ id: 1, name: "One", cost: 5 }, { id: 2, name: "Two", cost: 10 }] })
      }).$mount(target);
      await settle();
      const rowHandle = instance.$el.querySelector("tbody .vuetable-drag-handle");
      assert.ok(rowHandle && !rowHandle.disabled);
      rowHandle.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", altKey: true, bubbles: true }));
      await settle();
      assert.deepEqual(instance.rows.map(row => row.id), [2, 1]);
      const handle = instance.$el.querySelector("th#_name button");
      assert.ok(handle && !handle.disabled);
      handle.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", altKey: true, bubbles: true }));
      await settle();
      const headings = [...instance.$el.querySelectorAll("thead th[id]")].map(cell => cell.id);
      assert.deepEqual(headings, ["_cost", "_name"]);
      if (controlled) assert.deepEqual(instance.columnOrder.slice(1), ["cost", "name"]);
      if (!declarative) assert.deepEqual(instance.fields, ["__handle", "name", "cost"]);
      if (declarative) assert.equal(instance.$el.querySelector("tbody strong").textContent, "Two");
      instance.$destroy();
      instance.$el.remove();
    }
    console.log(`PASS automatic columns plus compiled optional .sync columnOrder and row bindings: Vue ${Vue.version}`);
  }
  const composition = consumer("vue-demi");
  const Sortable = consumer("sortablejs");
  const { VuetableDraggable } = consumer("vuetable-dnd");
  const previousHitTest = document.elementFromPoint;
  for (const kind of ["row", "column"]) {
    const records = () => [{ id: 1, a: "A", b: "B" }, { id: 2, a: "C", b: "D" }, { id: 3, a: "E", b: "F" }];
    const fields = () => ["__handle", "__checkbox", "a", "b", { name: "pinned", fixed: "right" }];
    const state = composition.reactive({ rows: records(), fields: fields(), order: [], accept: true, disabled: false,
      css: { handleIcon: "packed-row-grip", columnDragIcon: "packed-column-grip", renderIcon: classes => `<svg class="packed-custom-icon" data-classes="${classes.join(" ")}"></svg>` } });
    const proposals = [];
    const target = document.createElement("div");
    document.body.appendChild(target);
    const legacy = Vue.version.startsWith("2.");
    let instance;
    const render = createElement => {
      const props = { rows: state.rows, fields: state.fields, fixedMode: "in-place", columnOrder: state.order, columnDrag: true, disabled: state.disabled, css: state.css };
      const listeners = {
        "update:rows": rows => { proposals.push(rows); if (state.accept) state.rows = rows; },
        "update:columnOrder": order => { proposals.push(order); if (state.accept) state.order = order; }
      };
      return legacy ? createElement(VuetableDraggable, { props, ref: "target", on: listeners })
        : Vue.h(VuetableDraggable, { ...props, ref: value => { instance = value; }, "onUpdate:rows": listeners["update:rows"], "onUpdate:columnOrder": listeners["update:columnOrder"] });
    };
    const app = legacy ? new Vue({ render }).$mount(target) : Vue.createApp({ render });
    if (legacy) instance = app.$refs.target;
    else app.mount(target);
    await settle();
    assert.equal(instance.table.$el.querySelectorAll(".vuetable-drag-handle .packed-custom-icon").length, 3);
    assert.equal(instance.table.$el.querySelectorAll(".vuetable-column-drag-handle .packed-custom-icon").length, 2);
    assert.equal(instance.table.$el.querySelector("#_pinned .vuetable-column-drag-handle"), null);
    state.css = { handleIcon: "packed-new-row", columnDragIcon: "packed-new-column" };
    await settle();
    assert.equal(instance.table.$el.querySelectorAll(".packed-custom-icon").length, 0);
    assert.equal(instance.table.$el.querySelectorAll(".vuetable-drag-handle i.packed-new-row").length, 3);
    assert.equal(instance.table.$el.querySelectorAll(".vuetable-column-drag-handle i.packed-new-column").length, 2);
    state.disabled = true;
    await settle();
    assert.equal(instance.table.$el.querySelectorAll(".vuetable-column-drag-handle:disabled").length, 2);
    state.disabled = false;
    state.fields = ["a", "__handle", "__checkbox", "b", { name: "pinned", fixed: "right" }];
    await settle();
    assert.equal(instance.columns.move(0, 3), false);
    assert.equal(instance.columns.move(1, 0), false);
    assert.equal(instance.columns.move(2, 0), false);
    assert.equal(instance.columns.move(3, 4), false);
    assert.deepEqual(proposals, []);
    state.fields = fields();
    await settle();
    const scenarios = kind === "column" ? ["accept", "reverse", "body", "footer", "reject", "escape", "replace", "recover"] : ["accept", "reject", "escape", "replace", "recover"];
    for (const scenario of scenarios) {
      state.accept = scenario !== "reject";
      const root = instance.table.$el;
      const parent = root.querySelector(kind === "row" ? "tbody" : "thead tr:last-child");
      const cells = [...parent.children].filter(cell => cell.matches(kind === "row" ? "tr[item-index]" : "th:not(.vuetable-th-gutter)"));
      const rectangle = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
      parent.getBoundingClientRect = () => rectangle(0, 0, kind === "row" ? 300 : cells.length * 100, kind === "row" ? cells.length * 40 : 40);
      cells.forEach((cell, index) => { cell.getBoundingClientRect = () => kind === "row" ? rectangle(0, index * 40, 300, 40) : rectangle(index * 100, 0, 100, 40); });
      if (kind === "column") {
        const footer = root.querySelector("table").createTFoot();
        footer.innerHTML = "";
        const row = footer.insertRow();
        cells.forEach(cell => { row.insertCell().textContent = `${cell.id}-total`; });
        [...root.querySelectorAll("tbody > tr[item-index], tfoot > tr")].forEach((row, rowIndex) => {
          row.getBoundingClientRect = () => rectangle(0, 40 + rowIndex * 40, cells.length * 100, 40);
          [...row.children].forEach((cell, columnIndex) => { cell.getBoundingClientRect = () => rectangle(columnIndex * 100, 40 + rowIndex * 40, 100, 40); });
        });
      }
      const hitCells = kind === "column" ? [...cells, ...root.querySelectorAll("tbody > tr[item-index] > td, tfoot > tr > td")] : cells;
      document.elementFromPoint = (clientX, clientY) => hitCells.find(cell => {
        const bounds = cell.getBoundingClientRect();
        return clientX >= bounds.left && clientX <= bounds.right && clientY >= bounds.top && clientY <= bounds.bottom;
      }) || document.body;
      const item = kind === "row" ? cells[0] : cells.find(cell => cell.id === (scenario === "reverse" ? "_b" : "_a"));
      let destination = kind === "row" ? cells.at(-1) : cells.find(cell => cell.id === (scenario === "reverse" ? "_a" : "_b"));
      if (scenario === "body") destination = root.querySelector("tbody > tr[item-index]").children[cells.indexOf(destination)];
      if (scenario === "footer") destination = root.querySelector("tfoot > tr").children[cells.indexOf(destination)];
      const bounds = destination.getBoundingClientRect();
      const coordinates = { bubbles: true, cancelable: true, clientX: scenario === "reverse" ? bounds.left + 20 : bounds.right - 20, clientY: bounds.bottom - 10 };
      const before = [...parent.childNodes];
      const bodyBefore = [...root.querySelector("tbody").childNodes];
      const count = proposals.length;
      const driver = Sortable.get(parent);
      assert.equal(driver.options.sort, false);
      assert.equal(driver.options.forceFallback, false);
      const fallback = scenario === "reject";
      driver.nativeDraggable = !fallback;
      item.querySelector("button").dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0, clientX: item.getBoundingClientRect().left + 10, clientY: 10 }));
      assert.equal(document.querySelector(".vuetable-column-drag-preview"), null);
      const payload = [];
      const dragImages = [];
      if (fallback) destination.dispatchEvent(new MouseEvent("mousemove", coordinates));
      else {
        const event = new MouseEvent("dragstart", { bubbles: true, cancelable: true });
        Object.defineProperty(event, "dataTransfer", { value: {
          setData: (...args) => payload.push(args),
          setDragImage: (image, left, top) => {
            assert.equal(image.isConnected, true);
            assert.equal(document.querySelector(".vuetable-column-drag-preview"), null);
            dragImages.push([image.tagName, left, top]);
          }
        } });
        item.dispatchEvent(event);
      }
      await settle();
      assert.equal(Sortable.active, driver, `${kind}/${scenario} engine start on Vue ${Vue.version}`);
      for (let move = 0; move < 4; move++) destination.dispatchEvent(new MouseEvent(fallback ? "mousemove" : "dragover", coordinates));
      assert.deepEqual([...parent.childNodes].filter(node => node !== Sortable.ghost && node !== Sortable.clone), before);
      if (kind === "column") {
        assert.deepEqual([...root.querySelector("tbody").childNodes], bodyBefore);
        const preview = document.querySelector(".vuetable-column-drag-preview");
        assert.ok(preview);
        assert.equal(preview.querySelectorAll("th, td").length, 5);
        assert.ok(preview.textContent.includes(`${item.id}-total`));
        assert.equal(preview.style.left, `${coordinates.clientX - 10}px`);
        assert.notEqual(getComputedStyle(item).visibility, "hidden");
        if (fallback) assert.equal(getComputedStyle(Sortable.ghost).visibility, "hidden");
        else {
          assert.deepEqual(payload, [["Text", item.textContent]]);
          assert.deepEqual(dragImages, [["CANVAS", 0, 0]]);
        }
      }
      assert.equal(proposals.length, count);
      assert.ok(item.classList.contains("vuetable-dnd-source"));
      assert.equal(document.querySelector(".vuetable-dnd-insertion-marker").style.display, "block", `${kind}/${scenario}: valid insertion marker`);
      if (scenario === "escape") document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      if (scenario === "replace") { state.rows = records(); await settle(); }
      destination.dispatchEvent(new MouseEvent(fallback ? "mouseup" : "drop", coordinates));
      await settle();
      assert.equal(proposals.length, count + Number(scenario !== "escape" && scenario !== "replace"));
      if (kind === "column" && ["accept", "reverse", "body", "footer", "recover"].includes(scenario)) {
        const expected = ["vuetable-field-handle", "vuetable-field-checkbox", "b", "a", "pinned"];
        assert.deepEqual(state.order, expected, `${kind}/${scenario}: accepted business column order`);
        assert.deepEqual([...instance.table.$el.querySelectorAll("thead th[id]")].map(cell => cell.id), ["_b", "_a", "_pinned"], `${kind}/${scenario}: rendered header order`);
        const body = instance.table.$el.querySelector("tbody > tr[item-index]");
        assert.deepEqual([...body.children].slice(2, 4).map(cell => cell.textContent), ["B", "A"], `${kind}/${scenario}: rendered body order`);
      }
      assert.equal(Sortable.active, null);
      assert.equal(Sortable.dragged, null);
      assert.equal(document.querySelector(".vuetable-dnd-insertion-marker"), null);
      assert.equal(document.querySelector(".vuetable-column-drag-preview, [data-vuetable-column-drag-image], [data-vuetable-column-drag-style]"), null);
      if (scenario === "reject") assert.deepEqual([...parent.childNodes], before);
      assert.equal(new Set(state.rows.map(row => row.id)).size, state.rows.length);
      state.rows = records();
      state.order = [];
      await settle();
    }
    if (legacy) { const root = app.$el; app.$destroy(); root.remove(); }
    else { app.unmount(); target.remove(); }
    await settle();
  }
  if (previousHitTest) document.elementFromPoint = previousHitTest;
  else delete document.elementFromPoint;
  console.log(`PASS real native/fallback stable-DOM DnD, controlled rejection, Escape and replacement recovery: Vue ${Vue.version}`);
  for (const kind of ["row", "column"]) {
    for (const operation of ["disable", "refresh", "unmount"]) {
      const state = composition.reactive({ disabled: false });
      const records = [{ id: 1, a: 2, b: 3 }, { id: 2, a: 4, b: 5 }];
      const proposals = [];
      const mounted = [];
      const legacy = Vue.version.startsWith("2.");
      for (const name of ["active", "inactive"]) {
        const target = document.createElement("div");
        document.body.appendChild(target);
        let instance;
        const render = createElement => {
          const props = { rows: records, fields: ["__handle", "a", "b"], columnDrag: true, disabled: name === "inactive" && state.disabled };
          const listeners = { "update:rows": rows => proposals.push(rows), "update:columnOrder": order => proposals.push(order) };
          return legacy
            ? createElement(VuetableDraggable, { props, ref: "target", on: listeners })
            : Vue.h(VuetableDraggable, { ...props, ref: value => { instance = value; }, "onUpdate:rows": listeners["update:rows"], "onUpdate:columnOrder": listeners["update:columnOrder"] });
        };
        if (legacy) {
          const app = new Vue({ render }).$mount(target);
          instance = app.$refs.target;
          mounted.push({ instance, unmount: () => { const root = app.$el; app.$destroy(); root.remove(); } });
        } else {
          const app = Vue.createApp({ render });
          app.mount(target);
          mounted.push({ instance, unmount: () => { app.unmount(); target.remove(); } });
        }
      }
      await settle();
      const activeRoot = mounted[0].instance.table.$el;
      const parent = activeRoot.querySelector(kind === "row" ? "tbody" : "thead tr");
      const item = parent.querySelector(kind === "row" ? "tr[item-index]" : "#_a");
      const driver = Sortable.get(parent);
      assert.ok(driver, `${kind} driver not attached on Vue ${Vue.version}`);
      const original = [...parent.childNodes];
      const down = new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0, clientX: 10, clientY: 10 });
      item.querySelector("button").dispatchEvent(down);
      driver._dragStarted(false, down);
      assert.equal(Sortable.active, driver);
      parent.appendChild(item);
      if (operation === "disable") state.disabled = true;
      if (operation === "refresh") mounted[1].instance.columns.refresh();
      if (operation === "unmount") mounted[1].unmount();
      await settle();
      assert.deepEqual([...parent.childNodes], original, `cross-table ${kind}/${operation}: restore active DOM on Vue ${Vue.version}`);
      document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true }));
      await settle();
      assert.deepEqual(proposals, [], `cross-table ${kind}/${operation}: stale proposal`);
      assert.deepEqual(records.map(row => row.id), [1, 2]);
      assert.equal(Sortable.active, null);
      assert.equal(document.querySelector(".vuetable-column-drag-preview, [data-vuetable-column-drag-image], [data-vuetable-column-drag-style]"), null);
      mounted[0].unmount();
      if (operation !== "unmount") mounted[1].unmount();
      await settle();
    }
  }
  console.log(`PASS real Sortable cross-table row/column teardown cancellation: Vue ${Vue.version}`);
  assert.deepEqual(result().errors, []);
  assert.deepEqual(warnings, []);
  console.log(`PASS packed row/column DnD, controlled rejection, selection and fixed headers: Vue ${Vue.version}`);
  dom.window.close();
}
verify().catch(error => { console.error(error); dom.window.close(); process.exitCode = 1; });
