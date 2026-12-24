const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { join } = require("node:path");
const tooling = createRequire(join(process.argv[2], "package.json"));
const { JSDOM } = tooling("jsdom");
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/", pretendToBeVisual: true });
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}

async function verify () {
  const Vue = require("vue");
  const legacy = Vue.version.startsWith("2.");
  const api = require("vue-demi");
  api.install();
  const library = require("vuetable-next");
  const explicitEntry = legacy ? "vuetable-next/vue2" : "vuetable-next/vue3";
  const esm = await import("vuetable-next");
  const explicit = require(explicitEntry);
  const explicitEsm = await import(explicitEntry);
  for (const name of ["useVuetableField", "useVuetableFieldCheckbox", "useVuetablePagination", "useVuetablePaginationInfo"]) {
    for (const entry of [library, esm, explicit, explicitEsm]) assert.equal(typeof entry[name], "function", `${name} must be publicly exported`);
  }
  const failures = [];
  let field;
  let checkboxes;
  let lastCall;
  const row = { uuid: "first", label: "First" };
  const table = api.reactive({
    trackBy: "uuid",
    tableData: [row, { uuid: "second", label: "Second" }],
    selectedTo: [],
    isSelectedRow (key) { return this.selectedTo.includes(key); },
    onCheckboxToggled (checked, name, item) {
      lastCall = { receiver: this, checked, name, item };
      this.selectedTo = checked ? [item.uuid] : [];
    },
    onCheckboxToggledAll (checked) {
      lastCall = { receiver: this, checked };
      this.selectedTo = checked ? this.tableData.map(item => item.uuid) : [];
    }
  });
  const props = api.reactive({ rowData: row, rowIndex: 0, rowField: { name: "select" }, isHeader: true, title: "Select", vuetable: null });
  const Field = api.defineComponent({
    props: ["rowData", "rowIndex", "rowField", "isHeader", "title", "vuetable"],
    setup (values) {
      field = library.useVuetableField(values);
      checkboxes = library.useVuetableFieldCheckbox(values);
      return { checkbox: checkboxes.checkbox };
    },
    render (createElement) {
      const element = legacy ? createElement : Vue.h;
      return element("input", legacy
        ? { ref: "checkbox", attrs: { type: "checkbox" } }
        : { ref: "checkbox", type: "checkbox" });
    }
  });
  const Host = api.defineComponent({
    setup () { api.provide("vuetable", table); return {}; },
    render (createElement) {
      const element = legacy ? createElement : Vue.h;
      return element(Field, legacy ? { props } : { ...props });
    }
  });
  const target = document.createElement("div");
  document.body.appendChild(target);
  let app;
  if (legacy) {
    Vue.config.errorHandler = error => failures.push(error);
    app = new Vue({ render: createElement => createElement(Host) }).$mount(target);
  } else {
    app = Vue.createApp(Host);
    app.config.errorHandler = error => failures.push(error);
    app.mount(target);
  }
  await api.nextTick();
  assert.equal(field.vuetable.value, table, "Field helper must resolve provided table");
  assert.equal(field.rowData.value.uuid, "first");
  assert.equal(field.isHeader.value, true);
  const input = document.querySelector("input");
  assert.equal(input.indeterminate, false);
  const event = { target: { checked: true } };
  checkboxes.toggleCheckbox(row, event);
  await api.nextTick();
  assert.equal(lastCall.receiver, table, "Callbacks must retain their table receiver");
  assert.equal(lastCall.name, "select");
  assert.equal(lastCall.item, row);
  assert.equal(checkboxes.isSelected(row), true);
  assert.equal(checkboxes.selectedCount.value, 1);
  assert.equal(checkboxes.isAllItemsInCurrentPageSelected(), true);
  assert.equal(checkboxes.isIndeterminate.value, true);
  assert.equal(input.indeterminate, true);
  checkboxes.toggleAllCheckbox(event);
  await api.nextTick();
  assert.equal(checkboxes.selectedCount.value, 2);
  assert.equal(input.indeterminate, false);
  checkboxes.toggleAllCheckbox({ target: { checked: false } });
  await api.nextTick();
  assert.equal(checkboxes.selectedCount.value, 0);
  assert.equal(input.indeterminate, false);
  props.rowIndex = 4;
  props.title = "Updated";
  props.rowField = { name: "replacement" };
  props.vuetable = { ...table, trackBy: "label" };
  await api.nextTick();
  assert.equal(field.rowIndex.value, 4);
  assert.equal(field.title.value, "Updated");
  assert.equal(field.vuetable.value.trackBy, "label", "Explicit table prop must override provider reactively");
  props.vuetable = null;
  await api.nextTick();
  assert.equal(field.vuetable.value, table);
  checkboxes.toggleCheckbox(row, event);
  assert.equal(lastCall.name, "replacement");
  const calls = [];
  const onEachSide = api.ref(2);
  const pagination = library.useVuetablePagination({ onEachSide, emit: (...args) => calls.push(args), css: { wrapperClass: "custom" } });
  assert.equal(pagination.windowSize.value, 5);
  assert.equal(pagination.customCss.value.wrapperClass, "custom");
  pagination.setPaginationData({ current_page: 2, last_page: 8 });
  assert.equal(pagination.totalPage.value, 8);
  assert.equal(pagination.isCurrentPage(2), true);
  onEachSide.value = 3;
  assert.equal(pagination.windowSize.value, 7);
  pagination.loadPage("next");
  assert.deepEqual(calls, [["vuetable-pagination:change-page", "next"]]);
  pagination.resetData();
  assert.equal(pagination.tablePagination.value, null);
  assert.equal(library.useVuetablePagination(api.ref(1), () => 1).windowSize.value, 3);
  const info = library.useVuetablePaginationInfo({ infoTemplate: () => "{from}/{to}/{total}", noDataTemplate: "Empty" });
  assert.equal(info.paginationInfo.value, "Empty");
  info.setPaginationData({ from: 1, to: 10, total: 100 });
  assert.equal(info.paginationInfo.value, "1/10/100");
  info.resetData();
  assert.equal(info.paginationInfo.value, "Empty");
  assert.equal(library.useVuetablePaginationInfo(() => "None", api.ref("{total}")).paginationInfo.value, "None");
  if (legacy) app.$destroy();
  else app.unmount();
  async function mountLegacyConsumer (mixin, values) {
    const component = {
      mixins: [mixin],
      data () { return { resetCalled: false }; },
      methods: {
        resetData () { this.tablePagination = null; this.resetCalled = true; }
      },
      render (createElement) {
        return (legacy ? createElement : Vue.h)("span");
      }
    };
    const element = document.createElement("div");
    document.body.appendChild(element);
    let instance;
    let mounted;
    if (legacy) {
      mounted = new Vue({
        render: createElement => createElement(component, { ref: "consumer", props: values })
      }).$mount(element);
      instance = mounted.$refs.consumer;
    } else {
      mounted = Vue.createApp({ render: () => Vue.h(component, { ...values, ref: value => { instance = value; } }) });
      mounted.config.errorHandler = error => failures.push(error);
      mounted.mount(element);
    }
    await api.nextTick();
    return { instance, unmount: () => legacy ? mounted.$destroy() : mounted.unmount() };
  }
  const legacyField = await mountLegacyConsumer(library.VuetableFieldMixin, { vuetable: table, title: "Legacy", rowData: row });
  assert.equal(legacyField.instance.title, "Legacy");
  assert.equal(legacyField.instance.vuetable, table);
  legacyField.unmount();
  const legacyCheckbox = await mountLegacyConsumer(library.VuetableFieldCheckboxMixin, { vuetable: table, rowField: { name: "legacy" } });
  legacyCheckbox.instance.toggleCheckbox(row, event);
  assert.equal(lastCall.name, "legacy");
  assert.equal(legacyCheckbox.instance.isSelected(row), true);
  legacyCheckbox.unmount();
  const legacyPagination = await mountLegacyConsumer(library.VuetablePaginationMixin, { css: { wrapperClass: "legacy" } });
  legacyPagination.instance.setPaginationData({ current_page: 2, last_page: 8 });
  assert.equal(legacyPagination.instance.windowSize, 5);
  assert.equal(legacyPagination.instance.totalPage, 8);
  assert.equal(legacyPagination.instance.customCss.wrapperClass, "legacy");
  for (const [current, last] of [["1", "8"], ["8", 8], [8, "8"], ["4", "8"]]) {
    legacyPagination.instance.setPaginationData({ current_page: current, last_page: last });
    pagination.setPaginationData({ current_page: current, last_page: last });
    info.setPaginationData({ current_page: current, last_page: last, from: 1, to: 10, total: 80 });
    const expected = [Number(current) === 1, Number(current) === Number(last), true];
    const label = JSON.stringify([current, last]);
    assert.deepEqual([legacyPagination.instance.isOnFirstPage, legacyPagination.instance.isOnLastPage, legacyPagination.instance.isCurrentPage(Number(current))], expected, label);
    assert.deepEqual([pagination.isOnFirstPage.value, pagination.isOnLastPage.value, pagination.isCurrentPage(Number(current))], expected, label);
    assert.equal(info.isCurrentPage(Number(current)), true, label);
    assert.equal(legacyPagination.instance.lastPage, last, label);
  }
  legacyPagination.instance.resetData();
  assert.equal(legacyPagination.instance.isCurrentPage(1), false);
  assert.equal(legacyPagination.instance.resetCalled, true, "Options API overrides must stay intact");
  legacyPagination.unmount();
  const legacyInfo = await mountLegacyConsumer(library.VuetablePaginationInfoMixin, { infoTemplate: "{total}" });
  legacyInfo.instance.setPaginationData({ from: 1, to: 10, total: 50 });
  assert.equal(legacyInfo.instance.paginationInfo, "50");
  for (const [total, expected] of [["0", "No relevant data"], ["0.0", "No relevant data"], [0, "No relevant data"], ["50", "50"], ["", "0"], [null, "0"]]) {
    legacyInfo.instance.setPaginationData({ from: 0, to: 0, total });
    assert.equal(legacyInfo.instance.paginationInfo, expected);
    assert.equal(legacyInfo.instance.tablePagination.total, total);
  }
  legacyInfo.unmount();
  assert.deepEqual(failures, [], "Public composables must mount and update without runtime errors");
  console.log(`PASS public composables and module entries on Vue ${Vue.version}`);
}

verify().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => dom.window.close());
