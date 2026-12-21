const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { join } = require("node:path");

const tooling = createRequire(join(process.argv[2], "package.json"));
const consumer = createRequire(join(process.argv[3], "package.json"));
const { JSDOM } = tooling("jsdom");
const dom = new JSDOM('<div id="app"></div>', { url: "http://localhost/", pretendToBeVisual: true });
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent", "KeyboardEvent"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}
for (const name of ["requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name].bind(dom.window) });
}

const Vue = consumer("vue");
const library = consumer("vuetable-next");
const legacy = Vue.version.startsWith("2.");
const warnings = [];
let instance;
let application;
let legacyCalls = 0;
const cellValues = [];
const scopes = [];
const changes = [];
const rows = [{ id: 1, amount: 12 }, { id: 2, amount: -5 }];
let declarativeRenders = 0;
const component = {
  data () {
    return {
      showDeclarative: false,
      declarativeCommonClass: ["old-common", [null, false, undefined, { shared: true }]],
      declarativeCellClass: value => ["old-callback", [null, false, undefined, { negative: value < 0 }]]
    };
  },
  render (createElement) {
    const element = legacy ? createElement : Vue.h;
    const props = values => legacy ? { props: values } : values;
    const events = values => legacy ? { on: values } : Object.fromEntries(Object.entries(values).map(([name, handler]) => [`on${name[0].toUpperCase()}${name.slice(1)}`, handler]));
    const tableProps = {
      apiMode: false, loadOnStart: false, data: rows, multiSort: true,
      fields: [
        { name: library.VuetableFieldCheckbox },
        {
          name: "amount", title: '<em>Amount</em><button class="nested" type="button">Action</button>', sortField: "amount",
          cellClass: (value, row, rowIndex, field) => {
            cellValues.push([value, row.id, rowIndex, field.name]);
            return ["canonical", [null, false, undefined, { negative: value < 0 }]];
          },
          dataClass: () => { legacyCalls++; return "legacy"; },
          formatter: (value, table, row, field) => `${value}:${table.tableData.length}:${row.id}:${field.name}`
        },
        { name: "id", title: "Identifier", sortField: "id", cellClass: false, dataClass: () => { legacyCalls++; return "legacy"; } }
      ]
    };
    const sortIcon = scope => { scopes.push(scope); return element("span", { class: "custom-icon" }, ""); };
    const tableOptions = { ref: "table", ...props(tableProps), ...(legacy ? { scopedSlots: { "sort-icon": sortIcon } } : {}) };
    const controls = {
      ariaLabels: { pagination: "Packed pages", previousPage: "Back", nextPage: "Forward", page: pageNumber => `Go ${pageNumber}`, pageSelect: "Choose page" }, firstPage: 0
    };
    const declaration = () => {
      declarativeRenders++;
      return element(library.VuetableColumn, {
        ...props({ field: "amount", cellClass: this.declarativeCellClass }),
        class: this.declarativeCommonClass,
        ...(legacy ? { staticClass: "packed-static" } : {})
      });
    };
    return element("div", [
      element(library.Vuetable, tableOptions, legacy ? undefined : { "sort-icon": sortIcon }),
      element(library.VuetablePagination, { ref: "pager", ...props(controls), ...events({ "vuetable-pagination:change-page": page => changes.push(["pager", page]) }) }),
      element(library.VuetablePaginationDropdown, { ref: "dropdown", ...props(controls), ...events({ "vuetable-pagination:change-page": page => changes.push(["dropdown", page]) }) }),
      element(library.VuetablePaginationInfo, { ref: "info" }),
      ...(this.showDeclarative ? [element("div", { class: "declarative-classes" }, [
        element(library.Vuetable, {
          ref: "declarativeTable",
          ...props({ apiMode: false, loadOnStart: false, data: rows }),
          ...(legacy ? { scopedSlots: { default: declaration } } : {})
        }, legacy ? undefined : { default: declaration })
      ])] : [])
    ]);
  }
};

async function settle () {
  await Vue.nextTick();
  await new Promise(resolve => setTimeout(resolve, 20));
  await Vue.nextTick();
}

async function verify () {
  if (legacy) {
    Vue.config.warnHandler = message => warnings.push(message);
    instance = new Vue(component).$mount("#app");
  } else {
    application = Vue.createApp(component);
    application.config.warnHandler = message => warnings.push(message);
    instance = application.mount("#app");
  }
  await settle();
  assert.equal(legacyCalls, 0, "explicit canonical values suppress legacy callbacks");
  assert.ok(cellValues.some(value => JSON.stringify(value) === JSON.stringify([12, 1, 0, "amount"])), "callbacks retain raw positional arguments");
  const cells = [...document.querySelectorAll("tbody td.vuetable-td-amount")];
  assert.equal(cells[0].textContent, "12:2:1:amount");
  assert.ok(cells[1].classList.contains("negative"));
  const headers = [...document.querySelectorAll("thead th.sortable")];
  assert.equal(headers[0].getAttribute("scope"), "col");
  const sortButton = headers[0].querySelector(".vuetable-sort-button");
  assert.equal(sortButton.getAttribute("type"), "button");
  assert.equal(sortButton.getAttribute("aria-label"), "Sort by AmountAction");
  assert.equal(sortButton.contains(headers[0].querySelector(".nested")), false);
  headers[0].querySelector(".nested").click();
  await settle();
  assert.equal(headers[0].hasAttribute("aria-sort"), false, "nested controls do not sort");
  sortButton.click();
  await settle();
  assert.equal(headers[0].getAttribute("aria-sort"), "ascending");
  headers[1].querySelector(".vuetable-sort-button").dispatchEvent(new MouseEvent("click", { bubbles: true, altKey: true }));
  await settle();
  assert.equal(headers[1].hasAttribute("aria-sort"), false);
  assert.ok(scopes.some(scope => scope.index === 1 && scope.sortIndex === 1));
  const checkboxes = [...document.querySelectorAll('input[type="checkbox"]')];
  assert.equal(checkboxes[0].getAttribute("aria-label"), "Select all rows on this page");
  assert.equal(checkboxes[1].getAttribute("aria-label"), "Select row 1");
  checkboxes[1].checked = true;
  checkboxes[1].dispatchEvent(new Event("change", { bubbles: true }));
  await settle();
  assert.equal(checkboxes[0].indeterminate, true);
  assert.equal(document.querySelector("tbody tr").hasAttribute("aria-selected"), false);
  for (const ref of ["pager", "dropdown"]) instance.$refs[ref].setPaginationData({ current_page: 0, last_page: 2 });
  instance.$refs.info.setPaginationData({ from: 1, to: 2, total: 2 });
  await settle();
  const regions = [...document.querySelectorAll('[role="navigation"]')];
  assert.equal(regions.length, 2);
  for (const region of regions) {
    assert.equal(region.getAttribute("aria-label"), "Packed pages");
    const back = region.querySelector('[aria-label="Back"]');
    assert.equal(back.getAttribute("role"), "button");
    assert.equal(back.getAttribute("tabindex"), "-1");
    assert.equal(back.getAttribute("aria-disabled"), "true");
    back.click();
    back.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    const forward = region.querySelector('[aria-label="Forward"]');
    forward.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    forward.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }));
    forward.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", repeat: true, bubbles: true, cancelable: true }));
  }
  await settle();
  assert.deepEqual(changes, [["pager", "next"], ["pager", "next"], ["dropdown", "next"], ["dropdown", "next"]]);
  assert.equal(regions[0].querySelector('[aria-current="page"]').getAttribute("aria-label"), "Go 1");
  assert.equal(regions[1].querySelector("select").getAttribute("aria-label"), "Choose page");
  const status = document.querySelector('[role="status"]');
  assert.equal(status.getAttribute("aria-atomic"), "true");
  assert.match(status.textContent, /2/);
  instance.showDeclarative = true;
  await settle();
  const declarativeRoot = document.querySelector(".declarative-classes");
  const declarativeTable = instance.$refs.declarativeTable;
  const fields = declarativeTable.tableFields;
  const field = fields[0];
  const assertDeclarativeClasses = (common, callback) => {
    const header = declarativeRoot.querySelector("thead th");
    assert.ok(header.classList.contains(common), `FULL-001: header uses ${common}`);
    assert.ok(header.classList.contains("shared"));
    const cells = [...declarativeRoot.querySelectorAll("tbody td")];
    assert.equal(cells.length, 2);
    for (const cell of cells) {
      assert.ok(cell.classList.contains(common), `FULL-001: cell uses ${common}`);
      assert.ok(cell.classList.contains(callback), `FULL-001: cell uses ${callback}`);
      assert.ok(cell.classList.contains("shared"));
      if (common !== "old-common") assert.equal(cell.classList.contains("old-common"), false);
      if (callback !== "old-callback") assert.equal(cell.classList.contains("old-callback"), false);
      if (legacy) assert.ok(cell.classList.contains("packed-static"));
    }
    assert.equal(cells[0].classList.contains("negative"), false);
    assert.ok(cells[1].classList.contains("negative"));
    assert.equal(field.cellClass, field.dataClass, "FULL-001: canonical and legacy aliases stay identical");
  };
  assertDeclarativeClasses("old-common", "old-callback");
  let composed = field.cellClass;
  instance.declarativeCellClass = value => ["new-callback", [null, false, undefined, { negative: value < 0 }]];
  instance.declarativeCommonClass = ["new-common", [null, false, undefined, { shared: true }]];
  await settle();
  assertDeclarativeClasses("new-common", "new-callback");
  assert.notEqual(field.cellClass, composed, "FULL-001: replacement updates the composed callback");
  composed = field.cellClass;
  instance.declarativeCommonClass = ["only-common", [null, false, undefined, { shared: true }]];
  await settle();
  assertDeclarativeClasses("only-common", "new-callback");
  assert.equal(declarativeRoot.querySelector("tbody td").classList.contains("new-common"), false);
  assert.notEqual(field.cellClass, composed, "FULL-001: common-class-only replacement updates the composed callback");
  composed = field.cellClass;
  for (let revision = 0; revision < 3; revision++) {
    const renders = declarativeRenders;
    declarativeTable.$forceUpdate();
    await settle();
    assert.ok(declarativeRenders > renders && declarativeRenders - renders <= 2, "FULL-001: rerenders remain bounded");
    assert.equal(declarativeTable.tableFields, fields);
    assert.equal(declarativeTable.tableFields[0], field);
    assert.equal(field.cellClass, composed, "FULL-001: unchanged inputs retain the composed callback");
    assertDeclarativeClasses("only-common", "new-callback");
  }
  const settledRenders = declarativeRenders;
  await settle();
  assert.equal(declarativeRenders, settledRenders, "FULL-001: no self-scheduled render loop");
  assert.deepEqual(warnings, []);
  console.log(`PASS packed accessibility ${Vue.version}: FULL-001 live declarative classes and stable rerenders, canonical classes, native sort ownership, precedence, checkbox mixed state, named/guarded keyboard pagination and atomic status.`);
}

verify().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => {
  if (application) application.unmount();
  else instance?.$destroy();
  dom.window.close();
});
