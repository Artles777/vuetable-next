import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";
import process from "node:process";

const tooling = createRequire(join(process.argv[2], "package.json"));
const dom = new (tooling("jsdom").JSDOM)("<!doctype html><html><body><div id='table'></div></body></html>");
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement"]) {
  Object.defineProperty(globalThis, name, { configurable: true, value: dom.window[name] });
}
const framework = await import("vue");
const Vue = framework.default || framework;
const legacy = Vue.version.startsWith("2.");
const library = await import(`vuetable-next/${legacy ? "vue2" : "vue3"}`);
const { default: axios } = await import("axios");
let requests = 0;
axios.interceptors.request.use(configuration => {
  configuration.headers.set("X-Native-ESM", "preserved");
  return configuration;
});
axios.defaults.adapter = configuration => {
  assert.equal(configuration.headers.get("X-Native-ESM"), "preserved");
  requests++;
  return Promise.resolve({ status: 200, statusText: "OK", headers: {}, config: configuration, data: { data: [{ id: 1, name: "Native ESM Axios" }] } });
};
const props = { fields: ["name"], apiUrl: "/native-esm", loadOnStart: false, paginationPath: "" };
let instance;
let owner;
if (legacy) {
  owner = new Vue({ render: createElement => createElement(library.default, { props, ref: "table" }) }).$mount("#table");
  instance = owner.$refs.table;
} else {
  owner = Vue.createApp({ render: () => Vue.h(library.default, { ...props, ref: value => { instance = value; } }) });
  owner.mount("#table");
}
await instance.reload();
await Vue.nextTick();
assert.equal(requests, 1, "Explicit runtime ESM must use native ESM Axios, not the Node CommonJS singleton");
assert.match(instance.$el.textContent, /Native ESM Axios/);
if (legacy) owner.$destroy();
else owner.unmount();
dom.window.close();
console.log(`PASS explicit runtime native ESM Axios interceptor on Vue ${Vue.version}`);
