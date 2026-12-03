<template>
  <div v-show="tablePagination && lastPage > firstPage" :class="[tableCss.wrapperClass, { 'vuetable-unstyled': resolvedUnstyled, 'vuetable-styled': !resolvedUnstyled }]">
    <a :class="['btn-nav', tableCss.linkClass, isOnFirstPage ? tableCss.disabledClass : '']"
       aria-label="First page"
       @click="loadPage(firstPage)">
      <i v-if="tableCss.icons && tableCss.icons.first" :class="[tableCss.icons.first]">
      </i>
      <span v-else>
        First
      </span>
    </a>
    <a :class="['btn-nav', tableCss.linkClass, isOnFirstPage ? tableCss.disabledClass : '']"
       aria-label="Previous page"
       @click="loadPage('prev')">
      <i v-if="tableCss.icons && tableCss.icons.prev" :class="[tableCss.icons.prev]">
      </i>
      <span v-else>
        Previous
      </span>
    </a>
    <template v-if="notEnoughPages">
      <a :key="i" v-for="(n, i) in totalPage" :class="[tableCss.pageClass, isCurrentPage(i+firstPage) ? tableCss.activeClass : '']"
         v-html="n"
         @click="loadPage(i+firstPage)">
      </a>
    </template>
    <template v-else>
      <a :key="i" v-for="(n, i) in windowSize" :class="[tableCss.pageClass, isCurrentPage(windowStart+i+firstPage-1) ? tableCss.activeClass : '']"
         v-html="windowStart+n-1"
         @click="loadPage(windowStart+i+firstPage-1)">
      </a>
    </template>
    <a :class="['btn-nav', tableCss.linkClass, isOnLastPage ? tableCss.disabledClass : '']"
       aria-label="Next page"
       @click="loadPage('next')">
      <i v-if="tableCss.icons && tableCss.icons.next" :class="[tableCss.icons.next]">
      </i>
      <span v-else>
        Next
      </span>
    </a>
    <a :class="['btn-nav', tableCss.linkClass, isOnLastPage ? tableCss.disabledClass : '']"
       aria-label="Last page"
       @click="loadPage(lastPage)">
      <i v-if="tableCss.icons && tableCss.icons.last" :class="[tableCss.icons.last]">
      </i>
      <span v-else>
        Last
      </span>
    </a>
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue-demi";
import { computed } from "vue-demi";
import { resolveVuetableCss } from "./resolveVuetableCss";
import { useVuetableConfig } from "./useVuetableConfig";
import { useVuetablePagination } from "./useVuetablePagination";

export default defineComponent({
  props: {
    css: { type: Object, required: false, default: () => ({}) },
    unstyled: { type: Boolean, required: false, default: undefined },
    onEachSide: { type: Number, required: false, default: 2 },
    firstPage: { type: Number, required: false, default: 1 }
  },
  emits: ["vuetable-pagination:change-page"],
  setup (props, { emit }) {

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

    return { resolvedUnstyled, tableCss, tablePagination, totalPage, lastPage, isOnFirstPage, isOnLastPage, notEnoughPages, windowSize, windowStart, isCurrentPage, setPaginationData, resetData, loadPage };
  }
});
</script>
