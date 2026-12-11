const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { createRequire } = require("node:module");
const { join } = require("node:path");
const { pathToFileURL } = require("node:url");
const tooling = createRequire(join(process.argv[2], "package.json"));
const directory = process.argv[3];
const { JSDOM, ResourceLoader, VirtualConsole } = tooling("jsdom");
const loaded = [];
class Loader extends ResourceLoader {
  fetch (url, options) {
    loaded.push(url);
    return super.fetch(url, options);
  }
}
const failures = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on("jsdomError", error => failures.push(error));
const html = readFileSync(join(directory, "root-browser.html"), "utf8")
  .replace('<script type="module" src="./root-browser.js"></script>', '<script src="./root-webpack.js"></script>');
const dom = new JSDOM(html, {
  url: pathToFileURL(join(directory, "root-webpack.html")).href,
  pretendToBeVisual: true, runScripts: "dangerously", resources: new Loader(), virtualConsole
});
async function verify () {
  await new Promise(resolve => dom.window.addEventListener("load", resolve, { once: true }));
  assert.deepEqual(failures, []);
  assert.equal(dom.window.rootImportResult.phase, "initial");
  assert.equal(dom.window.rootImportResult.identities, true);
  assert.equal(dom.window.rootImportResult.synchronous, true);
  assert.equal(loaded.length, 1, "Local rendering must not load the Axios chunk");
  const result = await dom.window.rootImportQa.api();
  assert.equal(result.errors.length, 0);
  assert.equal(result.requests.length, 1);
  assert.equal(result.requests[0].header, "same-singleton");
  assert.match(result.text, /Default Axios API row/);
  assert.ok(loaded.some(url => /root-webpack-\d+\.js$/.test(url)), "Webpack must load its real async scripts");
  assert.deepEqual(failures, []);
  console.log(`PASS Webpack actual browser script loading and root Axios singleton on Vue ${result.vue}`);
  dom.window.close();
}
verify().catch(error => { console.error(error); dom.window.close(); process.exitCode = 1; });
