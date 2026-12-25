const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const tooling = createRequire(join(process.argv[2], "package.json"));
const { JSDOM } = tooling("jsdom");
const dom = new JSDOM(readFileSync(join(process.argv[2], "demo/showcase.html"), "utf8"), { pretendToBeVisual: true, url: "http://localhost/" });
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent"]) Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
for (const name of ["requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle"]) Object.defineProperty(global, name, { configurable: true, value: dom.window[name].bind(dom.window) });
const fixture = require("./filters-browser.cjs");
const consoleErrors = [];
const originalConsoleError = console.error;
console.error = (...values) => { consoleErrors.push(values.map(String).join(" ")); };
const settle = () => new Promise(resolve => setTimeout(resolve, 40));
const state = () => JSON.parse(document.getElementById("filters-result").textContent);
async function select (column, labels) {
  const control = [...document.querySelectorAll("#filters-table .example-filter-control")].find(element => element.querySelector("legend")?.textContent.includes(column));
  assert.ok(control, `App-owned ${column} checkbox group is present`);
  for (const choice of control.querySelectorAll(".example-filter-choice")) {
    const checkbox = choice.querySelector('input[type="checkbox"]');
    assert.ok(checkbox, "Every option has a native labelled checkbox");
    if (checkbox.checked !== labels.includes(choice.textContent.trim())) {
      checkbox.click();
      await settle();
    }
  }
}
async function verifyModels (assert) {
  const tooling = createRequire(__filename);
  const Vue = tooling("vue");
  const composition = tooling("vue-demi");
  const library = tooling("vuetable-next");
  const legacy = Vue.version.startsWith("2.");
  const compile = legacy ? tooling("vue/dist/vue.common.js").compile : Vue.compile;
  const settle = async () => { await composition.nextTick(); await new Promise(resolve => setTimeout(resolve, 0)); await composition.nextTick(); };
  for (const prefix of [undefined, "", "custom:"]) {
    const components = [library.default];
    if (!legacy) components.push(library.createVuetable({ eventPrefix: prefix }));
    for (const Table of components) {
      const modelState = { current: {}, proposals: 0, diagnostics: 0, requests: 0, order: [] };
      const template = `<ModelTable ref="table" :fields="fields" :event-prefix="prefix" :load-on-start="false" :http-fetch="httpFetch" ${legacy ? ':column-filters.sync="filters"' : 'v-model:column-filters="filters"'} @${prefix ?? "vuetable:"}filter-change="diagnostic" />`;
      const compiled = compile(template);
      const component = {
        components: { ModelTable: Table },
        data: () => ({ modelState, prefix, fields: [{ name: "status", filter: { options: [{ value: "new", label: "New" }] } }] }),
        computed: {
          filters: {
            get () { return this.modelState.current; },
            set (next) {
              this.modelState.proposals++;
              this.modelState.order.push("model");
              assert.ok(Object.isFrozen(next));
              if (next.status) assert.ok(Object.isFrozen(next.status));
              this.modelState.current = next;
              this.$refs.table.refresh();
            }
          }
        },
        methods: {
          diagnostic () { this.modelState.diagnostics++; this.modelState.order.push("diagnostic"); this.$refs.table.refresh(); },
          httpFetch (_url, configuration) {
            this.modelState.requests++;
            this.modelState.params = configuration.params;
            return Promise.resolve({ data: { data: [], links: { pagination: { current_page: 1 } } } });
          }
        },
        ...(legacy ? compiled : { render: compiled })
      };
      const host = document.createElement("div");
      document.body.appendChild(host);
      const app = legacy ? new Vue(component).$mount(host) : Vue.createApp(component);
      const instance = legacy ? app : app.mount(host);
      try {
        await settle();
        assert.equal(instance.modelState.proposals, 0, "initial models never echo");
        const table = instance.$refs.table;
        table.setColumnFilter("status", ["new"]);
        await settle();
        assert.deepEqual(instance.modelState.current, { status: ["new"] }, "compiled model accepts the raw camel event");
        assert.equal(instance.modelState.proposals, 1, "Vue 2 dual sync aliases must assign only once");
        assert.deepEqual(Array.from(instance.modelState.order), ["model", "diagnostic"]);
        assert.equal(instance.modelState.requests, 1, "both refresh handlers coalesce with model acceptance");
        assert.deepEqual(instance.modelState.params.status, ["new"]);
        assert.equal(table.setColumnFilter("status", ["new"]), false);
        await settle();
        assert.equal(instance.modelState.proposals, 1);
        table.clearColumnFilters();
        await settle();
        assert.deepEqual(instance.modelState.current, {});
        assert.equal(instance.modelState.proposals, 2);
        assert.equal(instance.modelState.requests, 2);
        instance.modelState.current = { status: ["new"] };
        await settle();
        assert.equal(instance.modelState.proposals, 2, "external state is not echoed");
        instance.modelState.current = {};
        await settle();
        assert.equal(instance.modelState.proposals, 2, "parent reset is not echoed");
        assert.equal(instance.modelState.requests, 4);
        instance.modelState.current = { status: ["new"] };
        await settle();
        instance.fields = ["status"];
        await settle();
        assert.deepEqual(instance.modelState.current, {});
        assert.equal(instance.modelState.proposals, 3, "configuration cleanup proposes once");
        assert.equal(instance.modelState.diagnostics, 3);
        assert.equal(instance.modelState.requests, 6);
      } finally {
        if (legacy) { app.$destroy(); app.$el.remove(); } else app.unmount();
        host.remove();
      }
    }
  }
}
async function verifySlotOwnership () {
  const tooling = createRequire(__filename);
  const Vue = tooling("vue");
  const library = tooling("vuetable-next");
  const legacy = Vue.version.startsWith("2.");
  const rows = [{ id: 1, status: 0 }, { id: 2, status: "0" }, { id: 3, status: false }, { id: 4, status: "" }];
  const options = [{ value: 0, label: "Numeric zero" }, { value: "0", label: "String zero" }, { value: false, label: "False" }, { value: "", label: "Empty string" }];
  for (const apiMode of [false, true]) {
    let requests = 0;
    let proposals = 0;
    const fields = [{ name: "status", title: "Status", filter: { options } }];
    const initialColumnFilters = { status: [0] };
    const httpFetch = async (_url, configuration) => {
      requests++;
      const values = configuration.params.status || [];
      return { data: { data: rows.filter(row => !values.length || values.includes(row.status)), pagination: { current_page: 1 } } };
    };
    const changed = () => { proposals++; };
    const component = {
      data: () => ({ controls: null, summary: false }),
      render (createElement) {
        const element = legacy ? createElement : Vue.h;
        const slots = {};
        if (this.controls) slots[this.controls] = scope => element("fieldset", { class: "application-filter" }, [
          element("legend", "Status"),
          ...scope.options.map(option => {
            const checked = scope.value.includes(option.value);
            const change = () => scope.setValue([option.value]);
            return element("label", { key: `${typeof option.value}:${option.value}` }, [
              element("input", legacy ? { attrs: { type: "checkbox" }, domProps: { checked }, on: { change } } : { type: "checkbox", checked, onChange: change }),
              option.label
            ]);
          })
        ]);
        if (this.summary) slots.filterSummary = filtering => element("output", { class: "application-summary" }, JSON.stringify(filtering.state));
        const props = {
          fields,
          apiMode, apiUrl: "/mock-slot-records", data: apiMode ? null : rows,
          initialColumnFilters, paginationPath: "pagination", httpFetch
        };
        return element(library.default, legacy ? { ref: "table", props, scopedSlots: slots, on: { "vuetable:filter-change": changed } } : {
          ...props, ref: "table", "onVuetable:filter-change": changed
        }, legacy ? undefined : slots);
      }
    };
    const host = document.createElement("div");
    document.body.appendChild(host);
    const app = legacy ? new Vue(component).$mount(host) : Vue.createApp(component);
    const instance = legacy ? app : app.mount(host);
    const root = () => instance.$el;
    const table = () => instance.$refs.table;
    const assertState = (value, rowId, expectedRequests) => {
      assert.deepEqual(JSON.parse(JSON.stringify(table().columnFilters)), { status: [value] });
      assert.deepEqual(Array.from(table().tableData, row => row.id), [rowId]);
      assert.equal(requests, expectedRequests, "slot presentation changes never trigger API requests");
    };
    try {
      await settle();
      assert.equal(root().querySelectorAll(".vuetable-filter-row, select, .vuetable-filter-summary, .application-summary").length, 0, "configured active filters with no slots render no controls or summary");
      assertState(0, 1, apiMode ? 1 : 0);
      for (const controls of ["filter", "filter-status", null, "filter-status", "filter", null]) {
        instance.controls = controls;
        instance.summary = !instance.summary;
        await settle();
        assert.equal(root().querySelectorAll(".vuetable-filter-row").length, controls ? 1 : 0, "dynamic filter slot ownership updates the row");
        assert.equal(root().querySelectorAll(".application-filter input").length, controls ? options.length : 0);
        assert.equal(root().querySelectorAll(".application-summary").length, instance.summary ? 1 : 0, "filterSummary toggles independently of filter controls");
        if (instance.summary) assert.deepEqual(JSON.parse(root().querySelector(".application-summary").textContent), { status: [0] }, "filterSummary receives the direct filtering scope");
        assertState(0, 1, apiMode ? 1 : 0);
        assert.equal(proposals, 0, "adding or removing slots does not propose state changes");
      }
      instance.controls = "filter";
      instance.summary = true;
      await settle();
      for (const index of [1, 2, 3, 0]) {
        root().querySelectorAll(".application-filter input")[index].click();
        await settle();
        const option = options[index];
        assertState(option.value, index + 1, apiMode ? proposals + 1 : 0);
        assert.equal(root().querySelectorAll(".application-filter input:checked").length, 1, "typed values remain distinct in rendered choices");
        assert.deepEqual(JSON.parse(root().querySelector(".application-summary").textContent), { status: [option.value] });
      }
      instance.controls = null;
      instance.summary = false;
      await settle();
      assert.equal(root().querySelectorAll(".vuetable-filter-row, select, .application-summary").length, 0);
      assertState(0, 1, apiMode ? 5 : 0);
      assert.equal(proposals, 4);
    } finally {
      if (legacy) { app.$destroy(); app.$el.remove(); } else app.unmount();
      host.remove();
    }
  }
}
async function verifyOrdinarySlotOwnership () {
  const Vue = require("vue");
  if (!Vue.version.startsWith("2.")) return;
  const library = require("vuetable-next");
  const rows = [{ id: 1, status: 0 }, { id: 2, status: "0" }];
  const fields = [{ name: "status", filter: { options: [{ value: 0, label: "Zero" }] } }];
  const initialColumnFilters = { status: [0] };
  for (const fixed of [false, true]) for (const apiMode of [false, true]) for (const initiallyPresent of [false, true]) {
    let requests = 0;
    let proposals = 0;
    const component = {
      data: () => ({ controls: initiallyPresent ? "filter-status" : null, summary: false, label: "Initial" }),
      render (createElement) {
        const children = [];
        if (this.controls) children.push(createElement("input", { slot: this.controls, attrs: { "data-ordinary-filter": this.label } }));
        if (this.summary) children.push(createElement("output", { slot: "filterSummary", attrs: { "data-ordinary-summary": "" } }, this.label));
        return createElement(library.default, {
          ref: "table",
          props: {
            fields, initialColumnFilters, apiMode, data: apiMode ? null : rows,
            tableHeight: fixed ? "200px" : null, apiUrl: "/mock-ordinary-slots", paginationPath: "pagination",
            httpFetch: async () => { requests++; return { data: { data: [rows[0]], pagination: { current_page: 1 } } }; }
          },
          on: { "vuetable:filter-change": () => { proposals++; } }
        }, children);
      }
    };
    const host = document.createElement("div");
    document.body.appendChild(host);
    const app = new Vue(component).$mount(host);
    const description = `ordinary slots Vue ${Vue.version}, fixed=${fixed}, api=${apiMode}, initiallyPresent=${initiallyPresent}`;
    const assertPresentation = controls => {
      assert.equal(app.$el.querySelectorAll(".vuetable-filter-row").length, controls ? 1 : 0, description);
      assert.equal(app.$el.querySelectorAll("[data-ordinary-filter]").length, controls ? 1 : 0, description);
      assert.deepEqual(JSON.parse(JSON.stringify(app.$refs.table.columnFilters)), { status: [0] }, description);
      assert.deepEqual(Array.from(app.$refs.table.tableData, row => row.id), [1], description);
      assert.equal(requests, apiMode ? 1 : 0, "ordinary slot presentation never requests data");
      assert.equal(proposals, 0, "ordinary slot presentation never proposes state changes");
    };
    try {
      await settle();
      assertPresentation(app.controls);
      for (const controls of initiallyPresent ? [null, "filter", "filter-status", null] : ["filter", "filter-status", null]) {
        app.controls = controls;
        await settle();
        assertPresentation(controls);
      }
      app.controls = "filter-status";
      app.summary = true;
      await settle();
      assertPresentation(app.controls);
      app.label = "Updated";
      await settle();
      assert.equal(app.$el.querySelector("[data-ordinary-filter]").getAttribute("data-ordinary-filter"), "Updated", description);
      assert.equal(app.$el.querySelector("[data-ordinary-summary]").textContent, "Updated", description);
      app.controls = null;
      await settle();
      assertPresentation(null);
      assert.equal(app.$el.querySelectorAll("[data-ordinary-summary]").length, 1, description);
      app.summary = false;
      await settle();
      assert.equal(app.$el.querySelectorAll("[data-ordinary-summary]").length, 0, description);
      assertPresentation(null);
    } finally {
      app.$destroy();
      app.$el.remove();
      host.remove();
    }
  }
}
async function verifyDynamicFilterConfiguration () {
  const runtime = createRequire(__filename);
  const Vue = runtime("vue");
  const Table = runtime("vuetable-next").default;
  const legacy = Vue.version.startsWith("2.");
  const rows = Object.freeze([{ id: 1, status: "new" }, { id: 2, status: "other" }]);
  for (const apiMode of [false, true]) {
    let requests = 0;
    const component = {
      data: () => ({ fields: [{ name: "status" }] }),
      render (createElement) {
        const props = {
          fields: this.fields, apiMode, data: apiMode ? null : rows, loadOnStart: false,
          httpFetch: async (_url, configuration) => {
            requests++;
            const selected = configuration.params.status || [];
            return { data: { data: rows.filter(row => !selected.length || selected.includes(row.status)), links: { pagination: { current_page: 1 } } } };
          }
        };
        return legacy ? createElement(Table, { ref: "table", props }) : Vue.h(Table, { ...props, ref: "table" });
      }
    };
    const host = document.createElement("div");
    document.body.appendChild(host);
    const app = legacy ? new Vue(component).$mount(host) : Vue.createApp(component);
    const instance = legacy ? app : app.mount(host);
    try {
      await settle();
      const table = instance.$refs.table;
      assert.equal(table.tableContext.filtering.getFilter("status"), undefined);
      const configuration = { options: [{ value: "new", label: "New" }] };
      if (legacy) Vue.set(instance.fields[0], "filter", configuration);
      else instance.fields[0].filter = configuration;
      await settle();
      assert.ok(table.tableContext.filtering.getFilter("status"), "adding filter metadata to an existing field enables filtering");
      assert.equal(table.setColumnFilter("status", ["new"]), true);
      await settle();
      assert.deepEqual(Array.from(table.tableData, row => row.id), [1]);
      assert.equal(requests, apiMode ? 1 : 0);
      if (legacy) Vue.delete(instance.fields[0], "filter");
      else delete instance.fields[0].filter;
      await settle();
      assert.equal(table.tableContext.filtering.getFilter("status"), undefined);
      assert.deepEqual(JSON.parse(JSON.stringify(table.columnFilters)), {});
      assert.deepEqual(Array.from(table.tableData, row => row.id), [1, 2]);
      assert.equal(requests, apiMode ? 2 : 0);
    } finally {
      if (legacy) { app.$destroy(); app.$el.remove(); } else app.unmount();
      host.remove();
    }
  }
}
async function verifyControlledBatches () {
  const runtime = createRequire(__filename);
  const Vue = runtime("vue");
  const Table = runtime("vuetable-next").default;
  const legacy = Vue.version.startsWith("2.");
  const rows = [{ id: 1, status: "new", region: "eu" }, { id: 2, status: "new", region: "us" }, { id: 3, status: "old", region: "eu" }];
  const field = name => ({ name, filter: { options: [{ value: name === "status" ? "new" : "eu", label: name }] } });
  const component = {
    data: () => ({ fields: [field("status"), field("region")], filters: {}, proposals: 0 }),
    methods: { accept (next) { this.proposals++; this.filters = next; } },
    render (createElement) {
      const props = { fields: this.fields, columnFilters: this.filters, apiMode: false, data: rows };
      return legacy
        ? createElement(Table, { ref: "table", props, on: { "update:columnFilters": this.accept } })
        : Vue.h(Table, { ...props, ref: "table", "onUpdate:columnFilters": this.accept });
    }
  };
  const host = document.createElement("div");
  document.body.appendChild(host);
  const app = legacy ? new Vue(component).$mount(host) : Vue.createApp(component);
  const instance = legacy ? app : app.mount(host);
  const accepted = () => JSON.parse(JSON.stringify(instance.$refs.table.columnFilters));
  const visible = () => Array.from(instance.$refs.table.tableData, row => row.id);
  try {
    await settle();
    instance.$refs.table.setColumnFilter("status", ["new"]);
    instance.$refs.table.setColumnFilter("region", ["eu"]);
    await settle();
    assert.deepEqual(accepted(), { status: ["new"], region: ["eu"] }, "same-tick controlled setters accumulate");
    assert.deepEqual(visible(), [1]);
    assert.equal(instance.proposals, 2);
    instance.fields = [field("status")];
    instance.filters = { status: ["new"] };
    await settle();
    assert.deepEqual(visible(), [1, 2]);
    instance.fields = [field("region")];
    instance.filters = { region: ["eu"] };
    await settle();
    assert.deepEqual(accepted(), { region: ["eu"] }, "fields and filters replaced together are kept");
    assert.deepEqual(visible(), [1, 3]);
    assert.equal(instance.proposals, 2, "atomic parent updates never propose cleanup");
    instance.$refs.table.tableData = [rows[1]];
    instance.filters = {};
    await settle();
    assert.deepEqual(visible(), [1, 2, 3], "ending a projection restores the source");
    instance.$refs.table.tableData = [rows[1]];
    instance.fields = [field("status"), field("region")];
    await settle();
    assert.deepEqual(visible(), [2], "column updates preserve writable tableData without filters");
  } finally {
    if (legacy) { app.$destroy(); app.$el.remove(); } else app.unmount();
    host.remove();
  }
}
async function verify () {
  await settle();
  await verifyDynamicFilterConfiguration();
  await verifyOrdinarySlotOwnership();
  await verifySlotOwnership();
  await verifyControlledBatches();
  assert.deepEqual(state().rows, [1, 2, 3, 4]);
  await select("Status", ["New", "Confirmed"]);
  assert.deepEqual(state().rows, [1, 2, 3]);
  await select("Region", ["Europe"]);
  assert.deepEqual(state().rows, [1, 3], "OR within a column and AND across columns");
  assert.equal(document.querySelectorAll("#filters-table select[multiple]").length, 0);
  document.getElementById("filters-controlled").click();
  await settle();
  document.getElementById("filters-accept").click();
  await select("Status", ["Closed"]);
  assert.deepEqual(state().rows, [1, 3], "rejected controlled proposal leaves rows unchanged");
  assert.deepEqual([...document.querySelectorAll('[data-filter-field="status"] input:checked')].map(input => input.closest("label").textContent.trim()), ["New", "Confirmed"], "rejected proposals restore the checkbox selection too");
  document.getElementById("filters-accept").click();
  document.getElementById("filters-clear").click();
  await settle();
  assert.deepEqual(state().rows, [1, 2, 3, 4]);
  await select("Status", ["Confirmed"]);
  document.getElementById("filters-hide").click();
  await settle();
  assert.equal(document.querySelector('[data-filter-field="status"]'), null, "hidden fields have no filter controls");
  assert.deepEqual(state().rows, [2, 3], "hiding a field preserves its active filter");
  document.getElementById("filters-clear").click();
  await settle();
  assert.deepEqual(state().filters, {}, "external clear-all clears hidden filters");
  assert.deepEqual(state().rows, [1, 2, 3, 4]);
  document.getElementById("filters-hide").click();
  document.getElementById("filters-sort").click();
  await settle();
  assert.equal(document.querySelectorAll("#filters-table .example-filter-control:disabled").length, 0, "local filtering remains available with sorting disabled");
  await select("Status", ["New"]);
  assert.deepEqual(state().rows, [1]);
  document.getElementById("filters-clear").click();
  await settle();
  document.getElementById("filters-sort").click();
  await settle();
  const mode = document.getElementById("filters-mode");
  mode.value = "api";
  mode.dispatchEvent(new window.Event("change"));
  await settle();
  const before = state().requests;
  await select("Status", ["Closed"]);
  assert.equal(state().requests, before + 1, "accepted filter dispatches one API request");
  assert.deepEqual(state().params.status, ["closed"]);
  assert.deepEqual(state().rows, [4]);
  assert.equal(state().total, 1);
  assert.equal(state().page, 1);
  assert.deepEqual(state().errors, [], "supported modes have no diagnostics");
  fixture.state.mode = "unsupported";
  await settle();
  assert.equal(document.querySelectorAll("#filters-table .example-filter-control:disabled").length, 2, "a missing full dataset or manager disables both option groups");
  const proposalsBeforeDisabledClick = state().proposals;
  document.querySelector('#filters-table input[type="checkbox"]').click();
  await settle();
  assert.equal(state().proposals, proposalsBeforeDisabledClick, "disabled controls cannot propose filters");
  assert.equal(document.querySelector("#filters-table .example-filter-unavailable").textContent, "Filtering unavailable for this data mode", "the app explains disabled controls");
  const unavailableDiagnostic = "Filtering unavailable for this data mode.";
  assert.deepEqual(state().errors, [unavailableDiagnostic], "unsupported data reports exactly one expected diagnostic");
  mode.value = "manager";
  mode.dispatchEvent(new window.Event("change"));
  await settle();
  assert.deepEqual(state().rows, [4], "switching from API to manager preserves filtered rows");
  assert.equal(state().total, 1);
  document.getElementById("filters-clear").click();
  await settle();
  assert.deepEqual(state().rows, [1, 2], "manager restores its first page after clearing filters");
  assert.equal(state().total, 4);
  assert.deepEqual(consoleErrors, [], "mode switches must not emit configuration errors");
  assert.deepEqual(fixture.source.map(row => row.id), [1, 2, 3, 4]);
  assert.deepEqual(state().errors, [unavailableDiagnostic], "returning to a supported mode adds no diagnostics");
  const sortBy = async field => {
    const button = document.querySelector(`#filters-table button[aria-label="Sort by ${field}"]`);
    assert.ok(button, `${field} has an accessible sorting control`);
    button.click();
    await settle();
  };
  for (const dataMode of ["api", "manager", "local"]) {
    mode.value = dataMode;
    mode.dispatchEvent(new window.Event("change"));
    await settle();
    await sortBy("Name");
    await sortBy("Amount");
    assert.deepEqual(state().rows, dataMode === "local" ? [1, 3, 2, 4] : [1, 3], `${dataMode}: Amount ascending before pagination`);
    await sortBy("Amount");
    assert.deepEqual(state().rows, dataMode === "local" ? [4, 2, 3, 1] : [4, 2], `${dataMode}: Amount descending before pagination`);
    assert.equal(document.querySelector('#filters-table th[aria-sort="descending"]')?.textContent.trim(), "Amount");
    assert.match(document.getElementById("filters-sort-status").textContent, /Amount.*descending/i);
    assert.equal(document.getElementById("filters-sort").disabled, dataMode !== "local");
    if (dataMode !== "local") {
      assert.equal(document.getElementById("filters-next").disabled, false);
      document.getElementById("filters-next").click();
      await settle();
      assert.deepEqual(state().rows, [3, 1], `${dataMode}: second page remains sorted`);
      assert.equal(state().page, 2);
      assert.equal(document.getElementById("filters-next").disabled, true);
      document.getElementById("filters-previous").click();
      await settle();
      assert.deepEqual(state().rows, [4, 2]);
    }
    for (const [field, ascending, descending] of [["Status", [4, 2, 3, 1], [1, 2, 3, 4]], ["Region", [1, 3, 4, 2], [2, 1, 3, 4]]]) {
      await sortBy(field);
      assert.deepEqual(state().rows, dataMode === "local" ? ascending : ascending.slice(0, 2), `${dataMode}: ${field} ascending across the full source`);
      await sortBy(field);
      assert.deepEqual(state().rows, dataMode === "local" ? descending : descending.slice(0, 2), `${dataMode}: ${field} descending across the full source`);
      assert.match(document.getElementById("filters-sort-status").textContent, new RegExp(`${field}.*descending`));
      assert.equal(document.querySelector('#filters-table th[aria-sort="descending"] .sort-icon')?.getAttribute("data-direction"), "desc");
    }
    const beforePresentation = state();
    for (const control of ["hide", "fixed", "controlled", "accept"]) {
      for (let toggle = 0; toggle < 2; toggle++) {
        document.getElementById(`filters-${control}`).click();
        await settle();
        const afterPresentation = state();
        assert.deepEqual(afterPresentation.rows, beforePresentation.rows, `${dataMode}/${control}: presentation must preserve loaded rows`);
        assert.equal(afterPresentation.page, beforePresentation.page, `${dataMode}/${control}: presentation preserves current page`);
        assert.equal(afterPresentation.total, beforePresentation.total, `${dataMode}/${control}: presentation preserves totals`);
        assert.equal(afterPresentation.requests, beforePresentation.requests, `${dataMode}/${control}: presentation makes no HTTP requests`);
      }
    }
  }
  document.getElementById("filters-sort").click();
  await settle();
  assert.deepEqual(state().rows, [1, 2, 3, 4], "Disabling local sorting restores source order");
  assert.equal(document.querySelector('#filters-table button[aria-label="Sort by Amount"]'), null, "Disabled sorting has no misleading sort control");
  document.getElementById("filters-sort").click();
  await settle();
  document.getElementById("filters-fixed").click();
  await settle();
  assert.equal(document.getElementById("filters-fixed").getAttribute("aria-pressed"), "true");
  assert.equal(document.querySelectorAll("#filters-table .vuetable-filter-row").length, 1);
  assert.ok(document.querySelector("#filters-table .vuetable-body-wrapper.fixed-header"));
  document.getElementById("filters-fixed").click();
  await settle();
  assert.equal(document.getElementById("filters-fixed").getAttribute("aria-pressed"), "false");
  assert.equal(document.querySelector("#filters-table .vuetable-body-wrapper.fixed-header"), null);
  assert.deepEqual(state().errors, [unavailableDiagnostic], "Sorting and presentation add no runtime diagnostics");
  assert.deepEqual(fixture.source.map(row => row.id), [1, 2, 3, 4], "Sorting leaves the source array untouched");
  await verifyModels(assert);
  assert.deepEqual(consoleErrors, [], "compiled models must not emit runtime warnings");
  console.log("PASS packed app-owned checkbox filters, controlled rejection, hidden clear, disabled state and server params");
  dom.window.close();
}
verify().catch(error => { originalConsoleError(error); process.exitCode = 1; dom.window.close(); }).finally(() => { console.error = originalConsoleError; });
