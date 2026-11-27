<template>
  <th
    :style="{ width: vuetable.scrollBarWidth }"
    class="vuetable-th-gutter">
  </th>
</template>

<script lang="ts">
import { defineComponent } from "vue-demi";
import { inject } from "vue-demi";
import type { VuetableContext } from "./VuetableContext";

export default defineComponent({

  name: "vuetable-th-gutter",
  setup () {

    const vuetable = inject<VuetableContext>("vuetable")!;

    return { vuetable };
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
