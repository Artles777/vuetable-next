const Vue = require("vue");
const composition = require("vue-demi");
const library = require("vuetable-next");
composition.install();
const legacy = Vue.version.startsWith("2.");
const state = composition.reactive({ hidden: false, reordered: false, fixed: false, reversed: false, off: false });
const tables = {};
const errors = [];
const rows = [
  { id: 1, region: "North", campaign: "Search", clicks: 120, leads: 12, revenue: 600 },
  { id: 2, region: "North", campaign: "Social", clicks: 90, leads: 9, revenue: 450 },
  { id: 3, region: "North", campaign: "Direct", clicks: 60, leads: 6, revenue: 300 },
  { id: 4, region: "South", campaign: "Search", clicks: 140, leads: 14, revenue: 700 },
  { id: 5, region: "South", campaign: "Social", clicks: 80, leads: 8, revenue: 400 },
  { id: 6, region: "South", campaign: "Direct", clicks: 50, leads: 5, revenue: 250 }
];
const factory = legacy ? library.default : library.createVuetable();
function report () {
  const status = document.getElementById("spans-status");
  if (status) status.textContent = errors.length ? `Runtime error: ${errors[0]}` : `${state.off ? "Merges disabled" : "Merges enabled"} · ${state.fixed ? "fixed" : "normal"} header · Vue ${Vue.version}`;
}
function renderExample (kind, tableRef) {
  const element = legacy ? composition.h : Vue.h;
  const attributes = attrs => legacy ? { attrs } : attrs;
  const fields = [
    { name: "region", title: "Region" },
    { name: "campaign", title: "Campaign" },
    { name: "clicks", title: "Clicks" },
    { name: "leads", title: "Leads", visible: !state.hidden },
    { name: "revenue", title: "Revenue" }
  ];
  if (kind === "horizontal") fields.shift();
  if (state.reordered) [fields[0], fields[1]] = [fields[1], fields[0]];
  let data = state.reversed ? rows.slice().reverse() : rows;
  if (kind === "horizontal") data = [
    { id: "report", campaign: "All channels · consolidated report", clicks: "All channels · consolidated report", leads: "All channels · consolidated report", revenue: 2700, banner: true },
    ...data.slice(0, 3)
  ];
  const cellSpan = ({ row, rowIndex, columnIndex, rows: displayed, field, visibleFields }) => {
    if (kind === "vertical" && field.name === "region") {
      let end = rowIndex + 1;
      while (end < displayed.length && displayed[end].region === row.region) end++;
      return { rowspan: end - rowIndex };
    }
    if (kind === "horizontal" && row.banner && columnIndex === 0) return { colspan: Math.max(1, visibleFields.length - 1) };
    if (kind === "block" && rowIndex === 0 && columnIndex === 0) return { rowspan: 2, colspan: 2 };
    return null;
  };
  const footer = scope => {
    const leading = scope.visibleFields.slice(0, Math.min(2, scope.visibleFields.length));
    const remaining = scope.visibleFields.slice(leading.length);
    if (!leading.length) return [];
    const total = field => rows.reduce((sum, row) => sum + (typeof row[field.name] === "number" ? row[field.name] : 0), 0);
    return [
      element("tr", [
        element("td", { ...attributes({ rowspan: 2, colspan: leading.length, "data-span-total": "" }), class: scope.getSpanProps(leading, "footer").class, style: scope.getSpanProps(leading, "footer").style }, "Total"),
        ...remaining.map(field => element("td", attributes({ "data-span-total-field": field.name }), String(total(field))))
      ]),
      element("tr", remaining.map(field => element("td", attributes({ "data-span-note": field.name }), "All regions")))
    ];
  };
  const props = { apiMode: false, loadOnStart: false, data, cellSpan: state.off ? null : cellSpan, tableHeight: state.fixed ? "230px" : null, ...(kind === "block" ? {} : { fields }) };
  const slots = kind === "block" ? {
    default: () => fields.map(field => element(library.VuetableColumn, legacy ? { key: field.name, props: { field: field.name, label: field.title, visible: field.visible }, scopedSlots: { default: scope => [element("span", String(scope.row[field.name]))] } } : { key: field.name, field: field.name, label: field.title, visible: field.visible }, legacy ? undefined : { default: scope => [element("span", String(scope.row[field.name]))] }))
  } : kind === "horizontal" ? { campaign: scope => [element("strong", String(scope.rowData.campaign))] } : { tableFooter: footer };
  return element(kind === "block" ? factory : library.default, legacy ? { props, ref: "table", scopedSlots: slots } : { ...props, ref: tableRef }, legacy ? undefined : slots);
}
if (document.getElementById("spans-vertical")) {
  for (const kind of ["vertical", "horizontal", "block"]) {
    const component = composition.defineComponent({
      setup () {
        const table = composition.ref(null);
        tables[kind] = table;
        if (legacy) {
          const owner = composition.getCurrentInstance();
          const synchronize = () => { table.value = owner.proxy.$refs.table; };
          composition.onMounted(synchronize);
          composition.onUpdated(synchronize);
        }
        return () => renderExample(kind, table);
      }
    });
    if (legacy) {
      const mount = document.createElement("div");
      document.getElementById(`spans-${kind}`).appendChild(mount);
      new Vue({ render: createElement => createElement(component), errorCaptured (error) { errors.push(error.message); report(); return false; } }).$mount(mount);
    }
    else {
      const app = Vue.createApp(component);
      app.config.errorHandler = error => { errors.push(error.message); report(); };
      app.mount(`#spans-${kind}`);
    }
  }
  for (const [control, key] of [["hide", "hidden"], ["reorder", "reordered"], ["fixed", "fixed"], ["sort", "reversed"], ["off", "off"]]) {
    document.getElementById(`spans-${control}`).onclick = async event => {
      state[key] = !state[key];
      event.currentTarget.setAttribute("aria-pressed", String(state[key]));
      await composition.nextTick();
      report();
    };
  }
  composition.nextTick(report);
}
module.exports = { tables, state, errors };
