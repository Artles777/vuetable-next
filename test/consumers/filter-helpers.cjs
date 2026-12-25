const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { realpathSync, unlinkSync, writeFileSync } = require("node:fs");
const { join, sep } = require("node:path");
const { pathToFileURL } = require("node:url");

const [root, directory] = process.argv.slice(2);
assert.ok(root && directory, "Pass the repository root and a packed consumer directory");
const tooling = createRequire(join(root, "package.json"));
const consumer = createRequire(join(directory, "package.json"));
const { JSDOM } = tooling("jsdom");
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/", pretendToBeVisual: true });
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}
for (const name of ["requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name].bind(dom.window) });
}

const captured = [];
const failures = [];
const originalConsole = { error: console.error, warn: console.warn };
for (const level of ["error", "warn"]) {
  console[level] = (...values) => {
    captured.push(values.map(value => value instanceof Error ? value.stack : typeof value === "string" ? value : `[${typeof value}]`).join(" "));
  };
}

const Vue = consumer("vue");
const legacy = Vue.version.startsWith("2.");
const runtime = legacy ? "vue2" : "vue3";
const observable = legacy ? Vue.observable : Vue.reactive;
if (legacy) {
  Vue.config.productionTip = false;
  Vue.config.errorHandler = error => { failures.push(error); };
}

const kinds = ["mixin", "composable"];
const bindingNames = ["filterAvailable", "filterActive", "filterValue", "filterOptions", "filterDisabled", "filterDisabledReason"];
const statusOptions = [
  { value: 0, label: "Zero" },
  { value: false, label: "False" },
  { value: "", label: "Empty" },
  { value: 1, label: "Numeric one" },
  { value: "1", label: "String one" }
];
const regionOptions = [{ value: "eu", label: "Europe" }, { value: "us", label: "America" }];
const innerOptions = [{ value: 1, label: "Inner numeric" }, { value: "1", label: "Inner string" }];
const outerRows = Object.freeze(statusOptions.map((option, index) => ({
  id: index + 1, label: `outer-${index + 1}`, status: option.value, region: index % 2 ? "us" : "eu"
})));
const innerRows = Object.freeze(innerOptions.map((option, index) => ({
  id: index + 1, label: `inner-${index + 1}`, status: option.value
})));

const copy = value => JSON.parse(JSON.stringify(value));
const settle = async () => {
  await Vue.nextTick();
  await new Promise(resolve => setTimeout(resolve, 10));
  await Vue.nextTick();
};
const createFields = (status, region) => [
  { name: "label", title: "Label" },
  { name: "status", title: "Status", filter: { options: copy(status) } },
  ...(region ? [{ name: "region", title: "Region", filter: { options: copy(region) } }] : [])
];
const available = (options, value = [], extra = {}) => ({
  available: true, active: value.length > 0, value, options, disabled: false, reason: null, ...extra
});
const unavailable = { available: false, active: false, value: [], options: [], disabled: true, reason: null };
const bindings = source => ({
  available: source.filterAvailable,
  active: source.filterActive,
  value: copy(source.filterValue),
  options: copy(source.filterOptions).map(({ value, label }) => ({ value, label })),
  disabled: source.filterDisabled,
  reason: source.filterDisabledReason
});

const nativeListeners = listeners => Object.fromEntries(Object.entries(listeners).map(([name, handler]) => [`on${name[0].toUpperCase()}${name.slice(1)}`, handler]));
function elementNode (createElement, tag, attributes, listeners, children) {
  return legacy
    ? createElement(tag, { attrs: attributes, on: listeners }, children)
    : Vue.h(tag, { ...attributes, ...nativeListeners(listeners) }, children);
}
function componentNode (createElement, type, { ref, props, listeners = {}, slots }) {
  return legacy
    ? createElement(type, { ref, props, on: listeners, scopedSlots: slots })
    : Vue.h(type, { ...props, ...(ref ? { ref } : {}), ...nativeListeners(listeners) }, slots);
}

function mount (component) {
  const target = document.createElement("div");
  document.body.appendChild(target);
  if (legacy) {
    const instance = new Vue(component).$mount(target);
    return { instance, unmount () { instance.$destroy(); instance.$el.remove(); } };
  }
  const app = Vue.createApp(component);
  app.config.errorHandler = error => { failures.push(error); };
  const instance = app.mount(target);
  return { instance, unmount () { app.unmount(); target.remove(); } };
}

function assertClean (message) {
  assert.deepEqual(failures.map(error => error?.stack || String(error)), [], `${message}: no runtime errors`);
  assert.deepEqual(captured, [], `${message}: no console warnings or errors`);
  assert.equal(document.body.children.length, 0, `${message}: applications unmount completely`);
}

function createPair (library) {
  const views = new Map();
  const refs = new Map();
  const results = [];
  const renderControl = kind => function (createElement) {
    const options = this.filterOptions.map(option => elementNode(createElement, "button", {
      type: "button", disabled: this.filterDisabled, "data-option": JSON.stringify(option.value)
    }, { click: () => { results.push(this.setFilterValue([option.value])); } }, option.label));
    const reset = elementNode(createElement, "button", {
      type: "button", disabled: !this.filterAvailable, "data-clear": "clear"
    }, { click: () => { results.push(this.clearFilter()); } }, "Clear");
    return elementNode(createElement, "div", {
      "data-helper": kind, "data-label": this.label, "data-own": this.ownBinding,
      "data-bindings": JSON.stringify(bindings(this))
    }, {}, [...options, reset]);
  };
  const MixinControl = {
    name: "FilterMixinControl",
    mixins: [library.VuetableFilterMixin],
    props: { label: { type: String, required: true } },
    setup () { return { ownBinding: "mixin-own" }; },
    mounted () { views.set(`${this.label}:mixin`, this); },
    render: renderControl("mixin")
  };
  const ComposableControl = {
    name: "FilterComposableControl",
    props: {
      label: { type: String, required: true },
      fieldName: { type: String, required: true },
      filtering: { type: Object, default: null }
    },
    setup (props) {
      const filter = library.useVuetableFilter(props);
      refs.set(props.label, filter);
      return { ...filter, ownBinding: "composable-own" };
    },
    mounted () { views.set(`${this.label}:composable`, this); },
    render: renderControl("composable")
  };
  return {
    results,
    view: (label, kind) => views.get(`${label}:${kind}`),
    refs: label => refs.get(label),
    render: (createElement, props) => [MixinControl, ComposableControl].map(type => componentNode(createElement, type, { props }))
  };
}

function findControl (label, kind) {
  const matches = document.querySelectorAll(`[data-helper='${kind}'][data-label='${label}']`);
  assert.equal(matches.length, 1, `exactly one ${label} ${kind} control is mounted`);
  return matches[0];
}

function assertPair (pair, label, expected, message) {
  for (const kind of kinds) {
    const description = `${message} (${label} ${kind})`;
    const rendered = findControl(label, kind);
    assert.deepEqual(bindings(pair.view(label, kind)), expected, description);
    assert.deepEqual(JSON.parse(rendered.getAttribute("data-bindings")), expected, `${description}: rendered`);
    assert.equal(rendered.getAttribute("data-own"), `${kind}-own`, `${description}: consumer setup bindings survive`);
  }
  const refs = pair.refs(label);
  if (Vue.isRef) for (const name of bindingNames) assert.ok(Vue.isRef(refs[name]), `${name} is a ref`);
  assert.deepEqual(bindings(Object.fromEntries(bindingNames.map(name => [name, refs[name].value]))), expected, `${message} (${label} refs)`);
}

function assertRefused (pair, label, message) {
  for (const kind of kinds) {
    assert.equal(pair.view(label, kind).setFilterValue(["eu"]), false, `${message}: ${kind} setter refuses`);
    assert.equal(pair.view(label, kind).clearFilter(), false, `${message}: ${kind} reset refuses`);
  }
}

async function clickControl (pair, label, kind, selector, message) {
  const button = [...findControl(label, kind).querySelectorAll("button")].find(selector);
  assert.ok(button, `${message}: button is rendered`);
  button.click();
  assert.deepEqual(pair.results.splice(0), [true], `${message}: click signals one proposal`);
  await settle();
}
const clickOption = (pair, label, kind, value) => clickControl(pair, label, kind,
  button => button.getAttribute("data-option") === JSON.stringify(value), `${kind} option ${JSON.stringify(value)}`);
const clickClear = (pair, label, kind) => clickControl(pair, label, kind,
  button => button.hasAttribute("data-clear"), `${kind} clear`);

function renderedRows (prefix) {
  return [...document.querySelectorAll("td")]
    .map(cell => cell.textContent.trim())
    .filter(text => text.startsWith(`${prefix}-`))
    .map(text => Number(text.slice(prefix.length + 1)));
}

// getFilter returns a fresh snapshot each time, like the table; receivers are recorded instead of assumed.
function createSynthetic (state, fieldName) {
  const calls = [];
  const lostReceivers = [];
  const response = { value: true };
  const filtering = {
    state: {}, activeFilters: [], error: null,
    getFilter (name) {
      if (this !== filtering) lostReceivers.push("getFilter");
      if (name !== fieldName) return undefined;
      const scope = {
        field: { name },
        value: state.value,
        options: state.options,
        disabled: state.disabled,
        disabledReason: state.disabled ? "Paused" : null,
        labels: { unavailable: "Unavailable" },
        setValue (values) {
          if (this !== scope) lostReceivers.push("setValue");
          calls.push(["set", copy(values)]);
          return response.value;
        },
        clear () {
          if (this !== scope) lostReceivers.push("clear");
          calls.push(["clear"]);
          return response.value;
        }
      };
      return Object.freeze(scope);
    },
    setColumnFilter (name, values) {
      const scope = filtering.getFilter(name);
      return scope ? scope.setValue(values) : false;
    },
    clearColumnFilters (name) {
      const scope = filtering.getFilter(name);
      return scope ? scope.clear() : false;
    }
  };
  return { filtering: Object.freeze(filtering), calls, lostReceivers, response };
}

// Frozen settings keep synthetic contexts raw on both reactivity systems.
function mountPair (pair, settings, provided) {
  return mount({
    ...(provided ? { provide: () => ({ vuetable: provided }) } : {}),
    data: () => ({ settings: Object.freeze(settings) }),
    render (createElement) {
      return elementNode(createElement, "div", {}, {}, pair.render(createElement, { label: "standalone", ...this.settings }));
    }
  });
}

async function verifyStandalone (library) {
  for (const provided of [null, {}]) {
    const pair = createPair(library);
    const host = mountPair(pair, { fieldName: "status" }, provided);
    const message = provided ? "provider without filtering" : "no provider";
    await settle();
    assertPair(pair, "standalone", unavailable, message);
    assertRefused(pair, "standalone", message);
    host.instance.settings = Object.freeze({ fieldName: "status", filtering: null });
    await settle();
    assertPair(pair, "standalone", unavailable, `${message}, null filtering`);
    host.unmount();
    assertClean(message);
  }
}

async function verifySynthetic (library) {
  const pair = createPair(library);
  const typedValues = statusOptions.map(option => option.value);
  const state = observable({ value: copy(typedValues), options: copy(statusOptions), disabled: false });
  const explicit = createSynthetic(state, "status");
  const injected = createSynthetic(observable({ value: ["injected"], options: [{ value: "injected", label: "Injected" }], disabled: false }), "status");
  const injectedState = available([{ value: "injected", label: "Injected" }], ["injected"]);
  const host = mountPair(pair, { fieldName: "status", filtering: explicit.filtering }, { filtering: injected.filtering });
  await settle();
  const initial = available(statusOptions, typedValues);
  assertPair(pair, "standalone", initial, "typed scalar values stay distinct");
  for (const kind of kinds) {
    const view = pair.view("standalone", kind);
    explicit.calls.length = 0;
    assert.equal(view.setFilterValue(["1", 1]), true, `${kind} setter reports a proposal`);
    assertPair(pair, "standalone", initial, `${kind} setter keeps no optimistic state`);
    assert.equal(view.clearFilter(), true, `${kind} reset reports a proposal`);
    await settle();
    assertPair(pair, "standalone", initial, `${kind} proposals wait for the owner`);
    assert.deepEqual(explicit.calls, [["set", ["1", 1]], ["clear"]], `${kind} delegates once per call`);
    explicit.response.value = false;
    assert.equal(view.setFilterValue([0]), false, `${kind} setter returns the scope result`);
    assert.equal(view.clearFilter(), false, `${kind} reset returns the scope result`);
    explicit.response.value = true;
  }
  explicit.calls.length = 0;
  state.disabled = true;
  for (const kind of kinds) {
    assert.equal(pair.view("standalone", kind).setFilterValue([0]), false, `${kind} reads the latest disabled state before rendering`);
    assert.equal(pair.view("standalone", kind).clearFilter(), true, `${kind} may clear a disabled scope`);
  }
  assert.deepEqual(explicit.calls, [["clear"], ["clear"]], "disabled setters never reach the scope");
  await settle();
  assertPair(pair, "standalone", available(statusOptions, typedValues, { disabled: true, reason: "Paused" }), "disabled scope");
  state.value = [];
  state.options = [{ value: false, label: "Only false" }];
  state.disabled = false;
  await settle();
  assertPair(pair, "standalone", available([{ value: false, label: "Only false" }]), "reactive state and options");
  assert.deepEqual(injected.calls, [], "an explicit context keeps the provider untouched");
  for (const fallback of [null, undefined]) {
    host.instance.settings = Object.freeze({ fieldName: "status", filtering: explicit.filtering });
    await settle();
    assertPair(pair, "standalone", available([{ value: false, label: "Only false" }]), "explicit context wins");
    host.instance.settings = Object.freeze({ fieldName: "status", filtering: fallback });
    await settle();
    assertPair(pair, "standalone", injectedState, `${fallback} falls back to the provider`);
    injected.calls.length = 0;
    explicit.calls.length = 0;
    for (const kind of kinds) assert.equal(pair.view("standalone", kind).setFilterValue([false]), true);
    assert.deepEqual(injected.calls, [["set", [false]], ["set", [false]]], "methods use the latest context");
    assert.deepEqual(explicit.calls, [], "methods leave the previous context");
  }
  host.instance.settings = Object.freeze({ fieldName: "missing", filtering: explicit.filtering });
  await settle();
  assertPair(pair, "standalone", unavailable, "unknown field");
  assertRefused(pair, "standalone", "unknown field");
  assert.deepEqual([...explicit.lostReceivers, ...injected.lostReceivers], [], "callbacks retain their receivers");
  host.unmount();
  assertClean("synthetic contexts");
}

async function verifyTable (library) {
  const pair = createPair(library);
  const proposals = [];
  const parent = { accept: true };
  const host = mount({
    data: () => ({
      rows: outerRows, fields: createFields(statusOptions, regionOptions), filters: {}, fieldName: "status", override: null
    }),
    methods: {
      propose (next) {
        proposals.push(copy(next));
        if (parent.accept) this.filters = next;
      }
    },
    render (createElement) {
      return componentNode(createElement, library.default, {
        ref: "table",
        props: { fields: this.fields, data: this.rows, apiMode: false, columnFilters: this.filters, paginationPath: "pagination" },
        listeners: { "update:columnFilters": this.propose, "vuetable:filter-error": () => {} },
        slots: {
          "filter-status": scope => elementNode(createElement, "div", {
            "data-slot-disabled": String(scope.disabled), "data-slot-reason": JSON.stringify(scope.disabledReason)
          }, {}, pair.render(createElement, { label: "table", fieldName: this.fieldName, filtering: this.override }))
        }
      });
    }
  });
  const { instance } = host;
  const assertRows = (ids, message) => {
    assert.deepEqual(Array.from(instance.$refs.table.tableData, row => row.id), ids, message);
    assert.deepEqual(renderedRows("outer"), ids, `${message}: rendered`);
  };
  await settle();
  assertPair(pair, "table", available(statusOptions), "injected table filter");
  assertRows([1, 2, 3, 4, 5], "unfiltered rows");
  assert.equal(proposals.length, 0, "mounting helpers proposes nothing");

  parent.accept = false;
  for (const [kind, value] of [["mixin", 1], ["composable", "1"]]) {
    const count = proposals.length;
    assert.equal(pair.view("table", kind).setFilterValue([value]), true, `${kind} proposal is reported even if the parent rejects it`);
    await settle();
    assert.deepEqual(proposals.slice(count), [{ status: [value] }], `${kind} proposes once`);
    assertPair(pair, "table", available(statusOptions), `${kind} rejected proposal`);
    assertRows([1, 2, 3, 4, 5], `${kind} rejected proposal keeps rows`);
  }

  parent.accept = true;
  for (const kind of kinds) {
    for (const [index, { value }] of statusOptions.entries()) {
      const count = proposals.length;
      await clickOption(pair, "table", kind, value);
      assert.deepEqual(proposals.slice(count), [{ status: [value] }], `${kind} click proposes the exact scalar`);
      assertPair(pair, "table", available(statusOptions, [value]), `${kind} accepted ${JSON.stringify(value)}`);
      assertRows([index + 1], `${kind} accepted ${JSON.stringify(value)}`);
    }
    assert.equal(pair.view("table", kind).setFilterValue([1, false]), true);
    await settle();
    assertPair(pair, "table", available(statusOptions, [1, false]), `${kind} multiple values`);
    assertRows([2, 4], `${kind} multiple values`);
    parent.accept = false;
    assert.equal(pair.view("table", kind).clearFilter(), true, `${kind} rejected reset is still a proposal`);
    await settle();
    assertPair(pair, "table", available(statusOptions, [1, false]), `${kind} rejected reset`);
    assertRows([2, 4], `${kind} rejected reset`);
    parent.accept = true;
    await clickClear(pair, "table", kind);
    assertPair(pair, "table", available(statusOptions), `${kind} accepted reset`);
    assertRows([1, 2, 3, 4, 5], `${kind} accepted reset`);
  }

  let settledProposals = proposals.length;
  const changedOptions = [{ value: 0, label: "Renamed zero" }, ...statusOptions.slice(1), { value: "archived", label: "Archived" }];
  instance.fields = createFields(changedOptions, regionOptions);
  await settle();
  assertPair(pair, "table", available(changedOptions), "replaced field options");
  instance.fieldName = "region";
  await settle();
  assertPair(pair, "table", available(regionOptions), "switched field");
  assert.equal(proposals.length, settledProposals, "options and field changes propose nothing");
  await clickOption(pair, "table", "composable", "eu");
  assertPair(pair, "table", available(regionOptions, ["eu"]), "switched field selection");
  assertRows([1, 3, 5], "switched field selection");
  instance.fieldName = "status";
  instance.filters = { status: [0, false], region: ["eu"] };
  await settle();
  assertPair(pair, "table", available(changedOptions, [0, false]), "external parent state");
  assertRows([1], "external parent state");
  instance.fieldName = "region";
  await settle();
  assertPair(pair, "table", available(regionOptions, ["eu"]), "switching back resolves the latest state");
  await clickClear(pair, "table", "mixin");
  assert.deepEqual(proposals[proposals.length - 1], { status: [0, false] }, "a helper reset affects only its field");
  assertRows([1, 2], "field reset");

  settledProposals = proposals.length;
  instance.fields = createFields(changedOptions, null);
  await settle();
  assertPair(pair, "table", unavailable, "removed field");
  assertRefused(pair, "table", "removed field");
  await settle();
  assertRows([1, 2], "removed field");
  instance.fields = createFields(changedOptions, regionOptions);
  await settle();
  assertPair(pair, "table", available(regionOptions), "restored field");
  assert.equal(proposals.length, settledProposals, "removing an inactive field proposes nothing");

  const remoteOptions = [{ value: "remote", label: "Remote" }];
  const external = createSynthetic(observable({ value: ["remote"], options: copy(remoteOptions), disabled: false }), "region");
  for (const fallback of [null, undefined]) {
    external.calls.length = 0;
    instance.override = external.filtering;
    await settle();
    assertPair(pair, "table", available(remoteOptions, ["remote"]), "explicit filtering wins over the table");
    for (const kind of kinds) assert.equal(pair.view("table", kind).setFilterValue(["other"]), true);
    await settle();
    assert.deepEqual(external.calls, [["set", ["other"]], ["set", ["other"]]], "explicit filtering receives the proposals");
    instance.override = fallback;
    await settle();
    assertPair(pair, "table", available(regionOptions), `${fallback} filtering returns to the table`);
  }
  assert.deepEqual(external.lostReceivers, [], "explicit callbacks retain their receivers");
  assert.equal(proposals.length, settledProposals, "explicit filtering bypasses the table");

  instance.fieldName = "status";
  instance.rows = {
    data: copy(outerRows.slice(0, 2)),
    pagination: { total: 5, per_page: 2, current_page: 1, first_page: 1, last_page: 3, from: 1, to: 2 }
  };
  await settle();
  const slot = document.querySelector("[data-slot-disabled]");
  assert.equal(slot.getAttribute("data-slot-disabled"), "true", "partial data without a manager disables the table filter");
  assertPair(pair, "table", available(changedOptions, [0, false], {
    disabled: true, reason: JSON.parse(slot.getAttribute("data-slot-reason"))
  }), "disabled table filter");
  for (const kind of kinds) assert.equal(pair.view("table", kind).setFilterValue([1]), false, `${kind} refuses a disabled table filter`);
  await settle();
  assert.equal(proposals.length, settledProposals, "disabled helpers propose nothing");
  host.unmount();
  assertClean("table integration");
}

async function verifyNestedTables (library) {
  const pair = createPair(library);
  const outerFields = createFields(statusOptions, regionOptions);
  const innerFields = createFields(innerOptions, null);
  const host = mount({
    data: () => ({ linked: false }),
    render (createElement) {
      const controls = (label, filtering) => elementNode(createElement, "div", {}, {},
        pair.render(createElement, { label, fieldName: "status", filtering }));
      const inner = () => componentNode(createElement, library.default, {
        ref: "inner",
        props: { fields: innerFields, data: innerRows, apiMode: false },
        slots: { "filter-status": () => controls("inner", this.linked ? this.$refs.outer.tableContext.filtering : null) }
      });
      return componentNode(createElement, library.default, {
        ref: "outer",
        props: { fields: outerFields, data: outerRows, apiMode: false },
        slots: { "filter-status": () => controls("outer", null), "filter-region": inner }
      });
    }
  });
  await settle();
  assertPair(pair, "outer", available(statusOptions), "outer provider");
  assertPair(pair, "inner", available(innerOptions), "nearest provider");
  await clickOption(pair, "inner", "mixin", "1");
  assertPair(pair, "inner", available(innerOptions, ["1"]), "inner selection");
  assertPair(pair, "outer", available(statusOptions), "inner selection stays local");
  assert.deepEqual(renderedRows("inner"), [2]);
  assert.deepEqual(renderedRows("outer"), [1, 2, 3, 4, 5]);
  await clickOption(pair, "outer", "composable", 0);
  assertPair(pair, "outer", available(statusOptions, [0]), "outer selection");
  assertPair(pair, "inner", available(innerOptions, ["1"]), "outer selection stays local");
  assert.deepEqual(renderedRows("outer"), [1]);
  host.instance.linked = true;
  await settle();
  assertPair(pair, "inner", available(statusOptions, [0]), "explicit outer filtering beats the nearest table");
  await clickOption(pair, "inner", "composable", false);
  assertPair(pair, "inner", available(statusOptions, [false]), "explicit outer selection");
  assertPair(pair, "outer", available(statusOptions, [false]), "both consumers share the outer state");
  assert.deepEqual(renderedRows("outer"), [2]);
  assert.deepEqual(renderedRows("inner"), [2], "the inner table keeps its own rows");
  host.instance.linked = false;
  await settle();
  assertPair(pair, "inner", available(innerOptions, ["1"]), "fallback returns to the nearest table");
  host.unmount();
  assertClean("nested tables");
}

async function loadEntries () {
  const packages = join(realpathSync(directory), "node_modules") + sep;
  for (const name of ["vue", "vuetable-next"]) {
    assert.ok(consumer.resolve(name).startsWith(packages), `${name} must resolve from the packed consumer`);
  }
  consumer("vue-demi").install();
  const specifiers = { root: "vuetable-next", explicit: `vuetable-next/${runtime}`, lean: `vuetable-next/${runtime}/table` };
  const entries = { cjs: {}, esm: {} };
  for (const [name, specifier] of Object.entries(specifiers)) entries.cjs[name] = consumer(specifier);
  // Bare ESM specifiers resolve relative to the importing module, so import from inside the consumer.
  const bridge = join(directory, "filter-helpers-bridge.mjs");
  writeFileSync(bridge, "export const load = specifier => import(specifier);\n");
  try {
    const { load } = await import(pathToFileURL(bridge).href);
    for (const [name, specifier] of Object.entries(specifiers)) entries.esm[name] = await load(specifier);
  } finally {
    unlinkSync(bridge);
  }
  return entries;
}

async function verify () {
  const entries = await loadEntries();
  for (const [format, modules] of Object.entries(entries)) {
    for (const name of ["root", "explicit"]) {
      assert.ok(modules[name].VuetableFilterMixin, `${format} ${name} must export VuetableFilterMixin`);
      assert.equal(typeof modules[name].useVuetableFilter, "function", `${format} ${name} must export useVuetableFilter`);
    }
    for (const helper of ["VuetableFilterMixin", "useVuetableFilter"]) {
      assert.ok(!(helper in modules.lean), `${format} lean entry must not export ${helper}`);
    }
  }
  // On Vue 2.6 both formats in one process can bind separate composition API instances, so only CJS is mounted there.
  const formats = Vue.version.startsWith("2.6.") ? ["cjs"] : ["cjs", "esm"];
  for (const format of formats) {
    for (const name of ["root", "explicit"]) {
      const library = entries[format][name];
      await verifyStandalone(library);
      await verifySynthetic(library);
      await verifyTable(library);
      await verifyNestedTables(library);
    }
  }
  assertClean("filter helpers");
  console.log(`PASS packed filter helpers, mounted ${formats.join(" + ")} on Vue ${Vue.version}`);
}

verify().catch(error => {
  originalConsole.error(error);
  if (captured.length) originalConsole.error("Captured console output:", captured);
  if (failures.length) originalConsole.error("Captured runtime errors:", failures);
  process.exitCode = 1;
}).finally(() => {
  Object.assign(console, originalConsole);
  dom.window.close();
});
