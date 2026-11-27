const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { join } = require("node:path");
const tooling = createRequire(join(process.argv[2], "package.json"));
const { JSDOM } = tooling("jsdom");
const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/",
  pretendToBeVisual: true
});
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}
for (const name of ["requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name].bind(dom.window) });
}

async function verify () {
  const Vue = require("vue");
  const legacy = Vue.version.startsWith("2.");
  if (Vue.version.startsWith("2.6.")) Vue.use(require("@vue/composition-api").default);
  const library = require("vuetable-next");
  const table = library.default || library.Vuetable || library;
  assert.ok(table, "The root must resolve to a component");
  for (const name of ["VuetableRowHeader", "VuetableFieldMixin", "VuetableFieldCheckboxMixin", "VuetablePagination", "VuetablePaginationInfo"]) {
    assert.ok(library[name], `Missing public export ${name}`);
  }
  const imported = await import("vuetable-next");
  assert.ok(imported.default, "The ESM root must resolve");
  assert.equal(imported.Vuetable, library.Vuetable, "ESM and CJS must select the same runtime build");
  const failures = [];
  Vue.config && (Vue.config.errorHandler = error => failures.push(error));
  let customEvent;
  let fieldTable;
  let detailParent;
  let detailHeaderCount;
  const detail = {
    props: ["rowData"],
    mounted () {
      detailParent = this.$parent.vuetable;
      detailHeaderCount = detailParent.$el.querySelectorAll("thead th").length;
    },
    render (createElement) {
      const element = legacy ? createElement : Vue.h;
      return element("span", `Detail ${this.rowData.code}`);
    }
  };
  const customField = {
    mixins: [library.VuetableFieldMixin],
    render (createElement) {
      fieldTable = this.vuetable;
      const element = legacy ? createElement : Vue.h;
      return element(this.isHeader ? "th" : "td", this.isHeader ? "Legacy field" : `Custom ${this.rowData.code}`);
    }
  };
  const props = {
    fields: ["__checkbox", "__sequence", { name: "code", sortField: "code" }, { name: customField }],
    apiMode: false,
    detailRowComponent: detail,
    data: [{ id: 1, code: "First row" }]
  };
  let instance;
  let app;
  const target = document.createElement("div");
  document.body.appendChild(target);
  if (legacy) {
    app = new Vue({
      data: () => ({ tableProps: props }),
      render (createElement) {
        return createElement(table, {
          ref: "table",
          props: this.tableProps,
          on: { "vuetable:checkbox-toggled-custom": (...args) => { customEvent = args; } }
        });
      }
    }).$mount(target);
    instance = app.$refs.table;
  } else {
    const reactiveProps = Vue.reactive(props);
    app = Vue.createApp({
      render: () => Vue.h(table, {
        ...reactiveProps,
        ref: value => { instance = value; },
        "onVuetable:checkbox-toggled-custom": (...args) => { customEvent = args; }
      })
    });
    app.config.errorHandler = error => failures.push(error);
    app.mount(target);
  }
  await Vue.nextTick();
  assert.ok(document.body.textContent.includes("First row"), "Data must render through the package root");
  assert.ok(document.body.textContent.includes("Custom First row"), "Legacy component fields must render");
  assert.ok(fieldTable, "Legacy field mixins must receive the live table instance");
  const rowCheckbox = document.querySelector("tbody input[type=checkbox]");
  assert.ok(rowCheckbox, "Built-in checkbox components must resolve locally");
  rowCheckbox.checked = true;
  rowCheckbox.dispatchEvent(new window.Event("change", { bubbles: true }));
  await Vue.nextTick();
  assert.equal(instance.isSelectedRow(1), true, "Checkbox events must update the table selection");
  assert.equal(document.querySelector("thead input[type=checkbox]").checked, true, "The header must observe live selection");
  for (const name of ["reload", "setData", "fireEvent", "showDetailRow", "hideDetailRow", "clearSelectedValues"]) {
    assert.equal(typeof instance[name], "function", `Missing legacy instance method ${name}`);
  }
  instance.setData([{ id: 2, code: "Updated row" }]);
  await Vue.nextTick();
  assert.ok(document.body.textContent.includes("Updated row"), "Replacing rows must update rendered children");
  assert.equal(fieldTable.tableData[0].code, "Updated row", "The field's table reference must remain live");
  instance.showDetailRow(2);
  await Vue.nextTick();
  assert.equal(detailParent === instance, true, "Legacy detail rows must reach their actual table through $parent.vuetable");
  assert.ok(detailHeaderCount > 0, "Legacy detail rows must be able to query their parent table's header DOM");
  assert.ok(document.body.textContent.includes("Detail Updated row"));
  instance.hideDetailRow(2);
  await Vue.nextTick();
  instance.fireEvent("checkbox-toggled-custom", true, { id: 2 });
  assert.deepEqual(customEvent, [true, { id: 2 }], "Custom events retain the legacy prefix and arguments");
  instance.selectedTo = [2];
  assert.equal(instance.isSelectedRow(2), true, "Selection remains writable through a component ref");
  instance.clearSelectedValues();
  assert.equal(instance.isSelectedRow(2), false);
  if (legacy) app.$destroy();
  else app.unmount();
  assert.deepEqual(failures, [], "Mount, updates and teardown must not produce runtime errors");
  const axios = require("axios/package.json");
  assert.match(axios.version, /^1\./, "The consumer must not retain Axios 0.x");
  console.log(`Mounted packed vuetable-next on Vue ${Vue.version}, Axios ${axios.version}`);
  dom.window.close();
}

verify().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
