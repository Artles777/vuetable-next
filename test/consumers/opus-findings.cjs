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

function mountTable (getProps, getAttrs = () => ({}), getListeners = () => ({})) {
  const target = document.createElement("div");
  document.body.appendChild(target);
  let instance;
  let app;
  const setInstance = value => { instance = value; };
  const props = () => ({ fields, apiMode: false, loadOnStart: false, ...getProps() });
  if (legacy) {
    app = new Vue({ render: createElement => createElement(table, {
      ref: "table", props: props(), attrs: getAttrs(), on: getListeners()
    }) }).$mount(target);
    instance = app.$refs.table;
  } else {
    app = Vue.createApp({ render: () => Vue.h(table, {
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
  let mounted;
  try {
    Object.fromEntries = undefined;
    Object.entries = undefined;
    mounted = mountTable(() => ({}), () => ({ id: "es2015-root" }));
    await Vue.nextTick();
    assert.equal(mounted.instance.$el.id, "es2015-root");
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
  test(`OPUS004 Vue ${Vue.version} detaches clear for ${frozen ? "frozen" : "mutable"} owners until prop replacement`, async () => {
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
      if (!frozen) original.push({ field: "rank", direction: "asc" });
      await Vue.nextTick();
      assert.equal(mounted.instance.order, cleared);
      mounted.instance.orderBy(mounted.instance.tableFields[1], {});
      await Vue.nextTick();
      assert.equal(mounted.instance.order, cleared);
      assert.equal(cleared[0].field, "rank");
      assert.equal(entry.direction, "desc");
      assert.equal(calls[0], cleared);
      assert.equal(mounted.instance.$el.querySelectorAll("th")[1].classList.contains("sorted-asc"), true);
      owner.sortOrder = [{ field: "rank", direction: "desc" }];
      await Vue.nextTick();
      assert.equal(mounted.instance.order, owner.sortOrder);
      assert.equal(owner.sortOrder[0].sortField, "rank");
    } finally {
      mounted.destroy();
    }
  });
}

after(() => dom.window.close());
