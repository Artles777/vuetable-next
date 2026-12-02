<script lang="ts">
import { defineComponent, h, inject, isVue2 } from "vue-demi";
import type { DefineComponent } from "vue-demi";
import type { VuetableContext } from "./VuetableContext";
import type { VuetableFixedSide } from "./useVuetableFixedColumns";

export interface Field {
  fixed?: VuetableFixedSide
  fixedOrder?: number
  $_columnKey?: string
  name: string | DefineComponent
  sortField: string | null
  title: string | ((str?: any) => string)
  titleClass: string
  dataClass: string
  formatter: (<Value>(...args: any[]) => Value) | null
  visible: boolean
  width: string
  $_index: number
  [key: string]: unknown
}

function renderGroups (element: any, vuetable: VuetableContext, isHeader: boolean) {
  const fieldIndices = new Map(vuetable.tableFields.map((field, index) => [field, index] as const));
  const grouped = vuetable.groupBy != null;
  const runs = grouped ? vuetable.tableLayout.headerGroups : [{ key: "fields", fields: vuetable.tableFields.filter(field => field.visible) }];
  const gutter = () => element("col", { style: { width: vuetable.scrollBarWidth }, class: "vuetable-col-gutter" });
  const columns = runs.map(run => element("colgroup", { key: run.key }, [
    ...run.fields.map(field => {
      const name = typeof field.name === "object" && field.name !== null ? field.name.name || "component" : field.name;
      const fieldName = name.replace(vuetable.fieldPrefix, "");
      const fieldIndex = field.$_index ?? fieldIndices.get(field);
      return element("col", {
        key: vuetable.getColumnKey(field),
        style: { width: isHeader ? vuetable.getHeaderWidth(field) || field.width : field.width },
        class: [`vuetable-col-${fieldName}`, field.titleClass, `${fieldName}-${fieldIndex}`, vuetable.groupClass(field)]
      });
    }),
    ...!grouped && isHeader && vuetable.scrollVisible ? [gutter()] : []
  ]));
  if (grouped && isHeader && vuetable.scrollVisible) columns.push(element("colgroup", { key: "gutter" }, [gutter()]));
  return columns;
}

const props = { isHeader: { type: Boolean, default: false } };
const legacy = {
  name: "vuetable-col-group",
  functional: true,
  inject: ["vuetable"],
  props,
  render: (createElement: any, context: any) => renderGroups(createElement, context.injections.vuetable, context.props.isHeader)
};
const standard = defineComponent({
  name: "vuetable-col-group",
  inheritAttrs: false,
  props,
  setup (props) {
    const vuetable = inject<VuetableContext>("vuetable")!;
    return () => renderGroups(h, vuetable, props.isHeader);
  }
});

export default (isVue2 ? legacy : standard) as unknown as DefineComponent<{ isHeader?: boolean }>;
</script>
