const Vue = require("vue");
const library = require("vuetable-next");
require("vue-demi").install();
const query = new URLSearchParams(window.location.search);
const example = query.get("example");
const host = document.getElementById("docs-example");
const legacy = Vue.version.startsWith("2.");
const errors = [];
let owner;
const rows = [
  { id: 1, name: "Alex Morgan", email: "alex@example.com", amount: 125 },
  { id: 2, name: "Sam Rivera", email: "sam@example.com", amount: 240 },
  { id: 3, name: "Jordan Lee", email: "jordan@example.com", amount: 80 },
  { id: 4, name: "Taylor Park", email: "taylor@example.com", amount: 310 },
  { id: 5, name: "Casey Brown", email: "casey@example.com", amount: 65 },
  { id: 6, name: "Robin Chen", email: "robin@example.com", amount: 190 }
];
const paginationRows = [
  ...rows,
  { id: 7, name: "Jamie Patel", email: "jamie@example.com", amount: 155 },
  { id: 8, name: "Morgan Davis", email: "morgan@example.com", amount: 275 },
  { id: 9, name: "Avery Wilson", email: "avery@example.com", amount: 95 },
  { id: 10, name: "Riley Thompson", email: "riley@example.com", amount: 420 },
  { id: 11, name: "Quinn Garcia", email: "quinn@example.com", amount: 130 },
  { id: 12, name: "Cameron Brooks", email: "cameron@example.com", amount: 205 },
  { id: 13, name: "Drew Anderson", email: "drew@example.com", amount: 350 },
  { id: 14, name: "Reese Martinez", email: "reese@example.com", amount: 115 },
  { id: 15, name: "Skyler Nguyen", email: "skyler@example.com", amount: 260 },
  { id: 16, name: "Parker Evans", email: "parker@example.com", amount: 180 },
  { id: 17, name: "Rowan Williams", email: "rowan@example.com", amount: 325 },
  { id: 18, name: "Finley Scott", email: "finley@example.com", amount: 145 }
];

if (host && query.get("embed") === "docs" && ["basic", "sorting", "selection", "pagination"].includes(example)) {
  host.hidden = false;
  const sorting = example === "sorting";
  const paging = example === "pagination";
  const selecting = example === "selection";
  const order = [];
  const sortCss = {
    sortableIcon: "docs-sort-none", ascendingIcon: "docs-sort-asc", descendingIcon: "docs-sort-desc",
    renderIcon: classes => {
      const direction = classes.includes("docs-sort-asc") ? "asc" : classes.includes("docs-sort-desc") ? "desc" : "none";
      const upward = direction === "desc" ? "0.25" : "1";
      const downward = direction === "asc" ? "0.25" : "1";
      return `<svg class="sort-icon" data-direction="${direction}" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false" style="float:right;margin-left:8px;vertical-align:middle;flex-shrink:0"><path d="M5 12V3m-3 3 3-3 3 3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="${upward}"/><path d="M11 4v9m-3-3 3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="${downward}"/></svg>`;
    }
  };
  const fields = [
    ...(selecting ? [{ name: library.VuetableFieldCheckbox }] : []),
    { name: "name", title: "Name", ...(sorting ? { sortField: "name" } : {}) },
    sorting || paging
      ? { name: "amount", title: "Amount", ...(sorting ? { sortField: "amount" } : {}) }
      : { name: "email", title: "Email" }
  ];
  const manager = (sortOrder, pagination) => {
    const sorted = (paging ? paginationRows : rows).slice().sort((left, right) => {
      for (const sort of sortOrder) {
        const key = sort.sortField || sort.field;
        const comparison = typeof left[key] === "number" ? left[key] - right[key] : String(left[key]).localeCompare(String(right[key]));
        if (comparison) return sort.direction === "desc" ? -comparison : comparison;
      }
      return 0;
    });
    if (!paging) return sorted.slice(0, 4);
    const start = (pagination.current_page - 1) * pagination.per_page;
    return { data: sorted.slice(start, start + pagination.per_page), pagination: {
      total: sorted.length, per_page: pagination.per_page, current_page: pagination.current_page,
      last_page: Math.ceil(sorted.length / pagination.per_page), from: start + 1, to: Math.min(start + pagination.per_page, sorted.length)
    } };
  };
  const report = () => {
    const table = owner?.$refs.docsTable;
    document.getElementById("docs-example-state").textContent = JSON.stringify({
      vue: Vue.version, example, rows: table?.tableData || [], selected: table?.selectedTo || [], page: table?.currentPage || 1, errors
    });
  };
  const component = {
    data: () => ({ selectedCount: 0, page: 1, totalPages: 0, customButtons: false }),
    methods: {
      async updateSelection () {
        await Vue.nextTick();
        this.selectedCount = this.$refs.docsTable.selectedTo.length;
        report();
      },
      updatePagination (pagination) {
        this.page = pagination.current_page;
        this.totalPages = pagination.last_page;
        Vue.nextTick(() => { this.$refs.docsPager?.setPaginationData(pagination); report(); });
      }
    },
    render (createElement) {
      const element = legacy ? createElement : Vue.h;
      const ariaLabels = { sortColumn: column => `Sort by ${column}`, selectAllRows: "Select all customers", selectRow: number => `Select customer ${number}`, pagination: "Customer pages" };
      const props = { fields, ariaLabels, apiMode: false, ...(sorting ? { data: rows, localSort: true } : { dataManager: manager }), sortOrder: order, trackBy: "id", perPage: 3, paginationPath: "pagination", unstyled: true, ...(sorting ? { css: sortCss, sortReset: query.get("sort-reset") === "1" } : {}) };
      const events = { "vuetable:loaded": () => Vue.nextTick(report), "vuetable:pagination-data": this.updatePagination, "vuetable:checkbox-toggled": this.updateSelection, "vuetable:checkbox-toggled-all": this.updateSelection };
      const table = element(library.default, legacy ? { ref: "docsTable", props, on: events } : {
        ...props, ref: "docsTable", "onVuetable:loaded": events["vuetable:loaded"], "onVuetable:pagination-data": this.updatePagination,
        "onVuetable:checkbox-toggled": this.updateSelection, "onVuetable:checkbox-toggled-all": this.updateSelection
      });
      const children = [element("div", { class: "table-scroll" }, [table])];
      if (selecting) {
        const clear = () => { this.$refs.docsTable.clearSelectedValues(); this.updateSelection(); };
        children.push(element("div", { class: "actions" }, [
          element("button", legacy ? { class: "ds-button ds-compact", attrs: { type: "button" }, on: { click: clear } } : { class: "ds-button ds-compact", type: "button", onClick: clear }, "Clear selection"),
          element("span", legacy ? { attrs: { role: "status" } } : { role: "status" }, `Selected: ${this.selectedCount}`)
        ]));
      }
      if (sorting) {
        const reset = () => { this.$refs.docsTable.clearSortOrder(); Vue.nextTick(report); };
        children.push(element("div", { class: "actions" }, [element("button", legacy ? { class: "ds-button ds-compact", attrs: { type: "button" }, on: { click: reset } } : { class: "ds-button ds-compact", type: "button", onClick: reset }, "Reset sorting")]));
      }
      if (paging) {
        const changePage = page => this.$refs.docsTable.changePage(page);
        const toggle = () => { this.customButtons = !this.customButtons; };
        children.push(element("button", legacy ? { class: "pagination-toggle ds-button ds-compact", attrs: { type: "button", "aria-pressed": String(this.customButtons) }, on: { click: toggle } } : {
          class: "pagination-toggle ds-button ds-compact", type: "button", "aria-pressed": String(this.customButtons), onClick: toggle
        }, "Custom buttons"));
        const slots = this.customButtons ? Object.fromEntries(["first", "prev", "page", "next", "last"].map(name => [name, ({ page, active, disabled, onClick }) => {
          const label = { first: "First page", prev: "Previous page", page: `Page ${page}`, next: "Next page", last: "Last page" }[name];
          const content = name === "prev" || name === "next"
            ? [element("svg", legacy ? { attrs: { viewBox: "0 0 16 16", width: "16", height: "16", "aria-hidden": "true", focusable: "false" } } : {
              viewBox: "0 0 16 16", width: "16", height: "16", "aria-hidden": "true", focusable: "false"
            }, [element("path", legacy ? { attrs: { d: name === "prev" ? "m10 3-5 5 5 5" : "m6 3 5 5-5 5", fill: "none", stroke: "currentColor", "stroke-width": "1.5" } } : {
              d: name === "prev" ? "m10 3-5 5 5 5" : "m6 3 5 5-5 5", fill: "none", stroke: "currentColor", "stroke-width": "1.5"
            })])]
            : String(name === "page" ? page : name === "first" ? "First" : "Last");
          const attrs = { type: "button", disabled, "aria-label": label, "aria-current": active ? "page" : undefined };
          return element("button", legacy ? { class: "pagination-button ds-button ds-compact", attrs, on: { click: onClick } } : { class: "pagination-button ds-button ds-compact", ...attrs, onClick }, content);
        }])) : {};
        children.push(element(library.VuetablePagination, legacy ? {
          ref: "docsPager", class: "demo-pagination", props: { unstyled: true, ariaLabels }, on: { "vuetable-pagination:change-page": changePage }, scopedSlots: slots
        } : { ref: "docsPager", class: "demo-pagination", unstyled: true, ariaLabels, "onVuetable-pagination:change-page": changePage }, legacy ? undefined : slots));
        children.push(element("p", legacy ? { attrs: { role: "status" } } : { role: "status" }, `Page ${this.page} of ${this.totalPages}`));
      }
      return element("div", { class: "docs-table-example" }, children);
    }
  };
  if (sorting) host.addEventListener("click", () => Vue.nextTick(() => Vue.nextTick(report)));
  const capture = error => { errors.push(error.message); report(); };
  if (legacy) {
    const app = new Vue({ ...component, errorCaptured (error) { capture(error); return false; } });
    owner = app;
    app.$mount("#docs-table");
  } else {
    const app = Vue.createApp(component);
    app.config.errorHandler = capture;
    owner = app.mount("#docs-table");
  }
  Vue.nextTick(report);
}

module.exports = { rows, errors, get owner () { return owner; } };
