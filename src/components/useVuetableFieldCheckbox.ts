import { computed, onMounted, onUpdated, ref, watch } from "vue-demi";
import type { ComputedRef, Ref } from "vue-demi";
import { useVuetableField } from "./useVuetableField";
import type { VuetableFieldContext, VuetableFieldDefinition, VuetableFieldProps, VuetableFieldResult, VuetableFieldRow } from "./useVuetableField";

export interface VuetableFieldCheckboxContext<Row extends object = VuetableFieldRow> extends VuetableFieldContext<Row> {
  trackBy: string;
  isSelectedRow(identifier: any): boolean;
  onCheckboxToggled(checked: boolean, fieldName: VuetableFieldDefinition["name"], row: Row): void;
  onCheckboxToggledAll(checked: boolean): void;
}

export type VuetableFieldCheckboxProps<TableContext extends VuetableFieldCheckboxContext = VuetableFieldCheckboxContext, Row extends object = VuetableFieldRow> = VuetableFieldProps<TableContext, Row>;

export interface VuetableFieldCheckboxResult<TableContext extends VuetableFieldCheckboxContext = VuetableFieldCheckboxContext, Row extends object = VuetableFieldRow> extends VuetableFieldResult<TableContext, Row> {
  checkbox: Ref<HTMLInputElement | null>;
  selectedCount: ComputedRef<number>;
  isIndeterminate: ComputedRef<boolean>;
  toggleCheckbox(row: Row | null | undefined, event: Event): void;
  toggleAllCheckbox(event: Event): void;
  isSelected(row: Row | null | undefined): boolean;
  isAllItemsInCurrentPageSelected(): boolean | undefined;
}

export function useVuetableFieldCheckbox<TableContext extends VuetableFieldCheckboxContext<Row>, Row extends VuetableFieldRow = VuetableFieldRow> (props: Readonly<VuetableFieldCheckboxProps<TableContext, Row>>): VuetableFieldCheckboxResult<TableContext, Row> {
  const fieldBindings = useVuetableField<TableContext, Row>(props);

  function getTable (): TableContext {
    const table = fieldBindings.vuetable.value;
    if (!table) {
      throw new TypeError('useVuetableFieldCheckbox requires a vuetable prop or a "vuetable" provider.');
    }
    return table;
  }

  getTable();

  const checkbox = ref<HTMLInputElement | null>(null);
  const selectedCount = computed(() => {
    const table = getTable();
    return (table.tableData || []).filter(row => table.isSelectedRow((row as VuetableFieldRow)[table.trackBy])).length;
  });
  const isIndeterminate = computed(() => selectedCount.value > 0 && selectedCount.value < (getTable().tableData?.length || 0));

  function toggleCheckbox (row: Row | null | undefined, event: Event) {
    if (!row) return;
    const table = getTable();
    table.onCheckboxToggled((event.target as HTMLInputElement).checked, fieldBindings.rowField.value?.name, row);
  }

  function toggleAllCheckbox (event: Event) {
    getTable().onCheckboxToggledAll((event.target as HTMLInputElement).checked);
  }

  function isSelected (row: Row | null | undefined): boolean {
    if (!row) return false;
    const table = getTable();
    return table.isSelectedRow((row as VuetableFieldRow)[table.trackBy]);
  }

  function isAllItemsInCurrentPageSelected (): boolean | undefined {
    if (!getTable().tableData) return;
    return selectedCount.value > 0;
  }

  function syncIndeterminate () {
    if (checkbox.value) checkbox.value.indeterminate = fieldBindings.isHeader.value && isIndeterminate.value;
  }

  onMounted(syncIndeterminate);
  onUpdated(syncIndeterminate);
  watch([checkbox, fieldBindings.isHeader, isIndeterminate], syncIndeterminate, { flush: "post" });

  return {
    ...fieldBindings,
    checkbox,
    selectedCount,
    isIndeterminate,
    toggleCheckbox,
    toggleAllCheckbox,
    isSelected,
    isAllItemsInCurrentPageSelected
  };
}
