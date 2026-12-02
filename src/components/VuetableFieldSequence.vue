<template>
  <th v-if="isHeader"
      v-bind="$attrs"
      class="vuetable-th-component-sequence"
      v-html="title">
  </th>
  <td v-else
      v-bind="$attrs"
      class="vuetable-td-component-sequence"
      v-html="renderSequence()">
  </td>
</template>

<script lang="ts">
import { defineComponent } from "vue-demi";
import { inject } from "vue-demi";
import type { VuetableContext } from "./VuetableContext";

export default defineComponent({

  name: "vuetable-field-sequence",
  inheritAttrs: false,
  props: {
    rowIndex: { type: Number, required: false, default: 0 },
    isHeader: { type: Boolean, required: false, default: false },
    title: { type: String, required: false, default: "" }
  },
  setup (props) {

    const vuetable = inject<VuetableContext>("vuetable")!;

    function renderSequence () {
      return vuetable.tablePagination
        ? vuetable.tablePagination.from + props.rowIndex
        : 1 + props.rowIndex;
    }

    return { vuetable, renderSequence };
  }
});
</script>

<style scoped>

</style>
