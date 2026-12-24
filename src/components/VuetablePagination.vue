<template>
  <div v-show="tablePagination && lastPage > firstPage" :class="[tableCss.wrapperClass, { 'vuetable-unstyled': resolvedUnstyled, 'vuetable-styled': !resolvedUnstyled }]" :aria-label="resolvedAriaLabels.pagination" role="navigation">
    <SlotOutlet :content="getSlot('first')" :scope="getSlotScope('first', firstPage)">
      <a :class="['btn-nav', tableCss.linkClass, isSlotDisabled('first') ? tableCss.disabledClass : '']"
         v-bind="buttonAttrs('first')"
         @keydown="onKeydown($event, 'first')"
         @click="getSlotScope('first', firstPage).onClick()">
        <i v-if="tableCss.icons && tableCss.icons.first" :class="[tableCss.icons.first]">
        </i>
        <span v-else>
          First
        </span>
      </a>
    </SlotOutlet>
    <SlotOutlet :content="getSlot('prev')" :scope="getSlotScope('prev')">
      <a :class="['btn-nav', tableCss.linkClass, isSlotDisabled('prev') ? tableCss.disabledClass : '']"
         v-bind="buttonAttrs('prev')"
         @keydown="onKeydown($event, 'prev')"
         @click="getSlotScope('prev').onClick()">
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
           v-bind="buttonAttrs('page', i+firstPage)"
           v-html="n"
           @keydown="onKeydown($event, 'page', i+firstPage)"
           @click="getSlotScope('page', i+firstPage).onClick()">
        </a>
      </SlotOutlet>
    </template>
    <template v-else>
      <SlotOutlet :key="i" v-for="(n, i) in windowSize" :content="getSlot('page')" :scope="getSlotScope('page', windowStart+i+firstPage-1)">
        <a :class="[tableCss.pageClass, isCurrentPage(windowStart+i+firstPage-1) ? tableCss.activeClass : '']"
           v-bind="buttonAttrs('page', windowStart+i+firstPage-1)"
           v-html="windowStart+n-1"
           @keydown="onKeydown($event, 'page', windowStart+i+firstPage-1)"
           @click="getSlotScope('page', windowStart+i+firstPage-1).onClick()">
        </a>
      </SlotOutlet>
    </template>
    <SlotOutlet :content="getSlot('next')" :scope="getSlotScope('next')">
      <a :class="['btn-nav', tableCss.linkClass, isSlotDisabled('next') ? tableCss.disabledClass : '']"
         v-bind="buttonAttrs('next')"
         @keydown="onKeydown($event, 'next')"
         @click="getSlotScope('next').onClick()">
        <i v-if="tableCss.icons && tableCss.icons.next" :class="[tableCss.icons.next]">
        </i>
        <span v-else>
          Next
        </span>
      </a>
    </SlotOutlet>
    <SlotOutlet :content="getSlot('last')" :scope="getSlotScope('last', lastPage)">
      <a :class="['btn-nav', tableCss.linkClass, isSlotDisabled('last') ? tableCss.disabledClass : '']"
         v-bind="buttonAttrs('last')"
         @keydown="onKeydown($event, 'last')"
         @click="getSlotScope('last', lastPage).onClick()">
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
import { computed, defineComponent, getCurrentInstance, inject, isVue2 } from "vue-demi";
import type { PropType } from "vue-demi";
import type { VuetableAriaLabels } from "./VuetablePublicTypes";
import type { VuetableContext } from "./VuetableContext";
import { resolveVuetableAriaLabels } from "./resolveVuetableAriaLabels";
import { SlotOutlet } from "./VuetableRenderBoundary";
import { resolveVuetableCss } from "./resolveVuetableCss";
import { useVuetableConfig } from "./useVuetableConfig";
import { useVuetablePagination } from "./useVuetablePagination";
import type { VuetablePaginationSlotScope } from "./useVuetablePagination";

type PaginationSlot = "first" | "prev" | "page" | "next" | "last";

export default defineComponent({
  components: { SlotOutlet },
  props: {
    ariaLabels: { type: Object as PropType<Partial<VuetableAriaLabels>>, default: undefined },
    css: { type: Object, required: false, default: () => ({}) },
    unstyled: { type: Boolean, required: false, default: undefined },
    onEachSide: { type: Number, required: false, default: 2 },
    firstPage: { type: Number, required: false, default: 1 }
  },
  emits: ["vuetable-pagination:change-page"],
  setup (props, { emit, slots }) {
    const owner = getCurrentInstance();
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

    function getSlot (name: PaginationSlot) {
      return isVue2 ? (owner?.proxy as any)?.$scopedSlots?.[name] : slots[name];
    }

    function isSlotDisabled (name: PaginationSlot) {
      if (!tablePagination.value) return true;
      const current = Number(tablePagination.value.current_page);
      if (name === "first" || name === "prev") return current <= props.firstPage;
      if (name === "next" || name === "last") return current >= Number(lastPage.value);
      return false;
    }

    function buttonAttrs (name: PaginationSlot, target?: number) {
      const scope = getSlotScope(name, target);
      const labels = { first: resolvedAriaLabels.value.firstPage, prev: resolvedAriaLabels.value.previousPage, next: resolvedAriaLabels.value.nextPage, last: resolvedAriaLabels.value.lastPage, page: resolvedAriaLabels.value.page(scope.page - props.firstPage + 1) };
      return {
        role: "button",
        tabindex: scope.disabled ? -1 : 0,
        "aria-disabled": scope.disabled ? "true" as const : "false" as const,
        "aria-current": scope.active ? "page" as const : undefined,
        "aria-label": labels[name]
      };
    }

    function onKeydown (event: KeyboardEvent, name: PaginationSlot, target?: number) {
      if (event.defaultPrevented || (event.key !== "Enter" && event.key !== " ")) return;
      event.preventDefault();
      if (!event.repeat) getSlotScope(name, target).onClick();
    }

    function getSlotScope (name: PaginationSlot, target?: number): VuetablePaginationSlotScope & Record<string, unknown> {
      const current = Number(tablePagination.value?.current_page ?? props.firstPage);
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

    return { resolvedAriaLabels, buttonAttrs, onKeydown, resolvedUnstyled, tableCss, tablePagination, totalPage, lastPage, isOnFirstPage, isOnLastPage, notEnoughPages, windowSize, windowStart, isCurrentPage, setPaginationData, resetData, loadPage, getSlot, getSlotScope, isSlotDisabled };
  }
});
</script>
