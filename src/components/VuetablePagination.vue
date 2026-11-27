<template>
  <div v-show="tablePagination && lastPage > firstPage" :class="tableCss.wrapperClass">
    <a :class="['btn-nav', tableCss.linkClass, isOnFirstPage ? tableCss.disabledClass : '']"
       @click="loadPage(firstPage)">
      <i v-if="tableCss.icons.first != ''" :class="[tableCss.icons.first]">
      </i>
      <span v-else>
        &laquo;
      </span>
    </a>
    <a :class="['btn-nav', tableCss.linkClass, isOnFirstPage ? tableCss.disabledClass : '']"
       @click="loadPage('prev')">
      <i v-if="tableCss.icons.next != ''" :class="[tableCss.icons.prev]">
      </i>
      <span v-else>
        &nbsp;&lsaquo;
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
       @click="loadPage('next')">
      <i v-if="tableCss.icons.next != ''" :class="[tableCss.icons.next]">
      </i>
      <span v-else>
        &rsaquo;&nbsp;
      </span>
    </a>
    <a :class="['btn-nav', tableCss.linkClass, isOnLastPage ? tableCss.disabledClass : '']"
       @click="loadPage(lastPage)">
      <i v-if="tableCss.icons.last != ''" :class="[tableCss.icons.last]">
      </i>
      <span v-else>
        &raquo;
      </span>
    </a>
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue-demi";
import { reactive } from "vue-demi";
import CssSemanticUI from "./VuetableCssSemanticUI.ts";
import { useVuetablePagination } from "./useVuetablePagination";

export default defineComponent({
  props: {
    css: { type: Object, required: false, default: () => ({}) },
    onEachSide: { type: Number, required: false, default: 2 },
    firstPage: { type: Number, required: false, default: 1 }
  },
  emits: ["vuetable-pagination:change-page"],
  setup (props, { emit }) {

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

    return { tableCss, tablePagination, totalPage, lastPage, isOnFirstPage, isOnLastPage, notEnoughPages, windowSize, windowStart, isCurrentPage, setPaginationData, resetData, loadPage };
  }
});
</script>

<style>
.vuetable-pagination {
  background: #f9fafb !important;
}
</style>
