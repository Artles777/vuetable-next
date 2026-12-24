<template>
  <div :class="[tableCss.wrapperClass, { 'vuetable-unstyled': resolvedUnstyled, 'vuetable-styled': !resolvedUnstyled }]" :aria-label="resolvedAriaLabels.pagination" role="navigation">
    <a :class="[tableCss.linkClass, {[tableCss.disabledClass] : isDisabled('prev')}]"
       v-bind="buttonAttrs('prev')"
       @keydown="onKeydown($event, 'prev')"
       @click="activatePage('prev')">
      <i v-if="tableCss.icons && tableCss.icons.prev" :class="tableCss.icons.prev">
      </i>
      <span v-else>
        Previous
      </span>
    </a>
    <select :class="['vuetable-pagination-dropdown', tableCss.dropdownClass]" :aria-label="resolvedAriaLabels.pageSelect" :disabled="!tablePagination" @change="onPageSelected($event)">
      <option :key="n" v-for="(n, i) in totalPage" :class="[tableCss.pageClass]" :value="i+firstPage" :selected="isCurrentPage(i+firstPage)">
        {{pageText}} {{n}}
      </option>
    </select>
    <a :class="[tableCss.linkClass, {[tableCss.disabledClass] : isDisabled('next')}]"
       v-bind="buttonAttrs('next')"
       @keydown="onKeydown($event, 'next')"
       @click="activatePage('next')">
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
import { computed, inject } from "vue-demi";
import type { PropType } from "vue-demi";
import type { VuetableAriaLabels } from "./VuetablePublicTypes";
import type { VuetableContext } from "./VuetableContext";
import { resolveVuetableAriaLabels } from "./resolveVuetableAriaLabels";
import mitt from "mitt";
import { resolveVuetableCss } from "./resolveVuetableCss";
import { useVuetableConfig } from "./useVuetableConfig";
import { useVuetablePagination } from "./useVuetablePagination.ts";

export default defineComponent({
  props: {
    ariaLabels: { type: Object as PropType<Partial<VuetableAriaLabels>>, default: undefined },
    css: { type: Object, required: false, default: () => ({}) },
    unstyled: { type: Boolean, required: false, default: undefined },
    pageText: { type: String, required: false, default: "Page" },
    onEachSide: { type: Number, required: false, default: 2 },
    firstPage: { type: Number, required: false, default: 1 }
  },
  emits: ["vuetable-pagination:change-page"],
  setup (props, { emit }) {

    const createEmitter = typeof mitt === "function" ? mitt : (mitt as { default: typeof mitt }).default;
    const emitter = createEmitter();
    const table = inject<VuetableContext | null>("vuetable", null);
    const resolvedAriaLabels = computed(() => resolveVuetableAriaLabels(props.ariaLabels, table?.ariaLabels));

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
      if (!tablePagination.value) return;
      const page = (event.target as HTMLSelectElement).selectedIndex + props.firstPage;
      if (page >= props.firstPage && page <= lastPage.value) loadPage(page);
    }

    function isDisabled (direction: "prev" | "next") {
      if (!tablePagination.value) return true;
      const current = Number(tablePagination.value.current_page);
      return direction === "prev" ? current <= props.firstPage : current >= Number(lastPage.value);
    }

    function activatePage (direction: "prev" | "next") {
      if (!isDisabled(direction)) loadPage(direction);
    }

    function buttonAttrs (direction: "prev" | "next") {
      return { role: "button", tabindex: isDisabled(direction) ? -1 : 0, "aria-disabled": isDisabled(direction) ? "true" as const : "false" as const, "aria-label": direction === "prev" ? resolvedAriaLabels.value.previousPage : resolvedAriaLabels.value.nextPage };
    }

    function onKeydown (event: KeyboardEvent, direction: "prev" | "next") {
      if (event.defaultPrevented || (event.key !== "Enter" && event.key !== " ")) return;
      event.preventDefault();
      if (!event.repeat) activatePage(direction);
    }

    emitter.on("vuetable:pagination-data", tablePagination => {
      setPaginationData(tablePagination as any);
    });

    return { resolvedAriaLabels, buttonAttrs, onKeydown, activatePage, isDisabled, resolvedUnstyled, emitter, tableCss, tablePagination, totalPage, lastPage, isOnFirstPage, isOnLastPage, notEnoughPages, windowSize, windowStart, isCurrentPage, setPaginationData, resetData, loadPage, onPageSelected };
  }
});
</script>
