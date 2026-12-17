const Vue = require("vue");
const composition = require("vue-demi");
const library = require("vuetable-next");
composition.install();
const legacy = Vue.version.startsWith("2.");
const source = [
  { id: 1, name: "Alex Morgan", team: "Search", amount: 125 },
  { id: 2, name: "Sam Rivera", team: "Social", amount: 240 },
  { id: 3, name: "Jordan Lee", team: "Direct", amount: 80 },
  { id: 4, name: "Taylor Park", team: "Search", amount: 310 },
  { id: 5, name: "Casey Brown", team: "Social", amount: 65 },
  { id: 6, name: "Robin Chen", team: "Direct", amount: 190 }
];
const state = composition.reactive({ accordion: true, rows: source.slice(), sortOrder: [{ field: "amount", sortField: "amount", direction: "desc" }] });
const errors = [];
const table = { value: null };
const factory = legacy ? library.default : library.createVuetable();
const detail = {
  props: ["rowData", "rowIndex"],
  render (createElement) {
    const element = legacy ? createElement : Vue.h;
    return element("div", legacy ? { attrs: { "data-detail": this.rowData.id } } : { "data-detail": this.rowData.id },
      `${this.rowData.name} · ${this.rowData.team} team · order total $${this.rowData.amount}`);
  }
};
function report () {
  const instance = table.value;
  const status = document.getElementById("details-status");
  const result = document.getElementById("details-result");
  const open = instance ? instance.visibleDetailRows.slice() : [];
  const order = instance ? instance.order.map(item => `${item.field} ${item.direction}`) : [];
  if (status) status.textContent = errors.length
    ? `Runtime error: ${errors[0]}`
    : `${state.accordion ? "Accordion" : "Multiple"} details · open: ${open.join(", ") || "none"} · sorted by ${order.join(", ") || "input order"} · Vue ${Vue.version}`;
  if (result) result.textContent = JSON.stringify({
    vue: Vue.version,
    mode: state.accordion ? "accordion" : "multiple",
    open,
    order,
    rows: instance && instance.tableData ? instance.tableData.map(row => row.id) : [],
    source: state.rows.map(row => row.id),
    errors
  });
}
function render () {
  const element = legacy ? composition.h : Vue.h;
  const props = {
    apiMode: false,
    data: state.rows,
    localSort: true,
    sortOrder: state.sortOrder,
    sortReset: true,
    multiSort: true,
    trackBy: "id",
    fields: [
      { name: "name", title: "Name", sortField: "name" },
      { name: "team", title: "Team", sortField: "team" },
      { name: "amount", title: "Amount", sortField: "amount" }
    ],
    detailRowComponent: detail,
    detailRowMode: state.accordion ? "accordion" : "multiple"
  };
  const toggle = ({ data }) => { table.value.toggleDetailRow(data.id); composition.nextTick(report); };
  return element(factory, legacy
    ? { props, ref: "table", on: { "vuetable:row-clicked": toggle, "vuetable:loaded": () => composition.nextTick(report) } }
    : { ...props, ref: instance => { table.value = instance; }, "onVuetable:row-clicked": toggle, "onVuetable:loaded": () => composition.nextTick(report) });
}
const host = document.getElementById("details-table");
if (host) {
  const component = composition.defineComponent({
    setup () {
      if (legacy) {
        const owner = composition.getCurrentInstance();
        const synchronize = () => { table.value = owner.proxy.$refs.table; };
        composition.onMounted(synchronize);
        composition.onUpdated(synchronize);
      }
      composition.onMounted(() => composition.nextTick(report));
      return render;
    }
  });
  if (legacy) {
    const mount = document.createElement("div");
    host.appendChild(mount);
    new Vue({ render: createElement => createElement(component), errorCaptured (error) { errors.push(error.message); report(); return false; } }).$mount(mount);
  } else {
    const app = Vue.createApp(component);
    app.config.errorHandler = error => { errors.push(error.message); report(); };
    app.mount(host);
  }
  host.addEventListener("click", () => composition.nextTick(() => composition.nextTick(report)));
  const actions = {
    "details-mode": event => {
      state.accordion = !state.accordion;
      event.currentTarget.setAttribute("aria-pressed", String(state.accordion));
    },
    "details-open": () => { for (const row of table.value.tableData) table.value.showDetailRow(row.id); },
    "details-shuffle": () => { state.rows = state.rows.slice(1).concat(state.rows.slice(0, 1)); },
    "details-reset": () => { table.value.clearSortOrder(); }
  };
  for (const [id, action] of Object.entries(actions)) {
    document.getElementById(id).onclick = async event => {
      action(event);
      await composition.nextTick();
      await composition.nextTick();
      report();
    };
  }
}
module.exports = { table, state, errors, source };
