import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { ref, computed, nextTick, watch } from "vue";
import { transformSync } from "esbuild";
import { JSDOM } from "jsdom";

const root = new URL("../", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");
const plain = value => JSON.parse(JSON.stringify(value));

test("custom filter header examples keep typed option keys distinct", () => {
  for (const guide of ["docs/filtering.md", "website/translations/ru/docs/filtering.md"]) {
    const expression = read(guide).match(/v-for="option in [^"]+" :key="([^"]+)"/)?.[1];
    assert.ok(expression, `${guide}: custom header option key exists`);
    const values = [0, "0", false, "false", "", 1, "1"];
    const keys = values.map(value => vm.runInNewContext(expression, { option: { value } }));
    assert.equal(new Set(keys).size, values.length, `${guide}: number/string and boolean/string options need separate keys`);
  }
});

test("standalone filtering examples give fixed headers a readable body height", () => {
  for (const runtime of ["vue2", "vue3"]) {
    assert.match(read(`scripts/stackblitz/examples/${runtime}/filtering/App.vue`), /:table-height="fixed \? '320px' : null"/, runtime);
  }
});

test("filtering guides document only supported labels, CSS keys and reserved slots", () => {
  const css = read("src/components/VuetableCssSemanticUI.ts").match(/\bfilter[A-Z]\w*(?=:)/g);
  const labels = [...read("src/components/VuetablePublicTypes.ts").match(/export interface VuetableFilterLabels \{([^}]*)\}/)[1].matchAll(/(\w+)\??:/g)].map(match => match[1]);
  assert.deepEqual(css, ["filterCellClass"]);
  assert.deepEqual(labels, ["unavailable"]);
  for (const guide of ["docs/filtering.md", "website/translations/ru/docs/filtering.md"]) {
    const source = read(guide);
    assert.deepEqual([...new Set(source.match(/\bfilter\w*Class\b/g))], css, `${guide}: CSS keys`);
    assert.doesNotMatch(source, /labels\.(?!unavailable\b)\w+/, `${guide}: labels`);
    for (const slot of ["`filter`", "`filter-{field}`", "`filterSummary`"]) assert.ok(source.includes(slot), `${guide}: ${slot}`);
  }
});

test("the documented URL loop repeats filter keys instead of joining array values", () => {
  for (const guide of ["docs/filtering.md", "website/translations/ru/docs/filtering.md"]) {
    const loop = read(guide).match(/```js\n(for \(const \[name, value\][\s\S]*?)```/)?.[1];
    assert.ok(loop, `${guide}: URL loop exists`);
    const url = new URL("https://example.test/records");
    vm.runInNewContext(loop, { url, httpOptions: { params: { page: 1, status: ["new", "confirmed"], archived: [false] } } });
    assert.equal(url.search, "?page=1&status=new&status=confirmed&archived=false", guide);
  }
});

async function browserFixture () {
  const dom = new JSDOM(read("demo/showcase.html"));
  const table = { columnFilters: {}, tableData: [], currentPage: 1, tablePagination: null, order: [], refresh () {}, changePage () {}, clearSortOrder () { this.order = []; }, clearColumnFilters () {} };
  let component;
  let props;
  let notifyTableChange;
  const element = (type, options, children) => {
    if (type === "table-stub") {
      props = options;
      options.ref(table);
    }
    return { type, options, children };
  };
  const composition = {
    install () {}, reactive: value => value, defineComponent: value => value,
    nextTick: callback => Promise.resolve().then(callback),
    watch (_source, callback) { notifyTableChange = callback; }
  };
  const Vue = { version: "3.test", h: element, createApp (options) { component = options; return { config: {}, mount () { component.render(); component.mounted(); } }; } };
  const module = { exports: {} };
  vm.runInNewContext(read("test/consumers/filters-browser.cjs"), {
    require: name => ({ vue: Vue, "vue-demi": composition, "vuetable-next": { default: "table-stub", VuetableFilterMixin: {} } })[name],
    document: dom.window.document, module, setTimeout
  });
  await Promise.resolve();
  return { ...module.exports, document: dom.window.document, notifyTableChange: () => notifyTableChange?.(), render: () => { component.render(); return props; }, close: () => dom.window.close() };
}

function sfcFixture (runtime) {
  const source = read(`scripts/stackblitz/examples/${runtime}/filtering/App.vue`);
  let script = source.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1].replace(/^import .*;\n/gm, "");
  if (runtime === "vue3") script += "\nexport { httpFetch, dataManager, source, requests, params };";
  const module = { exports: {} };
  vm.runInNewContext(transformSync(script, { format: "cjs" }).code, { module, exports: module.exports, Vuetable: {}, FilterChoices: {}, ref, computed, nextTick, watch, setTimeout });
  if (runtime === "vue3") return module.exports;
  const options = module.exports.default;
  const state = options.data();
  return { source: state.source, httpFetch: options.methods.httpFetch.bind(state), dataManager: options.methods.dataManager.bind(state) };
}

for (const runtime of ["browser", "vue2", "vue3"]) {
  test(`${runtime}: simulated API sorts the entire filtered source before paging`, async () => {
    const fixture = runtime === "browser" ? await browserFixture() : sfcFixture(runtime);
    try {
      const request = runtime === "browser" ? fixture.render().httpFetch : fixture.httpFetch;
      for (const [sort, page, expected] of [["amount|asc", 1, [1, 3]], ["amount|desc", 1, [4, 2]], ["amount|desc", 2, [3, 1]], ["status|asc", 1, [4, 2]], ["status|desc", 1, [1, 2]], ["region|asc", 1, [1, 3]], ["region|desc", 1, [2, 1]]]) {
        const response = await request("/mock", { params: { sort, page, per_page: 2 } });
        assert.deepEqual(plain(response.data.data.map(row => row.id)), expected);
        assert.equal(response.data.pagination.total, 4);
      }
      const filtered = await request("/mock", { params: { status: ["confirmed"], sort: "amount|asc", page: 1, per_page: 2 } });
      assert.deepEqual(plain(filtered.data.data.map(row => row.id)), [3, 2]);
      assert.equal(filtered.data.pagination.total, 2);
      assert.deepEqual(plain(fixture.source.map(row => row.id)), [1, 2, 3, 4], "sorting never mutates the four-row source");
    } finally { fixture.close?.(); }
  });
}

test("filtering headers advertise every sortable column with shared directional icons", async () => {
  const fixture = await browserFixture();
  try {
    for (const mode of ["local", "api", "manager"]) {
      fixture.state.mode = mode;
      const props = fixture.render();
      assert.deepEqual(plain(props.fields.map(field => field.sortField)), ["name", "status", "region", "amount"]);
      assert.match(props.css.renderIcon(props.css.sortableIcon), /<svg/);
      for (const [field, title] of [["status", "Status"], ["region", "Region"]]) {
        fixture.table.value.order = [{ field, direction: "desc" }];
        fixture.notifyTableChange();
        await Promise.resolve();
        await Promise.resolve();
        assert.match(fixture.document.getElementById("filters-sort-status").textContent, new RegExp(`${title}.*descending`));
      }
    }
    fixture.state.mode = "local";
    fixture.state.sort = false;
    assert.ok(fixture.render().fields.every(field => field.sortField == null));
  } finally { fixture.close(); }
});

test("filtering example keeps its table primary and advanced controls discoverable", () => {
  const dom = new JSDOM(read("demo/showcase.html"));
  try {
    const section = dom.window.document.getElementById("filters-section");
    const advanced = section.querySelector("details");
    assert.ok(advanced?.querySelector("summary"), "advanced controls have an accessible disclosure");
    assert.equal(advanced.open, false, "advanced settings do not overwhelm the initial example");
    assert.ok(section.querySelector("#filters-table").compareDocumentPosition(advanced) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING, "the table comes before advanced settings");
    assert.equal(section.querySelector("#filters-mode").closest("details"), null);
    assert.equal(section.querySelector("#filters-implementation").closest("details"), null);
    assert.equal(section.querySelector("#filters-clear").closest("details"), null);
    for (const id of ["sort", "controlled", "accept", "hide", "fixed"]) {
      assert.equal(section.querySelector(`#filters-${id}`).closest("details"), advanced, `${id} remains available in settings`);
    }
  } finally { dom.window.close(); }
});

test("showcase controls expose live state and disable inapplicable actions", async () => {
  const fixture = await browserFixture();
  try {
    const control = id => fixture.document.getElementById(`filters-${id}`);
    assert.equal(control("accept").disabled, true, "acceptance only applies to controlled state");
    assert.equal(control("hide").getAttribute("aria-pressed"), "false");
    await control("hide").onclick();
    assert.equal(control("hide").getAttribute("aria-pressed"), "true");
    assert.match(control("hide").textContent, /hidden/i);
    await control("fixed").onclick();
    assert.equal(control("fixed").getAttribute("aria-pressed"), "true");
    assert.equal(fixture.render().tableHeight, "320px", "fixed headers leave room for several readable rows");
    await control("controlled").onclick();
    assert.equal(control("accept").disabled, false);
    await control("sort").onclick();
    assert.equal(fixture.render().fields.find(field => field.name === "amount").sortField, null, "disabled local sorting removes the sortable header affordance");
    assert.match(control("sort-status").textContent, /disabled/i);
    await control("mode").onchange({ target: { value: "api" } });
    assert.equal(control("sort").disabled, true, "the local-only switch cannot disable remote sorting");
    fixture.table.value.order = [{ field: "amount", direction: "desc" }];
    fixture.table.value.tablePagination = { current_page: 1, last_page: 2, total: 4 };
    fixture.report();
    assert.match(control("sort-status").textContent, /Amount.*↓.*descending/i);
    assert.equal(control("previous").disabled, true);
    assert.equal(control("next").disabled, false);
    fixture.table.value.currentPage = 2;
    fixture.report();
    assert.equal(control("previous").disabled, false);
    assert.equal(control("next").disabled, true);
    const result = JSON.parse(control("result").textContent);
    assert.equal(result.hidden, true);
    assert.equal(result.fixed, true);
    assert.equal(result.mode, "api");
    assert.deepEqual(result.sort, [{ field: "amount", direction: "desc" }]);
  } finally { fixture.close(); }
});

test("DEMO-MANAGER-01: presentation controls preserve the manager data source identity", async () => {
  const fixture = await browserFixture();
  try {
    const control = id => fixture.document.getElementById(`filters-${id}`);
    await control("mode").onchange({ target: { value: "manager" } });
    const managerSource = fixture.render().data;
    assert.deepEqual(plain(managerSource), {});
    for (const action of ["hide", "fixed", "hide", "fixed"]) {
      await control(action).onclick();
      assert.equal(fixture.render().data, managerSource, `${action}: presentation changes must not trigger the table's data watcher`);
    }
  } finally { fixture.close(); }
});

test("FIXTURE-PENDING-1: unsupported mode supplies a prepared page, not pending local data", async () => {
  const fixture = await browserFixture();
  try {
    const control = id => fixture.document.getElementById(`filters-${id}`);
    assert.deepEqual(plain(fixture.render().data), plain(fixture.source));
    await control("mode").onchange({ target: { value: "unsupported" } });
    const preparedPage = fixture.render().data;
    assert.deepEqual(plain(preparedPage.data), plain(fixture.source.slice(0, 2)));
    assert.equal(preparedPage.pagination.total, fixture.source.length);
    assert.equal(preparedPage.pagination.current_page, 1);
    assert.equal(preparedPage.pagination.per_page, 2);
    assert.equal(fixture.render().apiMode, false);
    assert.equal(fixture.render().dataManager, null);
    await control("fixed").onclick();
    assert.equal(fixture.render().data, preparedPage);
    await control("mode").onchange({ target: { value: "api" } });
    assert.equal(fixture.render().data, null);
    assert.equal(fixture.render().apiMode, true);
    await control("mode").onchange({ target: { value: "manager" } });
    assert.deepEqual(plain(fixture.render().data), {});
    assert.equal(typeof fixture.render().dataManager, "function");
    await control("mode").onchange({ target: { value: "local" } });
    assert.deepEqual(plain(fixture.render().data), plain(fixture.source));
  } finally { fixture.close(); }
});

test("showcase reports local table changes even when sort clicks stop bubbling", async () => {
  const fixture = await browserFixture();
  try {
    fixture.table.value.order = [{ field: "amount", sortField: "amount", direction: "asc" }];
    fixture.table.value.tableData = [fixture.source[0], fixture.source[2], fixture.source[1], fixture.source[3]];
    await fixture.notifyTableChange();
    const result = JSON.parse(fixture.document.getElementById("filters-result").textContent);
    assert.deepEqual(result.rows, [1, 3, 2, 4], "table observation updates the report without a parent render or bubbling event");
    assert.match(fixture.document.getElementById("filters-sort-status").textContent, /Amount.*ascending/i);
  } finally { fixture.close(); }
});
