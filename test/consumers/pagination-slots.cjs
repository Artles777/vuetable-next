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
  const entries = explicitEsmOnly ? [await import(explicit)] : [require("vuetable-next"), require(explicit), await import("vuetable-next")];
  const warnings = [];
  const errors = [];
  if (legacy) {
    Vue.config.warnHandler = message => warnings.push(message);
    Vue.config.errorHandler = error => errors.push(error);
  }
  const compile = template => legacy ? require("vue/dist/vue.common.js").compile(template) : {
    render: new Function("Vue", tooling("@vue/compiler-dom").compile(template, { mode: "function", prefixIdentifiers: true }).code)(Vue)
  };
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
  const event = "vuetable-pagination:change-page";
  for (const entry of entries) {
    const events = [];
    const baseline = mount({
      ...compile('<div><Pager ref="pager" @vuetable-pagination:change-page="changed" /></div>'),
      components: { Pager: entry.VuetablePagination },
      methods: { changed (page) { events.push(page); } }
    });
    baseline.owner.$refs.pager.setPaginationData({ current_page: 1, last_page: 3 });
    await Vue.nextTick();
    const pager = baseline.root.querySelector(".pagination");
    assert.equal(pager.tagName, "DIV");
    assert.equal(pager.className, "ui right floated pagination menu vuetable-styled");
    assert.equal(pager.getAttribute("role"), "navigation");
    assert.equal(pager.getAttribute("aria-label"), "Pagination");
    const anchors = Array.from(pager.children);
    assert.ok(anchors.every(anchor => anchor.tagName === "A"));
    assert.deepEqual(anchors.map(anchor => anchor.className), [
      "btn-nav icon item disabled", "btn-nav icon item disabled", "item active large", "item", "item", "btn-nav icon item", "btn-nav icon item"
    ]);
    assert.deepEqual(anchors.map(anchor => anchor.textContent.trim()), ["", "", "1", "2", "3", "", ""]);
    assert.deepEqual(anchors.map(anchor => anchor.firstElementChild?.outerHTML || ""), [
      '<i class="angle double left icon"></i>', '<i class="left chevron icon"></i>', "", "", "", '<i class="right chevron icon"></i>', '<i class="angle double right icon"></i>'
    ]);
    assert.deepEqual(anchors.map(anchor => [anchor.getAttribute("role"), anchor.getAttribute("tabindex"), anchor.getAttribute("aria-disabled"), anchor.getAttribute("aria-label"), anchor.getAttribute("aria-current")]), [
      ["button", "-1", "true", "First page", null], ["button", "-1", "true", "Previous page", null],
      ["button", "0", "false", "Page 1", "page"], ["button", "0", "false", "Page 2", null],
      ["button", "0", "false", "Page 3", null], ["button", "0", "false", "Next page", null], ["button", "0", "false", "Last page", null]
    ]);
    for (const anchor of pager.querySelectorAll("a")) anchor.click();
    assert.deepEqual(events, [1, 2, 3, "next", 3]);
    baseline.dispose();

    const scopes = {};
    events.length = 0;
    const slots = ["first", "prev", "page", "next", "last"].map(name => `
      <template v-if="mode === 'all' || (mode === 'partial' && '${name}' === 'next')" #${name}="scope">
        <component :is="alternate ? 'strong' : 'button'" data-slot="${name}"
          :data-page="remember('${name}', scope)" :data-active="String(scope.active)" :data-disabled="String(scope.disabled)"
          @click="wired && scope.onClick()"><svg viewBox="0 0 10 10"><path d="M0 0L10 10" /></svg>{{ scope.page }}</component>
      </template>`).join("");
    const mounted = mount({
      ...compile(`<div><Pager ref="pager" :first-page="firstPage" :on-each-side="onEachSide" @${event}="changed">${slots}</Pager></div>`),
      components: { Pager: entry.VuetablePagination },
      data: () => ({ mode: "all", firstPage: 1, onEachSide: 2, alternate: false, wired: true }),
      methods: {
        changed (page) { events.push(page); },
        remember (name, scope) { (scopes[name] ??= []).push(scope); return scope.page; }
      }
    });
    const { owner, root } = mounted;
    const latest = name => scopes[name].at(-1);
    const controls = () => Array.from(root.querySelectorAll("[data-slot]"));
    const pages = () => Array.from(root.querySelectorAll('[data-slot="page"]')).map(item => Number(item.dataset.page));
    const setData = async (current, last) => {
      owner.$refs.pager.setPaginationData({ current_page: current, last_page: last });
      await Vue.nextTick();
    };
    for (const name of ["first", "prev", "next", "last"]) {
      assert.equal(latest(name).disabled, true);
      latest(name).onClick();
    }
    assert.deepEqual(events, []);
    await setData(2, 3);
    assert.deepEqual(pages(), [1, 2, 3]);
    assert.equal(root.querySelectorAll("a").length, 0);
    assert.equal(root.querySelectorAll("svg path").length, 7);
    assert.ok(controls().every(control => control.parentElement === root.querySelector(".pagination")));
    assert.deepEqual(controls().map(control => [Number(control.dataset.page), control.dataset.active, control.dataset.disabled]), [
      [1, "false", "false"], [1, "false", "false"], [1, "false", "false"], [2, "true", "false"],
      [3, "false", "false"], [3, "false", "false"], [3, "false", "false"]
    ]);
    for (const control of controls()) control.click();
    assert.deepEqual(events, [1, "prev", 1, 2, 3, "next", 3]);
    events.length = 0;
    owner.wired = false;
    await Vue.nextTick();
    for (const control of controls()) control.click();
    assert.deepEqual(events, []);
    owner.wired = true;
    owner.firstPage = 0;
    await setData(1, 2);
    assert.deepEqual(pages(), [0, 1, 2]);
    assert.equal(latest("first").page, 0);
    assert.equal(latest("prev").page, 0);
    await setData(0, 2);
    assert.equal(latest("prev").page, 0);
    assert.equal(latest("prev").disabled, true);
    root.querySelector('[data-slot="first"]').click();
    root.querySelector('[data-slot="prev"]').click();
    assert.deepEqual(events, []);
    await setData(2, 2);
    assert.equal(latest("next").page, 2);
    assert.equal(latest("last").disabled, true);
    root.querySelector('[data-slot="next"]').click();
    root.querySelector('[data-slot="last"]').click();
    assert.deepEqual(events, []);
    root.querySelector('[data-slot="page"][data-active="true"]').click();
    assert.deepEqual(events, [2]);
    events.length = 0;
    await setData(5, 12);
    assert.deepEqual(pages(), [2, 3, 4, 5, 6]);
    owner.firstPage = 1;
    await Vue.nextTick();
    assert.deepEqual(pages(), [3, 4, 5, 6, 7]);
    owner.onEachSide = 1;
    owner.alternate = true;
    await Vue.nextTick();
    assert.deepEqual(pages(), [4, 5, 6]);
    assert.equal(root.querySelectorAll("strong").length, 7);
    owner.mode = "partial";
    await Vue.nextTick();
    assert.equal(root.querySelectorAll("a").length, 6);
    assert.equal(root.querySelectorAll("strong").length, 1);
    owner.mode = "none";
    await Vue.nextTick();
    assert.equal(root.querySelectorAll("a").length, 7);
    assert.equal(root.querySelectorAll("[data-slot]").length, 0);
    owner.mode = "all";
    await Vue.nextTick();
    assert.equal(root.querySelectorAll("strong").length, 7);
    const stale = latest("page");
    owner.$refs.pager.resetData();
    await Vue.nextTick();
    stale.onClick();
    assert.deepEqual(events, []);
    assert.equal(root.querySelector(".pagination").style.display, "none");
    owner.$refs.pager.loadPage("prev");
    assert.deepEqual(events, ["prev"]);
    mounted.dispose();
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
  dom.window.close();
  console.log(`PASS compiled pagination whole-button slots and legacy DOM: Vue ${Vue.version}, ${explicitEsmOnly ? "explicit ESM" : "root CJS/ESM, explicit CJS"}`);
  if (!explicitEsmOnly) execFileSync(process.execPath, [__filename, process.argv[2], "explicit-esm"], { stdio: "inherit", timeout: 10000 });
}

verify().catch(error => { console.error(error); process.exitCode = 1; });
