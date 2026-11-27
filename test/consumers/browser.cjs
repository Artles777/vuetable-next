const Vue = require("vue");
const library = require("vuetable-next");
require("vuetable-next/style.css");
const legacy = Vue.version.startsWith("2.");
require("vue-demi").install();
const failures = [];
let instance;
let events = 0;
const checkboxField = {
  props: {
    rowData: { type: Object, default: null },
    rowIndex: Number,
    rowField: Object,
    isHeader: { type: Boolean, default: false },
    title: { type: String, default: "" },
    vuetable: { type: Object, default: null }
  },
  setup (props) {
    const { checkbox, isAllItemsInCurrentPageSelected, isSelected, toggleCheckbox, toggleAllCheckbox } = library.useVuetableFieldCheckbox(props);
    return { checkbox, isAllItemsInCurrentPageSelected, isSelected, toggleCheckbox, toggleAllCheckbox };
  },
  render (createElement) {
    const element = legacy ? createElement : Vue.h;
    const checked = this.isHeader ? this.isAllItemsInCurrentPageSelected() : this.isSelected(this.rowData);
    const change = event => this.isHeader ? this.toggleAllCheckbox(event) : this.toggleCheckbox(this.rowData, event);
    const label = this.isHeader ? "Select all rows" : `Select ${this.rowData.code}`;
    const input = element("input", legacy
      ? { ref: "checkbox", attrs: { type: "checkbox", "aria-label": label }, domProps: { checked }, on: { change } }
      : { ref: "checkbox", type: "checkbox", "aria-label": label, checked, onChange: change });
    return element(this.isHeader ? "th" : "td", [input]);
  }
};
const detailComponent = {
  props: ["rowData"],
  mounted () {
    if (!this.$parent.vuetable.$el.querySelector("thead th")) throw new Error("Legacy detail parent has no table header");
  },
  render (createElement) {
    return (legacy ? createElement : Vue.h)("span", `Detail ${this.rowData.code}`);
  }
};
const tableProps = {
  fields: [{ name: checkboxField }, { name: "code", title: "Code", sortField: "code" }, { name: "amount", title: "Amount" }],
  detailRowComponent: detailComponent,
  detailRowTransition: "detail",
  apiMode: false,
  data: [{ id: 1, code: "First row", amount: 100 }, { id: 2, code: "Second row", amount: 200 }],
  sortOrder: []
};
const statusElement = document.getElementById("status");
const result = document.getElementById("result");
function report () {
  result.textContent = JSON.stringify({
    vue: Vue.version,
    rows: instance && instance.tableData,
    selected: instance && instance.selectedTo,
    events,
    errors: failures
  }, null, 2);
}
async function reportSelection () {
  await Vue.nextTick();
  report();
}
const errors = error => {
  failures.push(error.message);
  statusElement.textContent = `FAIL: ${error.message}`;
  report();
};
if (legacy) {
  Vue.config.errorHandler = errors;
  const app = new Vue({
    render (createElement) {
      return createElement(library.default, {
        ref: "table",
        props: tableProps,
        on: {
          "vuetable:checkbox-toggled": reportSelection,
          "vuetable:checkbox-toggled-all": reportSelection,
          "vuetable:checkbox-toggled-custom": () => { events += 1; }
        }
      });
    }
  }).$mount("#table");
  instance = app.$refs.table;
} else {
  const app = Vue.createApp({
    render: () => Vue.h(library.default, {
      ...tableProps,
      ref: value => { instance = value; },
      "onVuetable:checkbox-toggled": reportSelection,
      "onVuetable:checkbox-toggled-all": reportSelection,
      "onVuetable:checkbox-toggled-custom": () => { events += 1; }
    })
  });
  app.config.errorHandler = errors;
  app.mount("#table");
}
document.getElementById("replace").onclick = async () => {
  instance.setData([{ id: 3, code: "Replacement row", amount: 300 }]);
  await Vue.nextTick();
  report();
};
document.getElementById("select").onclick = () => {
  instance.selectedTo = [instance.tableData[0].id];
  instance.fireEvent("checkbox-toggled-custom", true, instance.tableData[0]);
  report();
};
document.getElementById("clear").onclick = () => {
  instance.clearSelectedValues();
  report();
};
document.getElementById("reload").onclick = async () => {
  instance.reload();
  await Vue.nextTick();
  report();
};
document.getElementById("detail").onclick = async () => {
  instance.toggleDetailRow(instance.tableData[0].id);
  await Vue.nextTick();
  report();
};
Vue.nextTick(() => {
  if (!failures.length) statusElement.textContent = "PASS: mounted package root without runtime errors";
  report();
});
