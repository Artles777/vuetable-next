import { computed, type ComputedRef, isRef, type Ref, ref } from "vue-demi";
import type { MaybeRefOrGetter } from "../helpers/toValue.ts";
import { isSamePage } from "../helpers/isSamePage.ts";
import { toValue } from "../helpers/toValue.ts";
import { resolveVuetableCss } from "./resolveVuetableCss";

export interface TablePagination {
  last_page: number
  current_page: number
  from?: number
  to?: number
  total?: number
}

export interface VuetablePaginationSlotScope {
  page: number;
  active: boolean;
  disabled: boolean;
  onClick: () => void;
}

export interface VuetablePaginationOptions {
  onEachSide?: MaybeRefOrGetter<number>
  firstPage?: MaybeRefOrGetter<number>
  css?: MaybeRefOrGetter<Record<string, any>>
  unstyled?: MaybeRefOrGetter<boolean>
  emit?: (event: "vuetable-pagination:change-page", page: number | string) => void
}

export interface VuetablePaginationResult {
  tablePagination: Ref<TablePagination | null>
  customCss: Ref<Record<string, any>>
  eventPrefix: Ref<string>
  lastPage: ComputedRef<number>
  isOnFirstPage: ComputedRef<boolean>
  isOnLastPage: ComputedRef<boolean>
  notEnoughPages: ComputedRef<boolean>
  windowSize: ComputedRef<number>
  windowStart: ComputedRef<number>
  totalPage: ComputedRef<number>
  setPaginationData: (value: TablePagination | null) => void
  resetData: () => void
  isCurrentPage: (page: number) => boolean
  mergeCss: () => void
  loadPage: (page: number | string) => void
}

export function useVuetablePagination (options?: VuetablePaginationOptions): VuetablePaginationResult;
export function useVuetablePagination (onEachSide?: MaybeRefOrGetter<number>, firstPage?: MaybeRefOrGetter<number>): VuetablePaginationResult;
export function useVuetablePagination (
  onEachSideOrOptions?: MaybeRefOrGetter<number> | VuetablePaginationOptions,
  firstPageSource?: MaybeRefOrGetter<number>
): VuetablePaginationResult {
  const options: VuetablePaginationOptions = onEachSideOrOptions === undefined
    || isRef(onEachSideOrOptions)
    || typeof onEachSideOrOptions === "function"
    || typeof onEachSideOrOptions === "number"
    ? { onEachSide: onEachSideOrOptions, firstPage: firstPageSource }
    : onEachSideOrOptions;
  const onEachSide = () => toValue(options.onEachSide === undefined ? 2 : options.onEachSide);
  const firstPage = () => toValue(options.firstPage === undefined ? 1 : options.firstPage);
  const tablePagination = ref<TablePagination | null>(null);
  const customCss = ref<Record<string, any>>({});
  const eventPrefix = ref("vuetable-pagination:");

  const lastPage = computed(() => tablePagination.value?.last_page ?? 0);
  const isOnFirstPage = computed(() => isSamePage(tablePagination.value?.current_page, toValue(firstPage)));
  const isOnLastPage = computed(() => isSamePage(tablePagination.value?.current_page, lastPage.value));
  const windowSize = computed(() => (toValue(onEachSide) * 2) + 1);
  const totalPage = computed(() =>
    tablePagination.value ? (tablePagination.value.last_page - toValue(firstPage) + 1) : 0);
  const notEnoughPages = computed(() => totalPage.value < (toValue(onEachSide) * 2) + 4);

  const windowStart = computed(() => {
    if (!tablePagination.value || tablePagination.value.current_page <= toValue(onEachSide)) {
      return 1;
    } else if (tablePagination.value.current_page >= (totalPage.value - toValue(onEachSide))) {
      return totalPage.value - toValue(onEachSide) * 2;
    }
    return tablePagination.value.current_page - toValue(onEachSide);
  });

  function mergeCss () {
    customCss.value = resolveVuetableCss("pagination", toValue(options.css === undefined ? {} : options.css), toValue(options.unstyled === undefined ? false : options.unstyled));
  }

  function loadPage (page: number | string) {
    options.emit?.("vuetable-pagination:change-page", page);
  }

  function setPaginationData (value: TablePagination | null) {
    tablePagination.value = value;
  }

  function resetData () {
    tablePagination.value = null;
  }

  function isCurrentPage (page: number) {
    return isSamePage(page, tablePagination.value?.current_page);
  }

  mergeCss();

  return {
    tablePagination,
    customCss,
    eventPrefix,
    lastPage,
    isOnFirstPage,
    isOnLastPage,
    notEnoughPages,
    windowSize,
    windowStart,
    totalPage,
    setPaginationData,
    resetData,
    isCurrentPage,
    mergeCss,
    loadPage
  };
}
