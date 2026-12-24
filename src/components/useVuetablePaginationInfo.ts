import type { ComputedRef, Ref } from "vue-demi";
import { computed, isRef, ref } from "vue-demi";
import type { MaybeRefOrGetter } from "../helpers/toValue.ts";
import { isSamePage } from "../helpers/isSamePage.ts";
import { toValue } from "../helpers/toValue.ts";
import { resolveVuetableCss } from "./resolveVuetableCss";

export interface TablePagination {
  last_page?: number
  current_page?: number
  from: number
  to: number
  total: number
}

export interface VuetablePaginationInfoOptions {
  noDataTemplate?: MaybeRefOrGetter<string>
  infoTemplate?: MaybeRefOrGetter<string>
  css?: MaybeRefOrGetter<Record<string, any>>
  unstyled?: MaybeRefOrGetter<boolean>
}

export interface VuetablePaginationInfoResult {
  tablePagination: Ref<TablePagination | null>
  customCss: Ref<Record<string, any>>
  paginationInfo: ComputedRef<string>
  setPaginationData: (value: TablePagination | null) => void
  resetData: () => void
  isCurrentPage: (page: number) => boolean
  mergeCss: () => void
}

export function useVuetablePaginationInfo (options?: VuetablePaginationInfoOptions): VuetablePaginationInfoResult;
export function useVuetablePaginationInfo (noDataTemplate?: MaybeRefOrGetter<string>, infoTemplate?: MaybeRefOrGetter<string>): VuetablePaginationInfoResult;
export function useVuetablePaginationInfo (
  noDataTemplateOrOptions?: MaybeRefOrGetter<string> | VuetablePaginationInfoOptions,
  infoTemplateSource?: MaybeRefOrGetter<string>
): VuetablePaginationInfoResult {
  const options: VuetablePaginationInfoOptions = noDataTemplateOrOptions === undefined
    || isRef(noDataTemplateOrOptions)
    || typeof noDataTemplateOrOptions === "function"
    || typeof noDataTemplateOrOptions === "string"
    ? { noDataTemplate: noDataTemplateOrOptions, infoTemplate: infoTemplateSource }
    : noDataTemplateOrOptions;
  const noDataTemplate = () => toValue(options.noDataTemplate === undefined ? "No relevant data" : options.noDataTemplate);
  const infoTemplate = () => toValue(options.infoTemplate === undefined ? "Displaying {from} to {to} of {total} items" : options.infoTemplate);
  const tablePagination = ref<TablePagination | null>(null);
  const customCss = ref<Record<string, any>>({});

  const isNoData = computed(() => tablePagination.value == null || tablePagination.value.total == 0);
  const paginationInfo = computed(() => isNoData.value ? toValue(noDataTemplate) : toValue(infoTemplate)
    .replace("{from}", `${ tablePagination.value!.from || 0 }`)
    .replace("{to}", `${ tablePagination.value!.to || 0 }`)
    .replace("{total}", `${ tablePagination.value!.total || 0 }`));

  function mergeCss () {
    customCss.value = resolveVuetableCss("paginationInfo", toValue(options.css === undefined ? {} : options.css), toValue(options.unstyled === undefined ? false : options.unstyled));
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
    paginationInfo,
    setPaginationData,
    resetData,
    isCurrentPage,
    mergeCss
  };
}
