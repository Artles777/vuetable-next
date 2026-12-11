import Root, { Vuetable, install } from "vuetable-next";
import { install as installComposition } from "vue-demi";
import common from "./root-browser-common.cjs";

const required = common.library;
const Vue = common.Vue;
const legacy = Vue.version.startsWith("2.");
if (Vue.version.startsWith("2.6.")) installComposition(Vue);
const identities = Root === Vuetable && Root === required.default && install === required.install && install === Root.install;
if (!identities) throw new Error("Root ESM/CJS default/named/install identities differ");
const errors = [];
let instance;
let app;
let api;
let busy = false;
const state = legacy ? Vue.observable({ apiMode: false }) : Vue.reactive({ apiMode: false });
const props = () => ({
  fields: ["name"], apiMode: state.apiMode, apiUrl: "/root-optimization-api", loadOnStart: false, paginationPath: "pagination",
  data: [{ id: 1, name: "Synchronous local row" }]
});
const fail = error => {
  errors.push(error.message);
  document.getElementById("root-status").textContent = `FAIL: ${error.message}`;
  report("failed");
};
function report (phase) {
  const result = {
    phase, vue: Vue.version, identities, synchronous: !!instance, requests: api?.requests || [], errors,
    rows: instance?.tableData, text: document.getElementById("root-table").textContent,
    resources: performance.getEntriesByType?.("resource").map(entry => entry.name) || []
  };
  window.rootImportResult = result;
  document.getElementById("root-result").textContent = JSON.stringify(result, null, 2);
  return result;
}
const target = document.getElementById("root-table");
if (legacy) {
  Vue.config.errorHandler = fail;
  app = new Vue({ render: createElement => createElement(Root, { props: props(), ref: "table" }) });
  app.$mount(target);
  instance = app.$refs.table;
  instance.$el.id = "root-table";
} else {
  app = Vue.createApp({ render: () => Vue.h(Root, { ...props(), ref: value => { instance = value; } }) });
  app.config.errorHandler = fail;
  app.mount(target);
}
async function local () {
  state.apiMode = false;
  await Vue.nextTick();
  instance.setData([{ id: 1, name: "Synchronous local row" }]);
  await Vue.nextTick();
  document.getElementById("root-status").textContent = "PASS: local rendering, no API request";
  return report("local");
}
async function requestApi () {
  if (busy) throw new Error("An API check is already running");
  busy = true;
  document.getElementById("root-status").textContent = "Loading default Axios transport…";
  try {
    if (!api) api = (await import("./root-browser-api.cjs")).default();
    state.apiMode = true;
    await Vue.nextTick();
    await instance.reload();
    await Vue.nextTick();
    if (!api.requests.length || !instance.$el.textContent.includes("Default Axios API row")) {
      throw new Error("Default API data did not render");
    }
    document.getElementById("root-status").textContent = "PASS: async bridge, consumer interceptor and mock adapter";
    return report("api");
  } finally {
    busy = false;
  }
}
window.rootImportQa = { local, api: requestApi };
document.getElementById("root-local").onclick = () => local().catch(fail);
document.getElementById("root-api").onclick = () => requestApi().catch(fail);
if (!instance || !instance.$el.textContent.includes("Synchronous local row")) throw new Error("Local mount was not synchronous");
document.getElementById("root-status").textContent = "PASS: synchronous local mount; Axios remains deferred";
report("initial");
