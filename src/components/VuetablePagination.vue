<template>
  <div v-show="tablePagination && lastPage > firstPage" :class="[tableCss.wrapperClass, { 'vuetable-unstyled': resolvedUnstyled, 'vuetable-styled': !resolvedUnstyled }]">
    <SlotOutlet :content="getSlot('first')" :scope="getSlotScope('first', firstPage)">
      <a :class="['btn-nav', tableCss.linkClass, isOnFirstPage ? tableCss.disabledClass : '']"
         aria-label="First page"
         @click="loadPage(firstPage)">
        <i v-if="tableCss.icons && tableCss.icons.first" :class="[tableCss.icons.first]">
        </i>
        <span v-else>
          First
        </span>
      </a>
    </SlotOutlet>
    <SlotOutlet :content="getSlot('prev')" :scope="getSlotScope('prev')">
      <a :class="['btn-nav', tableCss.linkClass, isOnFirstPage ? tableCss.disabledClass : '']"
         aria-label="Previous page"
         @click="loadPage('prev')">
        <i v-if="tableCss.icons && tableCss.icons.prev" :class="[tableCss.icons.prev]">
        </i>
        <span v-else>
          Previous
        </span>
      </a>
    </SlotOutlet>
    <template v-if="notEnoughPages">
      <SlotOutlet :key="i" v-for="(n, i) in totalPage" :content="getSlot('page')" :scope="getSlotScope('page', i+firstPage)">
        <a :class="[tableCss.pageClass, isCurrentPage(i+firstPage) ? tableCss.activeClass : '']"
           v-html="n"
           @click="loadPage(i+firstPage)">
        </a>
      </SlotOutlet>
    </template>
    <template v-else>
      <SlotOutlet :key="i" v-for="(n, i) in windowSize" :content="getSlot('page')" :scope="getSlotScope('page', windowStart+i+firstPage-1)">
        <a :class="[tableCss.pageClass, isCurrentPage(windowStart+i+firstPage-1) ? tableCss.activeClass : '']"
           v-html="windowStart+n-1"
           @click="loadPage(windowStart+i+firstPage-1)">
        </a>
      </SlotOutlet>
    </template>
    <SlotOutlet :content="getSlot('next')" :scope="getSlotScope('next')">
      <a :class="['btn-nav', tableCss.linkClass, isOnLastPage ? tableCss.disabledClass : '']"
         aria-label="Next page"
         @click="loadPage('next')">
        <i v-if="tableCss.icons && tableCss.icons.next" :class="[tableCss.icons.next]">
        </i>
        <span v-else>
          Next
        </span>
      </a>
    </SlotOutlet>
    <SlotOutlet :content="getSlot('last')" :scope="getSlotScope('last', lastPage)">
      <a :class="['btn-nav', tableCss.linkClass, isOnLastPage ? tableCss.disabledClass : '']"
         aria-label="Last page"
         @click="loadPage(lastPage)">
        <i v-if="tableCss.icons && tableCss.icons.last" :class="[tableCss.icons.last]">
        </i>
        <span v-else>
          Last
        </span>
      </a>
    </SlotOutlet>
  </div>
</template>

<script lang="ts">
import { computed, defineComponent, getCurrentInstance, isVue2 } from "vue-demi";
import { SlotOutlet } from "./VuetableRenderBoundary";
import { resolveVuetableCss } from "./resolveVuetableCss";
import { useVuetableConfig } from "./useVuetableConfig";
import { useVuetablePagination } from "./useVuetablePagination";
import type { VuetablePaginationSlotScope } from "./useVuetablePagination";

type PaginationSlot = "first" | "prev" | "page" | "next" | "last";

export default defineComponent({
  components: { SlotOutlet },
  props: {
    css: { type: Object, required: false, default: () => ({}) },
    unstyled: { type: Boolean, required: false, default: undefined },
    onEachSide: { type: Number, required: false, default: 2 },
    firstPage: { type: Number, required: false, default: 1 }
  },
  emits: ["vuetable-pagination:change-page"],
  setup (props, { emit, slots }) {
    const owner = getCurrentInstance();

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

    function getSlot (name: PaginationSlot) {
      return isVue2 ? (owner?.proxy as any)?.$scopedSlots?.[name] : slots[name];
    }

    function isSlotDisabled (name: PaginationSlot) {
      if (!tablePagination.value) return true;
      const current = tablePagination.value.current_page;
      if (name === "first" || name === "prev") return current <= props.firstPage;
      if (name === "next" || name === "last") return current >= lastPage.value;
      return false;
    }

    function getSlotScope (name: PaginationSlot, target?: number): VuetablePaginationSlotScope & Record<string, unknown> {
      const current = tablePagination.value?.current_page ?? props.firstPage;
      const page = !tablePagination.value ? props.firstPage
        : target ?? Math.max(props.firstPage, Math.min(lastPage.value, current + (name === "prev" ? -1 : 1)));
      return {
        page,
        active: name === "page" && isCurrentPage(page),
        disabled: isSlotDisabled(name),
        onClick: () => {
          if (isSlotDisabled(name)) return;
          if (name === "prev" || name === "next") {
            loadPage(name);
            return;
          }
          const livePage = name === "first" ? props.firstPage : name === "last" ? lastPage.value : page;
          if (livePage >= props.firstPage && livePage <= lastPage.value) loadPage(livePage);
        }
      };
    }

    return { resolvedUnstyled, tableCss, tablePagination, totalPage, lastPage, isOnFirstPage, isOnLastPage, notEnoughPages, windowSize, windowStart, isCurrentPage, setPaginationData, resetData, loadPage, getSlot, getSlotScope };
  }
});
</script>
