const Vue = require("vue");
const composition = require("vue-demi");
composition.install();
const library = require("vuetable-next");
const { VuetableDraggable, useRowDrag, useColumnDrag } = require("vuetable-dnd");
require("vuetable-next/structure.css");
const legacy = Vue.version.startsWith("2.");
const state = composition.reactive({ disabled: false, loading: false, reject: false, fixed: false, controlled: false, constraints: false, icons: true, componentIcons: false, gripRight: false, manual: true });
function gripComponent (name, path) {
  return composition.markRaw({
    name,
    render (createElement) {
      const element = legacy ? createElement : Vue.h;
      const attributes = { viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "currentColor", "stroke-width": "2", "aria-hidden": "true", focusable: "false", "data-demo-icon": name };
      return element("svg", legacy ? { attrs: attributes } : attributes, [element("path", legacy ? { attrs: { d: path } } : { d: path })]);
    }
  });
}
const RowGripIcon = gripComponent("DemoRowGrip", "M8 3v18M16 3v18");
const ColumnGripIcon = gripComponent("DemoColumnGrip", "M3 8h18M3 16h18");
const initialRows = () => Array.from({ length: 8 }, (_, index) => ({ id: index + 1, name: `Campaign ${index + 1}`, clicks: 100 + index, leads: 10 + index, revenue: (index + 1) * 125 }));
const datasets = { wrapper: composition.ref(initialRows()), composable: composition.ref(initialRows()), declarative: composition.ref(initialRows()) };
const orders = { wrapper: composition.ref([]), composable: composition.ref([]), declarative: composition.ref([]) };
const sortOrders = { wrapper: composition.ref([]), composable: composition.ref([]), declarative: composition.ref([]) };
const events = [];
const errors = [];
const initialFields = () => [
  { name: "__handle", fixed: "left", width: "60px" },
  { name: "__checkbox", fixed: "left", width: "50px" },
  { name: "name", title: "Campaign", sortField: "name" },
  { name: "clicks", title: "Clicks", sortField: "clicks", ...state.constraints ? { group: "Traffic" } : {} },
  { name: "leads", title: "Leads", sortField: "leads", ...state.constraints ? { group: "Traffic" } : {} },
  { name: "revenue", title: "Revenue", sortField: "revenue", width: "140px", ...state.constraints ? { fixed: "right" } : {} }
];
const columns = { wrapper: composition.ref(initialFields()), composable: composition.ref(initialFields()), declarative: composition.ref(initialFields()) };
const tableRefs = {};
const controllers = {};
const counters = Object.fromEntries(Object.keys(datasets).map(name => [name, { rows: 0, columns: 0 }]));
const statuses = Object.fromEntries(Object.keys(datasets).map(name => [name, { text: "Ready to reorder", tone: "neutral" }]));
let activeExample = "wrapper";
const Detail = { props: ["rowData"], render (createElement) { return (legacy ? createElement : Vue.h)("div", `Details: ${this.rowData.name} (#${this.rowData.id})`); } };
function report () {
  document.getElementById("dnd-result").textContent = JSON.stringify({ vue: Vue.version, ...state, activeExample, counters, ...Object.fromEntries(Object.entries(datasets).map(([name, rows]) => [name, rows.value.map(row => row.id)])), columns: Object.fromEntries(Object.keys(columns).map(name => {
    const table = tableRefs[name]?.value?.table || tableRefs[name]?.value;
    return [name, table?.tableFields?.map(field => field.name) || []];
  })), events: events.slice(-8), errors }, null, 2);
  const instance = tableRefs[activeExample]?.value?.table || tableRefs[activeExample]?.value;
  const visibleFields = instance?.tableFields || [];
  document.querySelector("[data-dnd-row-order]").textContent = datasets[activeExample].value.map(row => row.id).join(" → ");
  document.querySelector("[data-dnd-column-order]").textContent = visibleFields.map(field => field.title || ({ __handle: "Row handle", __checkbox: "Selection", "vuetable-field-handle": "Row handle", "vuetable-field-checkbox": "Selection" })[field.name] || field.name).join(" · ");
  document.querySelector("[data-dnd-counter]").textContent = `Rows: ${counters[activeExample].rows} · Columns: ${counters[activeExample].columns}`;
  const status = document.querySelector("[data-dnd-status]");
  const sorting = instance?.sortOrder?.map(sort => `${visibleFields.find(field => field.name === sort.field)?.title || sort.field} (${sort.direction})`).join(", ");
  const blocked = state.disabled ? "Reordering disabled" : state.loading ? "Application loading · reordering paused" : "";
  status.textContent = [blocked, sorting ? `Rows sorted: ${sorting} · ${state.manual ? "drop to accept manual order" : "row reordering blocked"}` : !blocked ? statuses[activeExample].text : ""].filter(Boolean).join(" · ");
  status.dataset.tone = state.disabled || state.loading || instance?.sortOrder?.length ? "neutral" : statuses[activeExample].tone;
  document.getElementById("dnd-clear-sort").disabled = !Object.values(tableRefs).some(table => (table.value?.table || table.value)?.sortOrder?.length);
  document.querySelector("[data-dnd-constraints]").textContent = state.constraints
    ? "Constraints on: only Clicks ↔ Leads move within Traffic. Campaign stays separate; Revenue is pinned right."
    : "Free columns: Campaign, Clicks, Leads and Revenue can move anywhere among these four. Row handle & selection stay pinned left.";
}
function columnsReordered (name, value) {
  const order = Array.isArray(value) ? value : value.order;
  events.push({ table: name, kind: "columns", accepted: !state.controlled || !state.reject, order });
  if (!state.controlled || !state.reject) {
    orders[name].value = order;
    counters[name].columns++;
  }
  statuses[name] = { text: state.controlled && state.reject ? "Column update rejected · order unchanged" : "Column order committed", tone: state.controlled && state.reject ? "rejected" : "success" };
  composition.nextTick(report);
}
function reordered (name, value) {
  const rows = Array.isArray(value) ? value : value.rows;
  events.push({ table: name, accepted: !state.reject, order: rows.map(row => row.id) });
  if (!state.reject) {
    datasets[name].value = rows;
    if (value.nextSortOrder) sortOrders[name].value = value.nextSortOrder;
    counters[name].rows++;
  }
  statuses[name] = { text: state.reject ? "Row update rejected · sorting and order unchanged" : value.nextSortOrder ? "Manual row order committed · sorting cleared" : "Row order committed", tone: state.reject ? "rejected" : "success" };
  composition.nextTick(report);
}
for (const name of ["wrapper", "composable", "declarative"]) {
  const component = composition.defineComponent({
    setup () {
      const table = composition.ref(null);
      tableRefs[name] = table;
      const displayedRows = composition.computed(() => {
        const rows = datasets[name].value;
        const sorting = (table.value?.table || table.value)?.sortOrder || [];
        if (!sorting.length) return rows;
        return [...rows].sort((first, second) => {
          for (const sort of sorting) {
            const field = sort.sortField || sort.field;
            const comparison = first[field] < second[field] ? -1 : first[field] > second[field] ? 1 : 0;
            if (comparison) return sort.direction === "desc" ? -comparison : comparison;
          }
          return 0;
        });
      });
      composition.watch(() => (table.value?.table || table.value)?.sortOrder, () => composition.nextTick(report), { deep: true });
      if (legacy) {
        const owner = composition.getCurrentInstance();
        const syncTableRef = () => { table.value = owner.proxy.$refs.table || null; };
        composition.onMounted(syncTableRef);
        composition.onUpdated(syncTableRef);
      }
      if (name === "composable") {
        controllers[name] = {
          rows: useRowDrag(table, { onReorder: value => reordered(name, value), disabled: () => state.disabled, loading: () => state.loading, sortedRowDrag: () => state.manual ? "manual-on-drop" : "block" }),
          columns: useColumnDrag(table, { onReorder: value => columnsReordered(name, value), disabled: () => state.disabled, loading: () => state.loading })
        };
      }
      return () => {
        const css = { sortableIcon: "demo-sort-neutral", ascendingIcon: "demo-sort-asc", descendingIcon: "demo-sort-desc", columnDragPosition: state.gripRight ? "right" : "left", ...state.componentIcons ? { handleIcon: RowGripIcon, columnDragIcon: ColumnGripIcon } : state.icons ? { handleIcon: "demo-row-icon", columnDragIcon: "demo-column-icon" } : {} };
        const props = { fields: columns[name].value, sortOrder: sortOrders[name].value, columnOrder: state.controlled ? orders[name].value : undefined, groupBy: state.constraints ? "group" : null, css, detailRowComponent: Detail, tableHeight: state.fixed ? "230px" : null, unstyled: true };
        const rowClicked = value => {
          const target = value.event?.target;
          if (target?.closest?.('input, label, button, a, select, textarea, [role="button"], .vuetable-drag-handle, .vuetable-column-drag-handle')) return;
          if (!target?.closest?.("td.vuetable-td-name")) return;
          const instance = table.value?.table || table.value;
          instance?.toggleDetailRow?.(value.data.id);
          composition.nextTick(report);
        };
        const target = name !== "composable" ? VuetableDraggable : library.default;
        Object.assign(props, name !== "composable" ? { rows: displayedRows.value, disabled: state.disabled, loading: state.loading, columnDrag: true, sortedRowDrag: state.manual ? "manual-on-drop" : "block" } : { data: displayedRows.value, apiMode: false, loadOnStart: false });
        const declarations = () => columns.declarative.value.map(field => {
          const checkbox = field.name === "__checkbox";
          const marker = checkbox ? library.VuetableCheckbox : library.VuetableColumn;
          const definition = { label: field.title, group: field.group, fixed: field.fixed, width: field.width,
            ...checkbox ? {} : { field: field.name, sortable: !!field.sortField } };
          const slot = field.name === "name" ? scope => [composition.h("strong", legacy ? { attrs: { "data-declarative-name": "" } } : { "data-declarative-name": "" }, scope.row.name)] : undefined;
          return legacy
            ? composition.h(marker, { key: field.name, props: definition, scopedSlots: slot ? { default: slot } : {} })
            : Vue.h(marker, { key: field.name, ...definition }, slot ? { default: slot } : undefined);
        });
        const footer = scope => {
          const firstBusinessColumn = scope.visibleFields.findIndex(field => !["__handle", "__checkbox", "vuetable-field-handle", "vuetable-field-checkbox"].includes(field.name));
          const serviceFields = scope.visibleFields.slice(0, firstBusinessColumn < 0 ? scope.visibleFields.length : firstBusinessColumn);
          const cells = scope.visibleFields.slice(serviceFields.length).map(field => {
            const value = field.name === "name" ? "—" : ["clicks", "leads", "revenue"].includes(field.name)
              ? datasets[name].value.reduce((total, row) => total + row[field.name], 0) : "";
            const cell = scope.getCellProps(field, "footer");
            const attributes = { "data-dnd-footer": field.name };
            return composition.h("td", legacy ? { key: field.name, class: cell.class, style: cell.style, attrs: attributes } : { key: field.name, class: cell.class, style: cell.style, ...attributes }, String(value));
          });
          if (serviceFields.length) {
            const cell = scope.getSpanProps(serviceFields, "footer");
            const attributes = { "data-dnd-footer": serviceFields[0].name, colspan: serviceFields.length };
            cells.unshift(composition.h("td", legacy ? { key: "total", class: cell.class, style: cell.style, attrs: attributes } : { key: "total", class: cell.class, style: cell.style, ...attributes }, "Total"));
          }
          return [composition.h("tr", cells)];
        };
        if (name === "declarative") delete props.fields;
        const slots = { tableFooter: footer, ...name === "declarative" ? { default: declarations } : {} };
        if (legacy) return composition.h(target, { props, ref: "table", scopedSlots: slots, on: { reorder: value => reordered(name, value), "update:columnOrder": order => columnsReordered(name, order), "vuetable:row-clicked": rowClicked } });
        return Vue.h(target, { ...props, ref: table, onReorder: value => reordered(name, value), "onUpdate:columnOrder": order => columnsReordered(name, order), "onVuetable:row-clicked": rowClicked }, slots);
      };
    }
  });
  if (legacy) new Vue({ render: createElement => createElement(component), errorCaptured (error) { errors.push(error.message); report(); return false; } }).$mount(`#dnd-${name}`);
  else {
    const app = Vue.createApp(component);
    app.config.errorHandler = error => { errors.push(error.message); report(); };
    app.mount(`#dnd-${name}`);
  }
}
function cancelControllers () {
  for (const [name, tableRef] of Object.entries(tableRefs)) {
    if (name === "composable") {
      controllers[name]?.rows.cancel();
      controllers[name]?.columns.cancel();
    } else {
      tableRef.value?.cancel?.();
      tableRef.value?.columns?.cancel?.();
    }
  }
}
async function selectExample (name) {
  if (!Object.prototype.hasOwnProperty.call(datasets, name) || name === activeExample) return;
  cancelControllers();
  activeExample = name;
  for (const tab of document.querySelectorAll("[data-dnd-example]")) {
    const selected = tab.dataset.dndExample === name;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    document.getElementById(tab.getAttribute("aria-controls")).hidden = !selected;
  }
  await composition.nextTick();
  const target = tableRefs[name]?.value;
  if (name === "composable") {
    controllers[name]?.rows.refresh();
    controllers[name]?.columns.refresh();
  } else {
    target?.refresh?.();
    target?.columns?.refresh?.();
  }
  report();
}
const tabs = [...document.querySelectorAll("[data-dnd-example]")];
document.querySelectorAll("[data-dnd-demo]").forEach(root => {
  root.addEventListener("click", () => composition.nextTick(report));
});
tabs.forEach((tab, index) => {
  tab.onclick = () => selectExample(tab.dataset.dndExample);
  tab.onkeydown = event => {
    const offset = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    if (!offset && !["Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? tabs[0] : event.key === "End" ? tabs[tabs.length - 1] : tabs[(index + offset + tabs.length) % tabs.length];
    next.focus();
    void selectExample(next.dataset.dndExample);
  };
});
for (const button of document.querySelectorAll("[data-dnd-copy]")) {
  button.onclick = async () => {
    const code = document.querySelector(`[data-dnd-code="${button.dataset.dndCopy}"]`);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = "Copied";
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(code);
      selection?.removeAllRanges();
      selection?.addRange(range);
      button.textContent = "Selected · press Ctrl/Cmd+C";
    }
  };
}
for (const key of ["disabled", "loading", "reject", "fixed", "controlled", "constraints", "icons", "componentIcons", "manual"]) {
  document.getElementById(`dnd-${key}`).onclick = async () => {
    cancelControllers();
    if (key === "controlled" && !state.controlled) {
      for (const [name, tableRef] of Object.entries(tableRefs)) orders[name].value = (tableRef.value?.table || tableRef.value)?.tableFields?.map(field => field.name) || [];
    }
    state[key] = !state[key];
    if (key === "constraints") {
      for (const [name, tableRef] of Object.entries(tableRefs)) {
        columns[name].value = initialFields();
        orders[name].value = [];
        (tableRef.value?.table || tableRef.value)?.setColumnOrder?.([]);
        statuses[name] = { text: "Column mode changed · column order reset", tone: "neutral" };
      }
    }
    document.getElementById(`dnd-${key}`).setAttribute("aria-pressed", String(state[key]));
    await composition.nextTick();
    report();
  };
}
document.getElementById("dnd-grip-right").onclick = async () => {
  cancelControllers();
  state.gripRight = !state.gripRight;
  document.getElementById("dnd-grip-right").setAttribute("aria-pressed", String(state.gripRight));
  await composition.nextTick();
  report();
};
document.getElementById("dnd-reset").onclick = async () => {
  cancelControllers();
  datasets.wrapper.value = initialRows();
  datasets.composable.value = initialRows();
  datasets.declarative.value = initialRows();
  for (const [name, tableRef] of Object.entries(tableRefs)) {
    columns[name].value = initialFields();
    counters[name] = { rows: 0, columns: 0 };
    statuses[name] = { text: "Original order restored", tone: "neutral" };
    orders[name].value = [];
    sortOrders[name].value = [];
    const instance = tableRef.value?.table || tableRef.value;
    instance?.setColumnOrder?.([]);
  }
  await composition.nextTick();
  report();
};
document.getElementById("dnd-clear-sort").onclick = async () => {
  cancelControllers();
  for (const sorting of Object.values(sortOrders)) sorting.value = [];
  await composition.nextTick();
  report();
};
composition.nextTick(report);
