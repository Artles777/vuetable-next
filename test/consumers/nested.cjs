module.exports = async function verifyNested (Vue, library, assert, loadOnStart = false) {
  const legacy = Vue.version.startsWith("2.");
  const table = library.Vuetable;
  const requests = [];
  const details = new Map();
  const fieldTables = new Map();
  const parentEvents = [];
  const childEvents = [];
  const warnings = [];
  const errors = [];
  const previousWarn = legacy && Vue.config.warnHandler;
  const previousError = legacy && Vue.config.errorHandler;
  const request = (url, options) => {
    const page = options.params.page;
    requests.push({ url, page });
    const parent = /^\/children\/(\d+)$/.exec(url);
    return Promise.resolve({ data: {
      data: parent
        ? [{ id: page === 3 ? 1 : page, name: `Child ${parent[1]} page ${page}` }]
        : [{ id: 1, name: "Parent one" }, { id: 2, name: "Parent two" }],
      pagination: { current_page: page, last_page: 5, per_page: 10, total: 50 }
    } });
  };
  const field = {
    inject: { injectedTable: { from: "vuetable" } },
    props: { rowData: Object, isHeader: Boolean },
    mounted () {
      if (!this.isHeader) fieldTables.set(this.injectedTable.apiUrl, this.injectedTable.vuetable);
    },
    render (createElement) {
      return (legacy ? createElement : Vue.h)(this.isHeader ? "th" : "td", this.isHeader ? "Context" : this.rowData.name);
    }
  };
  const childFields = ["__checkbox", { name: "name", sortField: "name" }, { name: field }];
  const detail = {
    props: ["rowData", "rowIndex", "vuetable", "options"],
    mounted () { details.set(this.rowData.id, this); },
    render (createElement) {
      const element = legacy ? createElement : Vue.h;
      const props = {
        fields: childFields, apiUrl: `/children/${this.rowData.id}`, httpFetch: request,
        paginationPath: "pagination", initialPage: 3, loadOnStart
      };
      const events = { "vuetable:checkbox-toggled": (...args) => childEvents.push(args) };
      const reload = () => this.$refs.child.reload();
      return element("div", { class: "nested-detail" }, [
        element("button", legacy ? { class: "nested-load", on: { click: reload } } : { class: "nested-load", onClick: reload }, "Load children"),
        element(table, legacy ? { ref: "child", props, on: events } : {
          ref: "child", ...props, "onVuetable:checkbox-toggled": events["vuetable:checkbox-toggled"]
        })
      ]);
    }
  };
  const props = {
    fields: ["__checkbox", "name"], apiUrl: "/parents", httpFetch: request,
    paginationPath: "pagination", initialPage: 2, loadOnStart: false, detailRowComponent: detail
  };
  const configuration = {
    render (createElement) {
      return (legacy ? createElement : Vue.h)(table, legacy ? {
        ref: "parent", props, on: { "vuetable:checkbox-toggled": (...args) => parentEvents.push(args) }
      } : {
        ref: "parent", ...props, "onVuetable:checkbox-toggled": (...args) => parentEvents.push(args)
      });
    }
  };
  const target = document.createElement("div");
  document.body.appendChild(target);
  if (legacy) {
    Vue.config.warnHandler = message => warnings.push(message);
    Vue.config.errorHandler = error => errors.push(error);
  }
  const app = legacy ? new Vue(configuration) : Vue.createApp(configuration);
  if (!legacy) {
    app.config.warnHandler = message => warnings.push(message);
    app.config.errorHandler = error => errors.push(error);
  }
  let host;
  const settle = async () => {
    for (let tick = 0; tick < 10; tick++) { await Promise.resolve(); await Vue.nextTick(); }
  };
  try {
    host = legacy ? app.$mount(target) : app.mount(target);
    const parent = host.$refs.parent;
    await settle();
    assert.deepEqual(requests, [], "The outer load-on-start=false table must not request automatically");
    await parent.reload();
    await settle();
    assert.deepEqual(requests, [{ url: "/parents", page: 2 }]);
    parent.showDetailRow(1);
    parent.showDetailRow(2);
    await settle();
    const first = details.get(1).$refs.child;
    const second = details.get(2).$refs.child;
    assert.notEqual(first, parent);
    assert.notEqual(first, second);
    const children = () => requests.filter(item => item.url.startsWith("/children/"));
    if (loadOnStart) {
      assert.equal(children().length, 2, "Each auto-loading child must request exactly once");
    } else {
      assert.deepEqual(children(), [], "Opening a detail must not load a disabled child automatically");
      assert.equal(first.tableData, null);
      details.get(1).$el.querySelector(".nested-load").click();
      await settle();
      assert.deepEqual(children(), [{ url: "/children/1", page: 3 }]);
      assert.equal(second.tableData, null, "Manually loading one child must not load the other");
      details.get(2).$el.querySelector(".nested-load").click();
      await settle();
    }
    assert.equal(first.tableData[0].name, "Child 1 page 3");
    assert.equal(second.tableData[0].name, "Child 2 page 3");
    assert.equal(fieldTables.get("/children/1"), first, "Nested fields must inject their own table, not the parent");
    assert.equal(fieldTables.get("/children/2"), second);
    const checkbox = first.$el.querySelector("tbody").querySelector("input[type=checkbox]");
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event("change", { bubbles: true }));
    await settle();
    assert.equal(first.isSelectedRow(1), true);
    assert.equal(parent.isSelectedRow(1), false, "Matching IDs in nested tables must not share selection");
    assert.equal(second.isSelectedRow(1), false);
    assert.equal(childEvents.length, 1);
    assert.equal(childEvents[0][2], first.tableData[0]);
    assert.equal(parentEvents.length, 0, "A child component event must not be re-emitted by the parent table");
    parent.onCheckboxToggled(true, "selection", parent.tableData[0]);
    assert.equal(parentEvents.length, 1);
    assert.notEqual(parent.selectedTo, first.selectedTo);
    parent.clearSelectedValues();
    assert.equal(first.isSelectedRow(1), true);
    first.changePage(4);
    await settle();
    assert.equal(first.currentPage, 4);
    assert.equal(second.currentPage, 3);
    assert.equal(parent.currentPage, 2);
    assert.equal(first.tableData[0].name, "Child 1 page 4");
    first.orderBy(first.tableFields[1], {});
    await settle();
    assert.equal(first.currentPage, 1);
    assert.equal(first.order[0].direction, "asc");
    assert.equal(parent.order.length, 0);
    assert.equal(second.order.length, 0);
    assert.equal(requests.filter(item => item.url === "/parents").length, 1);
    parent.hideDetailRow(1);
    await settle();
    const beforeReopen = children().length;
    parent.showDetailRow(1);
    await settle();
    const reopened = details.get(1).$refs.child;
    assert.notEqual(reopened, first);
    assert.equal(children().length, beforeReopen + (loadOnStart ? 1 : 0));
    if (!loadOnStart) {
      assert.equal(reopened.tableData, null);
      await reopened.reload();
      await settle();
    }
    assert.equal(reopened.tableData[0].name, "Child 1 page 3");
    assert.equal(reopened.isSelectedRow(1), false);
    assert.equal(second.tableData[0].name, "Child 2 page 3");
    assert.deepEqual(warnings, []);
    assert.deepEqual(errors, []);
    return { runtime: Vue.version, loadOnStart, requests: requests.length, isolated: true };
  } finally {
    if (legacy) {
      app.$destroy();
      host?.$el.remove();
      Vue.config.warnHandler = previousWarn;
      Vue.config.errorHandler = previousError;
    } else app.unmount();
    target.remove();
  }
};
