import { installVuetableConfig } from "./components/useVuetableConfig";
import type { VuetableInstallOptions, VuetablePluginTarget } from "./components/useVuetableConfig";
import VuetableComponent from "./components/Vuetable.vue";
import VuetableColumn, { VuetableCheckbox } from "./components/VuetableColumn";
import VuetableColGutter from "./components/VuetableColGutter.vue";
import VuetableFieldCheckbox from "./components/VuetableFieldCheckbox.vue";
import VuetableFieldHandle from "./components/VuetableFieldHandle.vue";
import VuetableFieldSequence from "./components/VuetableFieldSequence.vue";
import VuetablePagination from "./components/VuetablePagination.vue";
import VuetablePaginationDropdown from "./components/VuetablePaginationDropdown.vue";
import VuetablePaginationInfo from "./components/VuetablePaginationInfo.vue";
import VuetableRowHeader from "./components/VuetableRowHeader.vue";
import VuetableFieldMixin from "./components/VuetableFieldMixin.vue";
import VuetableFieldCheckboxMixin from "./components/VuetableFieldCheckboxMixin.vue";
import VuetableFilterMixin from "./components/VuetableFilterMixin.vue";
import VuetablePaginationInfoMixin from "./components/VuetablePaginationInfoMixin.vue";
import VuetablePaginationMixin from "./components/VuetablePaginationMixin.vue";
import { useVuetableField } from "./components/useVuetableField";
import { useVuetableFieldCheckbox } from "./components/useVuetableFieldCheckbox";
import { useVuetableFilter } from "./components/useVuetableFilter";
import { useVuetablePagination } from "./components/useVuetablePagination";
import { useVuetablePaginationInfo } from "./components/useVuetablePaginationInfo";
import PromisePolyfill from "promise-polyfill";

const runtimeGlobal = typeof globalThis === "object" ? globalThis
  : typeof self === "object" ? self : undefined;
if (runtimeGlobal && !runtimeGlobal.Promise) {
  runtimeGlobal.Promise = PromisePolyfill as unknown as PromiseConstructor;
}

function install (Vue: VuetablePluginTarget, options?: VuetableInstallOptions) {
  installVuetableConfig(Vue, options);
  Vue.component("vuetable", Vuetable);
  Vue.component("vuetable-column", VuetableColumn);
  Vue.component("vuetable-checkbox", VuetableCheckbox);
  Vue.component("vuetable-col-gutter", VuetableColGutter);
  Vue.component("vuetable-field-checkbox", VuetableFieldCheckbox);
  Vue.component("vuetable-field-handle", VuetableFieldHandle);
  Vue.component("vuetable-field-sequence", VuetableFieldSequence);
  Vue.component("vuetable-pagination", VuetablePagination);
  Vue.component("vuetable-pagination-dropdown", VuetablePaginationDropdown);
  Vue.component("vuetable-pagination-info", VuetablePaginationInfo);
  Vue.component("vuetable-row-header", VuetableRowHeader);
}

const Vuetable: typeof VuetableComponent & { install: typeof install } = Object.assign(VuetableComponent, { install });

export {
  Vuetable,
  // Mixins
  VuetableFieldMixin,
  VuetableFieldCheckboxMixin,
  VuetableFilterMixin,
  VuetablePaginationInfoMixin,
  VuetablePaginationMixin,
  useVuetableField,
  useVuetableFieldCheckbox,
  useVuetableFilter,
  useVuetablePagination,
  useVuetablePaginationInfo,
  // Components
  VuetableColGutter,
  VuetableFieldCheckbox,
  VuetableFieldHandle,
  VuetableFieldSequence,
  VuetablePagination,
  VuetablePaginationDropdown,
  VuetablePaginationInfo,
  VuetableRowHeader,
  // Utils
  install
};

export default Vuetable;

export type { VuetableAriaLabels, VuetableFormatter, VuetableHeaderAttrs, VuetableSortOrder, VuetablePaginationData, VuetableField, VuetableProps, VuetableInstance, VuetableClassValue, VuetableCellClass, VuetableSortIconScope, VuetableFilterValue, VuetableColumnFilters, VuetableFilterParamValue, VuetableFilterParams, VuetableFilterParamsMapper, VuetableFilterOption, VuetableColumnFilter, VuetableFilterChangeMeta, VuetableFilterError, VuetableFilterLabels, VuetableFilterScope, VuetableFilteringScope, VuetableDataManagerContext } from "./components/VuetablePublicTypes";

export { VuetableColumn, VuetableCheckbox };
export type { VuetableColumnProps, VuetableCheckboxProps, VuetableColumnDefinition, VuetableColumnCellScope, VuetableColumnHeaderScope } from "./components/VuetableColumn";
export type { VuetableGroupValue, VuetableColumnGroup, VuetableTableSlotScope, VuetableTableScope } from "./components/useVuetableColumnGroups";
export type { VuetableHeaderGroup } from "./components/useVuetableColumnGroups";
export type { VuetableFixedSide, VuetableCellRegion, VuetableCellProps } from "./components/useVuetableFixedColumns";
export type { VuetableCellSpan, VuetableCellSpanContext, VuetableCellSpanCallback } from "./components/useVuetableSpans";

export { createVuetable } from "./components/createVuetable";
export type { CreateVuetableOptions } from "./components/createVuetable";

export type { VuetableFieldContext, VuetableFieldDefinition, VuetableFieldProps, VuetableFieldResult, VuetableFieldRow } from "./components/useVuetableField";
export type { VuetableFieldCheckboxContext, VuetableFieldCheckboxProps, VuetableFieldCheckboxResult } from "./components/useVuetableFieldCheckbox";
export type { VuetableFilterProps, VuetableFilterResult } from "./components/useVuetableFilter";
export type { VuetablePaginationOptions, VuetablePaginationResult, VuetablePaginationSlotScope } from "./components/useVuetablePagination";
export type { VuetablePaginationInfoOptions, VuetablePaginationInfoResult } from "./components/useVuetablePaginationInfo";
export type { VuetableInstallOptions } from "./components/useVuetableConfig";
