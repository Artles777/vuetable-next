const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { createRequire } = require("node:module");
const { join, resolve, dirname } = require("node:path");
const { SourceTextModule } = require("node:vm");
const tooling = createRequire(join(process.argv[2], "package.json"));
const directory = resolve(process.argv[3]);
const dom = new (tooling("jsdom").JSDOM)(readFileSync(join(directory, "root-browser.html"), "utf8"), {
  url: "http://localhost/", pretendToBeVisual: true, runScripts: "outside-only"
});
const modules = new Map();
const dynamicImports = [];
const context = dom.getInternalVMContext();

function getModule (filename) {
  if (modules.has(filename)) return modules.get(filename);
  const module = new SourceTextModule(readFileSync(filename, "utf8"), {
    identifier: filename, context,
    importModuleDynamically: async (specifier, importer) => {
      const path = resolve(dirname(importer.identifier), specifier);
      dynamicImports.push(path);
      const imported = getModule(path);
      if (imported.status === "unlinked") await imported.link(linker);
      if (imported.status === "linked") await imported.evaluate();
      return imported;
    }
  });
  modules.set(filename, module);
  return module;
}
function linker (specifier, importer) {
  return getModule(resolve(dirname(importer.identifier), specifier));
}
async function verify () {
  const module = getModule(join(directory, "root-browser.js"));
  await module.link(linker);
  await module.evaluate();
  const initial = dom.window.rootImportResult;
  assert.equal(initial.phase, "initial");
  assert.equal(initial.identities, true);
  assert.equal(initial.synchronous, true);
  assert.equal(initial.requests.length, 0);
  assert.equal(dynamicImports.length, 0, "Local rendering must not start a dynamic import");
  assert.match(initial.text, /Synchronous local row/);
  await dom.window.rootImportQa.local();
  assert.equal(dynamicImports.length, 0);
  for (let attempt = 1; attempt <= 2; attempt++) {
    const result = await dom.window.rootImportQa.api();
    assert.equal(result.errors.length, 0);
    assert.equal(result.requests.length, attempt, "Each reload must use the consumer adapter");
    assert.equal(result.requests[attempt - 1].header, "same-singleton");
    assert.match(result.text, /Default Axios API row/);
  }
  assert.equal(dynamicImports.filter(path => path.includes("axios-bridge")).length, 1, "The browser must actually load the CJS bridge once");
  await dom.window.rootImportQa.local();
  assert.match(dom.window.rootImportResult.text, /Synchronous local row/);
  console.log(`PASS root split ESM actual module loading, synchronous mount and mixed ESM/CJS Axios identity on Vue ${initial.vue}`);
  dom.window.close();
}
verify().catch(error => { console.error(error); dom.window.close(); process.exitCode = 1; });
