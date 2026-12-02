<template>
  <th
    :style="{ width: vuetable.scrollBarWidth, position: pinned ? 'sticky' : undefined, right: pinned ? '0px' : undefined }"
    :class="{ 'vuetable-fixed-column': pinned, 'vuetable-fixed-header': pinned }"
    class="vuetable-th-gutter">
  </th>
</template>

<script lang="ts">
import { computed, defineComponent } from "vue-demi";
import { inject } from "vue-demi";
import type { VuetableContext } from "./VuetableContext";

export default defineComponent({

  name: "vuetable-th-gutter",
  setup () {

    const vuetable = inject<VuetableContext>("vuetable")!;
    const pinned = computed(() => vuetable.hasFixedRightColumn && vuetable.tableLayout.isFixedHeader);

    return { vuetable, pinned };
  }
});
</script>

<style scoped>
.vuetable-th-gutter {
  padding: 0 !important;
  border-left: none  !important;
  border-right: none  !important;
}
</style>
