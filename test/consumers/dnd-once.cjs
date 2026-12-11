const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const tooling = createRequire(join(process.argv[2], "package.json"));
const consumer = createRequire(join(process.argv[3], "package.json"));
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
const legacy = Vue.version.startsWith("2.");
let { VuetableDraggable } = consumer("vuetable-dnd");
if (process.argv.includes("--source")) {
  const { parse } = tooling("@vue/compiler-sfc");
  const { transformSync } = tooling("esbuild");
  const source = readFileSync(join(process.env.VUETABLE_DND_ROOT || join(process.argv[2], "../vuetable-next-dnd"), "src/dnd/VuetableDraggable.vue"), "utf8");
  const script = parse(source).descriptor.script.content;
  const compiled = transformSync(script, { loader: "ts", format: "cjs" }).code;
  const sourceModule = { exports: {} };
  new Function("require", "module", "exports", compiled)(name => {
    if (name === "vuetable-next/vue3/table") return { __esModule: true, default: consumer("vuetable-next").Vuetable };
    if (name === "./useRowDrag" || name === "./useColumnDrag") return consumer("vuetable-dnd");
    return consumer(name);
  }, sourceModule, sourceModule.exports);
  VuetableDraggable = sourceModule.exports.default;
}

async function verify () {
  const settle = async () => {
    await composition.nextTick();
    await new Promise(resolve => setTimeout(resolve, 20));
    await composition.nextTick();
  };
  for (const action of ["accept", "reject", "throw", "null", "ordinary-and-once"]) {
    const state = composition.reactive({ rows: [{ id: 2, name: "Ada" }, { id: 1, name: "Grace" }, { id: 3, name: "Lin" }],
      sortOrder: [{ field: "name", direction: "asc" }] });
    const label = `DND-OWNERSHIP-01 Vue ${Vue.version} ${action}`;
    const errors = [];
    let onceCalls = 0;
    let ordinaryCalls = 0;
    const onReorderOnce = event => {
      onceCalls++;
      if (action === "throw") throw new Error("owner rejected proposal");
      if (action === "null") return null;
      if (action !== "accept") return;
      state.rows = event.rows;
      state.sortOrder = event.nextSortOrder;
    };
    const onReorder = event => {
      ordinaryCalls++;
      state.rows = event.rows;
      state.sortOrder = event.nextSortOrder;
    };
    const reference = composition.ref(null);
    const root = document.createElement("div");
    document.body.appendChild(root);
    const component = { render (createElement) {
      const props = { rows: state.rows, sortOrder: state.sortOrder, fields: ["__handle", "name"], sortedRowDrag: "manual-on-drop" };
      const ordinary = action === "ordinary-and-once" ? { reorder: onReorder } : {};
      return legacy ? createElement(VuetableDraggable, { ref: "draggable", props, on: { ...ordinary, "~reorder": onReorderOnce } }) :
        Vue.h(VuetableDraggable, { ...props, ref: reference, onReorderOnce, ...action === "ordinary-and-once" ? { onReorder } : {} });
    } };
    let app;
    let instance;
    const errorHandler = error => errors.push(error);
    if (legacy) {
      Vue.config.errorHandler = errorHandler;
      instance = new Vue(component).$mount(root);
    } else {
      app = Vue.createApp(component);
      app.config.errorHandler = errorHandler;
      instance = app.mount(root);
    }
    try {
      await settle();
      const draggable = legacy ? instance.$refs.draggable : reference.value;
      assert.equal(draggable.error, null, `${label}: fresh once listener owns sorted proposals`);
      assert.equal(draggable.move(0, 0), false, `${label}: no-op does not consume listener`);
      draggable.cancel();
      assert.equal(onceCalls, 0, label);
      assert.equal(draggable.move(0, 2), true, `${label}: first valid proposal is accepted for delivery`);
      assert.equal(onceCalls, 1, label);
      const reusable = action === "ordinary-and-once" || legacy && action === "null";
      if (!reusable && action !== "accept") assert.equal(draggable.move(0, 1), false, `${label}: consumed owner blocks immediately`);
      await settle();
      const accepted = action === "accept" || action === "ordinary-and-once";
      assert.deepEqual(state.rows.map(row => row.id), accepted ? [1, 3, 2] : [2, 1, 3], label);
      assert.equal(state.sortOrder.length, accepted ? 0 : 1, label);
      if (accepted) {
        assert.equal(draggable.error, null, `${label}: accepted manual order remains valid`);
        state.sortOrder = [{ field: "name", direction: "asc" }];
        await settle();
      }
      if (legacy) assert.equal(typeof draggable.$listeners["~reorder"], "function", `${label}: listener metadata survives consumption`);
      assert.equal(draggable.move(0, 1), reusable, `${label}: second sorted proposal respects actual runtime consumption`);
      await settle();
      assert.equal(onceCalls, legacy && action === "null" ? 2 : 1, label);
      assert.equal(ordinaryCalls, action === "ordinary-and-once" ? 2 : 0, label);
      if (!reusable) assert.match(draggable.error.message, /sortOrder.*reorder|reorder.*sortOrder/i, label);
      assert.equal(errors.length, action === "throw" ? 1 : 0, label);
      console.log(`PASS ${label}`);
    } finally {
      if (legacy) { instance.$destroy(); instance.$el.remove(); }
      else { app.unmount(); root.remove(); }
    }
  }
}
verify().then(() => dom.window.close(), error => { console.error(error); dom.window.close(); process.exitCode = 1; });
