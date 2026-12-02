const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { join } = require("node:path");
const tooling = createRequire(join(process.argv[2], "package.json"));
const dom = new (tooling("jsdom").JSDOM)("<!doctype html><html><body></body></html>");
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}

async function verify () {
  const Vue = require("vue");
  const legacy = Vue.version.startsWith("2.");
  if (Vue.version.startsWith("2.6.")) Vue.use(require("@vue/composition-api").default);
  const library = require("vuetable-next");
  const explicitEsm = await import(legacy ? "vuetable-next/vue2" : "vuetable-next/vue3");
  const warnings = [];
  if (legacy) Vue.config.warnHandler = message => warnings.push(message);
  for (const entry of [library, require(legacy ? "vuetable-next/vue2" : "vuetable-next/vue3"), await import("vuetable-next"), await import(legacy ? "vuetable-next/vue2" : "vuetable-next/vue3")]) {
    assert.ok(entry.VuetableColumn, "Column is exported from every applicable entry");
  }
  const registrations = {};
  library.install({ component: (name, component) => { registrations[name] = component; } });
  assert.equal(registrations["vuetable-column"], library.VuetableColumn);
  const template = `<Vuetable ref="table" :api-mode="false" :data="rows" :table-height="fixed ? '200px' : null">
    <VuetableColumn v-for="field in fields" :key="field" :field="field" :label="label" sortable width="180px" class="common" header-class="heading" cell-class="cell">
      <template #header="{ column, index }"><strong>{{ column.title }}:{{ index }}:{{ suffix }}</strong></template>
      <template #default="{ row, index, column }"><b>{{ row[column.name] }}:{{ index }}:{{ suffix }}</b><StatefulCell :value="row[column.name]" /></template>
    </VuetableColumn>
    <VuetableColumn v-if="extra" field="id" :visible="false" />
  </Vuetable>`;
  for (const [fixed, Table] of [[false, library.Vuetable], [true, library.Vuetable], ...legacy ? [] : [[false, library.createVuetable()]]]) {
    let mountedCells = 0;
    const StatefulCell = {
      props: ["value"],
      data: () => ({ identity: ++mountedCells }),
      render (createElement) { return (legacy ? createElement : Vue.h)("small", `${this.value}:${this.identity}`); }
    };
    const renderOptions = legacy ? require("vue/dist/vue.common.js").compile(template) : {
      render: new Function("Vue", tooling("@vue/compiler-dom").compile(template, { mode: "function", prefixIdentifiers: true }).code)(Vue)
    };
    const configuration = {
      ...renderOptions,
      components: { Vuetable: Table, VuetableColumn: explicitEsm.VuetableColumn, StatefulCell },
      data: () => ({ rows: [{ id: 1, name: "Ada", other: "B" }], fields: ["name", "other"], label: "Customer", suffix: "one", fixed, extra: true })
    };
    const element = document.createElement("div");
    document.body.appendChild(element);
    const app = legacy ? new Vue(configuration) : Vue.createApp(configuration);
    if (!legacy) app.config.warnHandler = message => warnings.push(message);
    const host = legacy ? app.$mount(element) : app.mount(element);
    const root = legacy ? host.$el : element;
    assert.equal(root.querySelector("tbody b").textContent, "Ada:0:one");
    assert.equal(root.querySelector("th strong").textContent, "Customer:0:one");
    assert.ok(root.querySelector("th").classList.contains("sortable"));
    assert.ok(root.querySelector("th").classList.contains("common"));
    assert.ok(root.querySelector("td").classList.contains("cell"));
    assert.equal(root.querySelector("col").style.width, "180px");
    assert.equal(host.$refs.table.$parent, host);
    const originalCells = [...root.querySelectorAll("small")];
    host.suffix = "captured";
    await Vue.nextTick();
    assert.equal(root.querySelector("th strong").textContent, "Customer:0:captured");
    assert.equal(root.querySelector("tbody b").textContent, "Ada:0:captured");
    host.fields = ["other", "name"];
    await Vue.nextTick();
    assert.equal(root.querySelectorAll("small")[0], originalCells[1]);
    assert.equal(root.querySelectorAll("small")[1], originalCells[0]);
    assert.equal(mountedCells, 2);
    host.fields = ["name", "other"];
    await Vue.nextTick();
    host.$refs.table.hideField(0);
    await Vue.nextTick();
    host.suffix = "two";
    host.label = "Updated";
    host.fields = ["other", "name"];
    await Vue.nextTick();
    assert.deepEqual([...root.querySelectorAll("tbody b")].map(cell => cell.textContent), ["B:0:two"]);
    assert.equal(root.querySelector("th strong").textContent, "Updated:0:two");
    host.extra = false;
    await Vue.nextTick();
    assert.equal(host.$refs.table.tableFields.length, 2);
    if (legacy) host.$destroy(); else app.unmount();
    root.remove();
  }
  for (const fixed of [false, true]) {
    const configuration = {
      data: () => ({ revision: 0 }),
      render (createElement) {
        const element = legacy ? createElement : Vue.h;
        const captured = this.revision;
        const cell = ({ row, index, column }) => element("b", `${row[column.name]}:${index}:${captured}`);
        const header = ({ column, index }) => element("strong", `${column.title}:${index}:${captured}`);
        const marker = () => element(library.VuetableColumn, legacy ? {
          props: { field: "name", label: "Customer" }, scopedSlots: { default: cell, header }
        } : { field: "name", label: "Customer" }, legacy ? undefined : { default: cell, header });
        const props = { apiMode: false, data: [{ id: 1, name: "Ada" }], tableHeight: fixed ? "200px" : null };
        return legacy ? element(library.Vuetable, { ref: "table", props, scopedSlots: { default: marker } }) : element(library.Vuetable, { ref: "table", ...props }, { default: marker });
      }
    };
    const element = document.createElement("div");
    document.body.appendChild(element);
    const app = legacy ? new Vue(configuration) : Vue.createApp(configuration);
    if (!legacy) app.config.warnHandler = message => warnings.push(message);
    const host = legacy ? app.$mount(element) : app.mount(element);
    const root = legacy ? host.$el : element;
    assert.equal(root.querySelector("th strong").textContent, "Customer:0:0");
    assert.equal(root.querySelector("td b").textContent, "Ada:0:0");
    host.revision++;
    await Vue.nextTick();
    assert.equal(root.querySelector("td b").textContent, "Ada:0:1");
    assert.equal(root.querySelector("th strong").textContent, "Customer:0:1", `fixed=${fixed}, revision=${host.$refs.table.bodyRevision}`);
    if (legacy) host.$destroy(); else app.unmount();
    root.remove();
  }
  for (const fixed of [false, true]) {
    for (const conditionalSlot of [false, true]) {
      const declaration = `<VuetableColumn ${conditionalSlot ? "" : 'v-if="active"'} field="name"><template #header><b class="transition-header">head:{{ revision }}</b></template><template #default><b class="transition-cell">cell:{{ revision }}</b></template></VuetableColumn>`;
      const template = `<Vuetable ref="table" :api-mode="false" :fields="fields" :data="rows" :table-height="fixed ? '200px' : null">${conditionalSlot ? `<template v-if="active" #default>${declaration}</template>` : declaration}</Vuetable>`;
      const compiled = legacy ? require("vue/dist/vue.common.js").compile(template) : {
        render: new Function("Vue", tooling("@vue/compiler-dom").compile(template, { mode: "function", prefixIdentifiers: true }).code)(Vue)
      };
      const configuration = {
        ...compiled,
        components: { Vuetable: library.Vuetable, VuetableColumn: library.VuetableColumn },
        data: () => ({ fields: ["name", "other"], rows: [{ id: 1, name: "Ada", other: "B" }], active: false, revision: 0, fixed })
      };
      const element = document.createElement("div");
      document.body.appendChild(element);
      const app = legacy ? new Vue(configuration) : Vue.createApp(configuration);
      if (!legacy) app.config.warnHandler = message => warnings.push(message);
      const host = legacy ? app.$mount(element) : app.mount(element);
      const root = legacy ? host.$el : element;
      assert.equal(root.querySelector("th").textContent, "Name");
      host.active = true;
      await Vue.nextTick();
      assert.equal(root.querySelector(".transition-header")?.textContent, "head:0", `First declaration updates header (fixed=${fixed}, conditional=${conditionalSlot})`);
      assert.equal(root.querySelector(".transition-cell")?.textContent, "cell:0");
      host.revision++;
      await Vue.nextTick();
      assert.equal(root.querySelector(".transition-header").textContent, "head:1");
      host.active = false;
      await Vue.nextTick();
      assert.equal(root.querySelector("th").textContent, "Name");
      assert.equal(root.querySelector("td").textContent, "Ada");
      if (legacy) host.$destroy(); else app.unmount();
      root.remove();
    }
    let identities = 0;
    const CustomField = {
      props: { isHeader: Boolean }, data: () => ({ identity: ++identities }),
      render (createElement) { return (legacy ? createElement : Vue.h)(this.isHeader ? "th" : "td", legacy ? { attrs: { "data-custom": "yes" } } : { "data-custom": "yes" }, String(this.identity)); }
    };
    const template = `<Vuetable :api-mode="false" :data="rows" :table-height="fixed ? '200px' : null"><VuetableColumn v-for="field in fields" :key="field" :field="field" /></Vuetable>`;
    const compiled = legacy ? require("vue/dist/vue.common.js").compile(template) : {
      render: new Function("Vue", tooling("@vue/compiler-dom").compile(template, { mode: "function", prefixIdentifiers: true }).code)(Vue)
    };
    const configuration = {
      ...compiled, components: { Vuetable: library.Vuetable, VuetableColumn: library.VuetableColumn },
      data: () => ({ rows: [{ id: 1, other: "B" }], fields: ["__custom", "other"], fixed })
    };
    const element = document.createElement("div");
    document.body.appendChild(element);
    if (legacy) Vue.component("vuetable-field-custom", CustomField);
    const app = legacy ? new Vue(configuration) : Vue.createApp(configuration);
    if (!legacy) {
      app.config.warnHandler = message => warnings.push(message);
      app.component("vuetable-field-custom", CustomField);
    }
    const host = legacy ? app.$mount(element) : app.mount(element);
    const root = legacy ? host.$el : element;
    const header = root.querySelector('th[data-custom="yes"]');
    const body = root.querySelector('td[data-custom="yes"]');
    host.fields = ["other", "__custom"];
    await Vue.nextTick();
    assert.equal(root.querySelector('th[data-custom="yes"]'), header);
    assert.equal(root.querySelector('td[data-custom="yes"]'), body);
    assert.equal(identities, 2);
    if (legacy) host.$destroy(); else app.unmount();
    root.remove();
  }
  assert.deepEqual(warnings, [], "No declaration warnings or update loops");
  console.log(`PASS compiled declarative columns: Vue ${Vue.version}`);
}

verify().catch(error => { console.error(error); process.exitCode = 1; });
