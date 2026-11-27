<template>
  <component
    :is="resolvedDetailComponent"
    :row-data="rowData"
    :row-index="rowIndex"
    :vuetable="tableContext"
    :options="options">
  </component>
</template>

<script lang="ts">
import { computed, defineComponent, inject, markRaw, toRaw } from "vue-demi";
import type { VuetableContext } from "./VuetableContext";

export default defineComponent({
  name: "VuetableDetailHost",
  props: {
    detailComponent: { type: [String, Object], default: "" },
    rowData: { type: Object, required: true },
    rowIndex: { type: Number, required: true },
    options: { type: Object, default: () => ({}) }
  },
  setup (props) {
    const tableContext = inject<VuetableContext>("vuetable")!;
    const vuetable = computed(() => tableContext.vuetable);
    const resolvedDetailComponent = computed(() => typeof props.detailComponent === "object"
      ? markRaw(toRaw(props.detailComponent)) : props.detailComponent);

    return { tableContext, vuetable, resolvedDetailComponent };
  }
});
</script>
