import { computed } from "vue-demi";
import type { VuetableColumnDefinition } from "./VuetableColumn";
import type { VuetableFilteringScope } from "./VuetablePublicTypes";
import { fixedSide } from "./useVuetableFixedColumns";
import type { VuetableCellProps, VuetableCellRegion, VuetableFixedSide } from "./useVuetableFixedColumns";

export type VuetableGroupValue = string | number | null;

export interface VuetableColumnGroup<Field = VuetableColumnDefinition> {
  key: string;
  value: VuetableGroupValue;
  fields: Field[];
  colspan: number;
  startIndex: number;
  endIndex: number;
}

export interface VuetableTableSlotScope<Field = VuetableColumnDefinition> extends Record<string, unknown> {
  filtering?: VuetableFilteringScope;
  fields: Field[];
  visibleFields: Field[];
  groups: VuetableColumnGroup<Field>[];
  headerGroups: VuetableHeaderGroup<Field>[];
  getCellProps(field: Field, region?: VuetableCellRegion): VuetableCellProps;
  getSpanProps(fields: Field[], region?: VuetableCellRegion): VuetableCellProps;
  columnCount: number;
  isFixedHeader: boolean;
  scrollVisible: boolean;
  scrollBarWidth: string;
}

export type VuetableTableScope<Field = VuetableColumnDefinition> = VuetableTableSlotScope<Field>;

export interface VuetableHeaderGroup<Field = VuetableColumnDefinition> extends VuetableColumnGroup<Field> {
  groupKey: string;
  fixed?: VuetableFixedSide;
  isGroupStart: boolean;
  isGroupEnd: boolean;
}

function normalizeGroup (value: unknown): VuetableGroupValue {
  if (typeof value === "string" && value.trim() !== "") return value;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return null;
}

export function useVuetableColumnGroups<Field extends { visible: boolean; fixed?: VuetableFixedSide }> (options: {
  fields: { value: Field[] };
  groupBy: () => string | null;
  isFixedHeader: { value: boolean };
  scrollVisible: { value: boolean };
  scrollBarWidth: { value: string };
  getCellProps(field: Field, region?: VuetableCellRegion): VuetableCellProps;
  getSpanProps(fields: Field[], region?: VuetableCellRegion): VuetableCellProps;
}) {
  const visibleFields = computed(() => options.fields.value.filter(field => field.visible));
  const groups = computed(() => {
    const key = options.groupBy();
    if (key == null) return [];
    return visibleFields.value.reduce<VuetableColumnGroup<Field>[]>((runs, field, index) => {
      const value = normalizeGroup(key in field && Object.prototype.hasOwnProperty.call(field, key) ? (field as Record<string, any>)[key] : null);
      const previous = runs[runs.length - 1];
      if (previous && previous.value === value) {
        previous.fields.push(field);
        previous.colspan++;
        previous.endIndex = index;
      } else {
        runs.push({ key: `${typeof value}:${String(value)}:${index}`, value, fields: [field], colspan: 1, startIndex: index, endIndex: index });
      }
      return runs;
    }, []);
  });
  const headerGroups = computed(() => groups.value.flatMap(group => {
    const fragments: VuetableHeaderGroup<Field>[] = [];
    group.fields.forEach((field, index) => {
      const side = fixedSide(field);
      const previous = fragments[fragments.length - 1];
      if (previous && previous.fixed === side) {
        previous.fields.push(field);
        previous.colspan++;
        previous.endIndex++;
        previous.isGroupEnd = previous.endIndex === group.endIndex;
      } else {
        const startIndex = group.startIndex + index;
        fragments.push({ ...group, key: `${group.key}:${side || "none"}:${startIndex}`, groupKey: group.key, fields: [field], colspan: 1, startIndex, endIndex: startIndex, fixed: side, isGroupStart: startIndex === group.startIndex, isGroupEnd: startIndex === group.endIndex });
      }
    });
    return fragments;
  }));
  const boundaries = computed(() => {
    const classes = new Map<Field, string[]>();
    for (const group of groups.value) {
      classes.set(group.fields[0], ["vuetable-group-start"]);
      const last = group.fields[group.fields.length - 1];
      classes.set(last, [...classes.get(last) || [], "vuetable-group-end"]);
    }
    return classes;
  });
  const scope = computed<VuetableTableScope<Field>>(() => ({
    fields: options.fields.value,
    visibleFields: visibleFields.value,
    groups: groups.value,
    headerGroups: headerGroups.value,
    getCellProps: options.getCellProps,
    getSpanProps: options.getSpanProps,
    columnCount: visibleFields.value.length,
    isFixedHeader: options.isFixedHeader.value,
    scrollVisible: options.scrollVisible.value,
    scrollBarWidth: options.scrollBarWidth.value
  }));

  return { scope, groupClass: (field: Field) => boundaries.value.get(field) || [] };
}
