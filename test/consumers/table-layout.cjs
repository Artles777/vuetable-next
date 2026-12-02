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
  const warnings = [];
  if (legacy) Vue.config.warnHandler = message => warnings.push(message);
  const template = `<Vuetable ref="table" :api-mode="false" :data="rows" group-by="group" :table-height="fixed ? '200px' : null">
    <template #beforeHeader="scope"><tr class="before-header"><th :colspan="scope.columnCount">before:{{ scope.fields.length }}:{{ scope.visibleFields.length }}:{{ scope.groups.length }}:{{ scope.isFixedHeader }}:{{ caption }}</th></tr></template>
    <template v-if="override" #tableHeaderGroups></template>
    <template #afterHeader="{ columnCount }"><tr class="after-header"><th :colspan="columnCount">after:{{ caption }}</th></tr></template>
    <template #beforeFooter="{ columnCount }"><tr><td :colspan="columnCount">before-footer:{{ caption }}</td></tr></template>
    <template #tableFooter="{ groups }"><tr><td :colspan="groups.reduce((sum, group) => sum + group.colspan, 0)">footer:{{ caption }}</td></tr></template>
    <template #afterFooter="{ columnCount }"><tr><td :colspan="columnCount">after-footer:{{ caption }}</td></tr></template>
    <VuetableColumn v-for="field in fields" :key="field" :field="field" :label="field" :group="field === 'amount' ? 'Money' : caption" width="120px">
      <template #default="{ row, column }"><StatefulCell :value="row[column.name]" /></template>
    </VuetableColumn>
  </Vuetable>`;
  for (const fixed of [false, true]) {
    let mounts = 0;
    const StatefulCell = {
      props: ["value"], data: () => ({ identity: ++mounts }),
      render (createElement) { return (legacy ? createElement : Vue.h)("b", `${this.value}:${this.identity}`); }
    };
    const compiled = legacy ? require("vue/dist/vue.common.js").compile(template) : {
      render: new Function("Vue", tooling("@vue/compiler-dom").compile(template, { mode: "function", prefixIdentifiers: true }).code)(Vue)
    };
    const configuration = {
      ...compiled,
      components: { Vuetable: library.Vuetable, VuetableColumn: library.VuetableColumn, StatefulCell },
      data: () => ({ rows: [{ id: 1, name: "Ada", amount: 12, extra: "X" }], fields: ["id", "name", "amount", "extra"], caption: "Identity", override: false, fixed })
    };
    const element = document.createElement("div");
    document.body.appendChild(element);
    const app = legacy ? new Vue(configuration) : Vue.createApp(configuration);
    if (!legacy) app.config.warnHandler = message => warnings.push(message);
    const host = legacy ? app.$mount(element) : app.mount(element);
    const root = legacy ? host.$el : element;
    const headings = () => [...root.querySelectorAll("thead tr")];
    const labels = () => [...root.querySelectorAll(".vuetable-header-groups th")].map(cell => [cell.textContent.trim(), cell.getAttribute("colspan")]);
    assert.deepEqual(labels(), [["Identity", "2"], ["Money", "1"], ["Identity", "1"]]);
    assert.equal(headings().length, 4);
    assert.equal(headings()[0].textContent, `before:4:4:3:${fixed}:Identity`);
    assert.equal(root.querySelectorAll("tfoot tr").length, 3);
    assert.equal(root.querySelectorAll("tfoot").length, 1);
    const original = [...root.querySelectorAll("tbody b")];
    host.caption = "Updated";
    host.fields = ["extra", "amount", "name", "id"];
    await Vue.nextTick();
    assert.equal(root.querySelectorAll("tbody b")[0], original[3]);
    assert.equal(root.querySelectorAll("tbody b")[3], original[0]);
    assert.equal(mounts, 4);
    assert.deepEqual(labels(), [["Updated", "1"], ["Money", "1"], ["Updated", "2"]]);
    assert.equal(root.querySelector(".after-header").textContent, "after:Updated");
    assert.equal(root.querySelectorAll("tfoot tr")[2].textContent, "after-footer:Updated");
    host.$refs.table.hideField(1);
    await Vue.nextTick();
    assert.deepEqual(labels(), [["Updated", "3"]]);
    assert.ok(root.querySelector("colgroup col.name-2"), "Col CSS indices include hidden fields");
    assert.ok(root.querySelector("tbody td.vuetable-group-start"));
    assert.ok(root.querySelector("tbody td.vuetable-group-end"));
    const scope = host.$refs.table.tableContext.tableLayout;
    assert.equal(scope.groups[0].fields[1], host.$refs.table.tableFields[2]);
    host.override = true;
    await Vue.nextTick();
    assert.equal(root.querySelector(".vuetable-header-groups"), null, "Present empty group override hides only the group row");
    assert.equal(headings().length, 3);
    host.override = false;
    if (fixed) {
      host.$refs.table.scrollVisible = true;
      host.$refs.table.scrollBarWidth = "17px";
    }
    await Vue.nextTick();
    assert.equal(headings().length, 4);
    if (fixed) {
      const header = root.querySelector(".vuetable-head-wrapper table");
      const body = root.querySelector(".vuetable-body-wrapper table");
      assert.ok(header.classList.contains("fixed-header"), "Header uses the same fixed table layout as the body");
      assert.ok(body.classList.contains("fixed-header"));
      assert.equal(header.querySelectorAll("colgroup").length, 2);
      assert.equal(body.querySelectorAll("colgroup").length, 1);
      assert.equal(header.querySelectorAll("colgroup")[1].firstElementChild.className, "vuetable-col-gutter");
      assert.equal(header.querySelectorAll(".vuetable-header-groups th").length, 2);
      assert.equal(header.querySelector("tfoot"), null);
    }
    const scrollBody = root.querySelector(".vuetable-body-wrapper");
    host.fixed = false;
    await Vue.nextTick();
    await Vue.nextTick();
    scrollBody.scrollLeft = 64;
    host.fixed = true;
    await Vue.nextTick();
    await Vue.nextTick();
    const scrollHeader = root.querySelector(".vuetable-head-wrapper");
    assert.equal(scrollHeader.scrollLeft, 64, "Enabling a fixed header synchronizes the existing scroll offset");
    scrollBody.scrollLeft = 80;
    scrollBody.dispatchEvent(new Event("scroll"));
    assert.equal(scrollHeader.scrollLeft, 80);
    host.fixed = false;
    await Vue.nextTick();
    await Vue.nextTick();
    scrollBody.scrollLeft = 96;
    scrollBody.dispatchEvent(new Event("scroll"));
    assert.equal(scrollHeader.scrollLeft, 80, "Disabling a fixed header detaches its scroll listener");
    host.fixed = true;
    await Vue.nextTick();
    await Vue.nextTick();
    assert.equal(root.querySelector(".vuetable-head-wrapper").scrollLeft, 96);
    const headerTable = root.querySelector(".vuetable-head-wrapper table");
    assert.ok(headerTable.classList.contains("fixed-header"), "Toggling fixed header preserves its table layout");
    if (legacy) host.$destroy(); else app.unmount();
    root.remove();
  }
  for (const fixed of [false, true]) {
    const configuration = {
      data: () => ({ revision: 0 }),
      render (createElement) {
        const element = legacy ? createElement : Vue.h;
        const captured = this.revision;
        const row = value => scope => element("tr", [element("th", `${value}:${captured}:${scope.columnCount}`)]);
        const slots = { beforeHeader: row("before"), tableHeaderGroups: captured === 1 ? () => [] : row("groups"), afterHeader: row("after"), beforeFooter: row("before-footer"), tableFooter: row("footer"), afterFooter: row("after-footer") };
        const props = { apiMode: false, fields: [{ name: "id", group: "G" }], data: [{ id: 1 }], groupBy: "group", tableHeight: fixed ? "200px" : null };
        return legacy ? element(library.Vuetable, { props, scopedSlots: slots }) : element(library.Vuetable, props, slots);
      }
    };
    const element = document.createElement("div");
    document.body.appendChild(element);
    const app = legacy ? new Vue(configuration) : Vue.createApp(configuration);
    if (!legacy) app.config.warnHandler = message => warnings.push(message);
    const host = legacy ? app.$mount(element) : app.mount(element);
    const root = legacy ? host.$el : element;
    host.revision++;
    await Vue.nextTick();
    assert.deepEqual([...root.querySelectorAll("thead tr")].map(row => row.textContent.trim()), ["before:1:1", "Id", "after:1:1"]);
    assert.deepEqual([...root.querySelectorAll("tfoot tr")].map(row => row.textContent.trim()), ["before-footer:1:1", "footer:1:1", "after-footer:1:1"]);
    if (legacy) host.$destroy(); else app.unmount();
    root.remove();
  }
  for (const groupBy of [null, "group"]) {
    const template = '<Vuetable :api-mode="false" :fields="fields" :data="rows" :group-by="groupBy" :table-height="fixed ? \'200px\' : null" />';
    const compiled = legacy ? require("vue/dist/vue.common.js").compile(template) : {
      render: new Function("Vue", tooling("@vue/compiler-dom").compile(template, { mode: "function", prefixIdentifiers: true }).code)(Vue)
    };
    const configuration = {
      ...compiled,
      components: { Vuetable: library.Vuetable },
      data: () => ({ fields: [{ name: "id", width: "200px", group: "G" }, { name: "name", width: "130px", group: "G" }], rows: [{ id: 1, name: "Ada" }], groupBy, fixed: true })
    };
    const element = document.createElement("div");
    document.body.appendChild(element);
    const app = legacy ? new Vue(configuration) : Vue.createApp(configuration);
    if (!legacy) app.config.warnHandler = message => warnings.push(message);
    const host = legacy ? app.$mount(element) : app.mount(element);
    const root = legacy ? host.$el : element;
    for (const fixed of [true, false, true]) {
      host.fixed = fixed;
      await Vue.nextTick();
      const body = root.querySelector(".vuetable-body-wrapper table");
      assert.equal(body.classList.contains("fixed-header"), fixed);
      if (fixed) {
        const header = root.querySelector(".vuetable-head-wrapper table");
        assert.ok(header.classList.contains("fixed-header"), "Grouped and ungrouped headers match the body table layout");
        assert.deepEqual([...header.querySelectorAll("col:not(.vuetable-col-gutter)")].map(column => column.style.width), [...body.querySelectorAll("col")].map(column => column.style.width));
      }
    }
    if (legacy) host.$destroy(); else app.unmount();
    root.remove();
  }
  assert.deepEqual(warnings, [], "Layout does not emit warnings or render-loop diagnostics");
  console.log(`PASS compiled and captured table layout slots: Vue ${Vue.version}`);
}

verify().catch(error => { console.error(error); process.exitCode = 1; });
