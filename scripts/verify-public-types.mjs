import assert from "node:assert/strict";
import process from "node:process";
import { readFile, writeFile, unlink } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

assert.ok(process.argv.length > 2, "Pass freshly installed packed consumer directories");
const compiler = fileURLToPath(new URL("../node_modules/typescript/bin/tsc", import.meta.url));
for (const directory of process.argv.slice(2)) {
  const fixture = join(directory, "vuetable-public-types-check.ts");
  const vue = JSON.parse(await readFile(join(directory, "node_modules/vue/package.json"), "utf8"));
  await writeFile(fixture, `
import Vuetable, { VuetableInstance, VuetableFieldMixin, VuetableRowHeader, createVuetable, CreateVuetableOptions } from "vuetable-next";
import ExplicitVue2, { createVuetable as createVue2 } from "vuetable-next/vue2";
const factoryOptions: CreateVuetableOptions = { eventPrefix: "audit:", events: ["custom"] };
const Factory = createVuetable(factoryOptions);
const factoryInstance: VuetableInstance = new Factory();
factoryInstance.fireEvent("custom", 42);
createVue2(factoryOptions);
// @ts-expect-error Factory components are not plugins.
Factory.install;
// @ts-expect-error Additional event names are strings.
createVuetable({ events: [42] });
import { useVuetableField, useVuetableFieldCheckbox, useVuetablePagination, useVuetablePaginationInfo } from "vuetable-next";
${vue.version.startsWith("2.6.")
    ? "declare function ref<Value>(value: Value): { value: Value };"
    : 'import { ref, watch } from "vue";'}
const field = useVuetableField({ rowData: { id: 1 }, title: "Title" });
const title: string = field.title.value;
const checkbox = useVuetableFieldCheckbox({ rowData: { id: 1 }, rowField: { name: "select" } });
const selected: boolean = checkbox.isSelected({ id: 1 });
const count: number = checkbox.selectedCount.value;
const indeterminate: boolean = checkbox.isIndeterminate.value;
checkbox.toggleAllCheckbox(new Event("change"));
const pagination = useVuetablePagination({ onEachSide: ref(2), firstPage: () => 1, emit: (_event, page) => { const emitted: string | number = page; void emitted; } });
pagination.setPaginationData({ current_page: 1, last_page: 5 });
pagination.loadPage("next");
pagination.mergeCss();
const windowSize: number = pagination.windowSize.value;
const positional = useVuetablePagination(ref(2), () => 1);
const info = useVuetablePaginationInfo({ noDataTemplate: "Empty", infoTemplate: () => "{total}" });
info.setPaginationData({ from: 1, to: 10, total: 30 });
const text: string = info.paginationInfo.value;
${vue.version.startsWith("2.6.") ? "" : `
watch(() => info.paginationInfo.value, value => { const watchedText: string = value; void watchedText; });
watch(() => pagination.tablePagination.value, value => { const page: number | undefined = value?.current_page; void page; });
`}
useVuetablePaginationInfo(() => "Empty", ref("{total}"));
export { title, selected, count, indeterminate, windowSize, positional, text };
const table: VuetableInstance = new Vuetable();
table.reload();
table.setData([{ id: 1 }]);
table.fireEvent("checkbox-toggled-custom", true, { id: 1 });
const explicit: VuetableInstance = new ExplicitVue2();
explicit.clearSelectedValues();
export { VuetableFieldMixin, VuetableRowHeader, table, explicit };
${vue.version.startsWith("2.") ? `
import Vue from "vue";
Vue.use(Vuetable);
Vue.component("Vuetable", Vuetable);
new Vue({ mixins: [VuetableFieldMixin], render: createElement => createElement(Vuetable, { props: { fields: ["id"] } }) });
` : `
import { createApp, defineComponent, h } from "vue";
createApp({}).use(Vuetable).component("Vuetable", Vuetable);
defineComponent({ mixins: [VuetableFieldMixin], render() { return h(Vuetable, { fields: ["id"] }); } });
import RichVue3, { createVuetable as createVue3, CreateVuetableOptions as NativeFactoryOptions } from "vuetable-next/vue3";
const nativeFactoryOptions: NativeFactoryOptions = factoryOptions;
const NativeFactory = createVue3(nativeFactoryOptions);
createApp({}).component("Factory", NativeFactory).component("PortableFactory", Factory);
const nativeTable: InstanceType<typeof RichVue3> = new NativeFactory();
nativeTable.fireEvent("custom", 42);
import { useVuetablePagination as useNativePagination, useVuetablePaginationInfo as useNativeInfo } from "vuetable-next/vue3";
import type { Ref, ComputedRef } from "vue";
createApp({}).use(RichVue3);
const nativePagination = useNativePagination();
const nativeInfo = useNativeInfo();
const nativeWindow: ComputedRef<number> = nativePagination.windowSize;
const nativePrefix: Ref<string> = nativePagination.eventPrefix;
watch(nativePagination.tablePagination, value => { const page: number | undefined = value?.current_page; void page; });
watch(nativeInfo.paginationInfo, value => { const watchedText: string = value; void watchedText; });
void nativeWindow;
void nativePrefix;
`}
`);
  try {
    const result = spawnSync(process.execPath, [compiler, "--noEmit", "--strict", "--skipLibCheck", "false",
      "--module", "esnext", "--moduleResolution", "node", "--target", "es2020", "--lib", "es2020,dom", fixture], {
      stdio: "inherit", cwd: directory
    });
    assert.equal(result.status, 0, `Portable public declarations failed: ${directory}`);
  } finally {
    await unlink(fixture);
  }
  console.log(`PASS portable declarations: ${directory}`);
  const nodeNextFixture = join(directory, "vuetable-public-types-check.mts");
  await writeFile(nodeNextFixture, `
import * as root from "vuetable-next";
import * as vue2 from "vuetable-next/vue2";
for (const entry of [root, vue2]) {
  const options: root.CreateVuetableOptions = { eventPrefix: "", events: ["click"] };
  const Factory = entry.createVuetable(options);
  const instance: root.VuetableInstance = new Factory();
  instance.reload();
  const title: string = entry.useVuetableField({ title: "Title" }).title.value;
  const checkbox = entry.useVuetableFieldCheckbox({ rowData: { id: 1 } });
  const selected: boolean = checkbox.isSelected({ id: 1 });
  const header: boolean = checkbox.isHeader.value;
  const windowSize: number = entry.useVuetablePagination().windowSize.value;
  const text: string = entry.useVuetablePaginationInfo().paginationInfo.value;
  void [title, selected, header, windowSize, text];
}
`);
  try {
    const result = spawnSync(process.execPath, [compiler, "--noEmit", "--strict", "--skipLibCheck", "false",
      "--module", "NodeNext", "--moduleResolution", "NodeNext", "--target", "es2020", "--lib", "es2020,dom", nodeNextFixture], {
      stdio: "inherit", cwd: directory
    });
    assert.equal(result.status, 0, `NodeNext portable public declarations failed: ${directory}`);
  } finally {
    await unlink(nodeNextFixture);
  }
  console.log(`PASS NodeNext portable declarations: ${directory}`);
}
