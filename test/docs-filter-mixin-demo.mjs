import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { ref, computed, nextTick, watch } from "vue";
import { transformSync } from "esbuild";
import { JSDOM } from "jsdom";

const root = new URL("../", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");
const plain = value => JSON.parse(JSON.stringify(value));
const script = source => source.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1];
const example = (runtime, file) => read(`scripts/stackblitz/examples/${runtime}/filtering/${file}`);
const typedOptions = [{ value: 0, label: "Zero" }, { value: "0", label: "Zero text" }, { value: false, label: "No" }];

function evaluate (code, loader, context) {
  const module = { exports: {} };
  vm.runInNewContext(transformSync(code, { format: "cjs", loader }).code, { module, exports: module.exports, ...context });
  return module.exports;
}

const bindings = evaluate(read("src/components/vuetableFilterBindings.ts"), "ts", {});
const mixin = evaluate(script(read("src/components/VuetableFilterMixin.vue")), "ts", {
  require: name => ({ "vue-demi": { defineComponent: options => options }, "./vuetableFilterBindings": bindings })[name]
}).default;

function filterController (value = [], overrides = {}) {
  const controller = { accept: true, proposals: [], pending: null };
  controller.scope = {
    field: { name: "status", title: "Status" }, options: typedOptions, value,
    disabled: false, disabledReason: null, labels: { unavailable: "Filter unavailable" },
    setValue (next) {
      controller.proposals.push(plain(next));
      controller.pending = next;
      return true;
    },
    clear: () => true,
    ...overrides
  };
  controller.flush = async () => {
    if (controller.accept && controller.pending) controller.scope.value = controller.pending;
    controller.pending = null;
  };
  return controller;
}

function instantiate (component, props, flush) {
  const instance = { ...props, vuetableFilterMixinContext: null, $nextTick: flush };
  for (const options of [...component.mixins, component]) {
    for (const [name, get] of Object.entries(options.computed || {})) Object.defineProperty(instance, name, { get });
    for (const [name, method] of Object.entries(options.methods || {})) instance[name] = method.bind(instance);
  }
  return instance;
}

function loadApp (runtime) {
  let code = script(example(runtime, "App.vue")).replace(/^import .*;\n/gm, "");
  if (runtime === "vue3") code += "\nexport { implementation, implementationDescription, filteringFor, mode, sort, filters, requests, pagination };";
  const loaded = evaluate(code, "js", { Vuetable: {}, FilterChoices: {}, ref, computed, nextTick, watch, setTimeout });
  const snapshot = get => plain(Object.fromEntries(["mode", "sort", "filters", "requests", "pagination"].map(name => [name, get(name)])));
  if (runtime === "vue3") {
    return {
      filteringFor: loaded.filteringFor,
      implementation: () => loaded.implementation.value,
      select: value => { loaded.implementation.value = value; },
      description: () => loaded.implementationDescription.value,
      state: () => snapshot(name => loaded[name].value)
    };
  }
  const options = loaded.default;
  const state = options.data();
  return {
    filteringFor: options.methods.filteringFor,
    implementation: () => state.implementation,
    select: value => { state.implementation = value; },
    description: () => options.computed.implementationDescription.call(state),
    state: () => snapshot(name => state[name])
  };
}

async function browserFixture (version) {
  const legacy = version.startsWith("2.");
  const dom = new JSDOM(read("demo/showcase.html"));
  const calls = [];
  const table = {
    columnFilters: { status: ["new"] }, tableData: [{ id: 3 }], currentPage: 2,
    tablePagination: { current_page: 2, last_page: 2, total: 4 }, order: [{ field: "amount", direction: "desc" }]
  };
  for (const name of ["refresh", "changePage", "clearSortOrder", "clearColumnFilters"]) table[name] = () => calls.push(name);
  let tableNode;
  const element = (type, options, children) => {
    const node = { type, options, children };
    if (type === "table-stub") {
      tableNode = node;
      if (!legacy) options.ref(table);
    }
    return node;
  };
  const mount = component => {
    component.render(element);
    component.mounted.call({ $refs: { table } });
  };
  const Vue = legacy
    ? class {
      constructor (options) { this.options = options; }
      $mount () { this.options.render(mount); }
    }
    : { h: element, createApp: component => ({ config: {}, mount: () => mount(component) }) };
  Vue.version = version;
  const composition = {
    install () {}, reactive: value => value, defineComponent: value => value, watch () {},
    nextTick: callback => Promise.resolve().then(callback)
  };
  const module = { exports: {} };
  vm.runInNewContext(read("test/consumers/filters-browser.cjs"), {
    require: name => ({ vue: Vue, "vue-demi": composition, "vuetable-next": { default: "table-stub", VuetableFilterMixin: mixin } })[name],
    document: dom.window.document, module, setTimeout
  });
  await Promise.resolve();
  return {
    legacy, calls, table, element, state: module.exports.state,
    control: id => dom.window.document.getElementById(`filters-${id}`),
    renderFilter: scope => (legacy ? tableNode.options.scopedSlots : tableNode.children).filter(scope),
    close: () => dom.window.close()
  };
}

const componentProps = (fixture, node) => fixture.legacy ? node.options.props : node.options;
const changeHandler = (fixture, input) => fixture.legacy ? input.options.on.change : input.options.onChange;

function drawControl (fixture, controller) {
  const node = fixture.renderFilter(controller.scope);
  if (typeof node.type === "string") return node;
  return node.type.render.call(instantiate(node.type, componentProps(fixture, node), controller.flush), fixture.element);
}

function sfcControl (runtime, controller) {
  const component = evaluate(script(example(runtime, "FilterChoices.vue")), "js", {
    require: name => ({ "vuetable-next": { VuetableFilterMixin: mixin } })[name]
  }).default;
  assert.ok(component.mixins.includes(mixin), `${runtime}: FilterChoices uses the public mixin`);
  const instance = instantiate(component, {
    fieldName: "status", filtering: loadApp(runtime).filteringFor(controller.scope), label: "Status", unavailableLabel: ""
  }, controller.flush);
  return { toggle: (value, input) => instance.toggleChoice(value, { target: input }), close () {} };
}

async function embedControl (version, controller) {
  const fixture = await browserFixture(version);
  return {
    toggle (value, input) {
      const index = typedOptions.findIndex(option => option.value === value);
      const node = drawControl(fixture, controller).children[1].children[index].children[0];
      return changeHandler(fixture, node)({ target: input });
    },
    close: fixture.close
  };
}

for (const [name, create] of [
  ["vue2 example", controller => sfcControl("vue2", controller)],
  ["vue3 example", controller => sfcControl("vue3", controller)],
  ["Vue 2 embed", controller => embedControl("2.7.16", controller)],
  ["Vue 3 embed", controller => embedControl("3.5.0", controller)]
]) {
  test(`${name}: the mixin control keeps typed values and follows accepted state`, async () => {
    const controller = filterController();
    const control = await create(controller);
    try {
      const number = { checked: true };
      await control.toggle(0, number);
      assert.equal(number.checked, true, "the checkbox is read after the accepted value is applied");
      await control.toggle("0", { checked: true });
      const removed = { checked: false };
      await control.toggle(0, removed);
      assert.equal(removed.checked, false);
      assert.deepEqual(controller.proposals, [[0], [0, "0"], ["0"]]);
    } finally { control.close(); }
  });

  test(`${name}: the mixin control reverts checkboxes after rejected proposals`, async () => {
    const controller = filterController(["0"]);
    controller.accept = false;
    const control = await create(controller);
    try {
      const added = { checked: true };
      await control.toggle(false, added);
      assert.equal(added.checked, false, "a rejected selection is unchecked again");
      const removed = { checked: false };
      await control.toggle("0", removed);
      assert.equal(removed.checked, true, "a rejected removal is checked again");
      assert.deepEqual(controller.proposals, [["0", false], []]);
      assert.deepEqual(plain(controller.scope.value), ["0"]);

      controller.scope.disabled = true;
      const blocked = { checked: true };
      await control.toggle(false, blocked);
      assert.equal(blocked.checked, false);
      assert.equal(controller.proposals.length, 2, "a disabled filter proposes nothing");
    } finally { control.close(); }
  });
}

for (const version of ["2.6.14", "2.7.16", "3.5.0"]) {
  test(`Vue ${version} embed: the default mixin component renders the same chips as the slot`, async () => {
    const fixture = await browserFixture(version);
    try {
      assert.equal(fixture.state.implementation, "mixin");
      for (const overrides of [{}, { disabled: true }, { disabled: true, disabledReason: "Prepared page" }]) {
        const controller = filterController(["0"], overrides);
        fixture.state.implementation = "mixin";
        const node = fixture.renderFilter(controller.scope);
        assert.ok(node.type.mixins.includes(mixin), "the component mixes in the library export");
        const props = componentProps(fixture, node);
        assert.equal(props.fieldName, "status");
        assert.equal(props.filtering.getFilter("status"), controller.scope);
        assert.equal(props.filtering.getFilter("region"), undefined);

        const drawn = drawControl(fixture, controller);
        const input = drawn.children[1].children[1].children[0];
        assert.equal(typeof changeHandler(fixture, input), "function");
        assert.equal(fixture.legacy ? input.options.domProps.checked : input.options.checked, true);
        fixture.state.implementation = "slot";
        assert.equal(fixture.renderFilter(controller.scope).type, "fieldset");
        assert.deepEqual(plain(drawn), plain(drawControl(fixture, controller)));
      }
    } finally { fixture.close(); }
  });
}

test("the embed selector is labeled, defaults to the mixin and switches only the control", async () => {
  const fixture = await browserFixture("3.5.0");
  try {
    const selector = fixture.control("implementation");
    assert.match(selector.closest("label").textContent, /Control implementation/);
    assert.deepEqual([...selector.options].map(option => option.value), ["mixin", "slot"]);
    assert.equal(selector.value, "mixin");

    Object.assign(fixture.state, { mode: "api", controlled: true, accept: false, filters: { status: ["new"] }, hidden: true });
    const state = plain(fixture.state);
    const table = plain(fixture.table);
    for (const [implementation, description] of [["slot", /Active: filter slot/], ["mixin", /Active: VuetableFilterMixin/]]) {
      await selector.onchange({ target: { value: implementation } });
      assert.deepEqual(plain(fixture.state), { ...state, implementation });
      assert.deepEqual(plain(fixture.table), table);
      assert.equal(selector.value, implementation);
      assert.match(fixture.control("implementation-status").textContent, description);
      assert.equal(JSON.parse(fixture.control("result").textContent).implementation, implementation);
    }
    assert.deepEqual(fixture.calls, [], "switching never refreshes, pages, sorts or clears the table");
  } finally { fixture.close(); }
});

for (const runtime of ["vue2", "vue3"]) {
  test(`${runtime} example: the selector defaults to the mixin and leaves table state alone`, () => {
    const source = example(runtime, "App.vue");
    const selector = source.match(/<select v-model="implementation"[^>]*>/)?.[0];
    assert.ok(selector, "the toolbar has an implementation selector");
    assert.doesNotMatch(selector, /@change/, "switching has no table side effects");
    assert.deepEqual([...source.matchAll(/<option value="(mixin|slot)">\s*([^<]*?)\s*<\/option>/g)].map(match => [match[1], match[2]]), [["mixin", "VuetableFilterMixin"], ["slot", "Filter slot"]]);
    assert.match(source, /<FilterChoices v-if="implementation === 'mixin'" :field-name="scope\.field\.name" :filtering="filteringFor\(scope\)"/);

    const app = loadApp(runtime);
    const before = app.state();
    assert.equal(app.implementation(), "mixin");
    assert.match(app.description(), /Active: VuetableFilterMixin/);
    app.select("slot");
    assert.match(app.description(), /Active: filter slot/);
    assert.deepEqual(app.state(), before);
  });

  test(`${runtime} example: the slot and FilterChoices.vue share the same chip markup`, () => {
    const fieldset = source => source.match(/<fieldset[\s\S]*?<\/fieldset>/)[0].replace(/\s+/g, " ");
    const renamed = [
      [" v-else", ""],
      ["scope.field.title || scope.field.name", "label"],
      ["scope.field.name", "fieldName"],
      ["scope.disabledReason || scope.labels.unavailable", "filterDisabledReason || unavailableLabel"],
      ["scope.disabled", "filterDisabled"],
      ["scope.options", "filterOptions"],
      ["scope.value", "filterValue"],
      ["toggleFilter(scope, ", "toggleChoice("]
    ].reduce((markup, [from, to]) => markup.replaceAll(from, to), fieldset(example(runtime, "App.vue")));
    assert.equal(fieldset(example(runtime, "FilterChoices.vue")), renamed);
  });
}

test("StackBlitz projects include the mixin component for all three runtimes", () => {
  const source = read("scripts/export-stackblitz.mjs").match(/function projectFiles \([\s\S]*?\n\}/)[0];
  const projectFiles = vm.runInNewContext(`(${source})`, {
    assert, join, readdirSync, readFileSync, URLSearchParams, root: fileURLToPath(root),
    redirectPage: () => "", selectExample: () => ({ url: "https://example.test/" })
  });
  for (const runtime of ["vue-2.6", "vue-2.7", "vue-3"]) {
    const files = projectFiles(runtime, "filtering", { title: "Column filters" });
    assert.match(files["App.vue"], /import FilterChoices from "\.\/FilterChoices\.vue"/, runtime);
    assert.match(files["FilterChoices.vue"], /import \{ VuetableFilterMixin \} from "vuetable-next"/, runtime);
    assert.match(files["FilterChoices.vue"], /mixins: \[VuetableFilterMixin\]/, runtime);
  }
});

test("mixin guides link to the live demo and example pages show the real component script", () => {
  for (const guide of ["docs/mixins-and-composables.md", "website/translations/ru/docs/mixins-and-composables.md"]) {
    const section = read(guide).split(/^## /m).find(part => part.startsWith("5. "));
    for (const text of ["](../website/pages/examples/filtering.md)", "**Control implementation**", "**VuetableFilterMixin**", "**StackBlitz**", "`FilterChoices.vue`"]) {
      assert.ok(section.includes(text), `${guide}: ${text}`);
    }
  }
  for (const page of ["website/pages/examples/filtering.md", "website/pages/ru/examples/filtering.md"]) {
    const source = read(page);
    for (const text of ["<ExamplePlayground example=\"filtering\" />", "**Control implementation**", "`FilterChoices.vue`"]) {
      assert.ok(source.includes(text), `${page}: ${text}`);
    }
    for (const runtime of ["vue2", "vue3"]) {
      assert.ok(source.includes(script(example(runtime, "FilterChoices.vue")).trim()), `${page}: sample matches the ${runtime} source`);
    }
  }
});
