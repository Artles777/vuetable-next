const assert = {
  equal (actual, expected, message = "Unexpected value") {
    if (!Object.is(actual, expected)) throw new Error(`${message}: ${actual} !== ${expected}`);
  },
  ok (value) {
    if (!value) throw new Error("Factory assertion failed");
  },
  deepEqual (actual, expected) { this.equal(JSON.stringify(actual), JSON.stringify(expected)); },
  throws (callback, pattern) {
    try { callback(); } catch (error) { this.ok(pattern.test(error.message)); return; }
    throw new Error("Expected the Vue 2 factory call to throw");
  }
};

module.exports = async function verifyFactory (Vue, library) {
  assert.equal(typeof library.createVuetable, "function");
  if (Vue.version.startsWith("2.")) {
    assert.throws(() => library.createVuetable(), /requires Vue 3/);
    const parent = new Vue({
      render: createElement => createElement(library.Vuetable, {
        ref: "table", props: { fields: ["name"], apiMode: false, loadOnStart: false, data: [{ id: 1, name: "Legacy" }] }
      })
    }).$mount();
    assert.ok(parent.$el.textContent.includes("Legacy"));
    assert.deepEqual(parent.$refs.table.getRootAttrs(), {});
    parent.$refs.table.fireEvent("arbitrary", 42);
    parent.$destroy();
    return { runtime: Vue.version, generic: true, factoryRejected: true };
  }
  const Table = library.createVuetable({ eventPrefix: "auditTable:", events: ["custom-event", "custom-event", "customEvent"] });
  assert.equal(Table.install, undefined);
  assert.equal(new Set(Table.emits).size, Table.emits.length);
  const revision = Vue.ref(0);
  const table = Vue.ref();
  const rows = Vue.reactive([{ id: 1, name: "Alpha" }, { id: 2, name: "Beta" }]);
  const fields = Vue.ref(["name"]);
  let rowCalls = 0;
  const rowClass = () => { rowCalls++; return "factory-row"; };
  const received = [];
  const custom = [];
  const once = [];
  const errors = [];
  const warnings = [];
  const Parent = {
    setup: () => () => {
      const current = revision.value;
      return Vue.h(Table, {
        ref: table, fields: fields.value, apiMode: false, loadOnStart: false, data: rows, rowClass,
        id: "factory-table", "data-factory": "yes",
        "onAuditTable:rowClicked": payload => received.push({ current, payload }),
        "onAuditTable:customEvent": payload => custom.push({ current, payload }),
        "onAuditTable:customEventOnce": payload => once.push(payload)
      });
    }
  };
  const container = document.createElement("div");
  document.body.appendChild(container);
  const app = Vue.createApp(Parent);
  app.config.errorHandler = error => errors.push(error.message);
  app.config.warnHandler = message => warnings.push(message);
  app.mount(container);
  try {
    await Vue.nextTick();
    assert.equal(rowCalls, 2);
    rowCalls = 0;
    for (let index = 1; index <= 5; index++) {
      revision.value = index;
      await Vue.nextTick();
    }
    assert.equal(rowCalls, 0, "Inline listener churn must not render rows");
    const element = container.querySelector("tbody tr");
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    assert.equal(received.length, 1);
    assert.equal(received[0].current, 5);
    assert.equal(received[0].payload.data, rows[0]);
    assert.equal(table.value.bodyWrapper, table.value.$refs.bodyWrapper);
    assert.ok(table.value.bodyWrapper instanceof HTMLElement);
    assert.equal(table.value.$el.id, "factory-table");
    assert.equal(table.value.$el.getAttribute("data-factory"), "yes");
    table.value.fireEvent("custom-event", rows[0]);
    table.value.fireEvent("custom-event", rows[1]);
    assert.deepEqual(custom.map(call => call.current), [5, 5]);
    assert.equal(custom[0].payload, rows[0]);
    assert.equal(once.length, 1);
    assert.equal(once[0], rows[0]);
    rows[0].name = "Changed";
    await Vue.nextTick();
    assert.ok(container.textContent.includes("Changed"));
    assert.equal(rowCalls, 2);
    fields.value = ["id"];
    await Vue.nextTick();
    assert.equal(rowCalls, 4);
    assert.equal(container.querySelector("tbody tr td").textContent.trim(), "1");
    assert.deepEqual(errors, []);
    assert.deepEqual(warnings, []);
    await verifyLegacyCheckbox(Vue, library);
    await verifyRootListeners(Vue, library);
    return { runtime: Vue.version, initialRowCalls: 2, extraRowCalls: 0, latestHandler: received[0].current, customEvents: custom.length, onceEvents: once.length, legacyCheckbox: true, rootListeners: true, ref: true, dataAndFields: true, errors, warnings };
  } finally {
    app.unmount();
    container.remove();
  }
};

async function verifyLegacyCheckbox (Vue, library) {
  const Table = library.createVuetable();
  const revision = Vue.ref(0);
  const table = Vue.ref();
  const rows = Vue.reactive([{ id: 1, name: "Alpha" }, { id: 2, name: "Beta" }]);
  const fields = ["name"];
  const received = [];
  const warnings = [];
  let rowCalls = 0;
  const rowClass = () => { rowCalls++; return ""; };
  const Parent = {
    setup: () => () => {
      const current = revision.value;
      return Vue.h(Table, {
        ref: table, fields, apiMode: false, loadOnStart: false, data: rows, rowClass,
        "onVuetable:checkboxToggledCustom": (...payload) => received.push({ current, payload })
      });
    }
  };
  const container = document.createElement("div");
  const app = Vue.createApp(Parent);
  app.config.warnHandler = message => warnings.push(message);
  app.mount(container);
  try {
    await Vue.nextTick();
    assert.equal(rowCalls, 2);
    rowCalls = 0;
    for (let index = 1; index <= 5; index++) {
      revision.value = index;
      await Vue.nextTick();
    }
    assert.equal(rowCalls, 0, "Legacy checkbox listeners must not render rows");
    table.value.fireEvent("checkbox-toggled-custom", true, "selection", rows[0]);
    assert.equal(received.length, 1);
    assert.equal(received[0].current, 5);
    assert.deepEqual(received[0].payload, [true, "selection", rows[0]]);
    assert.equal(received[0].payload[2], rows[0]);
    assert.deepEqual(warnings, []);
  } finally {
    app.unmount();
  }
}

async function verifyRootListeners (Vue, library) {
  for (const factory of [false, true]) {
    for (const [prefix, name, type] of [
      ["click", "onClick", "click"], ["key", "onKeydownCapture", "keydown"], ["mouse", "onMouseover", "mouseover"],
      ["", "onFocusin", "focusin"], ["", "onFocusout", "focusout"], ["", "onTransitionend", "transitionend"],
      ["", "onFocusinOnceCapture", "focusin"], ["", "onTransitionendPassiveOnce", "transitionend"],
      ["", "on:custom-event", "custom-event"]
    ]) {
      const Table = factory ? library.createVuetable({ eventPrefix: prefix }) : library.Vuetable;
      const table = Vue.ref();
      const received = [];
      const callback = payload => received.push(payload);
      const container = document.createElement("div");
      const app = Vue.createApp({ render: () => Vue.h(Table, {
        ref: table, fields: [], apiMode: false, loadOnStart: false, eventPrefix: prefix, [name]: callback
      }) });
      app.mount(container);
      try {
        assert.equal(table.value.getRootAttrs()[name], callback);
        const event = new Event(type, { bubbles: !name.includes("Capture") });
        const child = container.querySelector("table");
        child.dispatchEvent(event);
        assert.equal(received.length, 1, `${factory ? "factory" : "generic"} ${name}`);
        assert.equal(received[0], event);
        child.dispatchEvent(new Event(type, { bubbles: !name.includes("Capture") }));
        assert.equal(received.length, name.includes("Once") ? 1 : 2);
      } finally {
        app.unmount();
      }
    }
    const Table = factory ? library.createVuetable({ eventPrefix: "", events: ["custom", "click"] }) : library.Vuetable;
    const table = Vue.ref();
    const custom = [];
    const click = [];
    const container = document.createElement("div");
    const app = Vue.createApp({ render: () => Vue.h(Table, {
      ref: table, fields: [], apiMode: false, loadOnStart: false, eventPrefix: "",
      onCustom: payload => custom.push(payload), onClick: payload => click.push(payload)
    }) });
    app.mount(container);
    try {
      table.value.$el.dispatchEvent(new Event("custom"));
      table.value.$el.dispatchEvent(new Event("click"));
      assert.equal(custom.length, factory ? 0 : 1);
      assert.equal(click.length, factory ? 0 : 1);
      const payload = { id: 42 };
      table.value.fireEvent("custom", payload);
      table.value.fireEvent("click", payload);
      assert.equal(custom.length, factory ? 1 : 2);
      assert.equal(click.length, factory ? 1 : 2);
      assert.equal(custom[custom.length - 1], payload);
      assert.equal(click[click.length - 1], payload);
    } finally {
      app.unmount();
    }
  }
}
