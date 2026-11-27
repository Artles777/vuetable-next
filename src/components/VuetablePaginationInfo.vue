<template>
  <div :class="['vuetable-pagination-info', tableCss.infoClass]"
       v-html="paginationInfo">
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue-demi";
import { ref } from "vue-demi";
import { useVuetablePaginationInfo } from "./useVuetablePaginationInfo.ts";
import CssSemanticUI from "./VuetableCssSemanticUI.ts";

export default defineComponent({
  props: {
    css: { type: null, required: false, default: () => ({}) },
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

    const tableCss = ref({ ...CssSemanticUI.paginationInfo, ...props.css });

    return { tablePagination, paginationInfo, setPaginationData, resetData, tableCss };
  }
});
</script>

<style>
  .vuetable-pagination-info {
    margin-top: auto;
    margin-bottom: auto;
  }
</style>
