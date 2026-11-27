<template>
  <colgroup>
    <template v-for="(field, fieldIndex) in vuetable.tableFields">
      <template v-if="field.visible">
        <col
          :key="fieldIndex"
          :style="{width: field.width}"
          :class="columnClass(field, fieldIndex)"/>
      </template>
    </template>
    <col
      v-if="isHeader && vuetable.scrollVisible"
      :style="{ width: vuetable.scrollBarWidth }"
      class="vuetable-col-gutter"/>
  </colgroup>
</template>

<script lang="ts">
import { defineComponent } from "vue-demi";
import {
  inject
} from "vue-demi";
import type { DefineComponent } from "vue-demi";
import type { VuetableContext } from "./VuetableContext";

export interface Field {
  name: string | DefineComponent
  sortField: string | null
  title: string | ((str?: any) => string)
  titleClass: string
  dataClass: string
  formatter: (<T>(...args: any[]) => T) | null
  visible: boolean
  width: string
  $_index: number
  [key: string]: unknown
}

export default defineComponent({

  name: "vuetable-col-group",
  props: {
    isHeader: { type: Boolean, required: false, default: false }
  },
  setup () {

    const vuetable = inject<VuetableContext>("vuetable")!;

    function columnClass (field: Field, fieldIndex: number) {
      let fieldName = typeof field.name === "object" && field.name !== null
        ? (field.name as DefineComponent).name || "component"
        : field.name as string;
      fieldName = fieldName!.replace(vuetable.fieldPrefix as string, "");

      return [`vuetable-col-${ fieldName }`, field.titleClass, `${ fieldName }-${ fieldIndex }`];
    }

    return { vuetable, columnClass };
  }
});
</script>

<style scoped>

</style>
