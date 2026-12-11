const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { JSDOM } = require("jsdom");
const consumer = createRequire(join(process.argv[2], "package.json"));
const dom = new JSDOM(readFileSync(join(__dirname, "../../demo/dnd.html"), "utf8"), { pretendToBeVisual: true, url: "http://localhost/" });
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement", "Event", "MouseEvent", "KeyboardEvent", "CustomEvent"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}
for (const name of ["requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name].bind(dom.window) });
}
const warnings = [];
const Vue = consumer("vue");
if (Vue.config) Vue.config.warnHandler = message => warnings.push(message);
const source = readFileSync(join(__dirname, "dnd-browser.cjs"), "utf8");
const fixture = new Function("require", `${source}\nreturn { tableRefs, datasets, errors };`)(name => name.endsWith(".css") ? undefined : consumer(name));
const settle = () => new Promise(resolve => setTimeout(resolve, 40));
const click = async selector => { document.querySelector(selector).click(); await settle(); };

async function verify () {
  await settle();
  await click("#dnd-componentIcons");
  for (const name of ["wrapper", "composable", "declarative"]) {
    await click(`#dnd-tab-${name}`);
    const root = document.querySelector(`[data-dnd-demo="${name}"]`);
    const assertIcons = () => {
      assert.equal(root.querySelectorAll('.vuetable-drag-handle svg[data-demo-icon="DemoRowGrip"]').length, 8, `${name}: component row grips`);
      assert.equal(root.querySelectorAll('.vuetable-column-drag-handle svg[data-demo-icon="DemoColumnGrip"]').length, 4, `${name}: component column grips`);
      assert.equal(root.querySelectorAll("thead .sort-icon").length, 4, `${name}: sorting icons preserved`);
      assert.equal(root.querySelectorAll(".demo-row-icon, .demo-column-icon").length, 0, `${name}: components replace class icons`);
    };
    assertIcons();
    const first = fixture.datasets[name].value[0].id;
    root.querySelector("tbody .vuetable-drag-handle").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", altKey: true, bubbles: true }));
    await settle();
    assert.equal(fixture.datasets[name].value[1].id, first, `${name}: component preserves row keyboard drag`);
    root.querySelector(".vuetable-column-drag-handle").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", altKey: true, bubbles: true }));
    await settle();
    const table = fixture.tableRefs[name].value.table || fixture.tableRefs[name].value;
    assert.deepEqual(table.tableFields.slice(2, 4).map(field => field.name), ["clicks", "name"]);
    assertIcons();
    await click("#dnd-loading");
    assert.equal(root.querySelectorAll('td svg[data-demo-icon="DemoRowGrip"]').length, 8, `${name}: icons survive paused drag`);
    await click("#dnd-loading");
    assertIcons();
    await click("#dnd-componentIcons");
    assert.equal(root.querySelectorAll("svg[data-demo-icon]").length, 0, `${name}: component icons disposed`);
    assert.equal(root.querySelectorAll(".demo-row-icon").length, 8);
    await click("#dnd-componentIcons");
    assertIcons();
  }
  assert.deepEqual(fixture.errors, [], "No component/render/controller errors");
  assert.deepEqual(warnings, [], "No Vue warnings");
  dom.window.close();
  console.log(`PASS component icon demo: Vue ${Vue.version}, all three APIs, row/column moves, loading and reactive icon changes`);
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
