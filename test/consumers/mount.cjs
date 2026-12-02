const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { join } = require("node:path");
const tooling = createRequire(join(process.argv[2], "package.json"));
const { JSDOM } = tooling("jsdom");
const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/",
  pretendToBeVisual: true
});
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}
for (const name of ["requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name].bind(dom.window) });
}

async function verify () {
  const Vue = require("vue");
  const legacy = Vue.version.startsWith("2.");
  if (Vue.version.startsWith("2.6.")) Vue.use(require("@vue/composition-api").default);
  const library = require("vuetable-next");
  const table = library.default || library.Vuetable || library;
  assert.ok(table, "The root must resolve to a component");
  for (const name of ["VuetableRowHeader", "VuetableFieldMixin", "VuetableFieldCheckboxMixin", "VuetablePagination", "VuetablePaginationInfo"]) {
    assert.ok(library[name], `Missing public export ${name}`);
  }
  const imported = await import("vuetable-next");
  assert.ok(imported.default, "The ESM root must resolve");
  assert.equal(imported.Vuetable, library.Vuetable, "ESM and CJS must select the same runtime build");
  const failures = [];
  Vue.config && (Vue.config.errorHandler = error => failures.push(error));
  let customEvent;
  let fieldTable;
  let detailParent;
  let detailHeaderCount;
  const detail = {
    props: ["rowData"],
    mounted () {
      detailParent = this.$parent.vuetable;
      detailHeaderCount = detailParent.$el.querySelectorAll("thead th").length;
    },
    render (createElement) {
      const element = legacy ? createElement : Vue.h;
      return element("span", `Detail ${this.rowData.code}`);
    }
  };
  const customField = {
    mixins: [library.VuetableFieldMixin],
    render (createElement) {
      fieldTable = this.vuetable;
      const element = legacy ? createElement : Vue.h;
      return element(this.isHeader ? "th" : "td", this.isHeader ? "Legacy field" : `Custom ${this.rowData.code}`);
    }
  };
  const props = {
    fields: ["__checkbox", "__sequence", { name: "code", sortField: "code" }, { name: customField }],
    apiMode: false,
    detailRowComponent: detail,
    data: [{ id: 1, code: "First row" }]
  };
  let instance;
  let app;
  const target = document.createElement("div");
  document.body.appendChild(target);
  if (legacy) {
    app = new Vue({
      data: () => ({ tableProps: props }),
      render (createElement) {
        return createElement(table, {
          ref: "table",
          props: this.tableProps,
          on: { "vuetable:checkbox-toggled-custom": (...args) => { customEvent = args; } }
        });
      }
    }).$mount(target);
    instance = app.$refs.table;
  } else {
    const reactiveProps = Vue.reactive(props);
    app = Vue.createApp({
      render: () => Vue.h(table, {
        ...reactiveProps,
        ref: value => { instance = value; },
        "onVuetable:checkbox-toggled-custom": (...args) => { customEvent = args; }
      })
    });
    app.config.errorHandler = error => failures.push(error);
    app.mount(target);
  }
  await Vue.nextTick();
  assert.ok(document.body.textContent.includes("First row"), "Data must render through the package root");
  assert.ok(document.body.textContent.includes("Custom First row"), "Legacy component fields must render");
  assert.ok(fieldTable, "Legacy field mixins must receive the live table instance");
  const rowCheckbox = document.querySelector("tbody input[type=checkbox]");
  assert.ok(rowCheckbox, "Built-in checkbox components must resolve locally");
  rowCheckbox.checked = true;
  rowCheckbox.dispatchEvent(new window.Event("change", { bubbles: true }));
  await Vue.nextTick();
  assert.equal(instance.isSelectedRow(1), true, "Checkbox events must update the table selection");
  assert.equal(document.querySelector("thead input[type=checkbox]").checked, true, "The header must observe live selection");
  for (const name of ["reload", "setData", "fireEvent", "showDetailRow", "hideDetailRow", "clearSelectedValues"]) {
    assert.equal(typeof instance[name], "function", `Missing legacy instance method ${name}`);
  }
  instance.setData([{ id: 2, code: "Updated row" }]);
  await Vue.nextTick();
  assert.ok(document.body.textContent.includes("Updated row"), "Replacing rows must update rendered children");
  assert.equal(fieldTable.tableData[0].code, "Updated row", "The field's table reference must remain live");
  instance.showDetailRow(2);
  await Vue.nextTick();
  assert.equal(detailParent === instance, true, "Legacy detail rows must reach their actual table through $parent.vuetable");
  assert.ok(detailHeaderCount > 0, "Legacy detail rows must be able to query their parent table's header DOM");
  assert.ok(document.body.textContent.includes("Detail Updated row"));
  instance.hideDetailRow(2);
  await Vue.nextTick();
  instance.fireEvent("checkbox-toggled-custom", true, { id: 2 });
  assert.deepEqual(customEvent, [true, { id: 2 }], "Custom events retain the legacy prefix and arguments");
  instance.selectedTo = [2];
  assert.equal(instance.isSelectedRow(2), true, "Selection remains writable through a component ref");
  instance.clearSelectedValues();
  assert.equal(instance.isSelectedRow(2), false);
  const defaultOrder = instance.sortOrder;
  instance.singleColumnSort(instance.tableFields[2]);
  await Vue.nextTick();
  assert.equal(instance.order, defaultOrder);
  assert.ok(instance.$el.querySelector("th.vuetable-th-code").classList.contains("sorted-asc"));
  instance.singleColumnSort(instance.tableFields[2]);
  await Vue.nextTick();
  assert.ok(instance.$el.querySelector("th.vuetable-th-code").classList.contains("sorted-desc"));
  instance.clearSortOrder();
  const clearedDefault = instance.order;
  await Vue.nextTick();
  assert.notEqual(clearedDefault, defaultOrder);
  assert.equal(defaultOrder.length, 1);
  assert.equal(defaultOrder[0].direction, "desc");
  assert.ok(!instance.$el.querySelector("th.vuetable-th-code").classList.contains("sorted-desc"));
  instance.singleColumnSort(instance.tableFields[2]);
  await Vue.nextTick();
  assert.equal(instance.order, clearedDefault);
  assert.ok(instance.$el.querySelector("th.vuetable-th-code").classList.contains("sorted-asc"));
  if (legacy) app.$destroy();
  else app.unmount();
  await verifySortOrder(Vue, table, legacy);
  await verifyPaginationArguments(Vue, table, legacy);
  await verifyRenderBoundary(Vue, table, legacy);
  const warnings = [];
  const originalWarn = console.warn;
  const originalError = console.error;
  console.warn = (...args) => warnings.push(args);
  console.error = (...args) => warnings.push(args);
  try {
    await verifyDynamicSlots(Vue, table, legacy, warnings);
    assert.deepEqual(warnings, [], "RB-001 dynamic slots must not produce render-scope warnings");
    await verifyImmutableSortOrder(Vue, table, legacy);
    await verifyEventPrefixes(Vue, table, legacy);
    if (!legacy) await verifyShallowOwnerSorting(Vue, table);
  } finally {
    console.warn = originalWarn;
    console.error = originalError;
  }
  assert.deepEqual(warnings, [], "Immutable sorting must not produce readonly or reactivity warnings");
  assert.deepEqual(failures, [], "Mount, updates and teardown must not produce runtime errors");
  const axios = require("axios/package.json");
  assert.match(axios.version, /^1\./, "The consumer must not retain Axios 0.x");
  console.log(`Mounted packed vuetable-next on Vue ${Vue.version}, Axios ${axios.version}`);
  dom.window.close();
}

async function verifyRenderBoundary (Vue, table, legacy) {
  const owner = legacy ? Vue.observable({ revision: 0 }) : Vue.reactive({ revision: 0 });
  const rows = legacy ? Vue.observable([{ id: 1, name: "Alpha" }]) : Vue.reactive([{ id: 1, name: "Alpha" }]);
  let rowCalls = 0;
  let instance;
  let fieldParent;
  let detailParent;
  const received = [];
  const rowClass = () => { rowCalls++; return "row"; };
  const field = {
    props: ["rowData"],
    mounted () { if (this.rowData) fieldParent = this.$parent; },
    render (createElement) {
      const element = legacy ? createElement : Vue.h;
      return element(this.rowData ? "td" : "th", this.rowData ? this.rowData.name : "Field");
    }
  };
  const detail = {
    mounted () { detailParent = this.$parent.vuetable; },
    render (createElement) { return (legacy ? createElement : Vue.h)("span", "detail"); }
  };
  const fields = [{ name: field }, "name"];
  const props = { fields, data: rows, rowClass, apiMode: false, loadOnStart: false, detailRowComponent: detail, tableHeight: "120px" };
  const render = createElement => {
    const current = owner.revision;
    const element = legacy ? createElement : Vue.h;
    return element(table, legacy ? {
      ref: "table", props, attrs: { id: `boundary-${current}` },
      on: { "vuetable:row-clicked": payload => received.push([current, payload]) }
    } : {
      ...props, id: `boundary-${current}`, ref: value => { instance = value; },
      "onVuetable:row-clicked": payload => received.push([current, payload])
    });
  };
  const target = document.createElement("div");
  document.body.appendChild(target);
  const app = legacy ? new Vue({ render }).$mount(target) : Vue.createApp({ render });
  if (legacy) instance = app.$refs.table;
  else app.mount(target);
  await Vue.nextTick();
  const body = instance.$el.querySelector(".vuetable-body-wrapper");
  assert.equal(instance.bodyWrapper, body);
  assert.equal(instance.$refs.bodyWrapper, body);
  assert.equal(fieldParent === instance, true, "Functional row rendering must preserve the actual field parent");
  assert.equal(instance.$el.children.length, 2, "The boundary must not add an element or fragment");
  rowCalls = 0;
  for (let revision = 1; revision <= 5; revision++) {
    owner.revision = revision;
    await Vue.nextTick();
  }
  if (!legacy) assert.equal(rowCalls, 0, "Fresh generic listeners must not rerender rows");
  assert.equal(instance.$el.id, "boundary-5");
  body.querySelector("tbody tr").dispatchEvent(new MouseEvent("click", { bubbles: true }));
  assert.equal(received.length, 1);
  assert.equal(received[0][0], 5);
  assert.equal(received[0][1].data, rows[0]);
  rows[0].name = "Beta";
  await Vue.nextTick();
  assert.ok(body.querySelector("tbody").textContent.includes("Beta"));
  instance.showDetailRow(1);
  await Vue.nextTick();
  assert.equal(detailParent === instance, true, "Detail rows must retain $parent.vuetable");
  assert.equal(instance.$refs.bodyWrapper, body);
  if (legacy) app.$destroy();
  else app.unmount();
  console.log(`PASS transparent body boundary identity, reactive rows and generic listener churn on Vue ${Vue.version}`);
}

async function verifyDynamicSlots (Vue, table, legacy, warnings) {
  const owner = legacy ? Vue.observable({ show: true, label: "first" }) : Vue.reactive({ show: true, label: "first" });
  const rows = legacy ? Vue.observable([{ id: 1, name: "Alpha", display: "fallback-first" }]) : Vue.reactive([{ id: 1, name: "Alpha", display: "fallback-first" }]);
  const props = { fields: ["name", "display"], data: rows, apiMode: false, loadOnStart: false };
  let instance;
  const render = createElement => {
    const element = legacy ? createElement : Vue.h;
    const slots = owner.show ? {
      display: ({ rowData, rowIndex, rowField }) => element("strong", `${rowData.name}:${owner.label}:${rowIndex}:${rowField.name}`),
      tableHeader: ({ fields }) => element("tr", [element("th", `header:${owner.label}:${fields.length}`)]),
      tableFooter: ({ fields }) => element("tr", [element("td", `footer:${owner.label}:${fields.length}`)])
    } : undefined;
    return legacy ? element(table, { ref: "table", props, scopedSlots: slots }) :
      element(table, { ...props, ref: value => { instance = value; } }, slots);
  };
  const target = document.createElement("div");
  document.body.appendChild(target);
  const app = legacy ? new Vue({ render }).$mount(target) : Vue.createApp({ render });
  if (legacy) instance = app.$refs.table;
  else app.mount(target);
  await Vue.nextTick();
  const body = instance.$el.querySelector(".vuetable-body-wrapper");
  const assertSlots = () => {
    assert.equal(body.querySelector("tbody strong").textContent, `${rows[0].name}:${owner.label}:0:display`);
    assert.equal(body.querySelector("thead").textContent, `header:${owner.label}:2`);
    assert.equal(body.querySelector("tfoot").textContent, `footer:${owner.label}:2`);
  };
  assertSlots();
  for (const label of ["second", "third"]) {
    owner.label = label;
    rows[0].name = `active-${label}`;
    await Vue.nextTick();
    assertSlots();
    owner.show = false;
    await Vue.nextTick();
    assert.deepEqual(warnings, [], "RB-001 slot removal must not produce render-scope warnings");
    assert.equal(body.querySelector("strong"), null);
    assert.equal(body.querySelector("thead").textContent.trim(), "NameDisplay");
    assert.equal(body.querySelector("tfoot").textContent, "");
    rows[0].display = `fallback-${label}`;
    rows[0].name = `restored-${label}`;
    owner.label = `restored-${label}`;
    await Vue.nextTick();
    assert.equal(body.querySelector("tbody td:last-child").textContent, `fallback-${label}`);
    owner.show = true;
    await Vue.nextTick();
    assertSlots();
    assert.equal(instance.bodyWrapper, body);
  }
  if (legacy) app.$destroy();
  else app.unmount();
  console.log(`PASS RB-001 dynamic display/header/footer removal, fallback and re-addition on Vue ${Vue.version}`);
}

async function verifySortOrder (Vue, table, legacy) {
  const rows = [{ id: 1, name: "Beta", rank: 1 }, { id: 2, name: "Alpha", rank: 2 }];
  const initial = { field: "name", direction: "desc" };
  const state = { sortOrder: [initial], multiSort: true };
  const owner = legacy ? Vue.observable(state) : Vue.reactive(state);
  const original = owner.sortOrder;
  const entry = original[0];
  const calls = [];
  let instance;
  let resetCount = 0;
  const sortedRows = () => {
    const sort = owner.sortOrder[0];
    return sort ? [...rows].sort((left, right) => {
      const comparison = String(left[sort.field]).localeCompare(String(right[sort.field]));
      return sort.direction === "asc" ? comparison : -comparison;
    }) : [...rows];
  };
  const dataManager = (order, pagination) => {
    calls.push({ order, pagination, direction: order[0]?.direction });
    return sortedRows();
  };
  const target = document.createElement("div");
  document.body.appendChild(target);
  const props = () => ({
    fields: [{ name: "name", sortField: "name" }, { name: "rank", sortField: "rank" }],
    apiMode: false, loadOnStart: false, sortOrder: owner.sortOrder, multiSort: owner.multiSort, dataManager
  });
  let app;
  if (legacy) {
    app = new Vue({
      render: createElement => createElement(table, {
        ref: "table", props: props(), on: { "vuetable:data-reset": () => { resetCount++; } }
      })
    }).$mount(target);
    instance = app.$refs.table;
  } else {
    app = Vue.createApp({
      render: () => Vue.h(table, {
        ...props(), ref: value => { instance = value; }, "onVuetable:data-reset": () => { resetCount++; }
      })
    });
    app.mount(target);
  }
  const fields = instance.tableFields;
  assert.equal(instance.order, original, "Sorting must retain the actual owner array");
  assert.equal(instance.order[0], entry, "Normalization must retain owner entry identity");
  assert.equal(entry.sortField, "name", "Missing sortField must be inserted into the owner entry");
  if (Vue.version.startsWith("2.6.")) {
    original.push({ field: "rank", direction: "asc" });
    assert.equal(original[1].sortField, "rank", "Same-source Vue 2.6 pushes must normalize missing sortField synchronously");
    original.pop();
  }
  let normalizedWrites = 0;
  const stopNormalizationWatch = require("vue-demi").watch(() => entry.sortField, () => { normalizedWrites++; }, { flush: "sync" });
  instance.normalizeSortOrder();
  assert.equal(normalizedWrites, 0, "Normalization must not rewrite unchanged values");
  entry.sortField = "alias";
  assert.equal(normalizedWrites, 1, "Inserted sortField must remain reactive on Vue 2");
  entry.sortField = "name";
  stopNormalizationWatch();
  instance.orderBy(fields[0], {});
  assert.equal(entry.direction, "asc", "Owner direction must change before orderBy returns");
  assert.equal(calls[0].order, original, "dataManager must receive the owner array");
  assert.equal(calls[0].direction, "asc", "dataManager must see the new direction synchronously");
  await Vue.nextTick();
  assert.deepEqual(Array.from(instance.$el.querySelectorAll("tbody tr td:first-child"), cell => cell.textContent.trim()), ["Alpha", "Beta"]);
  assert.equal(calls.length, 1);
  instance.addSortColumn(fields[1]);
  instance.removeSortColumn(0);
  assert.equal(original[0].field, "rank");
  const retained = original[0];
  instance.singleColumnSort(fields[0]);
  assert.equal(original[0], retained);
  assert.equal(retained.field, "name");
  assert.equal(retained.direction, "asc");
  assert.deepEqual(sortedRows().map(row => row.name), ["Alpha", "Beta"]);
  instance.setSortColumnDirection(0, "desc");
  assert.equal(retained.direction, "desc");
  assert.deepEqual(sortedRows().map(row => row.name), ["Beta", "Alpha"]);
  instance.clearSortOrder();
  const cleared = instance.order;
  assert.notEqual(cleared, original);
  assert.equal(cleared.length, 0);
  assert.equal(original.length, 1);
  assert.equal(original[0].direction, "desc");
  instance.multiColumnSort(fields[0]);
  instance.multiColumnSort(fields[1]);
  const multiEntry = cleared[0];
  instance.multiColumnSort(fields[0]);
  assert.equal(multiEntry.direction, "desc");
  instance.multiColumnSort(fields[0]);
  assert.deepEqual(cleared.map(item => item.field), ["rank"]);
  cleared.splice(0);
  assert.equal(instance.order.length, 0);
  instance.multiColumnSort(fields[0]);
  instance.multiColumnSort(fields[1]);
  owner.multiSort = false;
  await Vue.nextTick();
  assert.equal(cleared.length, 2);
  assert.equal(instance.order, original, "SINGER-004 parent updates must restore the prop order after clear");
  assert.equal(calls.length, 1, "SINGER-004 restoring an already single-column input must not reload data");
  owner.sortOrder = [{ field: "rank", direction: "desc" }];
  await Vue.nextTick();
  assert.equal(instance.order, owner.sortOrder);
  assert.equal(instance.order[0], owner.sortOrder[0]);
  assert.equal(owner.sortOrder[0].sortField, "rank");
  instance.setSortColumnDirection(0, "asc");
  assert.equal(owner.sortOrder[0].direction, "asc");
  assert.equal(original[0].direction, "desc");
  original.splice(0);
  assert.equal(instance.order.length, 1, "Replaced arrays must be isolated");
  instance.currentPage = 3;
  instance.reload();
  assert.equal(instance.currentPage, 3);
  instance.refresh();
  assert.equal(instance.currentPage, 1);
  instance.resetData();
  assert.equal(instance.tableData, null);
  assert.equal(instance.tablePagination, null);
  assert.equal(resetCount, 1);
  instance.clearSortOrder();
  const clearedReplacement = instance.order;
  assert.notEqual(clearedReplacement, owner.sortOrder);
  assert.equal(owner.sortOrder.length, 1);
  instance.singleColumnSort(fields[0]);
  assert.equal(owner.sortOrder[0].direction, "asc");
  assert.equal(owner.sortOrder[0].field, "rank");
  instance.callDataManager();
  await Vue.nextTick();
  assert.equal(calls.length, 4, "Only explicit data loads may call dataManager after restoring single-column input");
  assert.ok(calls.slice(1, 3).every(call => call.order === owner.sortOrder));
  assert.equal(calls[3].order, clearedReplacement);
  if (legacy) app.$destroy();
  else app.unmount();
  console.log(`PASS mutable owner sorting, rows, normalization reactivity and bounded loads on Vue ${Vue.version}`);
}

async function verifyImmutableSortOrder (Vue, table, legacy) {
  const runtime = require("vue-demi");
  const cases = [
    { name: "frozen array", wrap: source => Object.freeze(source) },
    { name: "frozen entry", wrap: source => [Object.freeze(source[0]), source[1]] },
    { name: "later frozen entry", wrap: source => [source[0], Object.freeze(source[1])] },
    { name: "frozen array and entries", wrap: source => Object.freeze(source.map(entry => Object.freeze(entry))) },
    { name: "readonly entry", wrap: source => [runtime.readonly(source[0]), source[1]] },
    { name: "shallowReadonly entry", wrap: source => [runtime.shallowReadonly(source[0]), source[1]] },
    { name: "later readonly entry", wrap: source => [source[0], runtime.readonly(source[1])] }
  ];
  if (!legacy) {
    cases.push(
      { name: "readonly array", wrap: source => runtime.readonly(source) },
      { name: "shallowReadonly array", wrap: source => runtime.shallowReadonly(source) }
    );
  } else {
    console.log(`SKIP readonly/shallowReadonly arrays on Vue ${Vue.version}: Vue 2 does not support readonly array wrappers; entry wrappers are tested`);
  }
  if (Vue.version.startsWith("2.6.")) {
    cases.push(
      { name: "late frozen entry", wrap: source => source.slice(0, 1), append: entry => Object.freeze(entry) },
      { name: "late readonly entry", wrap: source => source.slice(0, 1), append: entry => runtime.readonly(entry) },
      { name: "late shallowReadonly entry", wrap: source => source.slice(0, 1), append: entry => runtime.shallowReadonly(entry) }
    );
  } else {
    console.log(`SKIP late immutable owner pushes on Vue ${Vue.version}: the existing shallow source watcher handles replacement, not same-array mutation`);
  }
  for (const scenario of cases) {
    const source = [{ field: "name", direction: "desc" }, { field: "rank", direction: "asc" }];
    const input = scenario.wrap(source);
    const state = { sortOrder: input, multiSort: true, marker: "initial" };
    const owner = legacy ? Vue.observable(state) : runtime.shallowReactive(state);
    const calls = [];
    const rows = [{ id: 1, name: "Beta", rank: 1 }, { id: 2, name: "Alpha", rank: 2 }];
    const dataManager = order => {
      calls.push({ order, direction: order[0]?.direction });
      return order[0]?.direction === "asc" ? [...rows].reverse() : rows;
    };
    const target = document.createElement("div");
    document.body.appendChild(target);
    let instance;
    const props = () => ({
      fields: [{ name: "name", sortField: "name" }, { name: "rank", sortField: "rank" }],
      apiMode: false, loadOnStart: false, sortOrder: owner.sortOrder, multiSort: owner.multiSort, dataManager
    });
    let app;
    if (legacy) {
      app = new Vue({
        render: createElement => createElement(table, { ref: "table", props: props(), class: owner.marker })
      }).$mount(target);
      instance = app.$refs.table;
    } else {
      app = Vue.createApp({
        render: () => Vue.h(table, { ...props(), class: owner.marker, ref: value => { instance = value; } })
      });
      app.mount(target);
    }
    if (scenario.append) {
      assert.equal(instance.order, owner.sortOrder, "Mutable input must start with owner identity");
      input.push(scenario.append(source[1]));
    }
    const active = instance.order;
    assert.notEqual(active, owner.sortOrder, scenario.name);
    assert.equal(runtime.isReactive(active), true);
    input.forEach((entry, index) => {
      assert.notEqual(active[index], entry, "Every entry must be isolated, including mutable siblings");
      assert.notEqual(active[index], source[index]);
      assert.equal(runtime.isReactive(active[index]), true);
    });
    assert.deepEqual(active.map(entry => entry.sortField), ["name", "rank"]);
    const fields = instance.tableFields;
    assert.ok(instance.$el.querySelector("th").classList.contains("sorted-desc"));
    instance.orderBy(fields[0], {});
    assert.equal(calls[0].order, active);
    assert.equal(calls[0].direction, "asc");
    await Vue.nextTick();
    assert.ok(instance.$el.querySelector("th").classList.contains("sorted-asc"));
    assert.deepEqual(Array.from(instance.$el.querySelectorAll("tbody tr td:first-child"), cell => cell.textContent.trim()), ["Alpha", "Beta"]);
    owner.marker = "unrelated-rerender";
    if (legacy && !Object.isFrozen(input)) input.splice(input.length, 0);
    await Vue.nextTick();
    assert.equal(instance.order, active, "Same-source notifications must not reset the fallback");
    assert.equal(active[0].direction, "asc");
    instance.setSortColumnDirection(0, "desc");
    instance.addSortColumn(fields[1]);
    instance.removeSortColumn(0);
    instance.singleColumnSort(fields[0]);
    assert.equal(active[0].field, "name");
    assert.equal(active[0].direction, "asc");
    instance.clearSortOrder();
    const cleared = instance.order;
    assert.notEqual(cleared, active);
    assert.equal(cleared.length, 0);
    assert.equal(active.length, 1);
    instance.multiColumnSort(fields[0]);
    instance.multiColumnSort(fields[1]);
    instance.multiColumnSort(fields[0]);
    assert.equal(cleared[0].direction, "desc");
    instance.multiColumnSort(fields[0]);
    assert.deepEqual(cleared.map(entry => entry.field), ["rank"]);
    instance.multiColumnSort(fields[0]);
    owner.multiSort = false;
    await Vue.nextTick();
    const restored = instance.order;
    assert.equal(cleared.length, 2);
    assert.notEqual(restored, cleared);
    assert.equal(restored.length, 1);
    assert.equal(calls.length, 2);
    instance.clearSortOrder();
    const clearedAgain = instance.order;
    instance.orderBy(fields[0], {});
    await Vue.nextTick();
    assert.equal(instance.order, clearedAgain);
    assert.notEqual(clearedAgain, cleared);
    assert.ok(instance.$el.querySelector("th").classList.contains("sorted-asc"));
    assert.equal(calls.length, 3);
    assert.deepEqual(calls.map(call => call.order), [active, restored, clearedAgain]);
    const expected = [
      scenario.append ? { field: "name", sortField: "name", direction: "desc" } : { field: "name", direction: "desc" },
      { field: "rank", direction: "asc" }
    ];
    assert.deepEqual(input, expected, "Immutable input and mutable siblings must remain unchanged");
    assert.deepEqual(source, expected);
    const normalized = [];
    let previousSource = instance.$props.sortOrder;
    const stop = runtime.watch(() => instance.$props.sortOrder, source => {
      if (source === previousSource) return;
      previousSource = source;
      normalized.push(instance.order[0].sortField);
      instance.orderBy(fields[0], {});
    }, { flush: "sync" });
    owner.sortOrder = Object.freeze([{ field: "rank", direction: "desc" }]);
    await Vue.nextTick();
    const replacementFallback = instance.order;
    assert.notEqual(replacementFallback, active);
    assert.notEqual(replacementFallback, owner.sortOrder);
    assert.deepEqual(owner.sortOrder[0], { field: "rank", direction: "desc" });
    const mutable = runtime.ref([{ field: "name", direction: "desc" }]).value;
    owner.sortOrder = mutable;
    await Vue.nextTick();
    assert.equal(instance.order, mutable);
    assert.equal(instance.order[0], mutable[0]);
    assert.equal(mutable[0].direction, "asc");
    owner.sortOrder = Object.freeze([{ field: "rank", direction: "asc" }]);
    await Vue.nextTick();
    assert.notEqual(instance.order, mutable);
    assert.notEqual(instance.order, replacementFallback);
    assert.deepEqual(owner.sortOrder[0], { field: "rank", direction: "asc" });
    assert.deepEqual(normalized, ["rank", "name", "rank"]);
    assert.equal(calls.length, 6);
    stop();
    if (legacy) app.$destroy();
    else app.unmount();
    console.log(`PASS immutable sorting (${scenario.name}), full isolation, reactive headers/rows, replacement and bounded loads on Vue ${Vue.version}`);
  }
}

function mountContractTable (Vue, table, legacy, props, listeners = {}, attrs = {}) {
  const target = document.createElement("div");
  document.body.appendChild(target);
  let instance;
  let app;
  if (legacy) {
    app = new Vue({
      render: createElement => createElement(table, {
        ref: "table", props, on: listeners,
        attrs: Object.fromEntries(Object.entries(attrs).filter(([name]) => !["class", "style", "onClick", "onKeydown"].includes(name))),
        class: attrs.class, style: attrs.style,
        nativeOn: Object.fromEntries([["click", attrs.onClick], ["keydown", attrs.onKeydown]].filter(([, callback]) => callback))
      })
    }).$mount(target);
    instance = app.$refs.table;
  } else {
    const callbacks = Object.fromEntries(Object.entries(listeners).map(([event, callback]) => [
      `on${event.charAt(0).toUpperCase()}${event.slice(1)}`, callback
    ]));
    app = Vue.createApp({ render: () => Vue.h(table, { ...props, ...attrs, ...callbacks, ref: value => { instance = value; } }) });
    app.mount(target);
  }
  return { instance, destroy: () => legacy ? app.$destroy() : app.unmount() };
}

async function verifyPaginationArguments (Vue, table, legacy) {
  const { instance, destroy } = mountContractTable(Vue, table, legacy, {
    fields: [], loadOnStart: false, apiMode: false, perPage: 10, initialPage: 7
  });
  instance.currentPage = 6;
  assert.deepEqual(instance.makePagination(100, 25, 2), {
    total: 100, per_page: 25, current_page: 2, last_page: 4,
    next_page_url: "", prev_page_url: "", from: 26, to: 50
  });
  assert.deepEqual(instance.makePagination(93, 25, 4), {
    total: 93, per_page: 25, current_page: 4, last_page: 4,
    next_page_url: "", prev_page_url: "", from: 76, to: 93
  });
  assert.deepEqual(instance.makePagination(null, null, null), {
    total: 0, per_page: 10, current_page: 6, last_page: 0,
    next_page_url: "", prev_page_url: "", from: 51, to: 0
  });
  assert.equal(instance.currentPage, 6);
  await Vue.nextTick();
  destroy();
  console.log(`PASS T4-VUETABLE-003 pagination arguments and defaults on Vue ${Vue.version}`);
}

async function verifyEventPrefixes (Vue, table, legacy) {
  for (const eventPrefix of [undefined, "custom:", "audit-table/", ""]) {
    const prefix = eventPrefix ?? "vuetable:";
    const names = ["initialized", "loading", "loaded", "pagination-data", "load-success", "scrollbar-visible",
      "row-clicked", "row-dblclicked", "detail-row-clicked", "cell-clicked", "cell-dblclicked", "cell-rightclicked", "row-mouseover",
      "field-event", "header-event", "checkbox-toggled", "checkbox-toggled-all", "data-reset", "arbitrary-event"];
    const calls = Object.fromEntries(names.map(name => [name, []]));
    const listeners = Object.fromEntries(names.map(name => [`${prefix}${name}`, (...args) => calls[name].push(args)]));
    let clicks = 0;
    let keys = 0;
    const { instance, destroy } = mountContractTable(Vue, table, legacy, {
      fields: [{ name: "name", sortField: "name" }], apiMode: false, loadOnStart: false, css: { tableWrapper: "library-wrapper" },
      ...(eventPrefix === undefined ? {} : { eventPrefix })
    }, listeners, {
      id: "contract-root", class: "owner-class", style: { color: "red" }, "data-owner": "owner", "aria-label": "Records",
      onClick: () => { clicks++; }, onKeydown: () => { keys++; }
    });
    await Vue.nextTick();
    assert.equal(instance.eventPrefix, prefix);
    assert.equal(calls.initialized.length, 1);
    assert.equal(calls.initialized[0][0], instance.tableFields);
    assert.equal(instance.$el.id, "contract-root");
    assert.equal(instance.$el.getAttribute("data-owner"), "owner");
    assert.equal(instance.$el.getAttribute("aria-label"), "Records");
    assert.ok(instance.$el.classList.contains("owner-class"));
    assert.ok(instance.$el.classList.contains("library-wrapper"));
    assert.equal(instance.$el.style.color, "red");
    instance.$el.dispatchEvent(new MouseEvent("click"));
    instance.$el.dispatchEvent(new Event("keydown"));
    assert.equal(clicks, 1);
    assert.equal(keys, 1);
    instance.$el.dispatchEvent(new dom.window.CustomEvent(`${prefix}arbitrary-event`));
    instance.$el.dispatchEvent(new dom.window.CustomEvent(`${prefix}data-reset`));
    assert.equal(calls["arbitrary-event"].length, 0);
    assert.equal(calls["data-reset"].length, 0);
    const row = { id: 1, name: "Alpha" };
    instance.setData([row]);
    assert.equal(calls.loading.length, 1);
    assert.equal(calls.loaded.length, 1);
    const pagination = { total: 1, per_page: 10, current_page: 1, last_page: 1, from: 1, to: 1 };
    const response = { data: { data: [row], links: { pagination } } };
    instance.loadSuccess(response);
    assert.deepEqual(calls["load-success"], [[response]]);
    assert.equal(calls["pagination-data"].length, 0);
    await Vue.nextTick();
    assert.deepEqual(calls["pagination-data"], [[pagination]]);
    assert.equal(calls.loaded.length, 2);
    instance.checkScrollbarVisibility();
    await Vue.nextTick();
    assert.deepEqual(calls["scrollbar-visible"], [[false]]);
    const event = new MouseEvent("click");
    const field = instance.tableFields[0];
    instance.onRowClicked(row, 2, event);
    instance.onRowDoubleClicked(row, 2, event);
    instance.onDetailRowClick(row, 2, event);
    instance.onMouseOver(row, 2, event);
    for (const name of ["row-clicked", "row-dblclicked", "detail-row-clicked", "row-mouseover"]) {
      assert.deepEqual(calls[name], [[{ data: row, index: 2, event }]]);
    }
    instance.onCellClicked(row, 2, field, event);
    instance.onCellDoubleClicked(row, 2, field, event);
    instance.onCellRightClicked(row, 2, field, event);
    for (const name of ["cell-clicked", "cell-dblclicked", "cell-rightclicked"]) {
      assert.deepEqual(calls[name], [[{ data: row, index: 2, field, event }]]);
    }
    instance.onFieldEvent("field-action", row);
    instance.onHeaderEvent("header-action", row);
    for (const [name, type] of [["field-event", "field-action"], ["header-event", "header-action"]]) {
      assert.equal(calls[name].length, 1);
      assert.equal(calls[name][0][0], type);
      assert.equal(calls[name][0][1], row);
      assert.equal(calls[name][0][2], instance);
    }
    instance.onCheckboxToggled(true, "name", row);
    instance.onCheckboxToggledAll(false);
    assert.deepEqual(calls["checkbox-toggled"], [[true, "name"]]);
    assert.deepEqual(calls["checkbox-toggled-all"], [[false]]);
    instance.fireEvent("arbitrary-event", row, 42);
    assert.deepEqual(calls["arbitrary-event"], [[row, 42]]);
    instance.resetData();
    assert.deepEqual(calls["data-reset"], [[]]);
    destroy();
    console.log(`PASS T4-VUETABLE-004 prefix ${JSON.stringify(prefix)}, events, payloads and root attributes on Vue ${Vue.version}`);
  }
}

async function verifyShallowOwnerSorting (Vue, table) {
  const runtime = require("vue-demi");
  const cases = [
    { name: "plain array/entries", wrap: source => source },
    { name: "shallow array/plain entries", wrap: source => runtime.shallowReactive(source) },
    { name: "deep array/shallow entries", wrap: source => runtime.reactive(source.map(entry => runtime.shallowReactive(entry))) },
    { name: "deep array/raw entries", wrap: source => runtime.reactive(source.map(entry => runtime.markRaw(entry))) },
    { name: "shallow array/raw entries", wrap: source => runtime.shallowReactive(source.map(entry => runtime.markRaw(entry))) }
  ];
  for (const scenario of cases) {
    const input = scenario.wrap([{ field: "name", sortField: "name", direction: "desc" }]);
    const entry = input[0];
    const calls = [];
    let observed;
    const { instance, destroy } = mountContractTable(Vue, table, false, {
      fields: [{ name: "name", sortField: "name" }, { name: "rank", sortField: "rank" }],
      apiMode: false, loadOnStart: false, sortOrder: input, multiSort: true,
      dataManager: order => {
        assert.equal(order, input);
        assert.equal(observed, order[0]?.direction, "Sort invalidation must precede dataManager");
        calls.push(order[0]?.direction);
        return [{ id: 1, name: "Alpha", rank: 1 }];
      }
    });
    const stop = runtime.watch(() => instance.order[0]?.direction, value => { observed = value; }, { immediate: true, flush: "sync" });
    const header = async (index, direction) => {
      await Vue.nextTick();
      const element = instance.$el.querySelectorAll("th")[index];
      assert.equal(element.classList.contains("sorted-asc"), direction === "asc");
      assert.equal(element.classList.contains("sorted-desc"), direction === "desc");
      assert.ok(element.querySelector(".sort-icon").classList.contains(direction === "asc" ? "up" : direction === "desc" ? "down" : "grey"));
    };
    const fields = instance.tableFields;
    await header(0, "desc");
    instance.orderBy(fields[0], {});
    assert.equal(entry.direction, "asc");
    assert.equal(instance.order, input);
    assert.equal(input[0], entry);
    await header(0, "asc");
    instance.orderBy(fields[0], {});
    await header(0, "desc");
    instance.setSortColumnDirection(0, "asc");
    await header(0, "asc");
    instance.removeSortColumn(0);
    await header(0);
    instance.addSortColumn(fields[1], "desc");
    await header(1, "desc");
    instance.singleColumnSort(fields[0]);
    await header(0, "asc");
    await header(1);
    instance.order[0].sortField = "";
    instance.setSortColumnDirection(0, "desc");
    await header(0);
    instance.normalizeSortOrder();
    await header(0, "desc");
    instance.clearSortOrder();
    const cleared = instance.order;
    await header(0);
    instance.singleColumnSort(fields[0]);
    await header(0, "asc");
    assert.equal(instance.order, cleared);
    assert.notEqual(cleared, input);
    assert.equal(input[0].direction, "desc");
    assert.deepEqual(calls, ["asc", "desc"]);
    stop();
    destroy();
    console.log(`PASS T4-VUETABLE-005 ${scenario.name}, reactive headers/icons, identity and synchronous payloads on Vue ${Vue.version}`);
  }
}

verify().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
