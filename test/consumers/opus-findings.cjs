const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { join } = require("node:path");
const { test, after } = require("node:test");
const tooling = createRequire(join(process.argv[2], "package.json"));
const consumer = createRequire(join(process.argv[3], "package.json"));
const { JSDOM } = tooling("jsdom");
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent", "CustomEvent"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}
const Vue = consumer("vue");
const legacy = Vue.version.startsWith("2.");
if (Vue.version.startsWith("2.6.")) Vue.use(consumer("@vue/composition-api").default);
const runtime = consumer("vue-demi");
const library = consumer("vuetable-next");
const table = library.default || library.Vuetable;
const fields = [{ name: "name", sortField: "name" }, { name: "rank", sortField: "rank" }];

function mountTable (getProps, getAttrs = () => ({}), getListeners = () => ({}), errorCaptured) {
  const target = document.createElement("div");
  document.body.appendChild(target);
  let instance;
  let app;
  const setInstance = value => { instance = value; };
  const props = () => ({ fields, apiMode: false, loadOnStart: false, ...getProps() });
  if (legacy) {
    app = new Vue({ errorCaptured, render: createElement => createElement(table, {
      ref: "table", props: props(), attrs: getAttrs(), on: getListeners()
    }) }).$mount(target);
    instance = app.$refs.table;
  } else {
    app = Vue.createApp({ errorCaptured, render: () => Vue.h(table, {
      ...props(), ...getAttrs(), ...getListeners(), ref: setInstance
    }) });
    app.mount(target);
  }
  return { instance, destroy: () => legacy ? app.$destroy() : app.unmount() };
}

test(`OPUS001 Vue ${Vue.version} does not rerender rows for stable listeners and unchanged inherited attrs`, async () => {
  const owner = legacy ? Vue.observable({ tick: 0 }) : Vue.reactive({ tick: 0 });
  const rows = [{ id: 1, name: "Alpha" }, { id: 2, name: "Beta" }];
  let renders = 0;
  const rowClass = () => { renders++; return ""; };
  const loaded = () => {};
  const mounted = mountTable(() => ({ data: rows, rowClass }), () => {
    void owner.tick;
    return { "data-owner": "stable" };
  }, () => legacy ? { "vuetable:loaded": loaded } : { "onVuetable:loaded": loaded });
  try {
    await Vue.nextTick();
    await Vue.nextTick();
    const before = renders;
    for (let tick = 1; tick <= 5; tick++) {
      owner.tick = tick;
      await Vue.nextTick();
    }
    assert.equal(renders - before, 0);
    assert.equal(mounted.instance.$el.getAttribute("data-owner"), "stable");
  } finally {
    mounted.destroy();
  }
});

test(`OPUS002 Vue ${Vue.version} renders without Object.fromEntries or Object.entries`, async () => {
  const fromEntries = Object.fromEntries;
  const entries = Object.entries;
  const errors = [];
  let mounted;
  try {
    Object.fromEntries = undefined;
    Object.entries = undefined;
    mounted = mountTable(() => ({}), () => ({ id: "es2015-root" }), () => ({}), error => {
      errors.push(error);
      return false;
    });
    await Vue.nextTick();
    assert.deepEqual(errors, []);
    assert.equal(mounted.instance.$el.id, "es2015-root");
    const headers = [...mounted.instance.$el.querySelectorAll("thead th")];
    assert.equal(headers.length, fields.length);
    assert.ok(headers.every(header => !header.hasAttribute("aria-sort")));
    assert.deepEqual(headers.map(header => header.textContent.trim()), ["Name", "Rank"]);
    assert.deepEqual(headers.map(header => header.querySelector('button.vuetable-sort-button[type="button"]')?.getAttribute("aria-label")), ["Sort by Name", "Sort by Rank"]);
  } finally {
    Object.fromEntries = fromEntries;
    Object.entries = entries;
    mounted?.destroy();
  }
});

test(`OPUS003 Vue ${Vue.version} filters camelized trailing-hyphen prefix listeners`, { skip: legacy }, async () => {
  for (const prefix of ["vuetable-", "audit-table-"]) {
    let calls = 0;
    const event = `${prefix}data-reset`;
    const camelized = event.replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
    const listener = `on${camelized[0].toUpperCase()}${camelized.slice(1)}`;
    const mounted = mountTable(() => ({ eventPrefix: prefix }), () => ({}), () => ({ [listener]: () => { calls++; } }));
    try {
      await Vue.nextTick();
      mounted.instance.$el.dispatchEvent(new CustomEvent(event));
      assert.equal(calls, 0);
      mounted.instance.resetData();
      assert.equal(calls, 1);
    } finally {
      mounted.destroy();
    }
  }
});

for (const frozen of [false, true]) {
  test(`SINGER-004 Vue ${Vue.version} detaches clear for ${frozen ? "frozen" : "mutable"} owners until owner update`, async () => {
    const source = [{ field: "name", sortField: "name", direction: "desc" }];
    const owner = legacy ? Vue.observable({ sortOrder: frozen ? Object.freeze(source) : source })
      : Vue.reactive({ sortOrder: frozen ? Object.freeze(source) : source });
    const original = owner.sortOrder;
    const entry = original[0];
    const calls = [];
    const mounted = mountTable(() => ({ sortOrder: owner.sortOrder, dataManager: order => { calls.push(order); return []; } }));
    try {
      mounted.instance.clearSortOrder();
      const cleared = mounted.instance.order;
      assert.notEqual(cleared, original);
      assert.equal(runtime.isReactive(cleared), true);
      assert.equal(cleared.length, 0);
      assert.equal(original[0], entry);
      assert.equal(entry.direction, "desc");
      await Vue.nextTick();
      assert.equal(mounted.instance.order, cleared);
      mounted.instance.orderBy(mounted.instance.tableFields[1], {});
      await Vue.nextTick();
      assert.equal(mounted.instance.order, cleared);
      assert.equal(cleared[0].field, "rank");
      assert.equal(entry.direction, "desc");
      assert.equal(calls[0], cleared);
      assert.equal(mounted.instance.$el.querySelectorAll("th")[1].classList.contains("sorted-asc"), true);
      if (!frozen) {
        original.push({ field: "rank", direction: "asc" });
        await Vue.nextTick();
        assert.equal(mounted.instance.order, original);
        assert.equal(mounted.instance.sortOrder, original);
      }
      owner.sortOrder = [{ field: "rank", direction: "desc" }];
      await Vue.nextTick();
      assert.equal(mounted.instance.order, owner.sortOrder);
      assert.equal(owner.sortOrder[0].sortField, "rank");
    } finally {
      mounted.destroy();
    }
  });
}

for (const action of ["parent render", "owner push"]) {
  test(`SINGER-004 Vue ${Vue.version} exposes local sortOrder and restores input on ${action} without warnings`, async () => {
    const state = { sortOrder: [{ field: "name", sortField: "name", direction: "desc" }], marker: 0 };
    const owner = legacy ? Vue.observable(state) : Vue.reactive(state);
    const warnings = [];
    const originalWarn = console.warn;
    const originalError = console.error;
    console.warn = (...args) => warnings.push(args);
    console.error = (...args) => warnings.push(args);
    let mounted;
    const calls = [];
    const rows = [{ id: 1, name: "Alpha", rank: 1 }];
    let rowCalls = 0;
    const rowClass = () => { rowCalls++; return "row"; };
    try {
      mounted = mountTable(() => ({ sortOrder: owner.sortOrder, data: rows, rowClass,
        dataManager: order => { calls.push(order); return rows; }
      }), () => {
        void owner.marker;
        return { "data-owner": "unchanged" };
      });
      await Vue.nextTick();
      const instance = mounted.instance;
      const source = owner.sortOrder;
      instance.clearSortOrder();
      const local = instance.order;
      instance.singleColumnSort(instance.tableFields[1]);
      assert.equal(instance.sortOrder, local);
      assert.equal(instance.sortOrder[0].field, "rank");
      assert.equal(instance.sortOrder[0].direction, "asc");
      assert.equal(instance.$props.sortOrder, source);
      await Vue.nextTick();
      assert.equal(instance.sortOrder, local);
      if (action === "parent render") owner.marker++;
      else source.push({ field: "rank", sortField: "rank", direction: "desc" });
      await Vue.nextTick();
      assert.equal(instance.sortOrder, source);
      assert.equal(instance.order, source);
      assert.equal(instance.getSortParam(), action === "parent render" ? "name|desc" : "name|desc,rank|desc");
      assert.equal(calls.length, 0);
      rowCalls = 0;
      for (let marker = 2; marker <= 6; marker++) {
        owner.marker = marker;
        await Vue.nextTick();
      }
      if (!legacy) assert.equal(rowCalls, 0, "Restored sorting must retain the Vue 3 row render boundary");
      assert.deepEqual(warnings, []);
    } finally {
      mounted?.destroy();
      console.warn = originalWarn;
      console.error = originalError;
    }
  });
}

test(`SINGER-004 Vue ${Vue.version} retains local default sorting without an owner input`, async () => {
  const owner = legacy ? Vue.observable({ marker: 0 }) : Vue.reactive({ marker: 0 });
  const mounted = mountTable(() => ({}), () => {
    void owner.marker;
    return { "data-owner": "unchanged" };
  });
  try {
    const instance = mounted.instance;
    instance.singleColumnSort(instance.tableFields[0]);
    instance.clearSortOrder();
    const local = instance.order;
    instance.singleColumnSort(instance.tableFields[1]);
    await Vue.nextTick();
    owner.marker++;
    await Vue.nextTick();
    assert.equal(instance.sortOrder, local);
    assert.equal(instance.getSortParam(), "rank|asc");
  } finally {
    mounted.destroy();
  }
});

after(() => dom.window.close());
