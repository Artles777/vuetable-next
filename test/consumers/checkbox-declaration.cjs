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
  const runtime = legacy ? "vue2" : "vue3";
  for (const entry of [library, require(`vuetable-next/${runtime}`), require(`vuetable-next/${runtime}/table`),
    await import("vuetable-next"), await import(`vuetable-next/${runtime}`), await import(`vuetable-next/${runtime}/table`)]) {
    assert.ok(entry.VuetableCheckbox, "Checkbox is exported by root, explicit, and lean entries");
  }
  const warnings = [];
  if (legacy) Vue.config.warnHandler = message => warnings.push(message);
  for (const globalRegistration of [false, true]) {
    for (const kebab of globalRegistration ? [true] : [false, true]) {
      const tableTag = kebab ? "vuetable" : "Vuetable";
      const checkboxTag = kebab ? "vuetable-checkbox" : "VuetableCheckbox";
      const columnTag = kebab ? "vuetable-column" : "VuetableColumn";
      const template = `<${tableTag} ref="table" :api-mode="false" :load-on-start="false" :data="rows" track-by="uuid">
        <${checkboxTag} v-if="active" :visible="visible" width="48px" fixed="left" :fixed-order="2" class="common" header-class="heading" cell-class="cell" :header-attrs="{ title: 'Select' }" field="name" sortable sort-field="name" />
        <${columnTag} field="name" sortable />
      </${tableTag}>`;
      const compiled = legacy ? require("vue/dist/vue.common.js").compile(template) : {
        render: new Function("Vue", tooling("@vue/compiler-dom").compile(template, { mode: "function", prefixIdentifiers: true }).code)(Vue)
      };
      const configuration = {
        ...compiled,
        ...globalRegistration ? {} : { components: { Vuetable: library.Vuetable, VuetableCheckbox: library.VuetableCheckbox, VuetableColumn: library.VuetableColumn } },
        data: () => ({ active: true, visible: true, rows: [{ uuid: "first", name: "Ada" }, { uuid: "second", name: "Grace" }] })
      };
      const element = document.createElement("div");
      document.body.appendChild(element);
      if (legacy && globalRegistration) Vue.use(library.default);
      const app = legacy ? new Vue(configuration) : Vue.createApp(configuration);
      if (!legacy) {
        app.config.warnHandler = message => warnings.push(message);
        if (globalRegistration) app.use(library.default);
      }
      const host = legacy ? app.$mount(element) : app.mount(element);
      const root = legacy ? host.$el : element;
      const table = host.$refs.table;
      assert.equal(table.tableFields[0].$_columnKey, "__checkbox");
      assert.equal(table.tableFields[0].sortField, null);
      assert.equal(table.tableFields[1].sortField, "name");
      assert.equal(table.tableFields[0].fixed, "left");
      assert.equal(table.tableFields[0].fixedOrder, 2);
      assert.equal(root.querySelector("th.heading").title, "Select");
      assert.ok(root.querySelector("td.cell.common"));
      const toggle = async (selector, checked) => {
        const input = root.querySelector(selector);
        assert.ok(input, selector);
        input.checked = checked;
        input.dispatchEvent(new Event("change", { bubbles: true }));
        await Vue.nextTick();
      };
      await toggle("tbody input[type=checkbox]", true);
      assert.deepEqual(Array.from(table.selectedTo), ["first"]);
      await toggle("thead input[type=checkbox]", true);
      assert.deepEqual(Array.from(table.selectedTo), ["first", "second"]);
      host.rows = [{ uuid: "third", name: "Lin" }];
      await Vue.nextTick();
      await toggle("thead input[type=checkbox]", true);
      assert.deepEqual(Array.from(table.selectedTo), ["first", "second", "third"]);
      await toggle("thead input[type=checkbox]", false);
      assert.deepEqual(Array.from(table.selectedTo), ["first", "second"]);
      host.visible = false;
      await Vue.nextTick();
      assert.equal(root.querySelector("tbody input[type=checkbox]"), null);
      host.active = false;
      await Vue.nextTick();
      assert.equal(table.tableFields.length, 1);
      host.active = true;
      host.visible = true;
      await Vue.nextTick();
      assert.ok(root.querySelector("tbody input[type=checkbox]"));
      if (legacy) host.$destroy(); else app.unmount();
      root.remove();
    }
  }
  assert.deepEqual(warnings, [], "No required-field warnings or compiler/runtime warnings");
  console.log(`PASS compiled checkbox declaration: Vue ${Vue.version}`);
}

verify().catch(error => { console.error(error); process.exitCode = 1; });
