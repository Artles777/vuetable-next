const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { join } = require("node:path");
const tooling = createRequire(join(process.argv[2], "package.json"));
const consumer = createRequire(join(process.argv[3], "package.json"));
const { JSDOM } = tooling("jsdom");
const dom = new JSDOM('<div id="app"></div>');
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}
const Vue = consumer("vue");
const composition = consumer("vue-demi");
composition.install();
const compile = consumer("vue/dist/vue.common.js").compile;
const library = consumer("vuetable-next/vue2");
const compiled = compile(`<Vuetable ref="table" :api-mode="false" :data="rows">
  <template #default><VuetableColumn field="status" :filter="{ options, predicate: value => value === wanted }" /></template>
</Vuetable>`);
const owner = new Vue({
  ...compiled,
  components: { Vuetable: library.default, VuetableColumn: library.VuetableColumn },
  data: () => ({ wanted: "new", options: [{ value: "new", label: "New" }, { value: "old", label: "Old" }], rows: [{ id: 1, status: "new" }, { id: 2, status: "old" }] })
}).$mount("#app");
const settle = async () => { await Vue.nextTick(); await new Promise(resolve => setTimeout(resolve, 20)); await Vue.nextTick(); };
async function verify () {
  await settle();
  const table = owner.$refs.table;
  assert.equal(table.setColumnFilter("status", ["new"]), true);
  await settle();
  assert.deepEqual(table.tableData.map(row => row.id), [1]);
  owner.wanted = "old";
  await settle();
  assert.deepEqual(table.tableData.map(row => row.id), [2]);
  owner.options = [{ value: "new", label: "Changed" }, { value: "old", label: "Old" }];
  await settle();
  assert.equal(table.tableFields[0].filter.options[0].label, "Changed");
  assert.deepEqual(table.tableData.map(row => row.id), [2]);
  owner.$destroy();
  const factoryCompiled = compile(`<Vuetable ref="table" :api-mode="false" :data="rows">
    <template #default><VuetableColumn field="status" :filter="{ options, predicate: makePredicate(wanted) }" /></template>
  </Vuetable>`);
  const factoryParent = new Vue({
    ...factoryCompiled,
    components: { Vuetable: library.default, VuetableColumn: library.VuetableColumn },
    data: () => ({ wanted: "new", options: [{ value: "new", label: "New" }], rows: [{ id: 1, status: "new" }, { id: 2, status: "old" }] }),
    methods: { makePredicate: wanted => value => value === wanted }
  }).$mount();
  await settle();
  factoryParent.$refs.table.setColumnFilter("status", ["new"]);
  await settle();
  assert.deepEqual(factoryParent.$refs.table.tableData.map(row => row.id), [1]);
  factoryParent.wanted = "old";
  await settle();
  assert.deepEqual(factoryParent.$refs.table.tableData.map(row => row.id), [2]);
  factoryParent.$forceUpdate();
  await settle();
  assert.deepEqual(factoryParent.$refs.table.tableData.map(row => row.id), [2]);
  factoryParent.$destroy();
  const legacyFailures = [];
  for (const scenario of ["unfiltered", "sequence", "component", "ambiguous"]) {
    try {
      await verifyLegacyCaption(scenario);
    } catch (error) {
      legacyFailures.push(error);
    }
  }
  assert.equal(legacyFailures.length, 0, legacyFailures.map(error => error.message).join("\n"));
  await verifyIntroducedPredicate();
  await verifyIntroducedPredicate(true);
  await verifyIntroducedPredicate(true, true);
  for (const scenario of ["sequence", "component", "ambiguous", "invalid-param", "invalid-options"]) await verifyRegeneratedPredicate(scenario);
  dom.window.close();
  console.log(`Vue ${Vue.version}: inline predicate and reactive updates passed`);
}

async function verifyLegacyCaption (scenario) {
  let caption = "Original caption";
  let declarationCalls = 0;
  const cellClass = () => "legacy-cell";
  const ignoredFilter = { options: [{ value: "new", label: "New" }], predicate: () => true };
  const extraFields = scenario === "component"
    ? [{ name: { props: ["isHeader"], render (element) { return element(this.isHeader ? "th" : "td", "Service"); } }, filter: ignoredFilter }]
    : scenario === "ambiguous" ? [{ name: "ambiguous", filter: ignoredFilter }, { name: "ambiguous" }] : [];
  const legacyOwner = new Vue({
    render (element) {
      return element(library.default, {
        ref: "table", props: { apiMode: false, data: [{ id: 1, name: "Ada" }], ...(extraFields.length ? { fields: [{ name: "name", cellClass }, ...extraFields] } : {}) },
        scopedSlots: { default: () => {
          declarationCalls++;
          const currentCaption = caption;
          return [element(library.VuetableColumn, {
            props: { field: "name", label: caption, cellClass },
            ...(extraFields.length ? { scopedSlots: { header: () => [element("span", currentCaption)] } } : {})
          }), ...(scenario === "sequence" ? [element(library.VuetableColumn, { props: { field: "__sequence", filter: ignoredFilter } })] : [])];
        } }
      });
    }
  }).$mount();
  try {
    await settle();
    const legacyTable = legacyOwner.$refs.table;
    const legacyFields = legacyTable.tableFields;
    const legacyField = legacyFields[0];
    const composedClass = legacyField.cellClass;
    assert.equal(legacyTable.tableContext.filtering.error, null);
    for (const field of legacyFields) {
      if (typeof field.name === "string") assert.equal(legacyTable.tableContext.filtering.getFilter(field.name), undefined, `${scenario}: ignored metadata does not enable filters`);
    }
    assert.equal(legacyOwner.$el.querySelector("th").textContent.trim(), caption);
    for (let revision = 1; revision <= 3; revision++) {
      const callsBefore = declarationCalls;
      caption = `Updated caption ${revision}`;
      legacyTable.$forceUpdate();
      await settle();
      assert.equal(legacyOwner.$el.querySelector("th").textContent.trim(), caption, `CORE-5 ${scenario}: child forceUpdate reevaluates nonreactive no-filter declarations`);
      assert.ok(declarationCalls > callsBefore && declarationCalls - callsBefore <= 2, "CORE-5: no-filter declaration reevaluation is bounded to one or two calls");
      assert.equal(legacyTable.tableFields, legacyFields);
      assert.equal(legacyTable.tableFields[0], legacyField);
      assert.equal(legacyField.cellClass, composedClass);
    }
    const settledCalls = declarationCalls;
    await settle();
    assert.equal(declarationCalls, settledCalls, "CORE-5: no-filter declarations do not self-schedule updates");
  } finally {
    legacyOwner.$destroy();
  }
}
async function verifyRegeneratedPredicate (scenario) {
  const invalid = scenario.startsWith("invalid-");
  const target = scenario === "sequence" ? "__sequence" : scenario === "component" ? "__regenerated-service" : scenario === "ambiguous" ? "status__value" : "status";
  const normalizedTarget = target.replace("__", "vuetable-field-");
  if (scenario === "component") Vue.component("vuetable-field-regenerated-service", {
    props: ["isHeader"], render (element) { return element(this.isHeader ? "th" : "td", "Service"); }
  });
  let caption = "Before";
  let evaluations = 0;
  const requests = [];
  const errors = [];
  const actor = new Vue({
    data: () => ({ wanted: "new", options: [{ value: "new", label: "New" }], invalid }),
    methods: { makePredicate: wanted => value => value === wanted },
    render (element) {
      return element(library.default, {
        ref: "table", props: { apiMode: invalid, data: invalid ? null : [{ id: 1, name: "Ada", status: "new" }],
          httpFetch: () => { requests.push(true); return Promise.resolve({ data: { data: [] } }); } },
        on: { "vuetable:filter-error": error => errors.push(error) },
        scopedSlots: { default: () => {
          evaluations++;
          const filter = { options: scenario === "invalid-options" && this.invalid ? [this.options[0], this.options[0]] : this.options,
            predicate: this.makePredicate(this.wanted), ...(scenario === "invalid-param" && this.invalid ? { param: "" } : {}) };
          return [element(library.VuetableColumn, { props: { field: "name", label: caption } }),
            element(library.VuetableColumn, { props: { field: target, filter } }),
            ...(scenario === "ambiguous" ? [element(library.VuetableColumn, { props: { field: normalizedTarget } })] : [])];
        } }
      });
    }
  }).$mount();
  try {
    await new Promise(resolve => setTimeout(resolve, 100));
    await settle();
    assert.ok(evaluations <= 6, `${scenario}: initial declarations settle`);
    const table = actor.$refs.table;
    assert.equal(table.tableContext.filtering.getFilter(normalizedTarget), undefined);
    if (invalid) {
      assert.equal(table.tableContext.filtering.error.code, "invalid-field-filter");
      assert.ok(errors.some(error => error.code === "invalid-field-filter"));
      assert.equal(requests.length, 0, `${scenario}: invalid configuration blocks API loading`);
    } else assert.equal(table.tableContext.filtering.error, null);
    const before = evaluations;
    caption = "After";
    table.$forceUpdate();
    await settle();
    assert.equal(actor.$el.querySelector("th").textContent.trim(), caption);
    assert.ok(evaluations > before && evaluations - before <= 2, `${scenario}: explicit updates reevaluate declarations once or twice`);
    actor.wanted = "old";
    await settle();
    assert.equal(table.tableFields.find(field => field.name === normalizedTarget).filter.predicate("old"), true, `${scenario}: regenerated predicates retain reactive inputs`);
    if (invalid) {
      actor.invalid = false;
      await settle();
      assert.equal(table.tableContext.filtering.error, null);
      assert.equal(requests.length, 1, `${scenario}: corrected configuration resumes loading`);
    }
    const settled = evaluations;
    await settle();
    assert.equal(evaluations, settled, `${scenario}: no self-scheduled render loop`);
    console.log(`Vue ${Vue.version}: regenerated predicate ${scenario} passed`);
  } finally {
    actor.$destroy();
  }
}

async function verifyIntroducedPredicate (sameTick = false, compositionSlots = false) {
  let enabled = false;
  let evaluations = 0;
  const warnings = [];
  const previousWarnHandler = Vue.config.warnHandler;
  if (compositionSlots) Vue.config.warnHandler = message => warnings.push(message);
  const actor = new Vue({
    data: () => ({ wanted: "new", rows: [{ id: 1, status: "new" }, { id: 2, status: "old" }] }),
    render (element) {
      return element(library.default, {
        ref: "table", props: { apiMode: false, data: this.rows },
        scopedSlots: { default: () => {
          evaluations++;
          const wanted = enabled ? this.wanted : undefined;
          return [(compositionSlots ? composition.h : element)(library.VuetableColumn, { props: { field: "status", ...(enabled ? {
            filter: { options: [{ value: "selected", label: "Selected" }], predicate: value => value === wanted }
          } : {}) } })];
        } }
      });
    }
  }).$mount();
  try {
    await settle();
    const table = actor.$refs.table;
    assert.equal(table.tableContext.filtering.getFilter("status"), undefined);
    enabled = true;
    table.$forceUpdate();
    await settle();
    assert.equal(table.setColumnFilter("status", ["selected"]), true);
    await settle();
    assert.deepEqual(table.tableData.map(row => row.id), [1]);
    const callsBeforeMutation = evaluations;
    actor.wanted = "old";
    if (compositionSlots) assert.equal(evaluations, callsBeforeMutation, "CORE-9: synchronous invalidation does not execute declaration slots");
    if (sameTick) table.$forceUpdate();
    await settle();
    assert.deepEqual(table.tableData.map(row => row.id), [2], sameTick
      ? "CORE-8: captured input mutation followed immediately by child forceUpdate updates rows"
      : "CORE-7: newly introduced reactive predicate input updates rows");
    actor.wanted = "new";
    if (sameTick) table.$forceUpdate();
    await settle();
    assert.deepEqual(table.tableData.map(row => row.id), [1]);
    const settled = evaluations;
    await settle();
    assert.equal(evaluations, settled, "CORE-7: introduced predicates do not self-schedule updates");
    if (sameTick) {
      table.$forceUpdate();
      actor.wanted = "old";
      actor.wanted = "new";
      actor.wanted = "old";
      await settle();
      assert.deepEqual(table.tableData.map(row => row.id), [2], "CORE-8: queued child forceUpdate does not lose a subsequent same-tick input change");
    }
    if (compositionSlots) assert.deepEqual(warnings, [], "CORE-9: Composition API declaration slots emit no render-context warnings");
    console.log(`Vue ${Vue.version}: regenerated predicate ${compositionSlots ? "composition-slots" : sameTick ? "same-tick-predicate" : "introduced-predicate"} passed`);
  } finally {
    actor.$destroy();
    const destroyedEvaluations = evaluations;
    actor.wanted = actor.wanted === "old" ? "new" : "old";
    await settle();
    assert.equal(evaluations, destroyedEvaluations, "Declaration dependency collectors stop on destruction");
    if (compositionSlots) Vue.config.warnHandler = previousWarnHandler;
  }
}

(process.argv[4] === "composition-slots" ? verifyIntroducedPredicate(true, true) : process.argv[4] === "same-tick-predicate" ? verifyIntroducedPredicate(true) : process.argv[4] === "introduced-predicate" ? verifyIntroducedPredicate() : process.argv[4] ? verifyRegeneratedPredicate(process.argv[4]) : verify()).catch(error => { console.error(error); process.exitCode = 1; });
