const Vue = require("vue");
const library = require("vuetable-next");
const { tailwind } = require("vuetable-next/themes/tailwind");
require("vuetable-next/style.css");
require("./tailwind-utilities.css");
require("vue-demi").install();
const legacy = Vue.version.startsWith("2.");
const state = legacy ? Vue.observable({ unstyled: true, fixed: false, dark: false, many: false }) : Vue.reactive({ unstyled: true, fixed: false, dark: false, many: false });
const failures = [];
const references = {};
const fields = [
  { name: "__checkbox" },
  { name: "name", title: "Campaign", sortField: "name", fixed: "left", width: "200px" },
  { name: "visitors", title: "Visitors", sortField: "visitors", width: "180px" },
  { name: "revenue", title: "Revenue", width: "180px" }
];
const rows = [{ id: 1, name: "Autumn campaign", visitors: 1240, revenue: 320 }, { id: 2, name: "Winter campaign", visitors: 850, revenue: 215 }];
function report () {
  document.getElementById("themes-result").textContent = JSON.stringify({
    vue: Vue.version, unstyled: state.unstyled, fixed: state.fixed, dark: state.dark, many: state.many,
    rows: references.tailwind?.tableData?.length,
    selected: references.tailwind?.selectedTo,
    errors: failures
  }, null, 2);
}
function mount (name, unstyled, css) {
  const component = library.default;
  const sortOrder = [];
  const render = createElement => {
    const data = state.many ? Array.from({ length: 20 }, (_, index) => ({ id: index + 1, name: `Campaign ${index + 1}`, visitors: 100 + index, revenue: 20 + index })) : rows;
    const props = { fields, data, apiMode: false, unstyled: typeof unstyled === "function" ? unstyled() : unstyled, css, tableHeight: state.fixed ? "160px" : null, sortOrder };
    const listeners = { "vuetable:checkbox-toggled": () => Vue.nextTick(report), "vuetable:checkbox-toggled-all": () => Vue.nextTick(report) };
    if (legacy) return createElement(component, { props, ref: "table", on: listeners });
    return Vue.h(component, { ...props, ref: instance => { references[name] = instance; }, "onVuetable:checkbox-toggled": listeners["vuetable:checkbox-toggled"], "onVuetable:checkbox-toggled-all": listeners["vuetable:checkbox-toggled-all"] });
  };
  if (legacy) {
    const app = new Vue({ render, errorCaptured (error) { failures.push(error.message); report(); return false; } }).$mount(`#themes-${name}`);
    references[name] = app.$refs.table;
  } else {
    const app = Vue.createApp({ render });
    app.config.errorHandler = error => { failures.push(error.message); report(); };
    app.mount(`#themes-${name}`);
  }
}
mount("default", false, {});
mount("raw", () => state.unstyled, {});
mount("tailwind", true, tailwind.table);
for (const name of ["unstyled", "fixed", "dark", "many"]) {
  document.getElementById(`themes-${name}-toggle`).onclick = async () => {
    state[name] = !state[name];
    document.getElementById(`themes-${name}-toggle`).setAttribute("aria-pressed", String(state[name]));
    document.getElementById("themes-tailwind-surface").classList.toggle("dark", state.dark);
    await Vue.nextTick();
    await Vue.nextTick();
    report();
  };
}
Vue.nextTick(report);
