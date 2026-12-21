<template>
  <div :class="['vuetable-pagination-info', tableCss.infoClass, { 'vuetable-unstyled': resolvedUnstyled, 'vuetable-styled': !resolvedUnstyled }]"
       role="status"
       aria-atomic="true"
       v-html="paginationInfo">
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue-demi";
import { computed } from "vue-demi";
import { useVuetablePaginationInfo } from "./useVuetablePaginationInfo.ts";
import { resolveVuetableCss } from "./resolveVuetableCss";
import { useVuetableConfig } from "./useVuetableConfig";

export default defineComponent({
  props: {
    css: { type: null, required: false, default: () => ({}) },
    unstyled: { type: Boolean, required: false, default: undefined },
    infoTemplate: { type: String, required: false, default: "Displaying {from} to {to} of {total} items" },
    noDataTemplate: { type: String, required: false, default: "No relevant data" }
  },
  setup (props) {

    const {
      tablePagination,
      paginationInfo,
      setPaginationData,
      resetData
    } = useVuetablePaginationInfo(() => props.noDataTemplate, () => props.infoTemplate);

    const resolvedUnstyled = useVuetableConfig(props);
    const tableCss = computed(() => resolveVuetableCss("paginationInfo", props.css, resolvedUnstyled.value));

    return { resolvedUnstyled, tablePagination, paginationInfo, setPaginationData, resetData, tableCss };
  }
});
</script>
