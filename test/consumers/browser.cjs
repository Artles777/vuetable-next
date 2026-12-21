const Vue = require("vue");
require("./docs-browser.cjs");
require("./spans-browser.cjs");
require("./details-browser.cjs");
require("./accessibility-browser.cjs");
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
const heroPreview = new URLSearchParams(window.location.search).get("embed") === "hero";
const heroScenario = Vue.version.startsWith("2.6.")
  ? { titles: ["Order", "Amount"], rows: [{ id: 1, code: "Order #1042", amount: 240 }, { id: 2, code: "Order #1043", amount: 180 }] }
  : Vue.version.startsWith("2.7.")
    ? { titles: ["Team", "Members"], rows: [{ id: 1, code: "Design", amount: 8 }, { id: 2, code: "Engineering", amount: 16 }] }
    : { titles: ["Campaign", "Leads"], rows: [{ id: 1, code: "Search ads", amount: 128 }, { id: 2, code: "Social ads", amount: 96 }] };
let overviewRows = heroPreview ? heroScenario.rows : [{ id: 1, code: "First row", amount: 100 }, { id: 2, code: "Second row", amount: 200 }];
const tableProps = {
  fields: [{ name: checkboxField }, { name: "code", title: heroPreview ? heroScenario.titles[0] : "Code", sortField: "code" }, { name: "amount", title: heroPreview ? heroScenario.titles[1] : "Amount", sortField: "amount" }],
  detailRowComponent: detailComponent,
  detailRowTransition: "detail",
  apiMode: false,
  dataManager: sortOrder => overviewRows.slice().sort((left, right) => {
    for (const sort of sortOrder) {
      const field = sort.sortField || sort.field;
      const leftValue = left[field];
      const rightValue = right[field];
      const comparison = typeof leftValue === "number" && typeof rightValue === "number"
        ? leftValue - rightValue
        : String(leftValue).localeCompare(String(rightValue));
      if (comparison) return sort.direction === "desc" ? -comparison : comparison;
    }
    return 0;
  }),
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
          "vuetable:loaded": reportSelection,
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
      "onVuetable:loaded": reportSelection,
      "onVuetable:checkbox-toggled": reportSelection,
      "onVuetable:checkbox-toggled-all": reportSelection,
      "onVuetable:checkbox-toggled-custom": () => { events += 1; }
    })
  });
  app.config.errorHandler = errors;
  app.mount("#table");
}
document.getElementById("replace").onclick = async () => {
  overviewRows = [{ id: 3, code: "Replacement row", amount: 300 }];
  instance.reload();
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

const columnsState = (legacy ? Vue.observable : Vue.reactive)({
  reversed: false,
  amountVisible: true,
  headerAttrsEnabled: true,
  revision: 0,
  rows: [{ id: 1, name: "Alex Morgan", amount: 125 }, { id: 2, name: "Sam Rivera", amount: 240 }]
});
let columnsInstance;
const columnsSortOrder = [];
const columnsStatus = document.getElementById("columns-status");
const columnsResult = document.getElementById("columns-result");
function columnsReport () {
  columnsResult.textContent = JSON.stringify({
    vue: Vue.version,
    order: columnsInstance ? columnsInstance.tableFields.map(column => column.name) : [],
    sortOrder: columnsInstance ? columnsInstance.order : [],
    amountVisible: columnsState.amountVisible,
    headerAttrsEnabled: columnsState.headerAttrsEnabled,
    caption: columnsState.revision ? `Customer · revision ${columnsState.revision}` : "Customer",
    rows: columnsInstance ? columnsInstance.tableData : [],
    errors: failures
  });
}
function columnsError (error) {
  errors(error);
  columnsStatus.textContent = `Runtime error: ${error.message}`;
  columnsReport();
}
function columnsRender (createElement) {
  const element = legacy ? createElement : Vue.h;
  const caption = columnsState.revision ? `Customer · revision ${columnsState.revision}` : "Customer";
  const definitions = [
    { field: "name", label: caption, sortable: true, sortField: "name", width: "220px" },
    { field: "amount", label: "Amount", sortable: true, width: "140px", visible: columnsState.amountVisible }
  ];
  if (columnsState.reversed) definitions.reverse();
  const declarations = definitions.map(definition => {
    const headerAttrs = columnsState.headerAttrsEnabled ? {
      "data-testid": `${definition.field}-header`,
      title: definition.field === "name" ? `${definition.label}: customer name` : `${definition.label}: order total in USD`,
      "aria-label": definition.label,
      scope: "col"
    } : null;
    const slots = {
      header: ({ column, index, rows }) => element("span", legacy
        ? { attrs: { id: `columns-header-${definition.field}`, "data-header-row-count": rows.length } }
        : { id: `columns-header-${definition.field}`, "data-header-row-count": rows.length }, `${index + 1}. ${column.title} (${rows.length})`),
      default: ({ row, index, column }) => element("strong", legacy
        ? { attrs: { id: `columns-cell-${definition.field}-${row.id}`, "data-column": column.name } }
        : { id: `columns-cell-${definition.field}-${row.id}`, "data-column": column.name },
      definition.field === "amount" ? `$${row.amount.toFixed(2)}` : `${caption}: ${row.name} (#${index + 1})`)
    };
    return legacy
      ? element(library.VuetableColumn, {
        key: definition.field,
        props: { ...definition, headerAttrs, headerClass: "columns-heading", cellClass: "columns-value" },
        class: "columns-column",
        scopedSlots: slots
      })
      : element(library.VuetableColumn, {
        ...definition,
        key: definition.field,
        headerAttrs,
        headerClass: "columns-heading",
        cellClass: "columns-value",
        class: "columns-column"
      }, slots);
  });
  const props = { apiMode: false, data: columnsState.rows, sortOrder: columnsSortOrder };
  const table = legacy
    ? element(library.default, { ref: "columnsTable", props }, declarations)
    : element(library.default, { ...props, ref: value => { columnsInstance = value; } }, { default: () => declarations });
  return element("div", legacy ? { attrs: { id: "columns-table" } } : { id: "columns-content" }, [table]);
}
if (library.VuetableColumn) {
  if (legacy) {
    const columnsApp = new Vue({
      render: columnsRender,
      errorCaptured (error) {
        columnsError(error);
        return false;
      }
    }).$mount("#columns-table");
    columnsInstance = columnsApp.$refs.columnsTable;
  } else {
    const columnsApp = Vue.createApp({ render: () => columnsRender() });
    columnsApp.config.errorHandler = columnsError;
    columnsApp.mount("#columns-table");
  }
  const columnsUpdate = update => async () => {
    update();
    await Vue.nextTick();
    await Vue.nextTick();
    columnsReport();
  };
  document.getElementById("columns-reorder").onclick = columnsUpdate(() => {
    columnsState.reversed = !columnsState.reversed;
    document.getElementById("columns-reorder").setAttribute("aria-pressed", String(columnsState.reversed));
  });
  document.getElementById("columns-toggle").onclick = columnsUpdate(() => {
    columnsState.amountVisible = !columnsState.amountVisible;
    document.getElementById("columns-toggle").setAttribute("aria-pressed", String(columnsState.amountVisible));
  });
  document.getElementById("columns-update").onclick = columnsUpdate(() => {
    columnsState.revision += 1;
    columnsState.rows = columnsState.rows.slice(0, 1).map(row => ({
      ...row,
      name: row.id === 1 ? `Alex Morgan · update ${columnsState.revision}` : row.name,
      amount: row.amount + 10
    }));
  });
  document.getElementById("columns-header-attrs").onclick = columnsUpdate(() => {
    columnsState.headerAttrsEnabled = !columnsState.headerAttrsEnabled;
    document.getElementById("columns-header-attrs").setAttribute("aria-pressed", String(columnsState.headerAttrsEnabled));
  });
  document.getElementById("columns-table").addEventListener("click", async () => {
    await Vue.nextTick();
    columnsReport();
  });
  Vue.nextTick(() => {
    if (!failures.length) columnsStatus.textContent = "Mounted declarative table. Try each control and inspect the live state.";
    columnsReport();
  });
} else {
  columnsStatus.textContent = "Declarative columns unavailable in this build. Rebuild the integrated library before testing.";
  document.querySelectorAll("#columns-actions button").forEach(button => { button.disabled = true; });
}

const layoutState = (legacy ? Vue.observable : Vue.reactive)({ hidden: false, split: false, renamed: false, fixed: false, many: false });
const layoutRows = Array.from({ length: 20 }, (_, index) => ({ id: index + 1, campaign: `Campaign ${index + 1}`, clicks: 100 + index, leads: 10 + index, revenue: 25 + index }));
const layoutSortOrder = [];
let layoutInstance;
function layoutReport () {
  const root = document.getElementById("layout-table");
  document.getElementById("layout-result").textContent = JSON.stringify({
    vue: Vue.version,
    fixed: layoutState.fixed,
    groups: Array.from(root.querySelectorAll(".vuetable-header-groups th[scope=colgroup]"), cell => ({ label: cell.textContent.trim(), colspan: cell.colSpan })),
    visible: layoutInstance ? layoutInstance.tableFields.filter(field => field.visible).map(field => field.name) : [],
    errors: failures
  });
}
function layoutRender (createElement) {
  const element = legacy ? createElement : Vue.h;
  const attributes = attrs => legacy ? { attrs } : attrs;
  const traffic = layoutState.renamed ? "Audience" : "Traffic";
  const definitions = {
    campaign: { name: "campaign", title: "Campaign", description: "Campaign name", width: "200px" },
    clicks: { name: "clicks", title: "Clicks", description: "All clicks", headerName: traffic, sortField: "clicks", width: "130px" },
    leads: { name: "leads", title: "Leads", description: "Conversions", headerName: traffic, visible: !layoutState.hidden, sortField: "leads", width: "130px" },
    revenue: { name: "revenue", title: "Revenue", description: "USD", headerName: "Finance", width: "130px" }
  };
  const fields = (layoutState.split ? ["campaign", "clicks", "revenue", "leads"] : ["campaign", "clicks", "leads", "revenue"]).map(name => definitions[name]);
  const rows = layoutState.many ? layoutRows : layoutRows.slice(0, 2);
  const fullRow = (scope, label, name, header = false) => {
    if (!scope.columnCount) return [];
    const cells = [element(header ? "th" : "td", attributes({ colspan: scope.columnCount }), label)];
    if (header && scope.isFixedHeader && scope.scrollVisible) cells.push(element(library.VuetableColGutter, attributes({ "aria-hidden": "true" })));
    return element("tr", attributes({ "data-layout-row": name }), cells);
  };
  const slots = {
    beforeHeader: scope => fullRow(scope, `Report · ${scope.columnCount} visible columns`, "title", true),
    afterHeader: scope => {
      const cells = scope.visibleFields.map(field => element("th", { key: field.name }, field.description));
      if (scope.isFixedHeader && scope.scrollVisible) cells.push(element(library.VuetableColGutter, attributes({ "aria-hidden": "true" })));
      return element("tr", attributes({ "data-layout-row": "subheader" }), cells);
    },
    beforeFooter: scope => fullRow(scope, "Current page totals", "before-totals"),
    tableFooter: scope => element("tr", attributes({ "data-layout-row": "totals" }), scope.visibleFields.map(field => element("td", { key: field.name },
      field.name === "campaign" ? "Total" : String(rows.reduce((total, row) => total + row[field.name], 0))))),
    afterFooter: scope => fullRow(scope, "Example values · no server requests", "footnote")
  };
  const props = { fields, data: rows, apiMode: false, groupBy: "headerName", sortOrder: layoutSortOrder, tableHeight: layoutState.fixed ? "220px" : null };
  return legacy
    ? element(library.default, { ref: "layoutTable", props, scopedSlots: slots })
    : element(library.default, { ...props, ref: value => { layoutInstance = value; } }, slots);
}
if (legacy) {
  const layoutApp = new Vue({ render: layoutRender }).$mount("#layout-table");
  layoutInstance = layoutApp.$refs.layoutTable;
  layoutInstance.$el.id = "layout-table";
} else {
  const layoutApp = Vue.createApp({ render: () => layoutRender() });
  layoutApp.config.errorHandler = errors;
  layoutApp.mount("#layout-table");
}
for (const [name, property] of [["hide", "hidden"], ["reorder", "split"], ["caption", "renamed"], ["fixed", "fixed"], ["overflow", "many"]]) {
  document.getElementById(`layout-${name}`).onclick = async () => {
    layoutState[property] = !layoutState[property];
    document.getElementById(`layout-${name}`).setAttribute("aria-pressed", String(name === "hide" ? !layoutState.hidden : layoutState[property]));
    await Vue.nextTick();
    await Vue.nextTick();
    layoutReport();
  };
}
Vue.nextTick(() => {
  document.getElementById("layout-status").textContent = failures.length ? "Runtime errors detected" : "Mounted grouped table. Try hiding, reordering and fixed headers.";
  layoutReport();
});

if (document.getElementById("pinned-table")) {
  const pinnedState = (legacy ? Vue.observable : Vue.reactive)({ left: true, right: true, hidden: false, reordered: false, preserveOrder: false, ranks: false, fixed: false, narrow: false, declarations: false });
  const pinnedRows = Array.from({ length: 12 }, (_, index) => ({ id: index + 1, customer: `Customer ${index + 1}`, channel: "Partner network", country: "United Kingdom", clicks: 500 + index, leads: 20 + index, revenue: 125 + index, cost: 50 + index }));
  const pinnedSortOrder = [];
  let pinnedInstance;
  const pinnedReport = () => {
    document.getElementById("pinned-result").textContent = JSON.stringify({
      vue: Vue.version,
      ...pinnedState,
      visible: pinnedInstance ? pinnedInstance.tableFields.filter(field => field.visible).map(field => ({ name: field.name, fixed: field.fixed || null, fixedOrder: field.fixedOrder || null })) : [],
      errors: failures
    });
  };
  const pinnedRender = createElement => {
    const element = legacy ? createElement : Vue.h;
    const attributes = attrs => legacy ? { attrs } : attrs;
    const definitions = {
      id: { name: "id", title: "ID", group: "Identity", width: "80px", fixed: pinnedState.left ? "left" : undefined },
      customer: { name: "customer", title: "Customer", group: "Identity", width: "160px", visible: !pinnedState.hidden, fixed: pinnedState.left ? "left" : undefined },
      channel: { name: "channel", title: "Channel", group: "Report", width: "200px" },
      country: { name: "country", title: "Country", group: "Report", width: "180px" },
      clicks: { name: "clicks", title: "Clicks", group: "Report", width: "130px" },
      leads: { name: "leads", title: "Leads", group: "Report", width: "130px" },
      revenue: { name: "revenue", title: "Revenue", group: "Report", width: "120px", fixed: pinnedState.right ? "right" : undefined },
      cost: { name: "cost", title: "Cost", group: "Report", width: "120px", fixed: pinnedState.right ? "right" : undefined }
    };
    if (pinnedState.ranks) {
      definitions.id.fixedOrder = 2;
      definitions.customer.fixedOrder = 1;
      definitions.revenue.fixedOrder = 2;
      definitions.cost.fixedOrder = 1;
    }
    const order = pinnedState.reordered
      ? ["id", "channel", "revenue", "customer", "country", "clicks", "cost", "leads"]
      : ["id", "customer", "channel", "country", "clicks", "leads", "revenue", "cost"];
    const fields = order.map(name => definitions[name]);
    const customRow = (scope, region) => {
      const cells = scope.visibleFields.map(field => {
        const { class: cellClass, style, ...attrs } = scope.getCellProps(field, region);
        return element(region === "header" ? "th" : "td", {
          key: field.name,
          ...attributes(attrs),
          class: cellClass,
          style
        }, region === "header" ? `${field.title} detail` : field.name === "id" ? "Total" : typeof pinnedRows[0][field.name] === "number" ? String(pinnedRows.reduce((sum, row) => sum + row[field.name], 0)) : "—");
      });
      if (region === "header" && scope.isFixedHeader && scope.scrollVisible) cells.push(element(library.VuetableColGutter));
      return element("tr", attributes({ "data-pinned-row": region }), cells);
    };
    const slots = { afterHeader: scope => customRow(scope, "header"), tableFooter: scope => customRow(scope, "footer") };
    if (pinnedState.declarations) slots.default = () => fields.map(field => {
      const props = { field: field.name, label: field.title, width: field.width, visible: field.visible, fixed: field.fixed, fixedOrder: field.fixedOrder, group: field.group };
      return legacy ? element(library.VuetableColumn, { key: field.name, props }) : element(library.VuetableColumn, { key: field.name, ...props });
    });
    const props = { apiMode: false, data: pinnedRows, groupBy: "group", sortOrder: pinnedSortOrder, fixedMode: pinnedState.preserveOrder ? "in-place" : "edges", tableHeight: pinnedState.fixed ? "240px" : null, ...(pinnedState.declarations ? {} : { fields }) };
    return legacy
      ? element(library.default, { ref: "pinnedTable", props, scopedSlots: slots })
      : element(library.default, { ...props, ref: value => { pinnedInstance = value; } }, slots);
  };
  if (legacy) {
    const pinnedApp = new Vue({ render: pinnedRender, errorCaptured (error) { errors(error); return false; } }).$mount("#pinned-table");
    pinnedInstance = pinnedApp.$refs.pinnedTable;
    pinnedInstance.$el.id = "pinned-table";
  } else {
    const pinnedApp = Vue.createApp({ render: () => pinnedRender() });
    pinnedApp.config.errorHandler = errors;
    pinnedApp.mount("#pinned-table");
  }
  for (const [name, property] of [["left", "left"], ["right", "right"], ["hide", "hidden"], ["reorder", "reordered"], ["preserve", "preserveOrder"], ["ranks", "ranks"], ["fixed", "fixed"], ["narrow", "narrow"], ["declarations", "declarations"]]) {
    document.getElementById(`pinned-${name}`).onclick = async () => {
      pinnedState[property] = !pinnedState[property];
      document.getElementById(`pinned-${name}`).setAttribute("aria-pressed", String(name === "hide" ? !pinnedState.hidden : pinnedState[property]));
      document.getElementById("pinned-container").style.width = pinnedState.narrow ? "620px" : "100%";
      await Vue.nextTick();
      await Vue.nextTick();
      pinnedReport();
    };
  }
  Vue.nextTick(() => {
    document.getElementById("pinned-status").textContent = "Scroll the table horizontally. Pinning applies to cells, groups, custom subheaders and totals.";
    pinnedReport();
  });
}
