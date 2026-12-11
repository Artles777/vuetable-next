import type { ComputedRef } from "vue-demi";
import { useVuetableField } from "../src/components/useVuetableField";
import type { VuetableFieldContext, VuetableFieldProps, VuetableFieldResult } from "../src/components/useVuetableField";
import { useVuetableFieldCheckbox } from "../src/components/useVuetableFieldCheckbox";
import type { VuetableFieldCheckboxContext } from "../src/components/useVuetableFieldCheckbox";
import { toValue } from "../src/helpers/toValue";
import type { MaybeRef, MaybeRefOrGetter } from "../src/helpers/toValue";

interface Row {
  id: number;
  label: string;
}

interface CustomContext extends VuetableFieldContext<Row> {
  customField: string;
}

interface CheckboxContext extends VuetableFieldCheckboxContext<Row> {
  customField: string;
}

type IsAny<Value> = 0 extends (1 & Value) ? true : false;
type Assert<Value extends true> = Value;

export function checkDefaultReturnTypes (field: ReturnType<typeof useVuetableField>, checkbox: ReturnType<typeof useVuetableFieldCheckbox>) {
  field.rowData.value?.customName;
  checkbox.rowData.value?.id;
}

export function checkInference (row: Row, nullableRow: Row | null, context: CustomContext, selection: CheckboxContext, event: Event) {
  const field = useVuetableField({ rowData: row });
  const nullable = useVuetableField({ rowData: nullableRow });
  const typed = useVuetableField<CustomContext, Row>({ rowData: row, vuetable: context });
  const contextOnly = useVuetableField<CustomContext>({ vuetable: context });
  const inferredContext = useVuetableField({ rowData: row, vuetable: context });
  const props: VuetableFieldProps<CustomContext, Row> = { rowData: row, vuetable: context };
  const result: VuetableFieldResult<CustomContext, Row> = useVuetableField(props);
  const selected = useVuetableFieldCheckbox({ rowData: nullableRow, vuetable: selection });
  const inferredSelection = useVuetableFieldCheckbox({ rowData: nullableRow });
  const contextOnlySelection = useVuetableFieldCheckbox<CheckboxContext>({ vuetable: selection });
  const explicitSelected = useVuetableFieldCheckbox<CheckboxContext, Row>({ rowData: row, vuetable: selection });
  const typedRow: ComputedRef<Row | null> = field.rowData;
  const nullableTypedRow: ComputedRef<Row | null> = nullable.rowData;
  const tableRow: Row | undefined = field.vuetable.value?.tableData?.[0];
  const custom: string | undefined = inferredContext.vuetable.value?.customField;
  const checkboxCustom: string | undefined = selected.vuetable.value?.customField;
  const checkboxContextOnlyCustom: string | undefined = contextOnlySelection.vuetable.value?.customField;
  const checkboxTableRow: Row | undefined = inferredSelection.vuetable.value?.tableData?.[0];
  const nullableSelectionRow: ComputedRef<Row | null> = inferredSelection.rowData;
  selected.toggleCheckbox(row, event);
  selected.isSelected(row);
  selected.isSelected(null);
  // @ts-expect-error Inferred row properties are not arbitrary dynamic values.
  field.rowData.value?.missing;
  // @ts-expect-error Nullable rows retain their declared properties.
  nullable.rowData.value?.missing;
  // @ts-expect-error The inferred default table context uses the same row.
  field.vuetable.value?.tableData?.[0].missing;
  // @ts-expect-error Checkbox rows retain the inferred interface.
  selected.rowData.value?.missing;
  // @ts-expect-error Selection accepts the declared row, not another shape.
  selected.isSelected({ other: true });
  // @ts-expect-error Toggling accepts the declared row, not another shape.
  selected.toggleCheckbox({ other: true }, event);
  // @ts-expect-error The checkbox default table context uses the inferred row.
  inferredSelection.vuetable.value?.tableData?.[0].missing;
  useVuetableField({}).rowData.value?.legacyDynamic;
  useVuetableFieldCheckbox({}).rowData.value?.legacyDynamic;
  void [typed, contextOnly, result, explicitSelected, typedRow, nullableTypedRow, tableRow, custom, checkboxCustom, checkboxContextOnlyCustom, checkboxTableRow, nullableSelectionRow];
}

export type DefaultMaybeRefIsUnknown = Assert<IsAny<MaybeRef> extends false ? true : false>;
export type DefaultGetterIsUnknown = Assert<IsAny<MaybeRefOrGetter> extends false ? true : false>;
const getterValue: number = toValue(() => 1);
void getterValue;
