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

    for (const [name, value] of [["apiUrl", "/renamed"], ["perPage", 25]]) {
      const sent = [];
      const options = Object.freeze({ headers: Object.freeze({ "X-Test": "second" }) });
      const combined = mountTable(component, {
        perPage: 10, httpOptions: { headers: { "X-Test": "first" } },
        httpFetch: (url, request) => { sent.push({ apiUrl: url, perPage: request.params.per_page, header: request.headers["X-Test"] }); return Promise.resolve(response([])); }
      });
      combined.props[name] = value;
      combined.props.httpOptions = options;
      await Vue.nextTick();
      await Vue.nextTick();
      assert.deepEqual(sent.map(request => [request[name], request.header]), [[value, "second"]], `${name} and httpOptions changed together must share one request`);
      assert.deepEqual(options, { headers: { "X-Test": "second" } });
      combined.instance.optionsHttp = { headers: { "X-Test": "exposed" } };
      combined.instance.refresh();
      assert.equal(sent[1].header, "exposed", "Exposed optionsHttp writes must reach the next request");
      combined.props[name] = name === "perPage" ? 50 : "/final";
      combined.props.httpOptions = { headers: { "X-Test": "third" } };
      await Vue.nextTick();
      await Vue.nextTick();
      assert.deepEqual(sent.slice(2).map(request => request.header), ["third"], "New httpOptions must replace an exposed write");
      combined.destroy();
    }

    const search = new URLSearchParams([["status", "open"], ["status", "paused"], ["search", "old"]]);
    const custom = mountTable(component, { queryParams: () => search });
    custom.instance.refresh();
    const sentSearch = custom.pending[0].options.params;
    assert.ok(sentSearch instanceof URLSearchParams && sentSearch !== search, "The transport must receive a URLSearchParams copy");
    assert.equal(sentSearch.toString(), "status=open&status=paused&search=Ju", "Append values must replace URLSearchParams entries");
    assert.equal("search" in sentSearch, false, "Append values must not become object properties");
    assert.equal(search.toString(), "status=open&status=paused&search=old", "The caller's URLSearchParams must not change");
    custom.props.appendParams = {};
    await Vue.nextTick();
    custom.instance.refresh();
    assert.equal(custom.pending[1].options.params.toString(), "status=open&status=paused&search=old", "Removed append values must not stay");
    custom.destroy();

    const rowSources = {
      "API": body => ({ httpFetch: () => Promise.resolve({ data: body }) }),
      "transform": body => ({ httpFetch: () => Promise.resolve({ data: { wrapped: body } }), transform: raw => raw.wrapped }),
      "setData": () => ({ apiMode: false }),
      "data prop": body => ({ apiMode: false, data: body }),
      "sync manager": body => ({ apiMode: false, dataManager: () => body }),
      "async manager": body => ({ apiMode: false, dataManager: () => Promise.resolve(body) })
    };
    const loadRows = async (source, rows) => {
      const body = { data: rows, pagination: { ...response([{ id: 1 }]).data.pagination, total: 2 } };
      const context = mountTable(component, rowSources[source](body));
      if (source === "setData") context.instance.setData(body);
      else if (source !== "data prop") context.instance.reload();
      await new Promise(resolve => setTimeout(resolve, 0));
      return context;
    };
    const originalError = console.error;
    for (const source of Object.keys(rowSources)) {
      const firstRow = { id: 1, name: "DICTIONARY FIRST" };
      const secondRow = { id: 2, name: "DICTIONARY SECOND" };
      const dictionary = await loadRows(source, { 7: secondRow, 0: firstRow });
      assert.ok(Array.isArray(dictionary.instance.tableData), `${source} dictionary rows must become an array`);
      const rawRows = Array.from(dictionary.instance.tableData, row => legacy ? row : Vue.toRaw(row));
      assert.ok(rawRows.length === 2 && rawRows[0] === firstRow && rawRows[1] === secondRow, `${source} must keep the original row objects`);
      assert.deepEqual(Array.from(dictionary.instance.$el.querySelectorAll("tbody td"), cell => cell.textContent.trim()), ["DICTIONARY FIRST", "DICTIONARY SECOND"]);
      assert.equal(dictionary.instance.tablePagination.total, 2);
      dictionary.destroy();

      const emptyRows = await loadRows(source, {});
      assert.equal(emptyRows.instance.tableData.length, 0, `${source} empty dictionary must be an empty page`);
      assert.match(emptyRows.instance.$el.textContent, /EMPTY/);
      emptyRows.destroy();

      const messages = [];
      console.error = message => { messages.push(String(message)); };
      try {
        const malformed = await loadRows(source, { 0: firstRow, total: 1 });
        assert.equal(malformed.instance.tableData, null, `${source} must not show part of a malformed dictionary`);
        assert.match(malformed.instance.$el.textContent, /EMPTY/);
        assert.equal(malformed.events.filter(event => event.name === "load-error").length, 0);
        malformed.destroy();
      } finally {
        console.error = originalError;
      }
      assert.equal(messages.filter(message => message.includes("data-path data must contain")).length, 1, `${source} must warn once: ${messages.join("; ")}`);
    }

    class Filters { constructor () { this.status = "open"; } }
    const filters = Object.freeze(new Filters());
    const copied = mountTable(component, { queryParams: () => filters });
    copied.instance.refresh();
    assert.deepEqual({ ...copied.pending[0].options.params }, { status: "open", search: "Ju" }, "Other query objects keep their shallow copy");
    assert.deepEqual({ ...filters }, { status: "open" });
    copied.destroy();

    const sorted = mountTable(component, { sortOrder: [] });
    sorted.props.sortOrder.push({ field: "name", direction: "asc" });
    sorted.instance.refresh();
    assert.equal(sorted.pending[0].options.params.sort, "name|asc", "An in-place sort push must not send an undefined field");
    sorted.destroy();

    const axios = require("axios");
    const wired = { pages: [], last: "10", table: null, pager: null };
    const wiredProps = {
      fields: ["name"], apiUrl: "/pages", loadOnStart: false, paginationPath: "pagination",
      httpFetch: (_url, options) => {
        wired.pages.push(options.params.page);
        const pagination = { ...response([{ id: 1 }]).data.pagination, current_page: String(options.params.page), last_page: wired.last };
        return Promise.resolve({ data: { data: [{ id: 1, name: "ROW" }], pagination } });
      }
    };
    const updatePager = data => wired.pager.setPaginationData(data);
    const changePage = page => wired.table.changePage(page);
    const wiredRoot = document.body.appendChild(document.createElement("div"));
    const wiredTarget = wiredRoot.appendChild(document.createElement("div"));
    let wiredOwner;
    if (legacy) {
      wiredOwner = new Vue({ render (createElement) { return createElement("div", [
        createElement(component, { ref: "table", props: wiredProps, on: { "vuetable:pagination-data": updatePager } }),
        createElement(library.VuetablePagination, { ref: "pager", on: { "vuetable-pagination:change-page": changePage } })
      ]); } }).$mount(wiredTarget);
      Object.assign(wired, wiredOwner.$refs);
    } else {
      wiredOwner = Vue.createApp({ render: () => Vue.h("div", [
        Vue.h(component, { ...wiredProps, ref: value => { wired.table = value; }, "onVuetable:pagination-data": updatePager }),
        Vue.h(library.VuetablePagination, { ref: value => { wired.pager = value; }, "onVuetable-pagination:change-page": changePage })
      ]) });
      wiredOwner.mount(wiredTarget);
    }
    const settlePages = () => new Promise(resolve => setTimeout(resolve, 0));
    const press = async label => { wiredRoot.querySelector(`[aria-label="${label}"]`).click(); await settlePages(); };
    wired.table.refresh();
    await settlePages();
    wired.last = "11";
    await press("Last page");
    await press("Next page");
    await press("Next page");
    assert.deepEqual(wired.pages, [1, "10", 11], "Next after Last must add one page and stop at the last page");
    changePage("3");
    await settlePages();
    await press("Next page");
    assert.deepEqual(wired.pages.slice(3), ["3", 4], "A string changePage must load and Next must continue from it");
    if (legacy) wiredOwner.$destroy();
    else wiredOwner.unmount();
    wiredRoot.remove();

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
      const direct = new URLSearchParams([["status", "open"], ["status", "paused"]]);
      const directPost = post.instance.fetch("/search", { params: direct });
      direct.set("status", "changed");
      await directPost;
      assert.ok(posts[2].body instanceof URLSearchParams && posts[2].body !== direct, "POST must send a URLSearchParams copy");
      assert.equal(posts[2].body.toString(), "status=open&status=paused");
    } finally {
      axios.post = originalPost;
      post.destroy();
    }
    console.log(`PASS request concurrency #618: ordering, events, lifecycle, callbacks, local overrides, reentrancy, managers, row dictionaries, query copies and POST options on Vue ${Vue.version} ${name}`);
  }
}

verify().catch(error => { console.error(error); process.exitCode = 1; });
