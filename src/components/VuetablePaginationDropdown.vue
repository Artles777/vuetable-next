<template>
  <div :class="[tableCss.wrapperClass, { 'vuetable-unstyled': resolvedUnstyled, 'vuetable-styled': !resolvedUnstyled }]">
    <a :class="[tableCss.linkClass, {[tableCss.disabledClass] : isOnFirstPage}]"
       aria-label="Previous page"
       @click="loadPage('prev')">
      <i v-if="tableCss.icons && tableCss.icons.prev" :class="tableCss.icons.prev">
      </i>
      <span v-else>
        Previous
      </span>
    </a>
    <select :class="['vuetable-pagination-dropdown', tableCss.dropdownClass]" @change="onPageSelected($event)">
      <option :key="n" v-for="(n, i) in totalPage" :class="[tableCss.pageClass]" :value="i+firstPage" :selected="isCurrentPage(i+firstPage)">
        {{pageText}} {{n}}
      </option>
    </select>
    <a :class="[tableCss.linkClass, {[tableCss.disabledClass] : isOnLastPage}]"
       aria-label="Next page"
       @click="loadPage('next')">
      <i v-if="tableCss.icons && tableCss.icons.next" :class="tableCss.icons.next">
      </i>
      <span v-else>
        Next
      </span>
    </a>
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue-demi";
import { computed } from "vue-demi";
import mitt from "mitt";
import { resolveVuetableCss } from "./resolveVuetableCss";
import { useVuetableConfig } from "./useVuetableConfig";
import { useVuetablePagination } from "./useVuetablePagination.ts";

export default defineComponent({
  props: {
    css: { type: Object, required: false, default: () => ({}) },
    unstyled: { type: Boolean, required: false, default: undefined },
    pageText: { type: String, required: false, default: "Page" },
    onEachSide: { type: Number, required: false, default: 2 },
    firstPage: { type: Number, required: false, default: 1 }
  },
  emits: ["vuetable-pagination:change-page"],
  setup (props, { emit }) {

    const emitter = mitt();

    const resolvedUnstyled = useVuetableConfig(props);
    const tableCss = computed(() => resolveVuetableCss("pagination", props.css, resolvedUnstyled.value));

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

    return { resolvedUnstyled, emitter, tableCss, tablePagination, totalPage, lastPage, isOnFirstPage, isOnLastPage, notEnoughPages, windowSize, windowStart, isCurrentPage, setPaginationData, resetData, loadPage, onPageSelected };
  }
});
</script>
