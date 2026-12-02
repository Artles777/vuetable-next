const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { join } = require("node:path");
const tooling = createRequire(join(process.argv[2], "package.json"));
const dom = new (tooling("jsdom").JSDOM)("<!doctype html><html><body></body></html>");
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}
const Vue = require("vue");
if (Vue.version.startsWith("2.6.")) Vue.use(require("@vue/composition-api").default);
const library = require("vuetable-next");
const legacy = Vue.version.startsWith("2.");

function deferred () {
  let resolve;
  let reject;
  const promise = new Promise((accept, fail) => { resolve = accept; reject = fail; });
  return { promise, resolve, reject };
}

function response (rows) {
  return { data: { data: rows, pagination: {
    current_page: 1, total: rows.length, last_page: rows.length ? 1 : 0,
    per_page: 10, from: rows.length ? 1 : 0, to: rows.length
  } } };
}

function mountTable (component, extra = {}, onEvent = () => {}) {
  const pending = [];
  const events = [];
  const props = {
    fields: ["name"], apiUrl: "/search", loadOnStart: false, paginationPath: "pagination",
    appendParams: { search: "Ju" }, noDataTemplate: "EMPTY",
    httpFetch: (_url, options) => {
      const request = deferred();
      pending.push({ ...request, options });
      return request.promise;
    },
    ...extra
  };
  const reactiveProps = legacy ? Vue.observable(props) : Vue.reactive(props);
  const target = document.createElement("div");
  document.body.appendChild(target);
  let instance;
  let owner;
  const handlers = {};
  for (const name of ["loading", "load-success", "load-error", "pagination-data", "loaded"]) {
    handlers[`vuetable:${name}`] = (...args) => { events.push({ name, args }); onEvent(name, args); };
  }
  if (legacy) {
    owner = new Vue({ render (createElement) { return createElement(component, { props: reactiveProps, ref: "table", on: handlers }); } }).$mount(target);
    instance = owner.$refs.table;
  } else {
    const listeners = Object.fromEntries(Object.entries(handlers).map(([name, handler]) => [`on${name[0].toUpperCase()}${name.slice(1)}`, handler]));
    owner = Vue.createApp({ render: () => Vue.h(component, { ...reactiveProps, ...listeners, ref: value => { if (value) instance = value; } }) });
    owner.mount(target);
  }
  return { instance, pending, events, props: reactiveProps, destroy () {
    if (legacy) { owner.$destroy(); owner.$el.remove(); }
    else { owner.unmount(); target.remove(); }
  } };
}

async function verify () {
  const components = [{ name: "generic", component: library.default }];
  if (!legacy) components.push({ name: "factory", component: library.createVuetable() });
  for (const { name, component } of components) {
    const context = mountTable(component);
    const { instance, pending, events, props } = context;
    const oldRequest = instance.refresh();
    props.appendParams.search = "Junaid";
    const latestRequest = instance.refresh();
    assert.deepEqual(pending.map(request => request.options.params.search), ["Ju", "Junaid"]);
    pending[1].resolve(response([]));
    await latestRequest;
    await Vue.nextTick();
    const completed = events.length;
    pending[0].resolve(response([{ id: 1, name: "STALE Ju result" }]));
    await oldRequest;
    await Vue.nextTick();
    assert.deepEqual(instance.tableData, [], "Late old response must not restore rows");
    assert.equal(instance.tablePagination.total, 0, "Late old pagination must not replace the empty result");
    assert.equal(events.length, completed, "Stale response must not emit completion events");
    assert.match(instance.$el.textContent, /EMPTY/);
    const staleFailure = instance.refresh();
    const newest = instance.refresh();
    const beforeFailure = events.length;
    pending[2].reject(new Error("obsolete failure"));
    await staleFailure;
    assert.equal(events.length, beforeFailure, "Stale failure must not complete the current loading cycle");
    pending[3].resolve(response([{ id: 2, name: "LATEST" }]));
    await newest;
    await Vue.nextTick();
    assert.equal(instance.tableData[0].name, "LATEST");
    const afterDestroy = instance.refresh();
    context.destroy();
    const beforeDestroyedResponse = events.length;
    pending[4].resolve(response([{ id: 3, name: "DESTROYED" }]));
    await afterDestroy;
    await Vue.nextTick();
    assert.equal(instance.tableData[0].name, "LATEST", "Unmounted table must not accept pending responses");
    assert.equal(events.length, beforeDestroyedResponse);

    const callbacks = mountTable(component);
    let obsoleteCalls = 0;
    const obsolete = callbacks.instance.loadData(() => { obsoleteCalls++; });
    const currentResponse = response([{ id: 4, name: "CALLBACK" }]);
    const current = callbacks.instance.loadData(value => value.data.data[0].name);
    const raw = callbacks.instance.instanceFetch;
    callbacks.pending[0].resolve(response([]));
    await obsolete;
    assert.equal(obsoleteCalls, 0);
    callbacks.pending[1].resolve(currentResponse);
    assert.equal(await current, "CALLBACK", "Current custom callback return value must remain intact");
    assert.equal(await raw, currentResponse, "instanceFetch must remain the raw transport promise");
    callbacks.destroy();

    for (const action of ["setData", "resetData"]) {
      const local = mountTable(component);
      const remote = local.instance.refresh();
      if (action === "setData") local.instance.setData([{ id: 5, name: "LOCAL" }]);
      else local.instance.resetData();
      const expectedRows = action === "setData" ? [{ id: 5, name: "LOCAL" }] : null;
      const beforeRemote = local.events.length;
      local.pending[0].resolve(response([{ id: 6, name: "OBSOLETE REMOTE" }]));
      await remote;
      await Vue.nextTick();
      assert.deepEqual(local.instance.tableData, expectedRows, `${action} must supersede pending API data`);
      assert.equal(local.events.length, beforeRemote);
      local.destroy();
    }

    let reentrant;
    let replacement;
    let replaceOnce = true;
    reentrant = mountTable(component, {}, event => {
      if (event === "load-success" && replaceOnce) {
        replaceOnce = false;
        replacement = reentrant.instance.refresh();
      }
    });
    const interrupted = reentrant.instance.refresh();
    reentrant.pending[0].resolve(response([{ id: 7, name: "INTERRUPTED" }]));
    await interrupted;
    await Vue.nextTick();
    assert.equal(reentrant.instance.tableData, null, "Reentrant loading must stop the interrupted success before state writes");
    assert.equal(reentrant.events.filter(event => event.name === "loaded").length, 0);
    reentrant.pending[1].resolve(response([{ id: 8, name: "REENTRANT LATEST" }]));
    await replacement;
    await Vue.nextTick();
    assert.equal(reentrant.instance.tableData[0].name, "REENTRANT LATEST");
    reentrant.destroy();

    const managers = [];
    const managed = mountTable(component, { apiMode: false, dataManager: () => {
      const operation = deferred();
      managers.push(operation);
      return operation.promise;
    } });
    managed.instance.reload();
    managed.instance.reload();
    managers[1].resolve([{ id: 9, name: "LATEST MANAGER" }]);
    await managers[1].promise;
    await Vue.nextTick();
    managers[0].resolve([{ id: 10, name: "OBSOLETE MANAGER" }]);
    await managers[0].promise;
    await Vue.nextTick();
    assert.equal(managed.instance.tableData[0].name, "LATEST MANAGER");
    managed.destroy();

    const axios = require("axios");
    const originalPost = axios.post;
    const posts = [];
    axios.post = (url, body, options) => {
      posts.push({ url, body, options });
      return Promise.resolve(response([]));
    };
    const httpOptions = { headers: { "X-Test": "preserved" } };
    const post = mountTable(component, { httpFetch: undefined, httpMethod: "post", httpOptions });
    try {
      const firstPost = post.instance.refresh();
      post.props.appendParams.search = "Junaid";
      const secondPost = post.instance.refresh();
      await Promise.all([firstPost, secondPost]);
      assert.deepEqual(posts.map(request => request.body.search), ["Ju", "Junaid"]);
      assert.ok(posts.every(request => !("params" in request.options)));
      assert.deepEqual(httpOptions, { headers: { "X-Test": "preserved" } }, "Transport options must not be mutated");
    } finally {
      axios.post = originalPost;
      post.destroy();
    }
    console.log(`PASS request concurrency #618: ordering, events, lifecycle, callbacks, local overrides, reentrancy, managers and POST options on Vue ${Vue.version} ${name}`);
  }
}

verify().catch(error => { console.error(error); process.exitCode = 1; });
