const Vue = require("vue");
const library = require("vuetable-next");
const legacy = Vue.version.startsWith("2.");
const host = document.getElementById("accessibility-table");

if (host) {
  require("vue-demi").install();
  const rows = [
    { id: 1, name: "Alex", amount: 125, status: "ready" },
    { id: 2, name: "Sam", amount: -20, status: "late" },
    { id: 3, name: "Jordan", amount: 80, status: "ready" },
    { id: 4, name: "Taylor", amount: 310, status: "late" },
    { id: 5, name: "Casey", amount: 65, status: "ready" },
    { id: 6, name: "Robin", amount: 190, status: "ready" }
  ];
  const failures = [];
  let owner;
  const report = () => {
    const table = owner?.$refs.a11yTable;
    document.getElementById("accessibility-result").textContent = JSON.stringify({
      vue: Vue.version, order: table?.order || [], selected: table?.selectedTo || [],
      page: table?.currentPage || 1, actions: owner?.actions || 0,
      rows: table?.tableData || [], sourceIds: rows.map(row => row.id), failures
    }, null, 2);
  };
  const english = { pagination: "Accessibility demo pages", sortColumn: column => `Sort by ${column}` };
  const paginationCss = { icons: { first: "", prev: "", next: "", last: "" } };
  const russian = {
    sortColumn: column => `Сортировать по колонке ${column}`,
    selectAllRows: "Выбрать все строки на странице", selectRow: number => `Выбрать строку ${number}`,
    pagination: "Страницы демо", firstPage: "Первая страница", previousPage: "Предыдущая страница",
    nextPage: "Следующая страница", lastPage: "Последняя страница",
    page: number => `Страница ${number}`, pageSelect: "Выбрать страницу"
  };
  const fields = [
    { name: library.VuetableFieldCheckbox },
    { name: "name", title: "Name", sortField: "name", cellClass: (value, row) => ["customer", [row.id === 1 && "highlighted"], null] },
    { name: "amount", title: "Amount", sortField: "amount", cellClass: value => ["amount", value < 0 && "negative"], formatter: value => `$${value.toFixed(2)}` },
    { name: "status", title: 'Status <button type="button" class="header-action">Header action</button>', sortField: "status" }
  ];
  const manager = (order, pagination) => {
    const sorted = rows.slice().sort((left, right) => {
      for (const sort of order) {
        const key = sort.sortField || sort.field;
        const comparison = typeof left[key] === "number" ? left[key] - right[key] : String(left[key]).localeCompare(String(right[key]));
        if (comparison) return sort.direction === "desc" ? -comparison : comparison;
      }
      return 0;
    });
    const start = (pagination.current_page - 1) * pagination.per_page;
    return { data: sorted.slice(start, start + pagination.per_page), pagination: {
      current_page: pagination.current_page, per_page: pagination.per_page, last_page: 2,
      total: rows.length, from: start + 1, to: Math.min(start + pagination.per_page, rows.length)
    } };
  };
  const component = {
    data: () => ({ unstyled: false, russian: false, actions: 0, customIcons: false }),
    methods: {
      pagination (value) {
        Vue.nextTick(() => {
          this.$refs.a11yPager?.setPaginationData(value);
          this.$refs.a11yDropdown?.setPaginationData(value);
          this.$refs.a11yInfo?.setPaginationData(value);
          report();
        });
      }
    },
    render (createElement) {
      const element = legacy ? createElement : Vue.h;
      const attrs = values => legacy ? { attrs: values } : values;
      const click = callback => legacy ? { on: { click: callback } } : { onClick: callback };
      const labels = this.russian ? russian : english;
      const changePage = page => this.$refs.a11yTable.changePage(page);
      const onLoaded = () => Vue.nextTick(report);
      const events = {
        "vuetable:pagination-data": this.pagination, "vuetable:loaded": onLoaded,
        "vuetable:checkbox-toggled": onLoaded, "vuetable:checkbox-toggled-all": onLoaded
      };
      const props = {
        fields, apiMode: false, dataManager: manager, paginationPath: "pagination",
        perPage: 3, trackBy: "id", sortReset: true, multiSort: true,
        unstyled: this.unstyled, ariaLabels: labels
      };
      const slots = this.customIcons ? { "sort-icon": ({ sorted, direction, sortIndex }) =>
        element("span", { class: "a11y-custom-icon", ...attrs({ "aria-hidden": "true" }) }, `${sorted ? direction : "none"}:${sortIndex === false ? "-" : sortIndex + 1}`)
      } : {};
      const table = element(library.default, legacy ? { ref: "a11yTable", props, on: events, scopedSlots: slots } : {
        ref: "a11yTable", ...props, "onVuetable:pagination-data": this.pagination,
        "onVuetable:loaded": onLoaded, "onVuetable:checkbox-toggled": onLoaded, "onVuetable:checkbox-toggled-all": onLoaded
      }, legacy ? undefined : slots);
      const pager = componentType => element(componentType, legacy ? {
        ref: componentType === library.VuetablePagination ? "a11yPager" : "a11yDropdown",
        props: { unstyled: this.unstyled, ariaLabels: labels, css: paginationCss }, on: { "vuetable-pagination:change-page": changePage }
      } : {
        ref: componentType === library.VuetablePagination ? "a11yPager" : "a11yDropdown",
        unstyled: this.unstyled, ariaLabels: labels, css: paginationCss, "onVuetable-pagination:change-page": changePage
      });
      const buttons = [
        ["a11y-unstyled", "Unstyled", this.unstyled, () => { this.unstyled = !this.unstyled; }],
        ["a11y-language", "Russian labels", this.russian, () => { this.russian = !this.russian; }],
        ["a11y-icons", "Custom sort icons", this.customIcons, () => { this.customIcons = !this.customIcons; }]
      ].map(([id, title, pressed, action]) => element("button", {
        ...attrs({ id, type: "button", "aria-pressed": String(pressed) }), ...click(action)
      }, title));
      return element("div", [
        element("div", { class: "actions" }, buttons), table,
        pager(library.VuetablePagination), pager(library.VuetablePaginationDropdown),
        element(library.VuetablePaginationInfo, legacy ? { ref: "a11yInfo", props: { unstyled: this.unstyled } } : { ref: "a11yInfo", unstyled: this.unstyled })
      ]);
    }
  };
  const fail = error => {
    failures.push(String(error.message || error));
    report();
  };
  if (legacy) {
    owner = new Vue({ ...component, errorCaptured (error) { fail(error); return false; } }).$mount(host);
  } else {
    const app = Vue.createApp(component);
    app.config.errorHandler = fail;
    owner = app.mount(host);
  }
  document.getElementById("accessibility-section").addEventListener("click", event => {
    if (event.target.closest(".header-action")) owner.actions += 1;
    Vue.nextTick(report);
  });
  document.getElementById("accessibility-section").addEventListener("keyup", () => Vue.nextTick(report));
  Vue.nextTick(report);
}
