import assert from "node:assert/strict";
import process from "node:process";
import { readFile, writeFile, unlink } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { existsSync } from "node:fs";

assert.ok(process.argv.length > 2, "Pass freshly installed packed consumer directories");
const compiler = fileURLToPath(new URL("../node_modules/typescript/bin/tsc", import.meta.url));
for (const directory of process.argv.slice(2)) {
  const fixture = join(directory, "vuetable-public-types-check.ts");
  const addonInstalled = existsSync(join(directory, "node_modules/vuetable-dnd/package.json"));
  const vue = JSON.parse(await readFile(join(directory, "node_modules/vue/package.json"), "utf8"));
  await writeFile(fixture, `
${addonInstalled ? `import * as dnd from "vuetable-dnd";
import * as vue2Dnd from "vuetable-dnd/vue2";
import * as vue3Dnd from "vuetable-dnd/vue3";
` : ""}
import { VuetableCheckbox, VuetableCheckboxProps } from "vuetable-next";
import type { VuetableColumnFilters, VuetableColumnFilter, VuetableFilterScope, VuetableFilterParamsMapper, VuetableFilterLabels, VuetableProps as FilterProps, VuetableInstance as FilterInstance } from "vuetable-next";
import type { VuetableColumnFilters as LeanColumnFilters } from "vuetable-next/vue2/table";
interface FilterRecord { id: number; status: string; amount: number; }
const columnFilters: VuetableColumnFilters = { status: Object.freeze(["new", "confirmed"]) };
const leanColumnFilters: LeanColumnFilters = columnFilters;
const amountFilter: VuetableColumnFilter<FilterRecord, number> = {
  options: Object.freeze([{ value: 0, label: "Zero" }]),
  predicate(value, selected, row, field) { return value === row.amount && selected.includes(value) && field.name === "amount"; }
};
const filterMapper: VuetableFilterParamsMapper = state => ({ statuses: state.status ?? [] });
const filterProps: FilterProps<FilterRecord> = {
  fields: [{ name: "amount", filter: amountFilter }], columnFilters,
  initialColumnFilters: {}, filterParams: filterMapper, filterLabels: { unavailable: "Unavailable" },
  dataManager: (_order, _pagination, context) => context?.columnFilters.status ? [] : []
};
const exactFilterLabels: keyof VuetableFilterLabels extends "unavailable" ? true : false = true;
import type { VuetablePaginationData as LegacyPagination, VuetableSortOrder as LegacySortOrder, VuetableColumnProps as FilterColumnProps } from "vuetable-next";
const legacyManager = (order: LegacySortOrder[], pagination: LegacyPagination): FilterRecord[] => order.length && pagination.total ? [] : [];
const legacyRequestProps: FilterProps<FilterRecord> = {
  dataManager: legacyManager,
  appendParams: { range: { from: 1, to: undefined }, tags: ["a", null], skipped: undefined },
  queryParams: (order: LegacySortOrder[], page: number) => ({ page, order: order.map(item => ({ field: item.field })) })
};
const nullableRequestProps: FilterProps = { appendParams: null, dataManager: null };
interface LegacyFilterMetadata { type: string; }
const legacyFilterRecord: LegacyFilterMetadata = { type: "text" };
const legacyFilterFields: FilterProps<FilterRecord>["fields"] = [
  { name: "status", filter: "text" }, { name: "status", filter: true }, { name: "status", filter: ["new"] },
  { name: "status", filter: { type: "text" } }, { name: "status", filter: legacyFilterRecord }, { name: "status", filter: (value: string) => value },
  { name: "status", filter: { options: "new" } }, { name: "status", filter: { options: ["a", "b"] } },
  { name: "status", filter: { options: [{ id: 1, name: "A" }] } }, { name: "status", filter: null },
  { name: "amount", filter: { options: [], predicate: (value, selected, row) => value === row.amount && selected.length > 0 } }
];
const filterColumnProps: FilterColumnProps = { field: "amount", filter: amountFilter };
const strictMapperOutput: { nested: { value: number } } extends ReturnType<VuetableFilterParamsMapper> ? false : true = true;
void [legacyFilterFields, legacyRequestProps, nullableRequestProps, filterColumnProps, strictMapperOutput, exactFilterLabels];
const modelListener: FilterProps["onUpdate:columnFilters"] = next => {
  const accepted: VuetableColumnFilters = next;
  // @ts-expect-error Model snapshots are readonly.
  next.status.push("confirmed");
  void accepted;
};
const modelProps: FilterProps = { "onUpdate:columnFilters": modelListener };
// @ts-expect-error Model callbacks receive filter snapshots, not strings.
const invalidModelProps: FilterProps = { "onUpdate:columnFilters": (next: string) => next };
void [modelProps, invalidModelProps];
declare const filterTable: FilterInstance<FilterRecord>;
const proposedFilter: boolean = filterTable.setColumnFilter("status", ["new"]);
const clearedFilter: boolean = filterTable.clearColumnFilters();
const acceptedFilter: VuetableColumnFilters = filterTable.columnFilters;
declare const filterScope: VuetableFilterScope<FilterRecord>;
const changedScopeFilter: boolean = filterScope.setValue([0, false, ""]);
// @ts-expect-error Filter selections must contain scalars.
const invalidFilterValues: VuetableColumnFilters = { status: [{}] };
// @ts-expect-error Built-in filters require options, not a boolean switch.
const invalidFilterConfiguration: VuetableColumnFilter = true;
// @ts-expect-error Checkbox fields do not support filtering.
const invalidCheckboxFilter: VuetableCheckboxProps = { filter: amountFilter };
// @ts-expect-error Filter setters do not accept null selections.
filterTable.setColumnFilter("status", null);
void [leanColumnFilters, filterProps, proposedFilter, clearedFilter, acceptedFilter, changedScopeFilter, invalidFilterValues, invalidFilterConfiguration, invalidCheckboxFilter];
import { VuetableFilterMixin, useVuetableFilter } from "vuetable-next";
import type { VuetableFilterProps, VuetableFilterResult } from "vuetable-next";
import { VuetableFilterMixin as Vue2FilterMixin, useVuetableFilter as useVue2Filter } from "vuetable-next/vue2";
import type { VuetableFilterProps as Vue2FilterHelperProps, VuetableFilterResult as Vue2FilterHelperResult } from "vuetable-next/vue2";
type HelperFiltering = NonNullable<VuetableFilterProps<FilterRecord>["filtering"]>;
type HelperScope = NonNullable<ReturnType<HelperFiltering["getFilter"]>>;
type HelperRow = HelperScope extends VuetableFilterScope<infer Row> ? Row : never;
declare const helperFiltering: HelperFiltering;
const helperRow: HelperRow = { id: 1, status: "new", amount: 2 };
// @ts-expect-error Helper filtering scopes retain the declared row type.
const invalidHelperRow: HelperRow = { id: "wrong", status: "new", amount: 2 };
const helperProps: VuetableFilterProps<FilterRecord> = { fieldName: "status", filtering: helperFiltering };
const helperNullProps: VuetableFilterProps = { fieldName: "status", filtering: null };
const helperInjectedProps: VuetableFilterProps = { fieldName: "status" };
const helperFilter: VuetableFilterResult = useVuetableFilter(helperProps);
const helperInjectedFilter: VuetableFilterResult = useVuetableFilter({ fieldName: "status" });
const helperAvailable: boolean = helperFilter.filterAvailable.value;
const helperActive: boolean = helperFilter.filterActive.value;
const helperValue: readonly (string | number | boolean)[] = helperFilter.filterValue.value;
const helperOptions: readonly { readonly value: string | number | boolean; readonly label: string }[] = helperFilter.filterOptions.value;
const helperDisabled: boolean = helperFilter.filterDisabled.value;
const helperReason: string | null = helperFilter.filterDisabledReason.value;
const helperChanged: boolean = helperFilter.setFilterValue([0, false, "", 1, "1"]);
const helperReadonlyChanged: boolean = helperFilter.setFilterValue(helperValue);
const helperCleared: boolean = helperFilter.clearFilter();
// @ts-expect-error Filter helper props require a field name.
const missingHelperField: VuetableFilterProps = { filtering: null };
// @ts-expect-error Filter helper field names are strings.
const invalidHelperField: VuetableFilterProps = { fieldName: 1 };
// @ts-expect-error The composable requires a field name.
useVuetableFilter({});
// @ts-expect-error Helper selections must contain scalars.
helperFilter.setFilterValue([{}]);
// @ts-expect-error Helper selections exclude null.
helperFilter.setFilterValue([null]);
// @ts-expect-error Helper selection snapshots are readonly.
helperFilter.filterValue.value.push("new");
// @ts-expect-error Helper selection refs are readonly.
helperFilter.filterValue.value = [];
// @ts-expect-error Helper availability refs are readonly.
helperFilter.filterAvailable.value = false;
// @ts-expect-error Helper option arrays are readonly.
helperFilter.filterOptions.value.push({ value: "new", label: "New" });
// @ts-expect-error Helper option entries are readonly.
helperFilter.filterOptions.value[0].label = "Changed";
const vue2FilterHelperProps: Vue2FilterHelperProps<FilterRecord> = helperProps;
const vue2FilterHelperResult: Vue2FilterHelperResult = helperFilter;
const portableFilterHelper: typeof useVuetableFilter = useVue2Filter;
const portableFilterMixin: typeof VuetableFilterMixin = Vue2FilterMixin;
const leanVue2HasNoFilterHelpers: [Extract<keyof typeof leanVue2, "VuetableFilterMixin" | "useVuetableFilter">] extends [never] ? true : false = true;
void [helperRow, invalidHelperRow, helperNullProps, helperInjectedProps, helperInjectedFilter, helperAvailable, helperActive, helperOptions, helperDisabled, helperReason, helperChanged, helperReadonlyChanged, helperCleared, missingHelperField, invalidHelperField];
void [vue2FilterHelperProps, vue2FilterHelperResult, portableFilterHelper, portableFilterMixin, leanVue2HasNoFilterHelpers];
import { VuetableCheckbox as ExplicitCheckbox, VuetableCheckboxProps as ExplicitCheckboxProps } from "vuetable-next/vue2";
import { VuetableCheckbox as LeanCheckbox, VuetableCheckboxProps as LeanCheckboxProps } from "vuetable-next/vue2/table";
const checkboxProps: VuetableCheckboxProps = { width: "48px", fixed: "left", fixedOrder: 1, visible: false, headerAttrs: { title: "Select" }, class: "selection", headerClass: "heading", cellClass: "cell", group: 0 };
const explicitCheckboxProps: ExplicitCheckboxProps = checkboxProps;
const leanCheckboxProps: LeanCheckboxProps = checkboxProps;
const checkboxInstanceProps: VuetableCheckboxProps = new VuetableCheckbox().$props;
const explicitCheckbox: typeof VuetableCheckbox = ExplicitCheckbox;
const leanCheckbox: typeof VuetableCheckbox = LeanCheckbox;
// @ts-expect-error Checkbox fields are fixed, not configurable.
const invalidCheckboxField: VuetableCheckboxProps = { field: "name" };
// @ts-expect-error Checkbox declarations are never sortable.
const invalidCheckboxSortable: ExplicitCheckboxProps = { sortable: true };
// @ts-expect-error Lean checkbox declarations cannot specify sort fields.
const invalidCheckboxSortField: LeanCheckboxProps = { sortField: "name" };
void [explicitCheckboxProps, leanCheckboxProps, checkboxInstanceProps, explicitCheckbox, leanCheckbox, invalidCheckboxField, invalidCheckboxSortable, invalidCheckboxSortField];
${addonInstalled ? `const portableRowDrag: typeof dnd.useRowDrag = vue2Dnd.useRowDrag;
const portableVue3RowDrag: typeof dnd.useRowDrag = vue3Dnd.useRowDrag;
const portableColumnDrag: typeof dnd.useColumnDrag = vue2Dnd.useColumnDrag;
const portableVue3ColumnDrag: typeof dnd.useColumnDrag = vue3Dnd.useColumnDrag;
const portableDraggable: typeof dnd.VuetableDraggable = vue2Dnd.VuetableDraggable;
const portableVue3Draggable: typeof dnd.VuetableDraggable = vue3Dnd.VuetableDraggable;
export { portableRowDrag, portableVue3RowDrag, portableColumnDrag, portableVue3ColumnDrag, portableDraggable, portableVue3Draggable };
import type { RowDragRef, RowDragTable, RowDragOptions, RowDragResult, RowDragReorderEvent } from "vuetable-dnd";
interface DragRow { id: number; name: string; }
declare const dragTable: RowDragRef<RowDragTable<DragRow> | null>;
const dragOptions: RowDragOptions<DragRow> = {
  disabled: { value: false },
  loading: () => false,
  sortedRowDrag: () => "manual-on-drop",
  canDrag: (row, index) => row.id !== index,
  onReorder(event) {
    const reorder: RowDragReorderEvent<DragRow> = event;
    const rows: DragRow[] = reorder.rows;
    const name: string = reorder.row.name;
    // @ts-expect-error DnD row callbacks retain their declared properties.
    const invalidName: number = reorder.row.name;
    const nextSorting: [] | undefined = reorder.nextSortOrder;
    void [rows, name, invalidName, nextSorting];
  }
};
const drag: RowDragResult = dnd.useRowDrag(dragTable, dragOptions);
const moved: boolean = drag.move(0, 1);
const ready: boolean = drag.ready.value;
const error: Error | null = drag.error.value;
declare const draggableInstance: InstanceType<typeof dnd.VuetableDraggable>;
const wrapperReady: boolean = draggableInstance.ready;
const wrapperError: Error | null = draggableInstance.error;
const wrapperMoved: boolean = draggableInstance.move(0, 1);
const wrapperColumnsReady: boolean = draggableInstance.columns.ready.value;
const wrapperColumnsMoved: boolean = draggableInstance.columns.move(0, 1);
drag.cancel();
drag.refresh();
void [moved, ready, error, wrapperReady, wrapperError, wrapperMoved, wrapperColumnsReady, wrapperColumnsMoved];
import type { ColumnDragRef, ColumnDragTable, ColumnDragOptions, ColumnDragResult } from "vuetable-dnd";
interface DragField { name: string; title: string; }
declare const columnTable: ColumnDragRef<ColumnDragTable<DragField> | null>;
if (columnTable.value) columnTable.value.columnOrder = [];
const columnOptions: ColumnDragOptions<DragField> = {
  canDrag: (field, index) => field.name !== String(index),
  onReorder(event) {
    const fields: DragField[] = event.fields;
    const name: string = fields[0].name;
    const oldIndex: number = event.oldIndex;
    const order: string[] = event.order;
    void [name, oldIndex, order];
  }
};
const columns: ColumnDragResult = dnd.useColumnDrag(columnTable, columnOptions);
const defaultColumns: ColumnDragResult = dnd.useColumnDrag(columnTable);
const observedColumns: ColumnDragResult = dnd.useColumnDrag(columnTable, {});
const columnsMoved: boolean = columns.move(0, 1);
const columnsReady: boolean = columns.ready.value;
const columnsError: Error | null = columns.error.value;
columns.cancel();
columns.refresh();
void [columnsMoved, columnsReady, columnsError, defaultColumns, observedColumns];
` : ""}
import Vuetable, { VuetableInstance, VuetableFieldMixin, VuetableRowHeader, createVuetable, CreateVuetableOptions } from "vuetable-next";
import type { VuetablePaginationSlotScope } from "vuetable-next";
import type { VuetablePaginationSlotScope as Vue2PaginationSlotScope } from "vuetable-next/vue2";
const paginationSlot: VuetablePaginationSlotScope = { page: 0, active: true, disabled: false, onClick: () => {} };
const vue2PaginationSlot: Vue2PaginationSlotScope = paginationSlot;
const paginationSlotPage: number = paginationSlot.page;
const paginationSlotActive: boolean = paginationSlot.active;
const paginationSlotDisabled: boolean = paginationSlot.disabled;
const paginationSlotResult: void = paginationSlot.onClick();
// @ts-expect-error Pagination targets are absolute numbers, not legacy navigation payloads.
const invalidPaginationSlotPage: VuetablePaginationSlotScope = { ...paginationSlot, page: "prev" };
// @ts-expect-error A slot callback takes no page/event argument.
paginationSlot.onClick(1);
// @ts-expect-error Every scope includes its disabled state.
const incompletePaginationSlot: VuetablePaginationSlotScope = { page: 1, active: false, onClick: () => {} };
void [vue2PaginationSlot, paginationSlotPage, paginationSlotActive, paginationSlotDisabled, paginationSlotResult, invalidPaginationSlotPage, incompletePaginationSlot];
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
import type { VuetableHeaderAttrs, VuetableColumnDefinition } from "vuetable-next";
const headerAttrs: VuetableHeaderAttrs = { title: "Hint", "data-qa": false, "aria-level": 0, scope: "col", removed: null, absent: undefined };
const vue2HeaderAttrs: import("vuetable-next/vue2").VuetableHeaderAttrs = headerAttrs;
const leanHeaderAttrs: import("vuetable-next/vue2/table").VuetableHeaderAttrs = headerAttrs;
const headerField: VuetableField = { name: "name", headerAttrs };
const headerColumn: VuetableColumnProps = { field: "name", headerAttrs };
const nullableHeaderField: VuetableField = { name: "name", headerAttrs: null };
const nullableHeaderColumn: VuetableColumnProps = { field: "name", headerAttrs: null };
declare const headerDefinition: VuetableColumnDefinition;
const definitionHeaderAttrs: VuetableHeaderAttrs | null | undefined = headerDefinition.headerAttrs;
// @ts-expect-error Header attributes accept only finite primitive values at runtime, never objects.
const invalidHeaderValue: VuetableHeaderAttrs = { "data-value": { nested: true } };
// @ts-expect-error Header attribute values are static, not callbacks.
const invalidHeaderCallbackValue: VuetableHeaderAttrs = { title: () => "Hint" };
// @ts-expect-error Field headerAttrs is a static object, not a row callback.
const invalidHeaderFieldCallback: VuetableField = { name: "name", headerAttrs: () => ({ title: "Hint" }) };
// @ts-expect-error Column headerAttrs is a static object, not a callback.
const invalidHeaderColumnCallback: VuetableColumnProps = { field: "name", headerAttrs: () => ({ title: "Hint" }) };
// @ts-expect-error Typed column definitions reject callbacks as well.
const invalidHeaderDefinition: VuetableColumnDefinition = { ...headerDefinition, headerAttrs: () => ({ title: "Hint" }) };
void [vue2HeaderAttrs, leanHeaderAttrs, headerField, headerColumn, nullableHeaderField, nullableHeaderColumn, definitionHeaderAttrs, invalidHeaderValue, invalidHeaderCallbackValue, invalidHeaderFieldCallback, invalidHeaderColumnCallback, invalidHeaderDefinition];
import type { VuetableCellSpan, VuetableCellSpanContext, VuetableCellSpanCallback } from "vuetable-next";
interface Campaign { id: number; name: string; }
const campaignRows: Campaign[] = [{ id: 1, name: "Campaign" }];
import type { VuetableAriaLabels, VuetableCellClass, VuetableClassValue, VuetableFormatter, VuetableSortIconScope } from "vuetable-next";
const recursiveClass: VuetableClassValue = ["amount", [false, null, undefined, { positive: true }]] as const;
const typedCellClass: VuetableCellClass<Campaign, number> = (value, row, rowIndex, field) => {
  const raw: number = value;
  const campaign: Campaign = row;
  const position: number = rowIndex;
  const sameField: VuetableField<Campaign, number> = field;
  // @ts-expect-error Raw class callback values retain the explicit Value generic.
  const invalid: string = value;
  void [raw, campaign, position, sameField, invalid];
  return recursiveClass;
};
const explicitFormatter: VuetableFormatter<Campaign, number> = (value, table, row, field) => {
  const raw: number = value;
  const campaign: Campaign = row;
  const sameField: VuetableField<Campaign, number> = field;
  // @ts-expect-error Formatter row values retain the explicit Row generic.
  const invalid: number = row.name;
  void [table, campaign, sameField, invalid];
  return raw.toFixed(2);
};
const canonicalField: VuetableField<Campaign, number> = { name: "amount", cellClass: typedCellClass, dataClass: null, formatter: explicitFormatter };
const rowOnlyClass: VuetableCellClass<Campaign> = (_value, row) => row.name;
const unrestrictedFormatter: VuetableFormatter = (value: string) => value.toUpperCase();
unrestrictedFormatter();
const labels: Partial<VuetableAriaLabels> = { sortColumn: column => column.toUpperCase(), selectRow: rowNumber => String(rowNumber), page: pageNumber => String(pageNumber), pageSelect: "Choose page" };
const accessibleProps: VuetableProps<Campaign> = { ariaLabels: labels };
declare const pagerLabels: InstanceType<typeof import("vuetable-next").VuetablePagination>["$props"]["ariaLabels"];
declare const dropdownLabels: InstanceType<typeof import("vuetable-next/vue2").VuetablePaginationDropdown>["$props"]["ariaLabels"];
const samePagerLabels: Partial<VuetableAriaLabels> | undefined = pagerLabels;
const sameDropdownLabels: Partial<VuetableAriaLabels> | undefined = dropdownLabels;
// @ts-expect-error Standalone pager overrides retain the exact label callback contract.
const invalidPagerLabels: NonNullable<typeof pagerLabels> = { sortColumn: (column: number) => String(column) };
const sortScope: VuetableSortIconScope<Campaign> = { field: canonicalField, index: 0, sortIndex: 0, sortField: "amount", direction: "asc", sorted: true };
const explicitClass: import("vuetable-next/vue2").VuetableCellClass<Campaign, number> = typedCellClass;
const leanClass: import("vuetable-next/vue2/table").VuetableCellClass<Campaign, number> = explicitClass;
const explicitLabels: Partial<import("vuetable-next/vue2").VuetableAriaLabels> = labels;
const leanLabels: Partial<import("vuetable-next/vue2/table").VuetableAriaLabels> = explicitLabels;
const explicitFormatterType: import("vuetable-next/vue2").VuetableFormatter<Campaign, number> = explicitFormatter;
const leanFormatterType: import("vuetable-next/vue2/table").VuetableFormatter<Campaign, number> = explicitFormatterType;
// @ts-expect-error Classes permit false, not arbitrary booleans.
const invalidClass: VuetableClassValue = true;
// @ts-expect-error Explicit raw numeric values reject string callbacks.
const invalidCellClass: VuetableCellClass<Campaign, number> = (value: string) => value;
// @ts-expect-error The field's declared formatter type cannot change its raw Value generic.
const invalidFormatterField: VuetableField<Campaign, number> = { name: "amount", formatter: (value: string) => value };
// @ts-expect-error Labels use known argument types.
const invalidLabels: Partial<VuetableAriaLabels> = { page: (pageNumber: string) => pageNumber };
// @ts-expect-error Sort icon scopes expose the additive precedence value.
const incompleteSortScope: VuetableSortIconScope = { field: { name: "id" }, index: false, sortField: null, direction: null, sorted: false };
void [canonicalField, rowOnlyClass, accessibleProps, samePagerLabels, sameDropdownLabels, invalidPagerLabels, sortScope, leanClass, leanLabels, leanFormatterType, invalidClass, invalidCellClass, invalidFormatterField, invalidLabels, incompleteSortScope];
const genericProps: VuetableProps<Campaign, Campaign[]> = {
  data: campaignRows,
  fields: [{ name: "name", customMetadata: { nested: true } }],
  trackBy: "custom.identifier",
  cellSpan: context => {
    const name: string = context.row.name;
    // @ts-expect-error Typed span callbacks do not erase the row shape.
    const invalid: number = context.row.name;
    void [name, invalid];
    return null;
  }
};
declare const genericTable: VuetableInstance<Campaign, Campaign[]>;
const genericRows: Campaign[] | null = genericTable.tableData;
genericTable.setData(campaignRows);
// @ts-expect-error Explicit row types reject malformed local rows.
genericTable.setData([{ id: "wrong", name: "Campaign" }]);
void [genericProps, genericRows];
const typedFormatter: VuetableField<Campaign, number> = {
  name: "clicks",
  formatter(value, table) {
    const clicks: number = value;
    const campaign: Campaign | undefined = table.tableData?.[0];
    // @ts-expect-error Explicit formatter values are not any.
    const invalid: string = value;
    void [campaign, invalid];
    return clicks.toFixed(0);
  }
};
const legacyFormatter: VuetableField = { name: "name", formatter: (value: string) => value.toUpperCase() };
legacyFormatter.formatter?.();
const legacyProps: VuetableProps = { data: { customEnvelope: campaignRows }, customSetting: { enabled: true } };
declare const legacyInstance: VuetableInstance;
legacyInstance.customMethod("legacy", 1);
const arbitraryLegacyProperty: number = legacyInstance.tableData?.[0]?.custom.unrestricted;
interface CampaignEnvelope { payload: Campaign[]; }
declare const envelopeTable: VuetableInstance<Campaign, CampaignEnvelope>;
envelopeTable.setData({ payload: campaignRows });
// @ts-expect-error Explicit payload shape is independent from the row type.
envelopeTable.setData(campaignRows);
${addonInstalled ? `const dndProps: import("vuetable-dnd").VuetableDraggableProps<Campaign> = {
  rows: campaignRows,
  cellSpan(context) {
    const name: string = context.row.name;
    // @ts-expect-error DnD wrapper span callbacks retain their row type.
    const invalid: number = context.row.name;
    void [name, invalid];
    return undefined;
  }
};
` : ""}
void [typedFormatter, legacyProps, arbitraryLegacyProperty];
const typedFields: VuetableField[] = [{ name: "name", title: "Campaign" }];
const typedTableProps: VuetableProps = { fields: typedFields, columnOrder: ["name"], apiMode: false };
const sortResetProps: VuetableProps = { sortReset: true };
const sortResetDisabledProps: import("vuetable-next/vue2").VuetableProps = { sortReset: false };
const leanSortResetProps: import("vuetable-next/vue2/table").VuetableProps = sortResetProps;
${addonInstalled ? `const wrapperSortResetProps: import("vuetable-dnd").VuetableDraggableProps = { rows: [], sortReset: true };` : ""}
// @ts-expect-error Tri-state sorting accepts booleans, not strings.
const invalidSortResetProps: VuetableProps = { sortReset: "true" };
${addonInstalled ? `// @ts-expect-error Wrapper props retain the boolean sorting contract.
const invalidWrapperSortResetProps: import("vuetable-dnd").VuetableDraggableProps = { rows: [], sortReset: "true" };
void [wrapperSortResetProps, invalidWrapperSortResetProps];` : ""}
void [sortResetProps, sortResetDisabledProps, leanSortResetProps, invalidSortResetProps];
const localFeatureProps: VuetableProps = { localSort: true, detailRowMode: "accordion" };
const defaultFeatureProps: import("vuetable-next/vue2").VuetableProps = { localSort: false, detailRowMode: "multiple" };
const leanFeatureProps: import("vuetable-next/vue2/table").VuetableProps = localFeatureProps;
// @ts-expect-error Local sorting accepts booleans, not strings.
const invalidLocalSortProps: VuetableProps = { localSort: "true" };
// @ts-expect-error Detail row mode accepts only multiple or accordion.
const invalidDetailRowModeProps: VuetableProps = { detailRowMode: "single" };
void [localFeatureProps, defaultFeatureProps, leanFeatureProps, invalidLocalSortProps, invalidDetailRowModeProps];
const searchParams = () => new URLSearchParams([["status", "open"], ["status", "paused"]]);
const searchParamsProps: VuetableProps = { queryParams: searchParams };
const leanSearchParamsProps: import("vuetable-next/vue2/table").VuetableProps = searchParamsProps;
void leanSearchParamsProps;
const span: VuetableCellSpan = { rowspan: 2, colspan: 2 };
const spanCallback: VuetableCellSpanCallback<Campaign> = (context: VuetableCellSpanContext<Campaign>) => context.row.id === 1 ? span : null;
const spanProps: VuetableProps = { cellSpan: spanCallback };
void [spanProps, spanCallback];
declare const orderedTable: VuetableInstance;
const readonlyColumnOrder: readonly string[] = ["name"];
const orderAccepted: boolean = orderedTable.setColumnOrder(readonlyColumnOrder);
void orderAccepted;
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
const defaultHeaderRows: readonly Record<string, any>[] = headerScope.rows;
interface HeaderRow { id: number; name: string; }
declare const typedHeader: VuetableColumnHeaderScope<HeaderRow>;
const headerNames: string[] = typedHeader.rows.map(row => row.name);
const headerIds: number[] = typedHeader.rows.map(row => row.id);
const explicitHeader: import("vuetable-next/vue2").VuetableColumnHeaderScope<HeaderRow> = typedHeader;
const leanHeader: import("vuetable-next/vue2/table").VuetableColumnHeaderScope<HeaderRow> = explicitHeader;
const rootHeader: VuetableColumnHeaderScope<HeaderRow> = leanHeader;
// @ts-expect-error Header rows retain the declared row property types.
const invalidHeaderName: number = typedHeader.rows[0].name;
// @ts-expect-error Unknown row properties are not inferred as any.
typedHeader.rows[0].missing;
// @ts-expect-error The scope's rows binding is readonly.
typedHeader.rows = [];
// @ts-expect-error Header row arrays cannot be appended to.
typedHeader.rows.push({ id: 2, name: "Grace" });
// @ts-expect-error Header row array elements cannot be replaced.
typedHeader.rows[0] = { id: 2, name: "Grace" };
// @ts-expect-error Header row arrays cannot be spliced.
typedHeader.rows.splice(0, 1);
void [defaultHeaderRows, headerNames, headerIds, rootHeader, invalidHeaderName];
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
import type { VuetableFieldContext as PortableFieldContext } from "vuetable-next";
declare const legacyFieldResult: ReturnType<typeof useVuetableField>;
declare const legacyCheckboxResult: ReturnType<typeof useVuetableFieldCheckbox>;
const legacyFieldName: string | undefined = legacyFieldResult.rowData.value?.customName;
const legacyCheckboxId: number | undefined = legacyCheckboxResult.rowData.value?.id;
void [legacyFieldName, legacyCheckboxId];
${vue.version.startsWith("2.6.")
    ? "declare function ref<Value>(value: Value): { value: Value };"
    : 'import { ref, watch } from "vue";'}
const field = useVuetableField({ rowData: { id: 1 }, title: "Title" });
const inferredField = useVuetableField({ rowData: campaignRows[0] });
const inferredName: string | undefined = inferredField.rowData.value?.name;
// @ts-expect-error Inferred row properties are not any.
const invalidInferredName: number | undefined = inferredField.rowData.value?.name;
// @ts-expect-error Unknown row properties must not silently become any.
inferredField.rowData.value?.notACampaignProperty;
const typedCheckbox = useVuetableFieldCheckbox({ rowData: campaignRows[0] });
const checkboxName: string | undefined = typedCheckbox.rowData.value?.name;
// @ts-expect-error Checkbox callbacks preserve the inferred row contract.
typedCheckbox.isSelected({ id: "wrong", name: "Campaign" });
void [inferredName, invalidInferredName, checkboxName];
interface CustomFieldContext extends PortableFieldContext<Campaign> {
  currency: string;
}
declare const customFieldContext: CustomFieldContext;
const customField = useVuetableField<CustomFieldContext, Campaign>({ rowData: campaignRows[0], vuetable: customFieldContext });
const currency: string | undefined = customField.vuetable.value?.currency;
const legacyContextField = useVuetableField<CustomFieldContext>({ vuetable: customFieldContext });
const nullableField = useVuetableField({ rowData: null as Campaign | null });
const nullableName: string | undefined = nullableField.rowData.value?.name;
void [currency, legacyContextField, nullableName];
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
new Vue({ mixins: [VuetableFilterMixin], render: createElement => createElement("span") });
` : `
import { createApp, defineComponent, h } from "vue";
createApp({}).use(Vuetable).component("Vuetable", Vuetable);
defineComponent({ mixins: [VuetableFieldMixin], render() { return h(Vuetable, { fields: ["id"] }); } });
defineComponent({ mixins: [VuetableFilterMixin], setup() { return { ownBinding: "own" }; }, render() { return h("span"); } });
import RichVue3, { createVuetable as createVue3, CreateVuetableOptions as NativeFactoryOptions } from "vuetable-next/vue3";
import type { VuetableProps as NativeProps, VuetableInstance as NativeInstance, VuetableField as NativeField } from "vuetable-next/vue3";
const nativeFilterProps: NativeProps<FilterRecord> = filterProps;
const nativeLeanFilterProps: import("vuetable-next/vue3/table").VuetableProps<FilterRecord> = nativeFilterProps;
const nativeFilterState: import("vuetable-next/vue3").VuetableColumnFilters = columnFilters;
const nativeLeanFilterState: import("vuetable-next/vue3/table").VuetableColumnFilters = nativeFilterState;
declare const nativeFilterTable: NativeInstance<FilterRecord, FilterRecord[]>;
const nativeFilterProposal: boolean = nativeFilterTable.setColumnFilter("status", ["new"]);
const nativeComponentFilterProps: InstanceType<typeof RichVue3>["$props"] = { fields: ["status"], columnFilters: nativeFilterState, filterLabels: { unavailable: "Unavailable" } };
const nativeFilterColumnProps: import("vuetable-next/vue3").VuetableColumnProps = { field: "amount", filter: amountFilter };
const nativeLegacyRequestProps: InstanceType<typeof RichVue3>["$props"] = { fields: ["amount"], dataManager: legacyManager, appendParams: { from: 1, status: "new" } };
void [nativeFilterColumnProps, nativeLegacyRequestProps];
const nativeModelProps: InstanceType<typeof RichVue3>["$props"] = { "onUpdate:columnFilters": next => { const accepted: VuetableColumnFilters = next; void accepted; } };
// @ts-expect-error Native model callbacks reject incompatible parameter types.
const invalidNativeModelProps: InstanceType<typeof RichVue3>["$props"] = { "onUpdate:columnFilters": (next: string) => next };
const ModelFactory = createVue3();
const nativeFactoryModelProps: InstanceType<typeof ModelFactory>["$props"] = nativeModelProps;
// @ts-expect-error Factory model callbacks retain native parameter checking.
const invalidFactoryModelProps: InstanceType<typeof ModelFactory>["$props"] = { "onUpdate:columnFilters": (next: number) => next };
void [nativeFactoryModelProps, invalidNativeModelProps, invalidFactoryModelProps];
// @ts-expect-error Native component filters also reject object values.
const invalidNativeFilterProps: InstanceType<typeof RichVue3>["$props"] = { fields: ["status"], columnFilters: { status: [{}] } };
// @ts-expect-error Native filter state excludes null selections.
nativeFilterTable.setColumnFilter("status", [null]);
void [nativeLeanFilterProps, nativeLeanFilterState, nativeFilterProposal, nativeComponentFilterProps, invalidNativeFilterProps];
const nativeHeaderAttrs: import("vuetable-next/vue3").VuetableHeaderAttrs = headerAttrs;
const nativeLeanHeaderAttrs: import("vuetable-next/vue3/table").VuetableHeaderAttrs = headerAttrs;
const nativeHeaderField: NativeField = { name: "name", headerAttrs };
const nativeHeaderColumn: import("vuetable-next/vue3").VuetableColumnProps = { field: "name", headerAttrs };
const nativeNullableHeaderColumn: import("vuetable-next/vue3/table").VuetableColumnProps = { field: "name", headerAttrs: null };
// @ts-expect-error Native fields also reject headerAttrs callbacks.
const nativeInvalidHeaderField: NativeField = { name: "name", headerAttrs: () => ({ title: "Hint" }) };
// @ts-expect-error Native columns also reject complex attribute values.
const nativeInvalidHeaderColumn: import("vuetable-next/vue3/table").VuetableColumnProps = { field: "name", headerAttrs: { title: {} } };
void [nativeHeaderAttrs, nativeLeanHeaderAttrs, nativeHeaderField, nativeHeaderColumn, nativeNullableHeaderColumn, nativeInvalidHeaderField, nativeInvalidHeaderColumn];
const sameProps: NativeProps<Campaign, Campaign[]> = genericProps;
const sameTable: NativeInstance<Campaign, Campaign[]> = genericTable;
const sameFormatter: NativeField<Campaign, number> = typedFormatter;
const nativeClass: import("vuetable-next/vue3").VuetableCellClass<Campaign, number> = typedCellClass;
const nativeLeanClass: import("vuetable-next/vue3/table").VuetableCellClass<Campaign, number> = nativeClass;
const nativeLabels: Partial<import("vuetable-next/vue3").VuetableAriaLabels> = labels;
const nativeLeanLabels: Partial<import("vuetable-next/vue3/table").VuetableAriaLabels> = nativeLabels;
const nativeFormatter: import("vuetable-next/vue3").VuetableFormatter<Campaign, number> = explicitFormatter;
const nativeLeanFormatter: import("vuetable-next/vue3/table").VuetableFormatter<Campaign, number> = nativeFormatter;
declare const nativePagerLabels: InstanceType<typeof import("vuetable-next/vue3").VuetablePagination>["$props"]["ariaLabels"];
declare const nativeDropdownLabels: InstanceType<typeof import("vuetable-next/vue3").VuetablePaginationDropdown>["$props"]["ariaLabels"];
const sameNativePagerLabels: Partial<VuetableAriaLabels> | undefined = nativePagerLabels;
const sameNativeDropdownLabels: Partial<VuetableAriaLabels> | undefined = nativeDropdownLabels;
void [nativeLeanClass, nativeLeanLabels, nativeLeanFormatter, sameNativePagerLabels, sameNativeDropdownLabels];
const leanSameProps: import("vuetable-next/vue3/table").VuetableProps<Campaign, Campaign[]> = sameProps;
void [sameTable, sameFormatter, leanSameProps];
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
import { VuetableCheckbox as NativeCheckbox, VuetableCheckboxProps as NativeCheckboxProps } from "vuetable-next/vue3";
import { VuetableCheckbox as NativeLeanCheckbox, VuetableCheckboxProps as NativeLeanCheckboxProps } from "vuetable-next/vue3/table";
const nativeCheckboxProps: NativeCheckboxProps = checkboxProps;
const nativeLeanCheckboxProps: NativeLeanCheckboxProps = nativeCheckboxProps;
createApp({}).component("VuetableCheckbox", NativeCheckbox).component("LeanCheckbox", NativeLeanCheckbox);
h(NativeCheckbox, nativeCheckboxProps);
h(NativeLeanCheckbox, nativeLeanCheckboxProps);
// @ts-expect-error Native checkbox declarations cannot specify a field.
const invalidNativeCheckbox: NativeCheckboxProps = { field: "name" };
// @ts-expect-error Native lean checkbox declarations cannot enable sorting.
const invalidNativeLeanCheckbox: NativeLeanCheckboxProps = { sortable: true };
// @ts-expect-error Native checkbox declarations cannot specify a sort field.
const invalidNativeSortField: NativeCheckboxProps = { sortField: "name" };
void [invalidNativeCheckbox, invalidNativeLeanCheckbox, invalidNativeSortField];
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
const nativeDefaultHeaderRows: readonly Record<string, any>[] = nativeHeader.rows;
declare const nativeTypedHeader: NativeHeaderScope<HeaderRow>;
const nativeHeaderNames: string[] = nativeTypedHeader.rows.map(row => row.name);
const nativeHeaderIds: number[] = nativeTypedHeader.rows.map(row => row.id);
const nativeLeanHeader: import("vuetable-next/vue3/table").VuetableColumnHeaderScope<HeaderRow> = nativeTypedHeader;
const nativeRootHeader: NativeHeaderScope<HeaderRow> = nativeLeanHeader;
const nativePortableHeader: VuetableColumnHeaderScope<HeaderRow> = nativeRootHeader;
const portableNativeHeader: NativeHeaderScope<HeaderRow> = typedHeader;
// @ts-expect-error Native header rows retain the declared row property types.
const invalidNativeHeaderName: number = nativeTypedHeader.rows[0].name;
// @ts-expect-error Native header row properties are inferred, not any.
nativeTypedHeader.rows[0].missing;
// @ts-expect-error The native scope's rows binding is readonly.
nativeTypedHeader.rows = [];
// @ts-expect-error Native header row arrays cannot be appended to.
nativeTypedHeader.rows.push({ id: 2, name: "Grace" });
// @ts-expect-error Native header row array elements cannot be replaced.
nativeTypedHeader.rows[0] = { id: 2, name: "Grace" };
// @ts-expect-error Native header row arrays cannot be spliced.
nativeTypedHeader.rows.splice(0, 1);
void [nativeDefaultHeaderRows, nativeHeaderNames, nativeHeaderIds, nativePortableHeader, portableNativeHeader, invalidNativeHeaderName];
createApp({}).component("VuetableColumn", NativeColumn);
h(NativeColumn, nativeColumnProps);
export { nativeName, nativeIndex };
const nativeFactoryOptions: NativeFactoryOptions = factoryOptions;
const NativeFactory = createVue3(nativeFactoryOptions);
createApp({}).component("Factory", NativeFactory).component("PortableFactory", Factory);
const nativeTable: InstanceType<typeof RichVue3> = new NativeFactory();
const nativeSortResetProps: NativeProps = { sortReset: true };
const nativeSortResetDisabledProps: import("vuetable-next/vue3/table").VuetableProps = { sortReset: false };
const nativeComponentSortResetProps: InstanceType<typeof RichVue3>["$props"] = { fields: ["name"], sortReset: true };
const nativeFactorySortResetProps: InstanceType<typeof NativeFactory>["$props"] = { fields: ["name"], sortReset: false };
// @ts-expect-error Native public props retain the boolean sorting contract.
const invalidNativeSortResetProps: NativeProps = { sortReset: "true" };
// @ts-expect-error Native component props reject string sorting values.
const invalidNativeComponentSortResetProps: InstanceType<typeof RichVue3>["$props"] = { fields: ["name"], sortReset: "true" };
// @ts-expect-error Factory component props reject string sorting values.
const invalidNativeFactorySortResetProps: InstanceType<typeof NativeFactory>["$props"] = { fields: ["name"], sortReset: "true" };
const nativeFeatureProps: NativeProps = { localSort: true, detailRowMode: "accordion" };
const nativeLeanFeatureProps: import("vuetable-next/vue3/table").VuetableProps = { localSort: false, detailRowMode: "multiple" };
const nativeComponentFeatureProps: InstanceType<typeof RichVue3>["$props"] = { fields: ["name"], localSort: true, detailRowMode: "accordion" };
const nativeFactoryFeatureProps: InstanceType<typeof NativeFactory>["$props"] = { fields: ["name"], localSort: true, detailRowMode: "multiple" };
// @ts-expect-error Native public props reject unknown detail modes.
const invalidNativeDetailRowMode: NativeProps = { detailRowMode: "single" };
// @ts-expect-error Native component props reject string local sorting values.
const invalidNativeComponentLocalSort: InstanceType<typeof RichVue3>["$props"] = { fields: ["name"], localSort: "true" };
// @ts-expect-error Factory component props reject unknown detail modes.
const invalidNativeFactoryDetailRowMode: InstanceType<typeof NativeFactory>["$props"] = { fields: ["name"], detailRowMode: "single" };
void [nativeFeatureProps, nativeLeanFeatureProps, nativeComponentFeatureProps, nativeFactoryFeatureProps, invalidNativeDetailRowMode, invalidNativeComponentLocalSort, invalidNativeFactoryDetailRowMode];
const nativeSearchParamsProps: InstanceType<typeof RichVue3>["$props"] = { fields: ["name"], queryParams: searchParams };
const nativeLeanSearchParamsProps: InstanceType<typeof LeanVue3>["$props"] = { fields: ["name"], queryParams: searchParams };
const nativeFactorySearchParamsProps: InstanceType<typeof NativeFactory>["$props"] = { fields: ["name"], queryParams: searchParams };
// @ts-expect-error Query callbacks still reject boolean results.
const invalidNativeSearchParamsProps: InstanceType<typeof RichVue3>["$props"] = { fields: ["name"], queryParams: () => true };
void [nativeSearchParamsProps, nativeLeanSearchParamsProps, nativeFactorySearchParamsProps, invalidNativeSearchParamsProps];
void [nativeSortResetProps, nativeSortResetDisabledProps, nativeComponentSortResetProps, nativeFactorySortResetProps, invalidNativeSortResetProps, invalidNativeComponentSortResetProps, invalidNativeFactorySortResetProps];
nativeTable.fireEvent("custom", 42);
import { useVuetablePagination as useNativePagination, useVuetablePaginationInfo as useNativeInfo } from "vuetable-next/vue3";
import type { VuetablePaginationSlotScope as NativePaginationSlotScope } from "vuetable-next/vue3";
const nativePaginationSlot: NativePaginationSlotScope = paginationSlot;
const portablePaginationSlot: VuetablePaginationSlotScope = nativePaginationSlot;
void portablePaginationSlot;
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
import { VuetableFilterMixin as NativeFilterMixin, useVuetableFilter as useNativeFilter } from "vuetable-next/vue3";
import type { VuetableFilterProps as NativeFilterHelperProps, VuetableFilterResult as NativeFilterHelperResult } from "vuetable-next/vue3";
const nativeHelperProps: NativeFilterHelperProps<FilterRecord> = helperProps;
const nativeHelper: NativeFilterHelperResult = useNativeFilter(nativeHelperProps);
const portableNativeHelper: VuetableFilterResult = nativeHelper;
const nativeHelperValue: ComputedRef<readonly (string | number | boolean)[]> = nativeHelper.filterValue;
watch(nativeHelper.filterDisabledReason, value => { const watchedReason: string | null = value; void watchedReason; });
defineComponent({ mixins: [NativeFilterMixin], setup() { return { ownBinding: "own" }; }, render() { return h("span"); } });
// @ts-expect-error Native filter helpers require a field name.
useNativeFilter({ filtering: null });
// @ts-expect-error Native helper selections must contain scalars.
nativeHelper.setFilterValue([{}]);
// @ts-expect-error Native helper refs are readonly.
nativeHelper.filterValue.value = [];
// @ts-expect-error Native helper options are readonly.
nativeHelper.filterOptions.value.push({ value: "new", label: "New" });
const leanVue3HasNoFilterHelpers: [Extract<keyof typeof leanVue3, "VuetableFilterMixin" | "useVuetableFilter">] extends [never] ? true : false = true;
void [portableNativeHelper, nativeHelperValue, leanVue3HasNoFilterHelpers];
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
${addonInstalled ? `import * as dnd from "vuetable-dnd";
import * as vue2Dnd from "vuetable-dnd/vue2";
import * as vue3Dnd from "vuetable-dnd/vue3";
const rowDrag: typeof dnd.useRowDrag = vue2Dnd.useRowDrag;
const vue3RowDrag: typeof dnd.useRowDrag = vue3Dnd.useRowDrag;
const columnDrag: typeof dnd.useColumnDrag = vue2Dnd.useColumnDrag;
const vue3ColumnDrag: typeof dnd.useColumnDrag = vue3Dnd.useColumnDrag;
const draggable: typeof dnd.VuetableDraggable = vue2Dnd.VuetableDraggable;
const vue3Draggable: typeof dnd.VuetableDraggable = vue3Dnd.VuetableDraggable;
void [rowDrag, vue3RowDrag, columnDrag, vue3ColumnDrag, draggable, vue3Draggable];
` : ""}
import * as root from "vuetable-next";
import * as vue2 from "vuetable-next/vue2";
const nodePaginationSlot: root.VuetablePaginationSlotScope = { page: 0, active: false, disabled: true, onClick: () => {} };
const nodeVue2PaginationSlot: vue2.VuetablePaginationSlotScope = nodePaginationSlot;
// @ts-expect-error NodeNext consumers retain the no-argument callback contract.
nodeVue2PaginationSlot.onClick("next");
void nodeVue2PaginationSlot;
import LeanVue2, { VuetableCheckbox as NodeLeanCheckbox } from "vuetable-next/vue2/table";
const nodeCheckboxProps: root.VuetableCheckboxProps = { width: "48px", headerAttrs: { title: "Select" } };
const nodeLeanCheckboxProps: import("vuetable-next/vue2/table").VuetableCheckboxProps = new NodeLeanCheckbox().$props;
// @ts-expect-error NodeNext checkbox declarations cannot specify a field.
const invalidNodeCheckbox: root.VuetableCheckboxProps = { field: "name" };
void [nodeCheckboxProps, nodeLeanCheckboxProps, invalidNodeCheckbox];
const leanHasNoInstall: "install" extends keyof typeof LeanVue2 ? false : true = true;
const leanInstance: root.VuetableInstance = new LeanVue2();
interface NodeRow { id: number; label: string; }
const nodeProps: root.VuetableProps<NodeRow, NodeRow[]> = { data: [{ id: 1, label: "Row" }] };
const sameNodeProps: import("vuetable-next/vue2").VuetableProps<NodeRow, NodeRow[]> = nodeProps;
declare const nodeTable: root.VuetableInstance<NodeRow, NodeRow[]>;
// @ts-expect-error NodeNext consumers retain explicit payload checks.
nodeTable.setData([{ id: "wrong", label: "Row" }]);
void [nodeProps, sameNodeProps];
const nodeFilterProps: root.VuetableFilterProps<NodeRow> = { fieldName: "label", filtering: null };
const nodeVue2FilterProps: vue2.VuetableFilterProps<NodeRow> = nodeFilterProps;
// @ts-expect-error NodeNext filter helpers require a field name.
root.useVuetableFilter({ filtering: null });
void [nodeVue2FilterProps, root.VuetableFilterMixin, vue2.VuetableFilterMixin];
void [leanHasNoInstall, leanInstance];
for (const entry of [root, vue2]) {
  const declaration: root.VuetableColumnProps = { field: "name", width: "180px" };
  const column = new entry.VuetableColumn();
  const checkboxDeclaration: root.VuetableCheckboxProps = new entry.VuetableCheckbox().$props;
  void checkboxDeclaration;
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
  const filterHelper: root.VuetableFilterResult = entry.useVuetableFilter({ fieldName: "label" });
  const filterValues: readonly (string | number | boolean)[] = filterHelper.filterValue.value;
  const filterProposed: boolean = filterHelper.setFilterValue([0, false, ""]);
  // @ts-expect-error NodeNext helper selections are readonly snapshots.
  filterHelper.filterValue.value.push("new");
  void [filterValues, filterProposed];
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
