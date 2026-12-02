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
  const template = `<Vuetable ref="table" :api-mode="false" :load-on-start="false" :fields="fields" :data="rows" group-by="group" :fixed-mode="mode" :table-height="fixed ? '200px' : null">
    <template #tableFooter="{ visibleFields, getCellProps }"><tr>
      <td v-for="field in visibleFields" :key="field.name" v-bind="getCellProps(field, 'footer')"
        :class="[getCellProps(field, 'footer').class, { extra: true }]"
        :style="[getCellProps(field, 'footer').style, { color: 'red' }]">total</td>
    </tr></template>
  </Vuetable>`;
  for (const fixed of [false, true]) {
    const compiled = legacy ? require("vue/dist/vue.common.js").compile(template) : {
      render: new Function("Vue", tooling("@vue/compiler-dom").compile(template, { mode: "function", prefixIdentifiers: true }).code)(Vue)
    };
    const configuration = {
      ...compiled,
      components: { Vuetable: library.Vuetable },
      data: () => ({ fixed, mode: "edges", rows: [{ id: 1, name: "Ada" }], fields: [
        { name: "__checkbox", fixed: "left", group: "Report", width: "40px" },
        { name: "__sequence", fixed: "left", group: "Report", width: "60px" },
        { name: "name", group: "Report", width: "300px" },
        { name: "__handle", fixed: "right", group: "Report", width: "40px" }
      ] })
    };
    const element = document.createElement("div");
    document.body.appendChild(element);
    const app = legacy ? new Vue(configuration) : Vue.createApp(configuration);
    const host = legacy ? app.$mount(element) : app.mount(element);
    const root = legacy ? host.$el : element;
    await Vue.nextTick();
    const table = host.$refs.table;
    assert.equal(table.tableContext.tableLayout.groups.length, 1);
    assert.equal(table.tableContext.tableLayout.headerGroups.length, 3);
    assert.equal(root.querySelectorAll(".vuetable-header-groups th.vuetable-fixed-column").length, 2);
    for (const selector of ["thead tr:not(.vuetable-header-groups)", "tbody tr", "tfoot tr"]) {
      assert.equal(root.querySelector(selector).querySelectorAll(".vuetable-fixed-column").length, 3, selector);
    }
    const footer = root.querySelector("tfoot td");
    assert.ok(footer.classList.contains("extra"));
    assert.equal(footer.style.position, "sticky");
    assert.equal(footer.style.color, "red");
    const checkbox = root.querySelector("tbody input[type=checkbox]");
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event("change", { bubbles: true }));
    await Vue.nextTick();
    assert.equal(table.selectedTo.length, 1);
    host.fields = host.fields.map(field => ({ ...field, fixed: undefined }));
    await Vue.nextTick();
    assert.equal(root.querySelectorAll(".vuetable-fixed-column").length, 0);
    assert.equal(table.tableContext.tableLayout.headerGroups.length, 1);
    const visibleOrder = () => table.tableFields.filter(field => field.visible).map(field => field.name);
    const updateFields = async update => {
      host.fields = update(host.fields);
      await Vue.nextTick();
      await Vue.nextTick();
    };
    await updateFields(fields => [fields[2], fields[3], fields[1], fields[0]]);
    await updateFields(fields => fields.map(field => ({ ...field, fixed: field.name === "__checkbox" ? "left" : undefined })));
    await updateFields(fields => fields.map(field => ({ ...field, fixed: ["__checkbox", "__sequence"].includes(field.name) ? "left" : undefined })));
    assert.deepEqual(visibleOrder(), ["vuetable-field-checkbox", "vuetable-field-sequence", "name", "vuetable-field-handle"]);
    await updateFields(fields => fields.map(field => ({ ...field, fixedOrder: field.name === "__checkbox" ? 2 : field.name === "__sequence" ? 1 : undefined })));
    assert.deepEqual(visibleOrder(), ["vuetable-field-sequence", "vuetable-field-checkbox", "name", "vuetable-field-handle"]);
    table.hideField(0);
    await Vue.nextTick();
    assert.ok(!visibleOrder().includes("name"));
    assert.ok(visibleOrder().includes("vuetable-field-sequence"));
    table.showField(0);
    table.toggleField(3);
    await Vue.nextTick();
    assert.ok(visibleOrder().includes("name"));
    assert.ok(!visibleOrder().includes("vuetable-field-checkbox"));
    table.toggleField(3);
    await Vue.nextTick();
    host.mode = "in-place";
    await Vue.nextTick();
    assert.deepEqual(visibleOrder(), ["name", "vuetable-field-handle", "vuetable-field-sequence", "vuetable-field-checkbox"]);
    assert.equal(root.querySelector("tbody tr").querySelectorAll(".vuetable-fixed-column").length, 2);
    if (legacy) host.$destroy(); else app.unmount();
    root.remove();
  }
  dom.window.close();
  console.log(`PASS pinned built-in cells, groups and custom footer bindings: Vue ${Vue.version}`);
}

verify().catch(error => { console.error(error); process.exitCode = 1; });
