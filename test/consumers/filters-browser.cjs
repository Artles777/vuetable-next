const Vue = require("vue");
const composition = require("vue-demi");
const library = require("vuetable-next");
composition.install();
const legacy = Vue.version.startsWith("2.");
const source = [
  { id: 1, name: "Alex", status: "new", region: "eu", amount: 10 },
  { id: 2, name: "Sam", status: "confirmed", region: "us", amount: 30 },
  { id: 3, name: "Jordan", status: "confirmed", region: "eu", amount: 20 },
  { id: 4, name: "Taylor", status: "closed", region: "eu", amount: 40 }
];
const emptySource = {};
const unsupportedSource = pageResult(source, 1, 2);
const state = composition.reactive({ implementation: "mixin", mode: "local", controlled: false, accept: true, filters: {}, sort: true, hidden: false, fixed: false, requests: 0, params: {}, proposals: 0 });
const errors = [];
const table = { value: null };
const sortCss = {
  sortableIcon: "docs-sort-none", ascendingIcon: "docs-sort-asc", descendingIcon: "docs-sort-desc",
  renderIcon: classes => {
    const direction = classes.includes("docs-sort-asc") ? "asc" : classes.includes("docs-sort-desc") ? "desc" : "none";
    const upward = direction === "desc" ? "0.25" : "1";
    const downward = direction === "asc" ? "0.25" : "1";
    return `<svg class="sort-icon" data-direction="${direction}" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false" style="float:right;margin-left:8px;vertical-align:middle;flex-shrink:0"><path d="M5 12V3m-3 3 3-3 3 3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="${upward}"/><path d="M11 4v9m-3-3 3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="${downward}"/></svg>`;
  }
};
const fields = () => [
  { name: "name", title: "Name", sortField: state.mode !== "local" || state.sort ? "name" : null, fixed: "left", width: "130px" },
  { name: "status", title: "Status", sortField: state.mode !== "local" || state.sort ? "status" : null, visible: !state.hidden, width: "180px", filter: { options: [
    { value: "new", label: "New" }, { value: "confirmed", label: "Confirmed" }, { value: "closed", label: "Closed" }
  ] } },
  { name: "region", title: "Region", sortField: state.mode !== "local" || state.sort ? "region" : null, width: "160px", filter: { options: [
    { value: "eu", label: "Europe" }, { value: "us", label: "America" }
  ] } },
  { name: "amount", title: "Amount", sortField: state.mode !== "local" || state.sort ? "amount" : null, width: "120px" }
];
function filterRows (filters) {
  return source.filter(row => ["status", "region"].every(field => !filters[field]?.length || filters[field].includes(row[field])));
}
function sortRows (rows, order) {
  const descriptor = order[0];
  if (descriptor) rows.sort((left, right) => (left[descriptor.field] < right[descriptor.field] ? -1 : left[descriptor.field] > right[descriptor.field] ? 1 : 0) * (descriptor.direction === "asc" ? 1 : -1));
  return rows;
}
function requestOrder (sort) {
  if (!sort) return [];
  return sort.split(",").map(value => {
    const [field, direction] = value.split("|");
    return { field, direction };
  });
}
function pageResult (rows, page, perPage) {
  return { data: rows.slice((page - 1) * perPage, page * perPage), pagination: {
    total: rows.length, per_page: perPage, current_page: page, first_page: 1,
    last_page: Math.ceil(rows.length / perPage), from: rows.length ? (page - 1) * perPage + 1 : 0,
    to: Math.min(page * perPage, rows.length)
  } };
}
function manager (order, pagination, context) {
  const rows = sortRows(filterRows(context?.columnFilters || {}), order);
  return pageResult(rows, pagination.current_page, pagination.per_page);
}
async function toggleFilter (scope, value, event) {
  if (!scope.disabled) {
    const values = event.target.checked ? [...scope.value, value] : scope.value.filter(selected => selected !== value);
    scope.setValue(values);
  }
  await composition.nextTick();
  event.target.checked = (table.value.columnFilters[scope.field.name] || []).includes(value);
}
function renderChoices (element, control) {
  const children = [
    element("legend", `Filter by ${control.label}`),
    element("div", { class: "example-filter-options" }, control.options.map(option => {
      const selected = control.value.includes(option.value);
      const attributes = { type: "checkbox", disabled: control.disabled };
      const change = event => control.toggle(option.value, event);
      return element("label", { key: `${typeof option.value}:${option.value}`, class: "example-filter-choice", ...(legacy ? { attrs: { "data-selected": String(selected) } } : { "data-selected": String(selected) }) }, [
        element("input", legacy ? { attrs: attributes, domProps: { checked: selected }, on: { change } } : { ...attributes, checked: selected, onChange: change }),
        element("span", option.label)
      ]);
    }))
  ];
  if (control.disabled) children.push(element("p", { class: "example-filter-unavailable" }, control.unavailable));
  const attributes = { disabled: control.disabled, "data-filter-field": control.fieldName };
  return element("fieldset", { class: "example-filter-control", ...(legacy ? { attrs: attributes } : attributes) }, children);
}
const FilterChoices = composition.defineComponent({
  name: "FilterChoices",
  mixins: [library.VuetableFilterMixin],
  props: {
    label: { type: String, required: true },
    unavailableLabel: { type: String, default: "" }
  },
  methods: {
    async toggleChoice (value, event) {
      const input = event.target;
      if (!this.filterDisabled) {
        this.setFilterValue(input.checked ? [...this.filterValue, value] : this.filterValue.filter(selected => selected !== value));
      }
      await this.$nextTick();
      input.checked = this.filterValue.includes(value);
    }
  },
  render (createElement) {
    return renderChoices(legacy ? createElement : Vue.h, {
      fieldName: this.fieldName, label: this.label, options: this.filterOptions, value: this.filterValue,
      disabled: this.filterDisabled, unavailable: this.filterDisabledReason || this.unavailableLabel, toggle: this.toggleChoice
    });
  }
});
function filteringFor (scope) {
  return { getFilter: name => name === scope.field.name ? scope : undefined };
}
function renderFilter (element, scope) {
  const label = scope.field.title || scope.field.name;
  if (state.implementation === "mixin") {
    const props = { fieldName: scope.field.name, filtering: filteringFor(scope), label, unavailableLabel: scope.labels.unavailable };
    return element(FilterChoices, legacy ? { props } : props);
  }
  return renderChoices(element, {
    fieldName: scope.field.name, label, options: scope.options, value: scope.value,
    disabled: scope.disabled, unavailable: scope.disabledReason || scope.labels.unavailable,
    toggle: (value, event) => toggleFilter(scope, value, event)
  });
}
const implementationDescriptions = {
  mixin: "Active: VuetableFilterMixin. The FilterChoices component uses the public mixin: it reads filterValue and proposes changes with setFilterValue.",
  slot: "Active: filter slot. The page renders the same chips directly from the slot scope and proposes changes with setValue."
};
function report () {
  if (!table.value) return;
  const result = {
    runtime: Vue.version, implementation: state.implementation, mode: state.mode, controlled: state.controlled, accept: state.accept,
    hidden: state.hidden, fixed: state.fixed, localSort: state.sort, sort: table.value.order || [],
    rows: (table.value.tableData || []).map(row => row.id), filters: table.value.columnFilters,
    page: table.value.currentPage, total: table.value.tablePagination?.total ?? null,
    requests: state.requests, params: state.params, proposals: state.proposals,
    source: source.map(row => row.id), errors: errors.slice()
  };
  document.getElementById("filters-result").textContent = JSON.stringify(result);
  document.getElementById("filters-implementation").value = state.implementation;
  document.getElementById("filters-implementation-status").textContent = `${implementationDescriptions[state.implementation]} Switching keeps the data mode, sorting, page and filters.`;
  const local = state.mode === "local";
  const modeDescriptions = {
    local: "Local array: the table filters and sorts the entire four-row array; all matching rows are shown together.",
    api: "Mock API: a simulated asynchronous request filters and sorts the entire source, then returns two rows per page. No network service is used.",
    manager: "Data manager: an app callback filters and sorts the entire source, then returns two rows per page; no HTTP request is made."
  };
  document.getElementById("filters-mode-description").textContent = `${modeDescriptions[state.mode] || "Filtering unavailable for this data mode."} The mode changes data ownership, not the app-owned filter UI.`;
  const sort = result.sort[0];
  const sortTitle = sort && fields().find(field => field.name === sort.field)?.title;
  document.getElementById("filters-sort-status").textContent = local && !state.sort
    ? "Sorting disabled: local rows keep source order; column headers are not sortable. Filters remain available."
    : sort ? `Sort: ${sortTitle || sort.field} ${sort.direction === "asc" ? "↑ ascending" : "↓ descending"} · entire filtered source before pagination`
      : "Sort: source order · click Name, Status, Region or Amount to sort the entire filtered source.";
  const controls = {
    sort: [state.sort, `Local sorting: ${state.sort ? "on" : "off"}${local ? "" : " (local mode only)"}`, !local],
    controlled: [state.controlled, `Controlled state: ${state.controlled ? "on" : "off"}`, false],
    accept: [state.accept, `Accept proposals: ${state.accept ? "on" : "off"}${state.controlled ? "" : " (controlled only)"}`, !state.controlled],
    hide: [state.hidden, `Status column: ${state.hidden ? "hidden" : "visible"}`, false],
    fixed: [state.fixed, `Fixed header: ${state.fixed ? "on — scroll the table body" : "off"}`, false]
  };
  for (const [name, [pressed, label, disabled]] of Object.entries(controls)) {
    const control = document.getElementById(`filters-${name}`);
    control.setAttribute("aria-pressed", String(pressed));
    control.textContent = label;
    control.disabled = disabled;
  }
  const lastPage = table.value.tablePagination?.last_page || 1;
  document.getElementById("filters-previous").disabled = local || result.page <= 1;
  document.getElementById("filters-next").disabled = local || result.page >= lastPage;
  document.getElementById("filters-page-status").textContent = local ? `All ${result.rows.length} matching rows` : `Page ${result.page} of ${lastPage} · ${result.total || 0} matching rows`;
  document.getElementById("filters-status").textContent = `${state.mode} · ${state.controlled ? "controlled" : "uncontrolled"} · Status ${state.hidden ? "hidden" : "visible"} · fixed header ${state.fixed ? "on" : "off"} · rows: ${result.rows.join(", ") || "none"} · requests: ${state.requests} · Vue ${Vue.version}`;
}
const host = document.getElementById("filters-table");
if (host) {
  const component = composition.defineComponent({
    mounted () {
      if (legacy) table.value = this.$refs.table;
      composition.watch(() => [table.value.tableData, table.value.order, table.value.currentPage, table.value.tablePagination], () => composition.nextTick(report), { deep: true });
      composition.nextTick(report);
    },
    updated () { composition.nextTick(report); },
    render (createElement) {
      const element = legacy ? createElement : Vue.h;
      const props = {
        fields: fields(), css: sortCss, apiMode: state.mode === "api", apiUrl: "/mock-filter-records",
        data: state.mode === "local" ? source : state.mode === "manager" ? emptySource : state.mode === "unsupported" ? unsupportedSource : null,
        dataManager: state.mode === "manager" ? manager : null, localSort: state.mode === "local" && state.sort,
        columnFilters: state.controlled ? state.filters : undefined, perPage: 2,
        tableHeight: state.fixed ? "320px" : null, paginationPath: "pagination",
        httpFetch: async (_url, configuration) => {
          state.requests++;
          state.params = { ...configuration.params };
          const params = configuration.params;
          const rows = sortRows(filterRows(params), requestOrder(params.sort));
          await new Promise(resolve => setTimeout(resolve, 20));
          return { data: pageResult(rows, params.page, params.per_page) };
        }
      };
      const listeners = {
        "vuetable:filter-change": next => { state.proposals++; if (state.controlled && state.accept) state.filters = next; composition.nextTick(report); },
        "vuetable:filter-error": error => { errors.push(error.message); composition.nextTick(report); },
        "vuetable:loaded": () => composition.nextTick(report)
      };
      const slots = { filter: scope => renderFilter(element, scope) };
      return element(library.default, legacy ? { props, ref: "table", on: listeners, scopedSlots: slots } : {
        ...props, ref: value => { table.value = value; },
        ...Object.fromEntries(Object.entries(listeners).map(([name, handler]) => [`on${name[0].toUpperCase()}${name.slice(1)}`, handler]))
      }, legacy ? undefined : slots);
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
  const actions = {
    "filters-clear": () => table.value.clearColumnFilters(),
    "filters-sort": () => { if (state.mode === "local") { table.value.clearSortOrder(); state.sort = !state.sort; } },
    "filters-controlled": () => { state.filters = { ...table.value.columnFilters }; state.controlled = !state.controlled; },
    "filters-accept": () => { if (state.controlled) state.accept = !state.accept; },
    "filters-hide": () => { state.hidden = !state.hidden; },
    "filters-fixed": () => { state.fixed = !state.fixed; },
    "filters-previous": () => { if (state.mode !== "local") table.value.changePage("prev"); },
    "filters-next": () => { if (state.mode !== "local") table.value.changePage("next"); }
  };
  for (const [id, action] of Object.entries(actions)) document.getElementById(id).onclick = async () => {
    action(); await composition.nextTick(); await composition.nextTick(); report();
  };
  document.getElementById("filters-implementation").onchange = async event => {
    state.implementation = event.target.value;
    await composition.nextTick();
    report();
  };
  document.getElementById("filters-mode").onchange = async event => {
    state.mode = event.target.value;
    await composition.nextTick();
    table.value.refresh();
    await composition.nextTick();
    report();
  };
  host.addEventListener("change", () => composition.nextTick(() => composition.nextTick(report)));
  host.addEventListener("click", () => composition.nextTick(() => composition.nextTick(report)));
}
module.exports = { source, state, errors, table, report };
