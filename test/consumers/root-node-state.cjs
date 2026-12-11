const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { createRequire } = require("node:module");
const { join } = require("node:path");
const tooling = createRequire(join(process.argv[2], "package.json"));
const directory = process.argv[3];
const consumer = createRequire(join(directory, "package.json"));
const dom = new (tooling("jsdom").JSDOM)(readFileSync(join(directory, "root-browser.html"), "utf8"), {
  url: "http://localhost/", pretendToBeVisual: true
});
for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement"]) {
  Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
}
async function verify () {
  const axiosFilename = consumer.resolve("axios");
  const Vue = consumer("vue");
  const legacy = Vue.version.startsWith("2.");
  const library = consumer("vuetable-next");
  const props = { fields: ["name"], apiUrl: "/root-optimization-api", loadOnStart: false, paginationPath: "pagination" };
  let instance;
  let owner;
  if (legacy) {
    owner = new Vue({ render: createElement => createElement(library.default, { props, ref: "table" }) }).$mount("#root-table");
    instance = owner.$refs.table;
  } else {
    owner = Vue.createApp({ render: () => Vue.h(library.default, { ...props, ref: value => { instance = value; } }) });
    owner.mount("#root-table");
  }
  assert.equal(consumer.cache[axiosFilename], undefined, "Synchronous local mounting must not require Axios");
  assert.ok(instance, "The CommonJS root must mount synchronously");
  const api = consumer("./root-browser-api.cjs")();
  await instance.reload();
  await Vue.nextTick();
  assert.equal(api.requests.length, 1);
  assert.equal(api.requests[0].header, "same-singleton");
  assert.match(instance.$el.textContent, /Default Axios API row/);
  assert.ok(consumer.cache[axiosFilename], "Default transport must load the consumer's CommonJS Axios singleton");
  api.restore();
  if (legacy) owner.$destroy();
  else owner.unmount();
  console.log(`PASS Node CommonJS default transport, deferred require and consumer interceptor on Vue ${Vue.version}`);
  dom.window.close();
}
verify().catch(error => { console.error(error); dom.window.close(); process.exitCode = 1; });
