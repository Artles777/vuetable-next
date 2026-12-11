import assert from "node:assert/strict";
import process from "node:process";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const directory = resolve(process.argv[2]);
const require = createRequire(join(directory, "package.json"));
const runtime = require("vue/package.json").version.startsWith("2.") ? "vue2" : "vue3";
const packageDirectory = dirname(require.resolve("vuetable-dnd/package.json"));
assert.equal(typeof globalThis.document, "undefined", "Identity checks must run without a DOM");
assert.throws(() => require.resolve("sortablejs"), { code: "MODULE_NOT_FOUND" });
const generic = require("vuetable-dnd");
const explicit = require(`vuetable-dnd/${runtime}`);
const imported = await import(pathToFileURL(join(packageDirectory, "dist/dnd.js")).href);
const physical = await import(pathToFileURL(join(packageDirectory, "dnd.js")).href);
for (const name of ["useRowDrag", "useColumnDrag", "VuetableDraggable"]) {
  assert.ok(generic[name], `Missing ${name}`);
  assert.equal(generic[name], explicit[name], `${name}: generic/explicit CJS identity changed`);
  assert.equal(generic[name], imported[name], `${name}: generic CJS/ESM identity changed`);
  assert.equal(generic[name], physical[name], `${name}: physical shim identity changed`);
}
assert.equal(typeof imported.VuetableDraggable.setup, "function", "The wrapper must be available synchronously");
assert.equal(typeof imported.VuetableDraggable.then, "undefined", "The wrapper must not become a Promise");
assert.equal(typeof imported.useRowDrag, "function");
assert.equal(typeof imported.useColumnDrag, "function");
assert.ok(!Object.keys(require.cache).some(filename => filename.includes("/sortablejs/")), "Import alone must not evaluate Sortable");
console.log(`PASS ${runtime} no-peer synchronous DnD identity through CJS, ESM and physical shim`);
