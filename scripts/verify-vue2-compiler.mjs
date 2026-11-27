import assert from "node:assert/strict";
import process from "node:process";
import { loadConfigFromFile } from "vite";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";

process.env.VUETABLE_TARGET = "vue2";
const configFile = fileURLToPath(new URL("../vite.config.ts", import.meta.url));
const loaded = await loadConfigFromFile({ command: "build", mode: "production" }, configFile);
const compiler = loaded.config.plugins.find(plugin => plugin.name === "vuetable-vue2-sfc");
assert.ok(compiler);
const source = `<template><div>{{ message }}</div></template>
<script lang="ts">import { defineComponent } from "vue-demi";
export default defineComponent({ setup() { const message: string = "portable"; return { message }; } });</script>
<style scoped>div { color: red; }</style>`;
const result = await compiler.transform(source, "/probe.vue");
assert.match(result.code, /component\.render = render/);
assert.match(result.code, /component\._scopeId = "data-v-/);
assert.match(result.code, /_vm\.message/);
assert.doesNotMatch(result.code, /message: string/);
assert.doesNotMatch(result.code, /createElementVNode|openBlock/);
const keyedLoop = await compiler.transform(`<template><table><tbody>
<template v-for="(item, index) in rows" :key="item.id">
<tr><td>{{ item.name }}</td></tr>
<template v-if="details"><transition :key="index"><tr v-if="item.visible"><td>Detail</td></tr></transition></template>
</template></tbody></table></template>`, "/keyed-loop.vue");
const Vue2 = createRequire(import.meta.url)("vue2");
const loopComponent = new Function(`${keyedLoop.code.replace("export default component;", "")}\nreturn component;`)();
const loop = new Vue2({
  ...loopComponent,
  data: () => ({ rows: [{ id: "first", name: "First", visible: true }, { id: "second", name: "Second", visible: true }], details: true })
});
const loopBody = loop._render().children[0];
assert.equal(loopBody.tag, "tbody");
const loopRows = loopBody.children.filter(child => child.tag);
assert.deepEqual(loopRows.filter(child => child.tag === "tr").map(child => child.key), ["first:0", "second:0"]);
assert.match(keyedLoop.code, /key:\(item\.id\) \+ ["']:1\.0["'] \+ ["']:["'] \+ \(index\)/);
assert.deepEqual(loopRows.filter(child => child.tag === "tr").map(child => child.children[0].children[0].text), ["First", "Second"]);
assert.equal((keyedLoop.code.match(/_c\(['"]tbody['"]/g) || []).length, 1);
loop.$destroy();
await assert.rejects(compiler.transform("<script setup>const message = 1;</script>", "/probe.vue"), /ordinary setup/);
await assert.rejects(compiler.transform("<template><div></template>", "/probe.vue"));
const components = new URL("../src/components/", import.meta.url);
for (const filename of readdirSync(components).filter(name => name.endsWith(".vue"))) {
  const sourceFile = new URL(filename, components);
  const compiled = await compiler.transform(readFileSync(sourceFile, "utf8"), fileURLToPath(sourceFile));
  assert.ok(compiled.code, filename);
}
console.log("Vue 2.6 render compilation, TypeScript stripping, scoping and unsupported input checks passed.");
