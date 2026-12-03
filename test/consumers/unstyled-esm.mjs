import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";
import process from "node:process";

const tooling = createRequire(join(process.argv[2], "package.json"));
const dom = new (tooling("jsdom").JSDOM)("<!doctype html><html><body></body></html>");
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement"]) {
  Object.defineProperty(globalThis, name, { configurable: true, value: dom.window[name] });
}
const framework = await import("vue");
const Vue = framework.default || framework;
const legacy = Vue.version.startsWith("2.");
await import("vue-demi");
const runtime = legacy ? "vue2" : "vue3";
const library = await import(`vuetable-next/${runtime}`);
const { default: Table } = await import(`vuetable-next/${runtime}/table`);
const element = document.createElement("div");
document.body.appendChild(element);
const props = { fields: ["name"], data: [{ id: 1, name: "Pure ESM table" }], apiMode: false };
let instance;
let owner;
if (legacy) {
  Vue.use(library.default, { unstyled: true });
  assert.equal(Vue.prototype.$vuetableConfig?.unstyled, true);
  owner = new Vue({ render (createElement) { return createElement(Table, { props, ref: "table" }); } }).$mount(element);
  instance = owner.$refs.table;
} else {
  owner = Vue.createApp({ render: () => Vue.h(Table, { ...props, ref: value => { instance = value; } }) });
  owner.use(library.default, { unstyled: true });
  owner.mount(element);
}
await Vue.nextTick();
assert.ok(instance.$el.classList.contains("vuetable-unstyled"));
assert.equal(instance.$el.querySelector("table").classList.contains("ui"), false);
assert.ok(instance.$el.textContent.includes("Pure ESM table"));
assert.equal(Table.install, undefined);
if (legacy) owner.$destroy();
else owner.unmount();
console.log(`PASS fresh pure ESM unstyled installer/component on Vue ${Vue.version}`);
