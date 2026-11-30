const Vue = require("vue");
const { Vuetable, createVuetable, useVuetableFieldCheckbox } = require("vuetable-next");
require("vuetable-next/style.css");

const OrdersTable = createVuetable({ eventPrefix: "orders:", events: ["row-action"] });
const ComparisonTable = createVuetable();
const element = id => document.getElementById(id);
const events = [];
const failures = [];
let table;
function reportStatus () {
  element("runtime-status").textContent = failures.length ? `Runtime error: ${failures.join("; ")}` : `Vue ${Vue.version} · No runtime errors`;
}
function record (name, message = "") {
  events.unshift(`${name}${message ? ` · ${message}` : ""}`);
  events.splice(12);
  element("event-log").replaceChildren(...events.map(text => {
    const item = document.createElement("li");
    item.textContent = text;
    return item;
  }));
}
function errorHandler (error) { failures.push(error.message); reportStatus(); }
function selection () { element("selection-summary").textContent = `${table?.selectedTo.length || 0} selected`; }

const Checkbox = {
  props: { rowData: Object, rowField: Object, rowIndex: Number, isHeader: Boolean, title: String, vuetable: Object },
  setup (props) { return useVuetableFieldCheckbox(props); },
  render () {
    return Vue.h(this.isHeader ? "th" : "td", [Vue.h("input", {
      ref: "checkbox", type: "checkbox",
      "aria-label": this.isHeader ? "Select all orders on this page" : `Select order ${this.rowData.id}`,
      checked: this.isHeader ? !this.isIndeterminate && this.isAllItemsInCurrentPageSelected() : this.isSelected(this.rowData),
      onChange: event => this.isHeader ? this.toggleAllCheckbox(event) : this.toggleCheckbox(this.rowData, event)
    })]);
  }
};
const Actions = {
  props: { rowData: Object, vuetable: Object, isHeader: Boolean },
  render () {
    if (this.isHeader) return Vue.h("th", "Actions");
    return Vue.h("td", [
      Vue.h("button", { type: "button", "data-action": "detail", "aria-label": `Toggle details for order ${this.rowData.id}`, onClick: event => {
        event.stopPropagation();
        this.vuetable.vuetable.toggleDetailRow(this.rowData.id);
      } }, "Details"),
      Vue.h("button", { type: "button", "data-action": "custom", "aria-label": `Send action for order ${this.rowData.id}`, onClick: event => {
        event.stopPropagation();
        this.vuetable.vuetable.fireEvent("row-action", this.rowData);
      } }, "Send action")
    ]);
  }
};
const Detail = {
  props: ["rowData"],
  render () {
    const connected = this.$parent.vuetable === table;
    return Vue.h("div", [Vue.h("strong", `${this.rowData.customer} · ${this.rowData.email}`), Vue.h("div", `Order #${this.rowData.id} · ${this.rowData.region} · ${connected ? "Table ref connected" : "Table ref unavailable"}`)]);
  }
};
const customers = ["Amelia Brooks", "Noah Patel", "Olivia Chen", "Liam Davis", "Sophia Martin", "Elijah Wilson", "Isabella Garcia", "James Brown", "Mia Thompson", "Lucas Anderson", "Charlotte Lee", "Henry Moore"];
const rows = customers.map((customer, index) => ({ id: index + 1, customer, email: `${customer.toLowerCase().replaceAll(" ", ".")}@example.test`, amount: 45 + (index * 37) % 240, region: ["Europe", "Americas", "Asia Pacific"][index % 3], state: index % 3 ? "Paid" : "Pending" }));
const fields = [
  { name: Checkbox, title: "Select" },
  { name: "customer", title: "Customer", sortField: "customer" },
  { name: "amount", title: "Amount", sortField: "amount", formatter: value => `$${value.toFixed(2)}` },
  { name: "state", title: "Status" },
  { name: Actions, title: "Actions" }
];
const perPage = Vue.ref(4);
function dataManager (order, pagination) {
  const sorted = [...rows];
  if (order.length) {
    const { sortField, direction } = order[0];
    sorted.sort((left, right) => (typeof left[sortField] === "number" ? left[sortField] - right[sortField] : left[sortField].localeCompare(right[sortField])) * (direction === "asc" ? 1 : -1));
    element("sort-summary").textContent = `${sortField} · ${direction}`;
  } else element("sort-summary").textContent = "Original order";
  const page = { ...pagination, total: rows.length, last_page: Math.ceil(rows.length / pagination.per_page), to: Math.min(pagination.current_page * pagination.per_page, rows.length) };
  return { data: sorted.slice(page.from - 1, page.to), links: { pagination: page } };
}
function paginationChanged (page) {
  element("page-summary").textContent = `${page.from}–${page.to} of ${page.total} · Page ${page.current_page} / ${page.last_page}`;
  element("previous-page").disabled = page.current_page <= 1;
  element("next-page").disabled = page.current_page >= page.last_page;
  record("orders:pagination-data", `page ${page.current_page}`);
}
const mainApp = Vue.createApp({
  setup: () => () => Vue.h(OrdersTable, {
    ref: instance => { table = instance; }, fields, apiMode: false, dataManager, perPage: perPage.value, detailRowComponent: Detail,
    "onOrders:pagination-data": paginationChanged,
    "onOrders:checkbox-toggled": () => { selection(); record("orders:checkbox-toggled", `${table.selectedTo.length} selected`); },
    "onOrders:checkbox-toggled-all": () => { selection(); record("orders:checkbox-toggled-all", `${table.selectedTo.length} selected`); },
    "onOrders:row-clicked": payload => record("orders:row-clicked", `order #${payload.data.id}`),
    "onOrders:row-action": row => record("orders:row-action", `order #${row.id} · ${row.customer}`),
    "onOrders:loaded": () => record("orders:loaded")
  })
});
mainApp.config.errorHandler = errorHandler;
mainApp.mount(element("orders"));
element("clear-selection").onclick = () => { table.clearSelectedValues(); selection(); record("selection cleared"); };
element("reload-orders").onclick = () => table.reload();
element("previous-page").onclick = () => table.changePage("prev");
element("next-page").onclick = () => table.changePage("next");
element("per-page").onchange = async event => {
  perPage.value = Number(event.target.value);
  await Vue.nextTick();
  table.refresh();
};

const revision = Vue.ref(0);
const comparisonRows = [{ id: 1, name: "Alpha" }, { id: 2, name: "Beta" }];
const comparisonFields = ["name"];
const calls = { generic: 0, factory: 0 };
const rowClasses = {
  generic: () => { calls.generic++; return "comparison-row"; },
  factory: () => { calls.factory++; return "comparison-row"; }
};
function mountComparison (component, name) {
  const app = Vue.createApp({ setup: () => () => {
    const current = revision.value;
    return Vue.h(component, {
      fields: comparisonFields, data: comparisonRows, apiMode: false, loadOnStart: false, rowClass: rowClasses[name],
      "onVuetable:row-clicked": payload => {
        element("latest-handler").textContent = `${name === "factory" ? "Factory" : "Generic"} listener revision ${current} · row ${payload.data.name} · current parent revision ${revision.value}`;
        record("comparison:row-clicked", `${name} listener revision ${current}`);
      }
    });
  } });
  app.config.errorHandler = errorHandler;
  app.mount(element(`${name}-comparison`));
}
mountComparison(Vuetable, "generic");
mountComparison(ComparisonTable, "factory");
element("run-comparison").onclick = async () => {
  const button = element("run-comparison");
  button.disabled = true;
  try {
    await Vue.nextTick();
    const before = { ...calls };
    for (let index = 0; index < 5; index++) { revision.value++; await Vue.nextTick(); }
    element("generic-delta").textContent = String(calls.generic - before.generic);
    element("factory-delta").textContent = String(calls.factory - before.factory);
    element("comparison-status").textContent = `5 updates measured · parent revision ${revision.value} · click a row to test the latest listener`;
    record("comparison complete", `generic ${calls.generic - before.generic}, factory ${calls.factory - before.factory} extra rowClass calls`);
  } catch (error) { errorHandler(error); } finally { button.disabled = false; }
};
Vue.nextTick(() => {
  element("ref-status").textContent = table.bodyWrapper === table.$refs.bodyWrapper ? "Public ref verified: bodyWrapper points to the real table body." : "Public body ref unavailable.";
  selection();
  reportStatus();
});
