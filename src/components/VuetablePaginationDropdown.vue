<template>
  <div :class="[tableCss.wrapperClass]">
    <a :class="[tableCss.linkClass, {[tableCss.disabledClass] : isOnFirstPage}]"
       @click="loadPage('prev')">
      <i :class="tableCss.icons.prev">
      </i>
    </a>
    <select :class="['vuetable-pagination-dropdown', tableCss.dropdownClass]" @change="onPageSelected($event)">
      <option :key="n" v-for="(n, i) in totalPage" :class="[tableCss.pageClass]" :value="i+firstPage" :selected="isCurrentPage(i+firstPage)">
        {{pageText}} {{n}}
      </option>
    </select>
    <a :class="[tableCss.linkClass, {[tableCss.disabledClass] : isOnLastPage}]"
       @click="loadPage('next')">
      <i :class="tableCss.icons.next">
      </i>
    </a>
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue-demi";
import { reactive } from "vue-demi";
import mitt from "mitt";
import CssSemanticUI from "./VuetableCssSemanticUI";
import { useVuetablePagination } from "./useVuetablePagination.ts";

export default defineComponent({
  props: {
    css: { type: Object, required: false, default: () => ({}) },
    pageText: { type: String, required: false, default: "Page" },
    onEachSide: { type: Number, required: false, default: 2 },
    firstPage: { type: Number, required: false, default: 1 }
  },
  emits: ["vuetable-pagination:change-page"],
  setup (props, { emit }) {

    const emitter = mitt();

    const tableCss = reactive({ ...CssSemanticUI.pagination, ...props.css });

    const {
      tablePagination,
      totalPage,
      lastPage,
      isOnFirstPage,
      isOnLastPage,
      notEnoughPages,
      windowSize,
      windowStart,
      isCurrentPage,
      setPaginationData,
      resetData
    } = useVuetablePagination(() => props.onEachSide, () => props.firstPage);

    function loadPage (page: string | number) {
      emit("vuetable-pagination:change-page", page);
    }

    function onPageSelected (event: Event) {
      loadPage((event.target as HTMLSelectElement).selectedIndex + props.firstPage);
    }

    emitter.on("vuetable:pagination-data", tablePagination => {
      setPaginationData(tablePagination as any);
    });

    return { emitter, tableCss, tablePagination, totalPage, lastPage, isOnFirstPage, isOnLastPage, notEnoughPages, windowSize, windowStart, isCurrentPage, setPaginationData, resetData, loadPage, onPageSelected };
  }
});
</script>

<style scoped>

</style>
