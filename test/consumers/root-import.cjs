const assert = require("node:assert/strict");

async function verify () {
  assert.equal(typeof window, "undefined", "SSR import must run without a DOM");
  const axiosFilename = require.resolve("axios");
  const required = require("vuetable-next");
  const imported = await import("vuetable-next");
  assert.equal(require.cache[axiosFilename], undefined, "Root SSR import must not load Axios");
  assert.equal(imported.default, required.default);
  assert.equal(imported.Vuetable, required.Vuetable);
  assert.equal(imported.default, imported.Vuetable);
  assert.equal(imported.install, required.install);
  assert.equal(imported.default.install, imported.install);
  assert.equal(typeof imported.Vuetable.setup, "function", "The root component must be synchronous");
  for (const name of Object.keys(imported).filter(name => name !== "default")) {
    assert.equal(imported[name], required[name], `Root ESM/CJS identity: ${name}`);
  }
  console.log(`PASS root SSR, synchronous exports and ESM/CJS identities on Vue ${require("vue").version}`);
}

verify().catch(error => { console.error(error); process.exitCode = 1; });
