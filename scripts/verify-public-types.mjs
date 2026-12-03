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
import LeanVue2, * as leanVue2 from "vuetable-next/vue2/table";
import tailwind, { tailwind as namedTailwind } from "vuetable-next/themes/tailwind";
const leanVue2HasNoInstall: "install" extends keyof typeof LeanVue2 ? false : true = true;
const leanVue2ModuleHasNoInstall: "install" extends keyof typeof leanVue2 ? false : true = true;
const leanVue2Instance: VuetableInstance = new LeanVue2();
const portableLeanColumn: typeof leanVue2.VuetableColumn = leanVue2.VuetableColumn;
leanVue2Instance.reload();
export { leanVue2HasNoInstall, leanVue2ModuleHasNoInstall, portableLeanColumn, tailwind, namedTailwind };
import { VuetableColumn, VuetableColumnProps, VuetableColumnCellScope, VuetableColumnHeaderScope } from "vuetable-next";
import type { VuetableColumnGroup, VuetableTableSlotScope, VuetableTableScope, VuetableGroupValue, VuetableProps } from "vuetable-next";
import type { VuetableField, VuetablePaginationData } from "vuetable-next";
interface Campaign { id: number; name: string; }
const typedFields: VuetableField[] = [{ name: "name", title: "Campaign" }];
const typedTableProps: VuetableProps = { fields: typedFields, apiMode: false };
declare const typedPagination: VuetablePaginationData;
const typedCurrentPage: number = typedPagination.current_page;
function campaignLabel(scope: VuetableColumnCellScope<Campaign>): string { return scope.row.name; }
export { typedTableProps, typedCurrentPage, campaignLabel };
declare const tableScope: VuetableTableSlotScope;
const slotRecord: Record<string, unknown> = tableScope;
const compatibleScope: VuetableTableScope = tableScope;
const firstGroup: VuetableColumnGroup | undefined = tableScope.groups[0];
const groupValue: VuetableGroupValue | undefined = firstGroup?.value;
const groupingProps: VuetableProps = { groupBy: "group" };
const preservedOrderProps: VuetableProps = { fixedMode: "in-place" };
export { preservedOrderProps };
const groupColumnProps: VuetableColumnProps = { field: "id", group: 0 };
const fixedColumnProps: VuetableColumnProps = { field: "id", fixed: "left", fixedOrder: 2 };
// @ts-expect-error Fixed sides are physical left/right, not arbitrary strings.
const invalidFixedColumn: VuetableColumnProps = { field: "id", fixed: "center" };
const fixedCellProps = tableScope.getCellProps(tableScope.visibleFields[0], "footer");
const fixedSpanProps = tableScope.getSpanProps(tableScope.headerGroups[0].fields, "header");
export { fixedColumnProps, invalidFixedColumn, fixedCellProps, fixedSpanProps };
export { groupValue, groupingProps, groupColumnProps, compatibleScope, slotRecord };
import { VuetableColumn as ExplicitColumn, VuetableColumnProps as ExplicitColumnProps } from "vuetable-next/vue2";
const columnProps: VuetableColumnProps = { field: "name", sortable: true, width: "180px" };
const explicitColumnProps: ExplicitColumnProps = columnProps;
declare const cellScope: VuetableColumnCellScope<{ name: string }>;
declare const headerScope: VuetableColumnHeaderScope;
const cellName: string = cellScope.row.name;
const columnIndex: number = headerScope.index;
// @ts-expect-error A declaration requires a field name.
const missingField: VuetableColumnProps = {};
export { VuetableColumn, ExplicitColumn, explicitColumnProps, cellName, columnIndex, missingField };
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
import LeanVue3, * as leanVue3 from "vuetable-next/vue3/table";
type ExplicitProperties<Value> = {
  [Property in keyof Value as string extends Property ? never : number extends Property ? never : symbol extends Property ? never : Property]: Value[Property];
};
const leanVue3HasNoInstall: "install" extends keyof ExplicitProperties<typeof LeanVue3> ? false : true = true;
const richVue3HasInstall: "install" extends keyof ExplicitProperties<typeof RichVue3> ? true : false = true;
const leanVue3ModuleHasNoInstall: "install" extends keyof typeof leanVue3 ? false : true = true;
createApp({}).component("LeanTable", LeanVue3).component("LeanColumn", leanVue3.VuetableColumn);
export { leanVue3HasNoInstall, richVue3HasInstall, leanVue3ModuleHasNoInstall };
import { VuetableColumn as NativeColumn, VuetableColumnProps as NativeColumnProps, VuetableColumnCellScope as NativeCellScope, VuetableColumnHeaderScope as NativeHeaderScope } from "vuetable-next/vue3";
import type { VuetableTableSlotScope as NativeTableScope, VuetableColumnGroup as NativeGroup } from "vuetable-next/vue3";
declare const nativeScope: NativeTableScope;
const nativeSlotRecord: Record<string, unknown> = nativeScope;
const nativeFixedCell = nativeScope.getCellProps(nativeScope.visibleFields[0], "body");
const nativeFixedSpan = nativeScope.getSpanProps(nativeScope.headerGroups[0].fields, "header");
export { nativeFixedCell, nativeFixedSpan };
const nativeGroup: NativeGroup | undefined = nativeScope.groups[0];
const nativeGroupValue: string | number | null | undefined = nativeGroup?.value;
export { nativeGroupValue, nativeSlotRecord };
const nativeColumnProps: NativeColumnProps = columnProps;
declare const nativeCell: NativeCellScope<{ name: string }>;
declare const nativeHeader: NativeHeaderScope;
const nativeName: string = nativeCell.row.name;
const nativeIndex: number = nativeHeader.index;
createApp({}).component("VuetableColumn", NativeColumn);
h(NativeColumn, nativeColumnProps);
export { nativeName, nativeIndex };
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
import LeanVue2 from "vuetable-next/vue2/table";
const leanHasNoInstall: "install" extends keyof typeof LeanVue2 ? false : true = true;
const leanInstance: root.VuetableInstance = new LeanVue2();
void [leanHasNoInstall, leanInstance];
for (const entry of [root, vue2]) {
  const declaration: root.VuetableColumnProps = { field: "name", width: "180px" };
  const column = new entry.VuetableColumn();
  const fieldName: string = column.$props.field;
  void [declaration, fieldName];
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
