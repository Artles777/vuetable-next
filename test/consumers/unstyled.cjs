const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { join } = require("node:path");
const tooling = createRequire(join(process.argv[2], "package.json"));
const { JSDOM } = tooling("jsdom");
const dom = new JSDOM("<!doctype html><html><body></body></html>", { pretendToBeVisual: true });
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}
const Vue = require("vue");
if (Vue.version.startsWith("2.6.")) Vue.use(require("@vue/composition-api").default);
const legacy = Vue.version.startsWith("2.");
const library = require("vuetable-next");
const runtime = legacy ? "vue2" : "vue3";
const lean = require(`vuetable-next/${runtime}/table`);
const { tailwind } = require("vuetable-next/themes/tailwind");
const state = legacy ? Vue.observable({ unstyled: undefined }) : Vue.reactive({ unstyled: undefined });
const failures = [];
function mount (defaultMode, mode, component = lean.default) {
  const element = document.createElement("div");
  document.body.appendChild(element);
  let instance;
  const props = () => ({ fields: ["name"], data: [{ id: 1, name: "Campaign" }], apiMode: false, ...(mode ? { unstyled: state.unstyled } : {}) });
  let owner;
  if (legacy) {
    owner = new Vue({
      vuetable: { unstyled: defaultMode },
      render (createElement) { return createElement(component, { props: props(), ref: "table" }); },
      errorCaptured (error) { failures.push(error.message); return false; }
    }).$mount(element);
    instance = owner.$refs.table;
  } else {
    owner = Vue.createApp({ render: () => Vue.h(component, { ...props(), ref: value => { instance = value; } }) });
    owner.use(library.default, { unstyled: defaultMode });
    owner.config.errorHandler = error => failures.push(error.message);
    owner.mount(element);
  }
  return { instance, element: () => instance.$el, destroy: () => legacy ? owner.$destroy() : owner.unmount() };
}
async function verify () {
  if (legacy) Vue.use(library.default, { unstyled: true });
  assert.equal(lean.default.install, undefined, "The component-only entry must not inherit the global installer");
  assert.equal(typeof tailwind.table.tableClass, "string");
  assert.ok(tailwind.table.tableClass.length > 0);
  const unstyled = mount(true, true);
  const styled = mount(false, false);
  await Vue.nextTick();
  assert.ok(unstyled.element().classList.contains("vuetable-unstyled"));
  assert.equal(unstyled.element().querySelector("table").classList.contains("vuetable-styled"), false);
  assert.equal(unstyled.element().querySelector("table").classList.contains("ui"), false);
  assert.ok(styled.element().querySelector("table").classList.contains("ui"));
  assert.equal(unstyled.element().textContent.includes("Campaign"), true);
  state.unstyled = false;
  await Vue.nextTick();
  await Vue.nextTick();
  assert.ok(unstyled.element().querySelector("table").classList.contains("ui"), "Explicit false overrides the application default");
  state.unstyled = true;
  await Vue.nextTick();
  await Vue.nextTick();
  assert.ok(unstyled.element().classList.contains("vuetable-unstyled"), "Live toggles refresh the table boundary");
  assert.deepEqual(failures, []);
  const esm = await import(`vuetable-next/${runtime}/table`);
  assert.equal(esm.default.install, undefined);
  if (!legacy) {
    const mixed = mount(true, false, esm.default);
    await Vue.nextTick();
    assert.ok(mixed.element().classList.contains("vuetable-unstyled"), "CJS installer config must reach ESM components");
    assert.deepEqual(failures, []);
    mixed.destroy();
  }
  unstyled.destroy();
  styled.destroy();
  console.log(`PASS unstyled/global isolation, explicit overrides and component-only CJS/ESM on Vue ${Vue.version}`);
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
