const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { dirname, join } = require("node:path");
const { pathToFileURL } = require("node:url");

const tooling = createRequire(join(process.argv[2], "package.json"));
const consumer = createRequire(join(process.argv[3], "package.json"));
const { JSDOM } = tooling("jsdom");
const dom = new JSDOM("<!doctype html><html><body></body></html>", { pretendToBeVisual: true });
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent", "KeyboardEvent", "CustomEvent"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}
for (const name of ["requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name].bind(dom.window) });
}

async function verify () {
  const Vue = consumer("vue");
  const composition = consumer("vue-demi");
  composition.install();
  const legacy = Vue.version.startsWith("2.");
  const runtime = legacy ? "vue2" : "vue3";
  const packageDirectory = dirname(consumer.resolve("vuetable-dnd/package.json"));
  const generic = await import(pathToFileURL(join(packageDirectory, "dist/dnd.js")).href);
  const explicit = consumer(`vuetable-dnd/${runtime}`);
  const { Vuetable } = consumer("vuetable-next");
  const rows = composition.ref([{ id: 1, name: "Ada" }, { id: 2, name: "Grace" }]);
  const table = composition.ref(null);
  const keepPrimary = composition.ref(true);
  const controllers = {};
  const errors = [];
  const controllerComponent = (name, useRowDrag) => composition.defineComponent({
    setup () {
      controllers[name] = useRowDrag(table, { onReorder: event => { rows.value = event.rows; } });
      return () => composition.h("span");
    }
  });
  const Primary = controllerComponent("primary", generic.useRowDrag);
  const Secondary = controllerComponent("secondary", explicit.useRowDrag);
  const component = composition.defineComponent({
    setup () {
      if (legacy) {
        const owner = composition.getCurrentInstance();
        const syncTable = () => { table.value = owner.proxy.$refs.table || null; };
        composition.onMounted(syncTable);
        composition.onUpdated(syncTable);
      }
      return () => {
        const props = { apiMode: false, fields: ["__handle", "name"], data: rows.value };
        return composition.h("div", [
          composition.h(Vuetable, legacy ? { ref: "table", props } : { ref: table, ...props }),
          keepPrimary.value ? composition.h(Primary, { key: "primary" }) : null,
          composition.h(Secondary, { key: "secondary" })
        ]);
      };
    }
  });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const app = legacy ? new Vue({ render: createElement => createElement(component), errorCaptured (error) { errors.push(error); return false; } }) : Vue.createApp(component);
  if (!legacy) app.config.errorHandler = error => errors.push(error);
  const instance = legacy ? app.$mount(container) : app.mount(container);
  const settle = async () => {
    await composition.nextTick();
    await new Promise(resolve => setTimeout(resolve, 30));
    await composition.nextTick();
  };
  try {
    await settle();
    await settle();
    assert.equal(controllers.primary.ready.value, true, "The first controller must load its engine asynchronously");
    assert.equal(controllers.secondary.ready.value, false);
    assert.match(controllers.secondary.error.value?.message || "", /already has a controller/, "Root ESM and explicit CJS must share body ownership");
    assert.equal(document.querySelectorAll("tbody .vuetable-drag-handle").length, rows.value.length);
    keepPrimary.value = false;
    await settle();
    controllers.secondary.refresh();
    await settle();
    await settle();
    assert.equal(controllers.secondary.error.value, null);
    assert.equal(controllers.secondary.ready.value, true, "Detach and refresh must transfer ownership");
    assert.equal(document.querySelectorAll("tbody .vuetable-drag-handle").length, rows.value.length);
    assert.deepEqual(errors, []);
  } finally {
    if (legacy) { instance.$destroy(); instance.$el.remove(); } else { app.unmount(); container.remove(); }
    dom.window.close();
  }
  assert.equal(document.querySelectorAll(".vuetable-drag-handle").length, 0);
  console.log(`PASS ${runtime} canonical root-ESM / explicit-CJS ownership and detach/refresh transfer`);
}

verify().catch(error => { console.error(error); process.exitCode = 1; });
