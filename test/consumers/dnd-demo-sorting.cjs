const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { JSDOM } = require("jsdom");
const assertFooter = require("./dnd-footer-fixture.cjs");
const consumer = createRequire(join(process.argv[2], "package.json"));
const dom = new JSDOM(readFileSync(join(__dirname, "../../demo/dnd.html"), "utf8"), { pretendToBeVisual: true, url: "http://localhost/" });
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent", "KeyboardEvent", "CustomEvent"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}
for (const name of ["requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name].bind(dom.window) });
}
const source = readFileSync(join(__dirname, "dnd-browser.cjs"), "utf8");
const fixture = new Function("require", `${source}\nreturn { tableRefs, datasets, sortOrders, state };`)(name => name.endsWith(".css") ? undefined : consumer(name));
const settle = () => new Promise(resolve => setTimeout(resolve, 30));
const click = async selector => { const element = document.querySelector(selector); assert.ok(element, selector); element.click(); await settle(); };
const table = name => fixture.tableRefs[name].value.table || fixture.tableRefs[name].value;
const displayedNames = root => [...root.querySelectorAll('tbody tr[item-index] td.vuetable-td-name')].map(cell => cell.textContent.trim());
async function verifyDisplayedSorting () {
  for (const name of ["wrapper", "composable", "declarative"]) {
    await click("#dnd-reset");
    await click(`#dnd-tab-${name}`);
    const root = document.querySelector(`[data-dnd-demo="${name}"]`);
    const originalNames = displayedNames(root);
    await click(`[data-dnd-demo="${name}"] tbody input[type="checkbox"]`);
    await click(`[data-dnd-demo="${name}"] tbody td.vuetable-td-name`);
    const selected = [...table(name).selectedTo];
    const details = [...table(name).visibleDetailRows];
    assert.equal(selected.length, 1, `${name}: selection setup`);
    assert.equal(details.length, 1, `${name}: details setup`);
    root.querySelector("tbody .vuetable-drag-handle").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", altKey: true, bubbles: true }));
    await settle();
    const manualRows = fixture.datasets[name].value;
    const manualOrder = manualRows.map(row => row.id);
    const manualSnapshot = JSON.stringify(manualRows);
    const manualNames = [originalNames[1], originalNames[0], ...originalNames.slice(2)];
    assert.deepEqual(displayedNames(root), manualNames, `${name}: displayed manual reorder`);
    const assertPreserved = () => {
      assertFooter(root, table(name).tableFields.map(field => field.name), `${name}: sorted/reordered footer`);
      assert.equal(fixture.datasets[name].value, manualRows, `${name}: sorting must not replace the manual array`);
      assert.deepEqual(manualRows.map(row => row.id), manualOrder, `${name}: sorting must not mutate manual order`);
      assert.equal(JSON.stringify(manualRows), manualSnapshot, `${name}: sorting must not mutate manual row values`);
      assert.deepEqual([...table(name).selectedTo], selected, `${name}: selection preserved`);
      assert.deepEqual([...table(name).visibleDetailRows], details, `${name}: details preserved`);
      assert.equal(root.querySelectorAll('tbody input[type="checkbox"]:checked').length, 1, `${name}: selected DOM row preserved`);
      assert.match(root.querySelector(".vuetable-detail-row").textContent, /Details: Campaign 1 \(#1\)/);
    };
    for (const field of ["name", "clicks", "leads", "revenue"]) {
      for (const direction of ["asc", "desc"]) {
        await click(`[data-dnd-demo="${name}"] th.vuetable-th-${field}`);
        const sortedRows = [...manualRows].sort((first, second) => {
          const comparison = first[field] < second[field] ? -1 : first[field] > second[field] ? 1 : 0;
          return direction === "asc" ? comparison : -comparison;
        });
        assert.deepEqual(displayedNames(root), sortedRows.map(row => row.name), `DND-DEMO-SORT-01 ${name}/${field}/${direction}: displayed DOM order`);
        assertPreserved();
        assertHandles(name, true);
        for (const handle of root.querySelectorAll("tbody .vuetable-drag-handle")) {
          handle.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", altKey: true, bubbles: true }));
        }
        await settle();
        assertPreserved();
        assert.ok([...root.querySelectorAll(".vuetable-column-drag-handle")].every(handle => !handle.disabled), `${name}: sorted columns remain available`);
        if (field === "clicks" && direction === "desc") {
          const beforeColumns = table(name).tableFields.map(column => column.name);
          const expected = [...beforeColumns];
          const index = expected.indexOf(field);
          [expected[index], expected[index + 1]] = [expected[index + 1], expected[index]];
          root.querySelector(`th.vuetable-th-${field} .vuetable-column-drag-handle`).dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", altKey: true, bubbles: true }));
          await settle();
          assert.deepEqual(table(name).tableFields.map(column => column.name), expected, `${name}: sorted column reorder commits`);
          assert.deepEqual(displayedNames(root), sortedRows.map(row => row.name), `${name}: column reorder preserves displayed sorting`);
          assertPreserved();
        }
      }
      await click("#dnd-clear-sort");
      assert.deepEqual(displayedNames(root), manualNames, `${name}/${field}: clear restores manual DOM order`);
      assert.equal(table(name).sortOrder.length, 0);
      assertPreserved();
      assertHandles(name, false);
    }
    await click(`[data-dnd-demo="${name}"] th.vuetable-th-revenue`);
    await click("#dnd-reset");
    assert.deepEqual(displayedNames(root), originalNames, `${name}: reset restores original DOM order`);
    assertFooter(root, table(name).tableFields.map(field => field.name), `${name}: reset footer`);
    assert.deepEqual(fixture.datasets[name].value.map(row => row.id), [1, 2, 3, 4, 5, 6, 7, 8]);
    assert.equal(table(name).sortOrder.length, 0);
    assert.deepEqual([...table(name).selectedTo], selected, `${name}: reset preserves selection`);
    assert.deepEqual([...table(name).visibleDetailRows], details, `${name}: reset preserves details`);
    assertHandles(name, false);
  }
  await click("#dnd-tab-wrapper");
  assert.deepEqual(JSON.parse(document.getElementById("dnd-result").textContent).errors, []);
  console.log("DND-DEMO-SORT-01: every integration displays asc/desc for four fields after manual reorder; clear/reset, immutable manual order, selection/details and sorted row/column guards pass.");
}
async function verifyGripPlacementAndSorting () {
  const names = ["wrapper", "composable", "declarative"];
  const fields = ["name", "clicks", "leads", "revenue"];
  for (const position of ["left", "right"]) {
    if (position === "right") await click("#dnd-grip-right");
    for (const name of names) {
      await click(`#dnd-tab-${name}`);
      const root = document.querySelector(`[data-dnd-demo="${name}"]`);
      for (const field of fields) {
        const cell = root.querySelector(`th.vuetable-th-${field}`);
        const handle = cell.querySelector(".vuetable-column-drag-handle");
        assert.equal(cell.querySelectorAll(".vuetable-column-drag-handle").length, 1);
        assert.equal(handle.dataset.columnDragPosition, position);
        assert.equal(position === "left" ? cell.firstChild : cell.lastChild, handle);
        assert.ok(cell.querySelector(".sort-icon.demo-sort-neutral"), `${name}/${field}: neutral sort icon`);
        handle.click();
        assert.equal(table(name).sortOrder.length, 0, `${name}: grip click must not sort`);
        cell.click();
        await settle();
        assert.equal(table(name).sortOrder[0].field, field);
        assert.equal(table(name).sortOrder[0].direction, "asc");
        assert.ok(cell.querySelector(".sort-icon.demo-sort-asc"));
        assertHandles(name, true);
        cell.querySelector(".vuetable-column-drag-handle").click();
        assert.equal(table(name).sortOrder[0].direction, "asc");
        cell.click();
        await settle();
        assert.equal(table(name).sortOrder[0].direction, "desc");
        assert.ok(cell.querySelector(".sort-icon.demo-sort-desc"));
        if (field === "clicks") {
          const beforeSort = JSON.stringify(table(name).sortOrder);
          const beforeColumns = table(name).tableFields.map(column => column.name);
          cell.querySelector(".vuetable-column-drag-handle").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", altKey: true, bubbles: true }));
          await settle();
          const expected = beforeColumns.slice();
          const oldIndex = expected.indexOf(field);
          [expected[oldIndex], expected[oldIndex + 1]] = [expected[oldIndex + 1], expected[oldIndex]];
          assert.deepEqual(table(name).tableFields.map(column => column.name), expected, `${name}: sorted columns remain draggable`);
          assert.equal(JSON.stringify(table(name).sortOrder), beforeSort, `${name}: column reorder preserves sorting`);
          assertHandles(name, true);
        }
        await click("#dnd-clear-sort");
      }
    }
    await click("#dnd-icons");
    for (const name of names) {
      const root = document.querySelector(`[data-dnd-demo="${name}"]`);
      assert.equal(root.querySelectorAll("thead .sort-icon.demo-sort-neutral").length, 4, `${name}: sorting icons survive grip icon toggle`);
      assert.equal(root.querySelectorAll(".demo-column-icon, .demo-row-icon").length, 0);
      for (const handle of root.querySelectorAll(".vuetable-column-drag-handle")) {
        assert.equal(handle.textContent, "⠿");
        assert.equal(handle.dataset.columnDragPosition, position);
        assert.equal(position === "left" ? handle.parentNode.firstChild : handle.parentNode.lastChild, handle);
      }
    }
    await click("#dnd-icons");
  }
  await click("#dnd-grip-right");
  await click("#dnd-reset");
  await click("#dnd-tab-wrapper");
  console.log("Both grip positions: all business headings sort asc/desc, grips never sort, sorted column reorders preserve sorting, and sort icons survive custom grip icon toggles.");
}
async function verifySortBindingParity () {
  const Vue = consumer("vue");
  const composition = consumer("vue-demi");
  const Vuetable = consumer("vuetable-next").default;
  const { VuetableDraggable } = consumer("vuetable-dnd");
  const legacy = Vue.version.startsWith("2.");
  async function snapshots (wrapped, key, mode, suppliedDefault) {
    const binding = composition.ref(false);
    const revision = composition.ref(0);
    const rows = [{ id: 1, name: "Ada" }, { id: 2, name: "Grace" }];
    const fields = ["__handle", { name: "name", sortField: "name" }];
    const result = [];
    let defaultSort;
    const render = () => {
      revision.value;
      const props = { fields, ...wrapped ? { rows } : { data: rows, apiMode: false, loadOnStart: false }, ...binding.value ? { [key]: mode === "undefined" ? undefined : defaultSort } : {} };
      return composition.h(wrapped ? VuetableDraggable : Vuetable, legacy ? { props, ref: "target" } : { ...props, ref: "target" });
    };
    const target = document.createElement("div");
    document.body.appendChild(target);
    const app = legacy ? new Vue({ render }).$mount(target) : Vue.createApp({ render });
    const parent = legacy ? app : app.mount(target);
    try {
      await settle();
      const component = parent.$refs.target;
      const instance = wrapped ? component.table : component;
      defaultSort = suppliedDefault || component.$props.sortOrder;
      const capture = () => result.push(JSON.parse(JSON.stringify(instance.sortOrder)));
      instance.sortOrder = [{ field: "name", sortField: "name", direction: "desc" }];
      await settle();
      capture();
      binding.value = true;
      await settle();
      capture();
      revision.value++;
      await settle();
      capture();
      binding.value = false;
      await settle();
      capture();
      revision.value++;
      await settle();
      capture();
      return { result, defaultSort };
    } finally {
      if (legacy) { app.$destroy(); app.$el.remove(); } else { app.unmount(); target.remove(); }
    }
  }
  for (const key of ["sortOrder", "sort-order"]) {
    for (const mode of ["undefined", "default"]) {
      const wrapped = await snapshots(true, key, mode);
      const direct = await snapshots(false, key, mode, wrapped.defaultSort);
      assert.deepEqual(wrapped.result, direct.result, `${Vue.version}: ${key} omitted/add/remove ${mode} with stable rows, fields and no slots must match direct Vuetable`);
    }
  }
  console.log(`PASS ${Vue.version}: omitted/add/remove sortOrder and sort-order presence parity with explicit undefined and exact default-array reference.`);
}
async function dragWrapperRow (clipped = false) {
  const Sortable = consumer("sortablejs");
  const body = document.querySelector('[data-dnd-demo="wrapper"] tbody');
  const stage = body.closest(".table-stage");
  const rows = [...body.querySelectorAll('tr[item-index]')];
  const rectangle = (top, height) => ({ left: 0, top, width: 300, height, right: 300, bottom: top + height });
  const geometry = new Map([body, stage, ...rows].map(element => [element, Object.getOwnPropertyDescriptor(element, "getBoundingClientRect")]));
  const hitTest = Object.getOwnPropertyDescriptor(document, "elementFromPoint");
  const driver = Sortable.get(body);
  assert.ok(driver, "Wrapper must have a real Sortable instance");
  const nativeDraggable = driver.nativeDraggable;
  try {
    body.getBoundingClientRect = () => rectangle(0, 320);
    stage.getBoundingClientRect = () => clipped ? { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 } : rectangle(0, 320);
    rows.forEach((row, index) => { row.getBoundingClientRect = () => rectangle(index * 40, 40); });
    document.elementFromPoint = (clientX, clientY) => rows.find(row => clientY >= row.getBoundingClientRect().top && clientY <= row.getBoundingClientRect().bottom) || document.body;
    driver.nativeDraggable = true;
    rows[0].querySelector('.vuetable-drag-handle').dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0, clientX: 10, clientY: 10 }));
    const start = new MouseEvent("dragstart", { bubbles: true, cancelable: true });
    Object.defineProperty(start, "dataTransfer", { value: { setData () {}, setDragImage () {} } });
    rows[0].dispatchEvent(start);
    await settle();
    assert.equal(Sortable.active, driver);
    const destination = { bubbles: true, cancelable: true, clientX: 100, clientY: 310 };
    rows[7].dispatchEvent(new MouseEvent("dragover", destination));
    rows[7].dispatchEvent(new MouseEvent("drop", destination));
    await settle();
    assert.deepEqual(fixture.datasets.wrapper.value.map(row => row.id), clipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [2, 3, 4, 5, 6, 7, 8, 1], `DND-CLIP-TEST-01: ${clipped ? "zero-sized clipping ancestor rejects" : "native drop within the clipping ancestor commits"}`);
    assert.equal(Sortable.active, null);
    console.log(`DND-CLIP-TEST-01: real Sortable gesture ${clipped ? "rejects a zero-sized .table-stage" : "within .table-stage commits [2,3,4,5,6,7,8,1]"}.`);
  } finally {
    driver.nativeDraggable = nativeDraggable;
    for (const [element, descriptor] of geometry) {
      if (descriptor) Object.defineProperty(element, "getBoundingClientRect", descriptor);
      else delete element.getBoundingClientRect;
    }
    if (hitTest) Object.defineProperty(document, "elementFromPoint", hitTest);
    else delete document.elementFromPoint;
  }
}
const assertHandles = (name, disabled) => {
  const handles = [...document.querySelectorAll(`[data-dnd-demo="${name}"] tbody .vuetable-drag-handle`)];
  assert.equal(document.querySelectorAll(`[data-dnd-demo="${name}"] tbody tr[item-index]`).length, 8);
  if (disabled && handles.length === 0) return;
  assert.equal(handles.length, 8);
  assert.ok(handles.every(handle => handle.disabled === disabled), `${name}: disabled=${disabled}`);
};
async function verifyManualOnDrop () {
  await click("#dnd-manual");
  for (const name of ["wrapper", "composable", "declarative"]) {
    await click("#dnd-reset");
    await click(`#dnd-tab-${name}`);
    const root = document.querySelector(`[data-dnd-demo="${name}"]`);
    await click(`[data-dnd-demo="${name}"] th.vuetable-th-clicks`);
    await click(`[data-dnd-demo="${name}"] th.vuetable-th-clicks`);
    assert.deepEqual(displayedNames(root), Array.from({ length: 8 }, (_, index) => `Campaign ${8 - index}`));
    assertHandles(name, false);
    const move = () => root.querySelector("tbody .vuetable-drag-handle").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", altKey: true, bubbles: true }));
    await click("#dnd-reject");
    move();
    await settle();
    assert.equal(table(name).sortOrder[0].direction, "desc", `${name}: rejected sorted move preserves sorting`);
    assert.deepEqual(fixture.datasets[name].value.map(row => row.id), [1, 2, 3, 4, 5, 6, 7, 8]);
    await click("#dnd-reject");
    move();
    await settle();
    assert.equal(table(name).sortOrder.length, 0, `${name}: accepted sorted move clears sorting`);
    assert.deepEqual(fixture.datasets[name].value.map(row => row.id), [7, 8, 6, 5, 4, 3, 2, 1], `${name}: new manual order starts from the displayed descending sequence`);
    assert.deepEqual(displayedNames(root), [7, 8, 6, 5, 4, 3, 2, 1].map(id => `Campaign ${id}`));
    assert.match(document.querySelector("[data-dnd-status]").textContent, /manual.*sorting cleared/i);
  }
  assert.deepEqual(JSON.parse(document.getElementById("dnd-result").textContent).errors, []);
  console.log("PASS sorted-to-manual playground: all three APIs accept rows + empty sort together; rejected proposals preserve sorting and source rows.");
}
async function verify () {
  await settle();
  for (const name of ["wrapper", "composable", "declarative"]) {
    assertFooter(document.querySelector(`[data-dnd-demo="${name}"]`), table(name).tableFields.map(field => field.name), `${name}: initial footer`);
  }
  await click("#dnd-manual");
  if (process.argv.includes("--native-gesture-only")) {
    await dragWrapperRow(true);
    await dragWrapperRow();
    return;
  }
  await verifyDisplayedSorting();
  if (process.argv.includes("--sorting-only")) { await verifyManualOnDrop(); return; }
  await verifyGripPlacementAndSorting();
  assertHandles("wrapper", false);
  await click('[data-dnd-demo="wrapper"] th.vuetable-th-name');
  assert.equal(table("wrapper").sortOrder.length, 1);
  assertHandles("wrapper", true);
  await click('#dnd-tab-composable');
  assertHandles("composable", false);
  await click('#dnd-tab-declarative');
  assertHandles("declarative", false);
  await click('#dnd-tab-wrapper');
  assert.equal(table("wrapper").sortOrder.length, 1);
  assert.match(document.querySelector('[data-dnd-status]').textContent, /Rows sorted/);
  await click('#dnd-reset');
  assert.equal(table("wrapper").sortOrder.length, 0, "Reset all examples must clear the Wrapper sort");
  for (const name of ["wrapper", "composable", "declarative"]) {
    assertHandles(name, false);
    await click(`#dnd-tab-${name}`);
    await click(`[data-dnd-demo="${name}"] th.vuetable-th-name`);
    assert.match(document.querySelector('[data-dnd-status]').textContent, /Rows sorted.*Campaign.*asc.*row reordering blocked/i);
    assertHandles(name, true);
  }
  const clear = document.getElementById("dnd-clear-sort");
  assert.equal(document.querySelectorAll('#dnd-clear-sort').length, 1);
  assert.ok(clear.closest('[data-dnd-summary]'));
  assert.equal(clear.closest('details'), null);
  assert.equal(clear.disabled, false);
  await click('#dnd-clear-sort');
  assert.equal(clear.disabled, true);
  assert.doesNotMatch(document.querySelector('[data-dnd-status]').textContent, /sorted|blocked/i);
  for (const name of ["wrapper", "composable", "declarative"]) {
    assert.equal(table(name).sortOrder.length, 0);
    assertHandles(name, false);
    await click(`#dnd-tab-${name}`);
    const handle = document.querySelector(`[data-dnd-demo="${name}"] tbody .vuetable-drag-handle`);
    handle.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", altKey: true, bubbles: true }));
    await settle();
    assert.deepEqual(fixture.datasets[name].value.map(row => row.id), [2, 1, 3, 4, 5, 6, 7, 8]);
    assert.equal(table(name).sortOrder.length, 0, `${name}: row model updates must not restore cleared sorting`);
    assertHandles(name, false);
    const secondHandle = document.querySelectorAll(`[data-dnd-demo="${name}"] tbody .vuetable-drag-handle`)[1];
    secondHandle.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", altKey: true, bubbles: true }));
    await settle();
    assert.deepEqual(fixture.datasets[name].value.map(row => row.id), [2, 3, 1, 4, 5, 6, 7, 8]);
    assert.equal(table(name).sortOrder.length, 0);
  }
  assert.deepEqual(JSON.parse(document.getElementById("dnd-result").textContent).errors, []);
  await click('#dnd-reset');
  await click('#dnd-tab-wrapper');
  await dragWrapperRow(true);
  await dragWrapperRow();
  await verifySortBindingParity();
  await verifyManualOnDrop();
  console.log("Sorted Wrapper survives tab switching; reset and visible clear sorting restore real keyboard row reordering in all examples.");
}
verify().then(() => dom.window.close(), error => { console.error(error); dom.window.close(); process.exitCode = 1; });
