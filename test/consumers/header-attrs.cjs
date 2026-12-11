const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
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
  const explicitEsmOnly = process.argv[3] === "explicit-esm";
  if (explicitEsmOnly) await import("vue-demi");
  else require("vue-demi").install();
  const explicit = legacy ? "vuetable-next/vue2" : "vuetable-next/vue3";
  const entries = explicitEsmOnly
    ? [await import(explicit), await import(`${explicit}/table`)]
    : [require("vuetable-next"), require(explicit), require(`${explicit}/table`), await import("vuetable-next")];
  const warnings = [];
  const errors = [];
  if (legacy) {
    Vue.config.warnHandler = message => warnings.push(message);
    Vue.config.errorHandler = error => errors.push(error);
  }
  function compile (template) {
    const source = tooling("@vue/compiler-sfc").parse(`<template>${template}</template>`).descriptor.template.content;
    return legacy ? require("vue/dist/vue.common.js").compile(source) : {
      render: new Function("Vue", tooling("@vue/compiler-dom").compile(source, { mode: "function", prefixIdentifiers: true }).code)(Vue)
    };
  }
  function mount (component) {
    const target = document.createElement("div");
    document.body.appendChild(target);
    const app = legacy ? new Vue(component) : Vue.createApp(component);
    if (!legacy) {
      app.config.warnHandler = message => warnings.push(message);
      app.config.errorHandler = error => errors.push(error);
    }
    const owner = legacy ? app.$mount(target) : app.mount(target);
    return { owner, root: legacy ? owner.$el : target, dispose () {
      if (legacy) { app.$destroy(); owner.$el.remove(); } else { app.unmount(); target.remove(); }
    } };
  }
  async function settle () {
    await Vue.nextTick();
    await Vue.nextTick();
  }
  const Custom = {
    inheritAttrs: false,
    props: { isHeader: Boolean, title: String, rowField: Object, vuetable: Object },
    render (createElement) {
      return legacy
        ? createElement(this.isHeader ? "th" : "td", { attrs: { ...this.$attrs, "data-custom": "yes" } }, this.title)
        : Vue.h(this.isHeader ? "th" : "td", { ...this.$attrs, "data-custom": "yes" }, this.title);
    }
  };
  for (const entry of entries) {
    for (const fixed of [false, true]) {
      const callback = () => { throw new Error("headerAttrs must not invoke functions"); };
      const circular = {};
      circular.self = circular;
      const fields = ["name", "slot", "scoped", "__checkbox", "__sequence", "__handle", "__custom"].map((name, index) => ({
        name: index === 6 ? Custom : name, title: `Content ${index}`, width: "145px", sortField: name === "name" ? "name" : null,
        headerAttrs: { title: `Hint ${index}`, "DATA-qa": index, "aria-hidden": false, "data-value": "original", "data-null": null,
          id: "wrong", class: "wrong", style: "display:none", "data-vuetable-column": "wrong", "data-invalid name": "wrong", "aria-invalid\"": "wrong",
          onClick: callback, "data-complex": circular, "data-callback": callback }
      }));
      const mounted = mount({
        ...compile('<div><Vuetable ref="table" :api-mode="false" :load-on-start="false" :fields="fields" :data="rows" :table-height="fixed ? \'200px\' : null"><template #slot="scope"><span>{{ scope.rowData.name }}</span></template><VuetableColumn field="scoped" :header-attrs="{ title: \'Ignored\' }"><template #header="scope"><b data-scoped="yes">{{ scope.column.name }}</b></template></VuetableColumn></Vuetable></div>'),
        components: { Vuetable: entry.Vuetable, VuetableColumn: entry.VuetableColumn },
        data: () => ({ fields, rows: [{ id: 1, name: "Ada" }, { id: 2, name: "Lin" }], fixed })
      });
      const { owner, root } = mounted;
      const headers = () => Array.from(root.querySelectorAll("thead th"));
      assert.equal(headers().length, 7);
      headers().forEach((header, index) => {
        assert.equal(header.getAttribute("data-qa"), String(index));
        assert.equal(header.getAttribute("aria-hidden"), "false");
        assert.equal(header.getAttribute("title"), index === 6 ? null : `Hint ${index}`);
        assert.equal(header.style.width, "145px");
        assert.equal(header.classList.contains("wrong"), false);
        for (const name of ["data-complex", "data-callback", "data-null", "onclick"]) assert.equal(header.getAttribute(name), null);
        assert.notEqual(header.id, "wrong");
        assert.notEqual(header.getAttribute("data-vuetable-column"), "wrong");
      });
      assert.equal(root.querySelector("[data-scoped]").textContent, "scoped");
      assert.equal(headers()[4].textContent.trim(), "Content 4");
      assert.equal(headers()[5].textContent.trim(), "Content 5");
      assert.equal(headers()[6].textContent.trim(), "Content 6");
      assert.equal(root.querySelectorAll("tbody [data-qa]").length, 0);
      const header = headers()[0];
      owner.fields[0].headerAttrs.title = "Mutated";
      await settle();
      assert.equal(header.getAttribute("title"), "Mutated");
      owner.fields[0].headerAttrs = { ...owner.fields[0].headerAttrs };
      await settle();
      owner.fields[0].headerAttrs.title = "Replacement";
      await settle();
      assert.equal(header.getAttribute("title"), "Replacement");
      if (legacy) Vue.set(owner.fields[0].headerAttrs, "data-added", false);
      else owner.fields[0].headerAttrs["data-added"] = false;
      await settle();
      assert.equal(header.getAttribute("data-added"), "false");
      owner.fields[0].headerAttrs.title = null;
      await settle();
      assert.equal(header.getAttribute("title"), null);
      owner.fields[0].headerAttrs = null;
      await settle();
      assert.equal(header.getAttribute("data-qa"), null);
      assert.equal(header.getAttribute("data-added"), null);
      assert.equal(headers()[0], header);
      mounted.dispose();

      for (const attribute of ["header-attrs", "headerAttrs"]) {
        const declaration = mount({
          ...compile(`<div><Vuetable ref="table" :api-mode="false" :data="rows" :table-height="fixed ? '200px' : null"><VuetableColumn v-if="active" field="name" :${attribute}="attrs"><template #header="scope"><b>{{ scope.column.name }}</b></template></VuetableColumn><VuetableColumn v-else field="name"><template #header="scope"><b>{{ scope.column.name }}</b></template></VuetableColumn></Vuetable></div>`),
          components: { Vuetable: entry.Vuetable, VuetableColumn: entry.VuetableColumn },
          data: () => ({ attrs: { title: "Declared", "data-value": false, "data-complex": circular, "data-function": callback }, active: true, rows: [{ id: 1, name: "Ada" }], fixed })
        });
        const declaredHeader = declaration.root.querySelector("th");
        assert.equal(declaredHeader.getAttribute("title"), "Declared");
        assert.equal(declaredHeader.getAttribute("data-value"), "false");
        declaration.owner.attrs.title = "Nested";
        await settle();
        assert.equal(declaredHeader.getAttribute("title"), "Nested");
        declaration.owner.attrs = { ...declaration.owner.attrs };
        await settle();
        declaration.owner.attrs.title = "New reference";
        await settle();
        assert.equal(declaredHeader.getAttribute("title"), "New reference");
        if (legacy) Vue.set(declaration.owner.attrs, "data-added", 0);
        else declaration.owner.attrs["data-added"] = 0;
        await settle();
        assert.equal(declaredHeader.getAttribute("data-added"), "0");
        declaration.owner.active = false;
        await settle();
        assert.equal(declaredHeader.getAttribute("title"), null);
        assert.equal(declaredHeader.getAttribute("data-added"), null);
        assert.equal(declaration.root.querySelector("th"), declaredHeader);
        declaration.dispose();
      }
    }
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
  dom.window.close();
  console.log(`PASS compiled headerAttrs fields, scoped columns and native titles: Vue ${Vue.version}, ${explicitEsmOnly ? "explicit root/lean ESM" : "root CJS/ESM, explicit root/lean CJS"}`);
  if (!explicitEsmOnly) execFileSync(process.execPath, [__filename, process.argv[2], "explicit-esm"], { stdio: "inherit", timeout: 30000 });
}

verify().catch(error => { console.error(error); process.exitCode = 1; });
