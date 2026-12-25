<template>
  <div v-bind="getRootAttrs()" :class="['vuetable-root', tableCss.tableWrapper, { 'vuetable-fixed-columns': tableContext.fixedColumnsEnabled, 'vuetable-unstyled': tableContext.unstyled, 'vuetable-styled': !tableContext.unstyled }]">
    <slot-outlet :content="getFilterSummarySlot()" :scope="getFilterSummarySlot() ? tableContext.filtering : undefined">
    </slot-outlet>
    <div
      v-if="isFixedHeader"
      class="vuetable-head-wrapper">
      <table :style="{ width: tableContext.headerTableWidth, boxSizing: tableContext.headerTableWidth ? 'border-box' : undefined }" :class="['vuetable', 'fixed-header', tableCss.tableClass, tableCss.tableHeaderClass, { 'vuetable-styled': !tableContext.unstyled }]">
        <vuetable-col-group is-header>
        </vuetable-col-group>
        <thead>
          <slot-outlet :content="getSlot('beforeHeader')" :scope="tableContext.tableLayout">
          </slot-outlet><slot
            v-bind="tableContext.tableLayout"
            name="tableHeader">
            <slot-outlet v-if="tableContext.tableLayout.groups.length && getSlot('tableHeaderGroups')" :content="getSlot('tableHeaderGroups')" :scope="tableContext.tableLayout">
            </slot-outlet><tr v-else-if="tableContext.tableLayout.groups.length" class="vuetable-header-groups">
              <th :key="group.key" v-for="group in tableContext.tableLayout.headerGroups" :style="tableContext.tableLayout.getSpanProps(group.fields).style" :colspan="group.colspan" :class="[tableContext.tableLayout.getSpanProps(group.fields).class, { 'vuetable-group-start': group.isGroupStart, 'vuetable-group-end': group.isGroupEnd }]" scope="colgroup">
                {{ group.value }}
              </th><vuetable-col-gutter v-if="scrollVisible">
              </vuetable-col-gutter>
            </tr><component
              :is="header"
              :key="headerIndex"
              v-for="(header, headerIndex) in headerRows"
              :index="headerIndex"
              :vuetable="tableContext"
              @vuetable:header-event="onHeaderEvent">
            </component><vuetable-filter-row>
            </vuetable-filter-row>
          </slot><slot-outlet :content="getSlot('afterHeader')" :scope="tableContext.tableLayout">
          </slot-outlet>
        </thead>
      </table>
    </div>

    <render-boundary :revision="bodySpanRevision" :on-rendered="isFixedHeader || tableContext.fixedColumnsEnabled ? tableContext.scheduleFixedColumns : undefined">
      <div
        ref="bodyWrapper"
        :class="{'fixed-header' : isFixedHeader}"
        :style="{ height: tableHeight }"
        class="vuetable-body-wrapper">
        <table :class="['vuetable', isFixedHeader ? 'fixed-header' : '', tableCss.tableClass, tableCss.tableBodyClass, { 'vuetable-styled': !tableContext.unstyled }]">
          <vuetable-col-group>
          </vuetable-col-group>
          <thead v-if="!isFixedHeader">
            <slot-outlet :content="getSlot('beforeHeader')" :scope="tableContext.tableLayout">
            </slot-outlet><slot-outlet
              :content="getSlot('tableHeader')"
              :scope="tableContext.tableLayout">
              <slot-outlet v-if="tableContext.tableLayout.groups.length && getSlot('tableHeaderGroups')" :content="getSlot('tableHeaderGroups')" :scope="tableContext.tableLayout">
              </slot-outlet><tr v-else-if="tableContext.tableLayout.groups.length" class="vuetable-header-groups">
                <th :key="group.key" v-for="group in tableContext.tableLayout.headerGroups" :style="tableContext.tableLayout.getSpanProps(group.fields).style" :colspan="group.colspan" :class="[tableContext.tableLayout.getSpanProps(group.fields).class, { 'vuetable-group-start': group.isGroupStart, 'vuetable-group-end': group.isGroupEnd }]" scope="colgroup">
                  {{ group.value }}
                </th><vuetable-col-gutter v-if="scrollVisible">
                </vuetable-col-gutter>
              </tr><component
                :is="header"
                :key="headerIndex"
                v-for="(header, headerIndex) in headerRows"
                :index="headerIndex"
                :vuetable="tableContext"
                @vuetable:header-event="onHeaderEvent">
              </component><vuetable-filter-row>
              </vuetable-filter-row>
            </slot-outlet><slot-outlet :content="getSlot('afterHeader')" :scope="tableContext.tableLayout">
            </slot-outlet>
          </thead>
          <tfoot>
            <slot-outlet :content="getSlot('beforeFooter')" :scope="tableContext.tableLayout">
            </slot-outlet><slot-outlet
              :content="getSlot('tableFooter')"
              :scope="tableContext.tableLayout">
            </slot-outlet><slot-outlet :content="getSlot('afterFooter')" :scope="tableContext.tableLayout">
            </slot-outlet>
          </tfoot>
          <tbody
            v-cloak
            class="vuetable-body">
            <template :key="rowKeys[itemIndex]" v-for="(item, itemIndex) in tableData">
              <tr
                :item-index="itemIndex"
                :class="onRowClass(item, itemIndex)"
                @click="onRowClicked(item, itemIndex, $event)"
                @dblclick="onRowDoubleClicked(item, itemIndex, $event)"
                @mouseover="onMouseOver(item, itemIndex, $event)">
                <template :key="tableContext.getColumnKey(field)" v-for="field in tableFields">
                  <template v-if="field.visible && !isBodyCellCovered(itemIndex, field)">
                    <template v-if="isFieldComponent(field.name)">
                      <component
                        :is="field.name"
                        :key="tableContext.getColumnKey(field)"
                        :row-data="item"
                        :row-index="itemIndex"
                        :row-field="field"
                        :vuetable="tableContext"
                        :data-vuetable-column="tableContext.getCellProps(field)['data-vuetable-column']"
                        :class="bodyClass('vuetable-component', field, itemIndex)"
                        :style="[{ width: field.width || undefined }, tableContext.getCellProps(field).style]"
                        @vuetable:field-event="onFieldEvent">
                      </component>
                    </template>
                    <template v-else-if="isFieldSlot(field.name)">
                      <td
                        v-bind="getBodySpanAttrs(itemIndex, field)"
                        :key="tableContext.getColumnKey(field)"
                        :data-vuetable-column="tableContext.getCellProps(field)['data-vuetable-column']"
                        :class="bodyClass('vuetable-slot', field, itemIndex)"
                        :style="getBodyCellStyle(itemIndex, field)">
                        <slot-outlet
                          :content="getSlot(field.name)"
                          :scope="{ rowData: item, rowIndex: itemIndex, rowField: field }">
                        </slot-outlet>
                      </td>
                    </template>
                    <template v-else-if="tableContext.getColumnSlot(field.name)">
                      <td
                        v-bind="getBodySpanAttrs(itemIndex, field)"
                        :key="tableContext.getColumnKey(field)"
                        :data-vuetable-column="tableContext.getCellProps(field)['data-vuetable-column']"
                        :class="bodyClass('vuetable-td-'+field.name, field, itemIndex)"
                        :style="getBodyCellStyle(itemIndex, field)"
                        @click="onCellClicked(item, itemIndex, field, $event)"
                        @dblclick="onCellDoubleClicked(item, itemIndex, field, $event)"
                        @contextmenu="onCellRightClicked(item, itemIndex, field, $event)">
                        <slot-outlet :content="tableContext.getColumnSlot(field.name)" :scope="{ row: item, index: itemIndex, column: field }">
                        </slot-outlet>
                      </td>
                    </template>
                    <template v-else>
                      <td
                        v-bind="getBodySpanAttrs(itemIndex, field)"
                        :key="tableContext.getColumnKey(field)"
                        :data-vuetable-column="tableContext.getCellProps(field)['data-vuetable-column']"
                        :class="bodyClass('vuetable-td-'+field.name, field, itemIndex)"
                        :style="getBodyCellStyle(itemIndex, field)"
                        v-html="renderNormalField(field, item)"
                        @click="onCellClicked(item, itemIndex, field, $event)"
                        @dblclick="onCellDoubleClicked(item, itemIndex, field, $event)"
                        @contextmenu="onCellRightClicked(item, itemIndex, field, $event)">
                      </td>
                    </template>
                  </template>
                </template>
              </tr>
              <template v-if="useDetailRow">
                <transition
                  :key="'detail:' + rowKeys[itemIndex]"
                  :name="detailRowTransition">
                  <tr
                    v-if="isVisibleDetailRow(item[trackBy])"
                    :key="'detail:' + rowKeys[itemIndex]"
                    :class="onDetailRowClass(item, itemIndex)"
                    @click="onDetailRowClick(item, itemIndex, $event)">
                    <td :colspan="countVisibleFields">
                      <vuetable-detail-host
                        :detail-component="detailRowComponent"
                        :row-data="item"
                        :row-index="itemIndex"
                        :options="detailRowOptions">
                      </vuetable-detail-host>
                    </td>
                  </tr>
                </transition>
              </template>
            </template>
            <template v-if="displayEmptyDataRow">
              <tr>
                <td
                  :colspan="countVisibleFields"
                  class="vuetable-empty-result"
                  v-html="noDataTemplate">
                </td>
              </tr>
            </template>
            <template v-if="lessThanMinRows">
              <tr
                :key="i"
                v-for="i in blankRows"
                class="blank-row">
                <template v-for="field in tableFields">
                  <td v-if="field.visible" :key="tableContext.getColumnKey(field)" :data-vuetable-column="tableContext.getCellProps(field)['data-vuetable-column']" :class="[tableContext.groupClass(field), tableContext.getCellProps(field).class]" :style="tableContext.getCellProps(field).style">
                &nbsp;
                  </td>
                </template>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </render-boundary>
  </div>
</template>

<script lang="ts">
import "../styles/index.css";
import { defineComponent } from "vue-demi";
import type { AxiosPromise, AxiosResponse } from "axios";
import { fetchAxios, snapshotSearchParams } from "./fetchAxios";
import VuetableRowHeader from "./VuetableRowHeader.vue";
import VuetableColGroup from "./VuetableColGroup.vue";
import VuetableColGutter from "./VuetableColGutter.vue";
import VuetableDetailHost from "./VuetableDetailHost.vue";
import VuetableFilterRow from "./VuetableFilterRow.vue";
import VuetableFieldCheckbox from "./VuetableFieldCheckbox.vue";
import VuetableFieldHandle from "./VuetableFieldHandle.vue";
import VuetableFieldSequence from "./VuetableFieldSequence.vue";
import { legacyTransition, RenderBoundary, SlotOutlet } from "./VuetableRenderBoundary";
import { useVuetableColumns } from "./useVuetableColumns";
import { useVuetableColumnGroups } from "./useVuetableColumnGroups";
import { useVuetableConfig } from "./useVuetableConfig";
import { useVuetableFilters } from "./useVuetableFilters";
import { resolveVuetableCss } from "./resolveVuetableCss";
import {
  ref,
  shallowRef,
  triggerRef,
  reactive,
  isReadonly,
  isVue2,
  markRaw,
  toRaw,
  computed,
  getCurrentInstance,
  nextTick,
  onBeforeMount,
  onMounted,
  onBeforeUpdate,
  onBeforeUnmount,
  watch,
  set,
  provide,
  toRefs
} from "vue-demi";
import type { DefineComponent, PropType, Ref } from "vue-demi";
import { useVuetableFixedColumnOrder, useVuetableFixedColumns } from "./useVuetableFixedColumns";
import type { VuetableFixedSide } from "./useVuetableFixedColumns";
import { useVuetableSpans } from "./useVuetableSpans";
import { sortLocalRows } from "./useVuetableLocalSort";
import type { VuetableCellSpanCallback } from "./useVuetableSpans";
import type {
  VuetableAriaLabels, VuetableCellClass, VuetableColumnFilters, VuetableField, VuetableFilterError, VuetableFilteringScope,
  VuetableFilterLabels, VuetableFilterParams, VuetableFilterParamsMapper, VuetableFilterScope, VuetableFilterValue,
  VuetableHeaderAttrs, VuetableProps
} from "./VuetablePublicTypes";
import { resolveVuetableAriaLabels } from "./resolveVuetableAriaLabels";
import { resolveVuetableFilterLabels } from "./resolveVuetableFilterLabels";
import { filterError, filterLocalRows, filterRecord, incompatibleFilterFields, normalizeColumnFilters, normalizeFilterFields } from "./vuetableFilters";
import type { NormalizedColumnFilter } from "./vuetableFilters";
import { buildColumnFilterParams, mergeColumnFilterParams } from "./vuetableFilterParams";

type SortOrder = { field: string; sortField: string; direction: "asc" | "desc"; };
type LocalRowsResult = { active: boolean; rows: any[] | null; error: VuetableFilterError | null };
const sortOrderParentUpdates = new WeakMap<object, Set<() => void>>();
const slotInternals = ["_", "__", "_ctx", "$stable"];
const columnFiltersUpdateEvent = "update:columnFilters";

interface Props {
  columnFilters?: VuetableColumnFilters
  initialColumnFilters?: VuetableColumnFilters
  filterParams?: VuetableFilterParamsMapper
  filterLabels?: Partial<VuetableFilterLabels>
  ariaLabels?: Partial<VuetableAriaLabels>
  fields: any[]
  columnOrder?: string[]
  cellSpan?: VuetableCellSpanCallback<any, any>
  groupBy?: string | null
  fixedMode?: "edges" | "in-place"
  loadOnStart?: boolean
  apiUrl?: string
  httpMethod?: "get" | "post"
  reactiveApiUrl?: boolean
  apiMode?: boolean
  data?: any | null
  dataManager?: VuetableProps["dataManager"]
  localSort?: boolean
  dataPath?: string
  paginationPath?: string
  queryParams?: { [key: string]: string | number } | ((sortOrder: SortOrder[] | string, currentPage: number, perPage: number) => { [key: string]: string | number } | string | number | URLSearchParams)
  appendParams?: { [key: string]: string | number }
  httpOptions?: Record<string, unknown>
  httpFetch?: ((apiUrl: string, httpOptions: Record<string, unknown>) => AxiosResponse) | null
  perPage?: number
  initialPage?: number /** Page that should be displayed when the table is first displayed */
  firstPage?: number /** First page number. Set this prop to 0 for zero based pagination */
  sortOrder?: SortOrder[]
  sortReset?: boolean
  multiSort?: boolean
  tableHeight?: string | null
  /*
   * physical key that will trigger multi-sort option
   * possible values: 'alt', 'ctrl', 'meta', 'shift'
   * 'ctrl' might not work as expected on Mac
   */
  multiSortKey?: "alt" | "ctrl" | "meta"| "shift"
  rowClass?: string | ((...args: any[]) => string | string[] | { [key: string]: boolean })
  detailRowComponent?: string | { [key: string]: any }
  detailRowTransition?: string
  detailRowClass?: string | ((...args: any[]) => any)
  detailRowOptions?: { [key: string]: any }
  detailRowMode?: "multiple" | "accordion"
  trackBy?: string
  css?: { [key: string]: any }
  unstyled?: boolean
  minRows?: number
  silent?: boolean
  noDataTemplate?: string
  showSortIcons?: boolean
  headerRows?: string[]
  transform?: ((response: AxiosResponse) => any) | null
  sortParams?: ((sortOrder: SortOrder[]) => string) | null
  fieldPrefix?: string
  eventPrefix?: string
}

export interface Field {
  filter?: VuetableField["filter"]
  headerAttrs?: VuetableHeaderAttrs | null
  fixed?: VuetableFixedSide
  fixedOrder?: number
  $_columnKey?: string
  name: any | DefineComponent
  sortField: string | null
  title: string | ((str?: any) => string)
  titleClass: string
  dataClass: VuetableCellClass
  cellClass?: VuetableCellClass
  formatter: (<T>(...args: any[]) => T) | null
  visible: boolean
  width: string | null
  $_index: number
  [key: string]: unknown
}

interface Pagination {
  total: number
  per_page: number
  from: number
  to: number
  last_page: number
  current_page: number
  first_page: number
}

function isPlainRecord (value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === null || Object.getPrototypeOf(prototype) === null;
}

function normalizeResponseRows (source: unknown): any[] | null {
  if (Array.isArray(source)) return source;
  if (!isPlainRecord(source)) return null;
  const keys = Object.keys(source);
  if (!keys.every(key => /^(0|[1-9]\d*)$/.test(key))) return null;
  const rows = keys.map(key => source[key]);
  return rows.every(isPlainRecord) ? rows : null;
}

const Vuetable = defineComponent({

  name: "Vuetable",
  inheritAttrs: isVue2,
  components: {
    ...legacyTransition,
    RenderBoundary,
    "slot-outlet": SlotOutlet,
    VuetableRowHeader,
    VuetableColGroup,
    VuetableColGutter,
    VuetableDetailHost,
    VuetableFilterRow,
    "vuetable-field-checkbox": VuetableFieldCheckbox,
    "vuetable-field-handle": VuetableFieldHandle,
    "vuetable-field-sequence": VuetableFieldSequence
  },
  props: {
    columnFilters: { type: Object as PropType<Props["columnFilters"]>, default: undefined },
    initialColumnFilters: { type: Object as PropType<Props["initialColumnFilters"]>, default: undefined },
    filterParams: { type: Function as PropType<Props["filterParams"]>, default: undefined },
    filterLabels: { type: Object as PropType<Props["filterLabels"]>, default: undefined },
    ariaLabels: { type: Object as PropType<Props["ariaLabels"]>, default: undefined },
    fields: { type: Array as PropType<Props["fields"]>, default: undefined },
    columnOrder: { type: Array as PropType<Props["columnOrder"]>, default: undefined },
    cellSpan: { type: Function as PropType<Props["cellSpan"]>, default: undefined },
    groupBy: { type: String as PropType<Props["groupBy"]>, default: null },
    fixedMode: { type: String as PropType<Props["fixedMode"]>, default: "edges", validator: (value: string) => value === "edges" || value === "in-place" },
    loadOnStart: { type: Boolean, required: false, default: true },
    apiUrl: { type: String, required: false, default: "" },
    httpMethod: { type: String as PropType<Props["httpMethod"]>, required: false, default: "get" },
    reactiveApiUrl: { type: Boolean, required: false, default: true },
    apiMode: { type: Boolean, required: false, default: true },
    data: { type: null, required: false, default: null },
    dataManager: { type: Function as PropType<Props["dataManager"]>, required: false, default: null },
    localSort: { type: Boolean, required: false, default: false },
    dataPath: { type: String, required: false, default: "data" },
    paginationPath: { type: String, required: false, default: "links.pagination" },
    queryParams: { type: [Object, Function] as PropType<Props["queryParams"]>, required: false, default: () => ({
      sort: "sort",
      page: "page",
      perPage: "per_page"
    }) },
    appendParams: { type: Object as PropType<Props["appendParams"]>, required: false, default: () => ({}) },
    httpOptions: { type: Object as PropType<Props["httpOptions"]>, required: false, default: () => ({}) },
    httpFetch: { type: Function as PropType<Props["httpFetch"]>, required: false, default: null },
    perPage: { type: Number, required: false, default: 10 },
    initialPage: { type: Number, required: false, default: 1 },
    firstPage: { type: Number, required: false, default: 1 },
    sortOrder: { type: Array as PropType<Props["sortOrder"]>, required: false, default: () => ref<SortOrder[]>([]).value },
    sortReset: { type: Boolean, required: false, default: false },
    multiSort: { type: Boolean, required: false, default: false },
    tableHeight: { type: String, required: false, default: null },
    multiSortKey: { type: String as PropType<Props["multiSortKey"]>, required: false, default: "alt" },
    rowClass: { type: [String, Function] as PropType<Props["rowClass"]>, required: false, default: "" },
    detailRowComponent: { type: [String, Object] as PropType<Props["detailRowComponent"]>, required: false, default: "" },
    detailRowTransition: { type: String, required: false, default: "" },
    detailRowClass: { type: [String, Function] as PropType<Props["detailRowClass"]>, required: false, default: "vuetable-detail-row" },
    detailRowOptions: { type: Object as PropType<Props["detailRowOptions"]>, required: false, default: () => ({}) },
    detailRowMode: { type: String as PropType<Props["detailRowMode"]>, required: false, default: "multiple", validator: (value: string) => value === "multiple" || value === "accordion" },
    trackBy: { type: String, required: false, default: "id" },
    css: { type: Object as PropType<Props["css"]>, required: false, default: () => ({}) },
    unstyled: { type: Boolean, required: false, default: undefined },
    minRows: { type: Number, required: false, default: 0 },
    silent: { type: Boolean, required: false, default: false },
    noDataTemplate: { type: String, required: false, default: "No Data Available" },
    showSortIcons: { type: Boolean, required: false, default: true },
    headerRows: { type: Array as PropType<Props["headerRows"]>, required: false, default: () => (["VuetableRowHeader"]) },
    transform: { type: Function as PropType<Props["transform"]>, required: false, default: null },
    sortParams: { type: Function as PropType<Props["sortParams"]>, required: false, default: null },
    fieldPrefix: { type: String, required: false, default: "vuetable-field-" },
    eventPrefix: { type: String, required: false, default: "vuetable:" }
  },
  computed: {
    $_css () {
      return this.tableCss;
    }
  },
  setup (props, { emit, slots, attrs }) {

    const app = getCurrentInstance();
    const unstyled = useVuetableConfig(props);

    const bodyWrapper = ref();
    const bodyRevision = ref(0);
    const filterSlotRevision = ref(0);
    let columnInputEpoch: object = {};
    let stopColumnInputWatch: (() => void) | undefined;
    let previousColumnOwner = (app?.proxy as any)?.$vnode;
    let previousRenderInputs: Record<string, unknown> = { ...props, ...attrs };
    let previousSlots: Record<string, unknown> = isVue2 ? {} : { ...slots };

    function isFilterSlot (name: string) {
      return filterConfiguration.value.fields.length > 0 &&
        (name === "filter" || name === "filterSummary" || name.startsWith("filter-")) &&
        !tableFields.value.some(field => field.name === name);
    }

    onBeforeUpdate(() => {
      if (filterConfiguration.value.fields.length) filterSlotRevision.value++;
      if (isVue2) {
        const owner = app?.proxy as any;
        if (owner?.$vnode !== previousColumnOwner) {
          previousColumnOwner = owner?.$vnode;
          columnInputEpoch = {};
        }
        if (columns.hasDeclarations() || getSlot("default") || owner?.$slots?.default || owner?.$vnode?.data?.scopedSlots?.default) bodyRevision.value++;
        return;
      }
      const inputs: Record<string, unknown> = { ...props, ...attrs };
      const names = Object.keys(inputs);
      const unchanged = names.length === Object.keys(previousRenderInputs).length &&
        names.every(name => inputs[name] === previousRenderInputs[name]);
      const currentSlots: Record<string, unknown> = { ...slots };
      const slotNames = [...new Set([...Object.keys(previousSlots), ...Object.keys(currentSlots)])];
      const contentSlots = slotNames.filter(name => !slotInternals.includes(name));
      const onlyFilterSlots = contentSlots.length > 0 && contentSlots.every(isFilterSlot);
      const slotsRefreshed = contentSlots.some(name => previousSlots[name] !== currentSlots[name]);
      if (onlyFilterSlots ? unchanged && !slotsRefreshed : unchanged || slotNames.length > 0) bodyRevision.value++;
      previousSlots = currentSlots;
      previousRenderInputs = inputs;
    });
    const vuetable = computed(() => app?.proxy);
    const normalizedFields = ref([]) as Ref<Field[]>;
    const internalColumnOrder = ref<string[] | undefined>(undefined);
    watch(() => props.columnOrder, order => {
      if (order !== undefined) internalColumnOrder.value = [...order];
    }, { immediate: true, deep: true, flush: "sync" });
    const fixedColumnOrder = useVuetableFixedColumnOrder({
      fields: normalizedFields,
      order: computed(() => (props.columnOrder !== undefined ? props.columnOrder : internalColumnOrder.value)?.map(name =>
        normalizedFields.value.some(field => field.name === name) ? name : normalizeFieldName(name) as string)),
      mode: computed(() => props.fixedMode || "edges"),
      warn
    });
    const tableFields = computed({
      get: () => fixedColumnOrder.orderedFields.value,
      set: (fields: Field[]) => { normalizedFields.value = fields; }
    });
    const columns = useVuetableColumns({ fields: normalizedFields, normalize: newField, warn });
    const getColumnSlot = columns.getColumnSlot;
    const getColumnFilterSlot = columns.getColumnFilterSlot;
    function readColumnInputs () {
      const owner = app?.proxy as any;
      let nodes: any;
      let collecting = true;
      stopColumnInputWatch?.();
      stopColumnInputWatch = watch(() => {
        if (!collecting) return {};
        nodes = getSlot("default")?.() ?? owner.$slots?.default;
        return nodes;
      }, () => {
        columnInputEpoch = {};
        owner.$forceUpdate();
      }, { flush: "sync" });
      collecting = false;
      return nodes;
    }
    const filterConfigurationReady = ref(props.fields !== undefined);
    const filterConfigurationFailed = ref(false);
    const tableData = ref<any[] | null>(null);
    const rowKeys = computed<string[]>(() => {
      const identityCounts = new Map<string, number>();
      const identityKeys = (tableData.value || []).map(item => {
        const identity = item[props.trackBy];
        if (typeof identity !== "string" && (typeof identity !== "number" || !Number.isFinite(identity))) return null;
        const key = JSON.stringify(["id", identity]);
        identityCounts.set(key, (identityCounts.get(key) || 0) + 1);
        return key;
      });
      return identityKeys.map((key, index) => key !== null && identityCounts.get(key) === 1 ? key : JSON.stringify(["index", index]));
    });
    const tablePagination = ref<Pagination | null>(null);
    const currentPage = ref(props.initialPage);
    const selectedTo = ref<string[]>([]);
    const visibleDetailRows = ref<any[]>([]);
    const lastScrollPosition = ref(0);
    const scrollBarWidth = ref("17px");
    const scrollVisible = ref(false);
    const initialSortOrder = selectSortOrder(props.sortOrder);
    const order = isVue2 ? ref<SortOrder[]>(initialSortOrder) : shallowRef<SortOrder[]>(initialSortOrder);
    let hasLocalSortOrder = false;
    const publicSortOrder = computed({
      get: () => order.value,
      set: (source: SortOrder[]) => {
        hasLocalSortOrder = true;
        order.value = selectSortOrder(source);
        normalizeSortOrder();
      }
    });
    if (isVue2 && app) {
      onBeforeMount(() => Object.defineProperty(app.proxy, "sortOrder", {
        configurable: true,
        enumerable: true,
        get: () => publicSortOrder.value,
        set: (source: SortOrder[]) => { publicSortOrder.value = source; }
      }));
    }
    const parent = app?.proxy?.$parent;
    if (parent) {
      let updates = sortOrderParentUpdates.get(parent);
      if (!updates) {
        updates = new Set();
        sortOrderParentUpdates.set(parent, updates);
        const listeners = updates;
        const synchronize = () => listeners.forEach(listener => listener());
        if (isVue2) (parent as any).$on("hook:beforeUpdate", synchronize);
        else onBeforeUpdate(synchronize, parent.$);
      }
      updates.add(restoreSortOrder);
      const listeners = updates;
      onBeforeUnmount(() => listeners.delete(restoreSortOrder));
    }
    const optionsHttp = ref<Record<string, unknown>>(props.httpOptions);
    const instanceFetch = ref<Promise<AxiosResponse>>();
    let requestGeneration = 0;
    let mounted = false;
    let disposed = false;
    type LoadIntent = { success: typeof loadSuccess; failed: typeof loadFailed; resolve?: (value: any) => void; reject?: (error: unknown) => void };
    type FilterGate = { generation: number; acceptedChange: boolean; cancelled: boolean; scheduled: boolean; explicitIntent?: LoadIntent };
    let filterGate: FilterGate | null = null;
    let blockedFilterLoad: LoadIntent | null = null;
    let pendingLoad: (LoadIntent & { generation: number }) | null = null;
    let filterParamsSignature: string | null = null;

    const tableCss = computed(() => resolveVuetableCss("table", props.css, unstyled.value));
    watch(tableCss, () => { bodyRevision.value++; });

    const dataIsAvailable = computed(() => !tableData.value?.length ? false : tableData.value?.length > 0);
    const useDetailRow = computed(() => dataIsAvailable.value && props.detailRowComponent !== "");
    const hasRowIdentifier = computed(() => tableData.value && typeof tableData.value[0][props.trackBy] !== "undefined");
    const countVisibleFields = computed(() => tableFields.value.filter(field => field.visible).length);
    const countTableData = computed(() => tableData.value?.length || 0);
    const displayEmptyDataRow = computed(() => countTableData.value === 0 && props.noDataTemplate.length > 0);

    const emptyDataTable = computed(() => tableData.value === null || tableData.value?.length === 0);
    const lessThanMinRows = computed(() => emptyDataTable.value ? true : tableData.value!.length < props.minRows);
    const blankRows = computed(() =>  emptyDataTable.value ? props.minRows : tableData.value!.length >= props.minRows ? 0 : props.minRows - tableData.value!.length);

    const isApiMode = computed(() => props.apiMode);
    const isDataMode = computed(() => !props.apiMode);
    const isAccordionDetails = computed(() => props.detailRowMode === "accordion");
    const localSortSource = isVue2 ? ref<any[] | null>(null) : shallowRef<any[] | null>(null);
    const localSortActive = computed(() => props.localSort && !props.apiMode && !props.dataManager);
    const isFixedHeader = computed(() => props.tableHeight != null);
    const fixedColumns = useVuetableFixedColumns({ fields: tableFields, root: () => app?.proxy?.$el, isFixedHeader, scrollVisible, scrollBarWidth });
    const { getCellProps, getSpanProps, enabled: fixedColumnsEnabled } = fixedColumns;
    const columnGroups = useVuetableColumnGroups({ fields: tableFields, groupBy: () => props.groupBy, isFixedHeader, scrollVisible, scrollBarWidth: fixedColumns.headerGutterWidth, getCellProps, getSpanProps });
    const bodySpans = useVuetableSpans({
      rows: tableData,
      fields: tableFields,
      callback: () => props.cellSpan,
      groups: () => columnGroups.scope.value.groups,
      isBarrier: field => isFieldComponent(field.name),
      hasDetail: row => useDetailRow.value && isVisibleDetailRow(row[props.trackBy]),
      warn
    });
    const bodySpansActive = bodySpans.active;
    const bodySpanRevision = computed(() => bodySpans.plan.value ? [bodyRevision.value, bodySpans.plan.value] : bodyRevision.value);

    normalizeFields();
    normalizeSortOrder();

    const filterLabels = computed(() => resolveVuetableFilterLabels(props.filterLabels));
    const filterConfiguration = computed((): { fields: readonly NormalizedColumnFilter[]; error: VuetableFilterError | null } => {
      try {
        return { fields: normalizeFilterFields(tableFields.value, isFieldComponent), error: null };
      } catch (failure) {
        return { fields: [], error: filterError(failure, "invalid-field-filter", "Column filters could not be configured.") };
      }
    });
    const filterMode = computed(() => {
      if (props.apiMode) return "api";
      if (Array.isArray(props.data)) return props.dataManager ? "unsupported" : "local";
      if (props.dataManager) return "manager";
      return localSortSource.value || props.data == null ? "local" : "unsupported";
    });
    const filteringUnavailable = computed(() => filterMode.value === "unsupported" ? filterLabels.value.unavailable : null);
    const filters = useVuetableFilters({
      columnFilters: () => props.columnFilters,
      initialColumnFilters: () => props.initialColumnFilters,
      fields: () => filterConfiguration.value.fields,
      incompatibleFields: () => [
        ...incompatibleFilterFields(tableFields.value, isFieldComponent),
        ...incompatibleFilterFields(props.fields?.map(field => typeof field === "string" ? { name: field } : field) || [], isFieldComponent)
      ],
      configurationReady: () => filterConfigurationReady.value && !filterConfigurationFailed.value,
      unavailableReason: () => filteringUnavailable.value || filterConfiguration.value.error?.message || null,
      onProposal: (next, meta) => {
        const gate = openFilterGate();
        if (gate.cancelled && meta.reason !== "configuration") {
          gate.cancelled = false;
          gate.acceptedChange = false;
        }
        try {
          emit(columnFiltersUpdateEvent, next);
          fireEvent("filter-change", next, meta);
        } finally {
          drainFilterGate(gate);
        }
      },
      onAccepted: () => {
        if (!mounted || disposed) return;
        openFilterGate();
        currentPage.value = props.firstPage;
        requestFilteredData();
      },
      onError: (error, source) => {
        if (source === "state") invalidateFilterRequests();
        fireEvent("filter-error", error);
      }
    });
    const setColumnFilter = filters.setColumnFilter;
    const clearColumnFilters = filters.clearColumnFilters;
    const columnFilters = filters.acceptedFilters;
    if (isVue2 && app) {
      onBeforeMount(() => Object.defineProperty(app.proxy, "columnFilters", {
        configurable: true,
        enumerable: true,
        get: () => filters.acceptedFilters.value
      }));
    }

    const emptySelection: readonly VuetableFilterValue[] = Object.freeze([]);
    function getFilterScope (name: string): VuetableFilterScope | undefined {
      const descriptor = filterConfiguration.value.fields.find(field => field.name === name);
      if (!descriptor) return undefined;
      const accepted = filters.acceptedFilters.value;
      return Object.freeze({
        field: descriptor.field,
        value: Object.prototype.hasOwnProperty.call(accepted, name) ? accepted[name] : emptySelection,
        options: descriptor.options,
        disabled: filteringUnavailable.value !== null,
        disabledReason: filteringUnavailable.value,
        labels: filterLabels.value,
        setValue: (values: readonly VuetableFilterValue[]) => setColumnFilter(name, values),
        clear: () => clearColumnFilters(name)
      });
    }
    const filtering = computed<VuetableFilteringScope>(() => Object.freeze({
      state: filters.effectiveFilters.value,
      activeFilters: Object.freeze(Object.keys(filters.acceptedFilters.value).map(getFilterScope)
        .filter((scope): scope is VuetableFilterScope => scope !== undefined)),
      error: filterConfiguration.value.error || filters.error.value,
      getFilter: getFilterScope,
      setColumnFilter,
      clearColumnFilters
    }));
    const tableLayout = computed(() => ({ ...columnGroups.scope.value, filtering: filtering.value }));

    const localProcessedRows = computed<LocalRowsResult>(() => {
      const source = localSortSource.value;
      if (!source || !filters.valid.value) return { active: false, rows: null, error: null };
      const hasFilters = Object.keys(filters.acceptedFilters.value).length > 0 && filterMode.value === "local";
      if (hasFilters && (filterConfiguration.value.error || filters.awaitingFields.value)) return { active: false, rows: null, error: null };
      const filtered = hasFilters && Object.keys(filters.effectiveFilters.value).length > 0;
      if (!filtered && !localSortActive.value) return { active: false, rows: source, error: null };
      try {
        const result = filtered ? filterLocalRows(source, filters.effectiveFilters.value, filterConfiguration.value.fields, getObjectValue) : source;
        return { active: true, rows: localSortActive.value ? sortLocalRows(result, order.value) : result, error: null };
      } catch (failure) {
        if (!filtered) throw failure;
        return { active: true, rows: null, error: filterError(failure, "predicate-error", "Column filters could not be applied.") };
      }
    });
    let publishedLocalResult: LocalRowsResult | null = null;
    let localRowsProjected = false;

    function publishLocalRows (generation: number, result = localProcessedRows.value) {
      if (!isCurrentRequest(generation)) return;
      const repeated = result === publishedLocalResult;
      publishedLocalResult = result;
      localRowsProjected = result.active || !result.rows;
      if (result.error) {
        if (!repeated) filters.reportError(result.error);
        return;
      }
      if (!result.rows) return;
      tableData.value = result.rows;
      if (filterMode.value === "local") filters.clearError();
    }

    watch(() => filterConfiguration.value.error, (error, previous) => {
      filterConfigurationFailed.value = error !== null;
      if (!error || (previous && previous.field === error.field && previous.message === error.message)) return;
      invalidateFilterRequests();
      fireEvent("filter-error", error);
    }, { immediate: true, flush: "sync" });
    watch(() => filters.valid.value && !filterConfiguration.value.error, valid => {
      if (!valid || !mounted || disposed || !blockedFilterLoad) return;
      const intent = blockedFilterLoad;
      blockedFilterLoad = null;
      const gate = openFilterGate();
      if (gate.cancelled) return;
      gate.explicitIntent ??= intent;
      gate.generation = requestGeneration;
      drainFilterGate(gate);
    }, { flush: "sync" });
    watch(() => filterConfiguration.value.fields.length > 0 && filterMode.value === "unsupported", unavailable => {
      if (unavailable) filters.reportError(Object.freeze({ code: "unsupported-data-mode", message: "Filtering unavailable for this data mode." }));
      else if (filters.error.value?.code === "unsupported-data-mode") filters.clearError();
    }, { immediate: true });
    watch(() => ({
      mode: filterMode.value === "api" || filterMode.value === "manager" ? filterMode.value : null,
      active: filterConfiguration.value.fields
        .filter(field => Object.prototype.hasOwnProperty.call(filters.effectiveFilters.value, field.name))
        .map(field => ({ name: field.name, param: field.param }))
    }), (next, previous) => {
      if (!mounted || !previous || (!next.active.length && !previous.active.length)) return;
      const previousParams = new Map(previous.active.map(field => [field.name, field.param]));
      const changed = next.mode !== previous.mode || next.active.length !== previous.active.length ||
        next.active.some(field => previousParams.get(field.name) !== field.param);
      if (changed) requestFilteredData();
    }, { flush: "sync" });
    watch(() => props.filterParams, () => {
      if (!mounted || disposed || filterMode.value !== "api" || filterParamsSignature === null) return;
      if (!filters.valid.value || filterConfiguration.value.error || !Object.keys(filters.effectiveFilters.value).length) return;
      if (resolveFilterParams().signature !== filterParamsSignature) requestFilteredData();
    });
    watch(() => filterConfiguration.value.fields.length ? filtering.value : null, () => {
      if (mounted && isFixedHeader.value) nextTick(updateHeader);
    });

    nextTick( () => {
      if (disposed) return;
      fireEvent("initialized", tableFields.value);
    });

    let scrollElement: HTMLElement | null = null;
    let updateHeaderTimer: ReturnType<typeof setTimeout> | null = null;

    function synchronizeFixedHeader () {
      const element = bodyWrapper.value as HTMLElement | undefined;
      if (scrollElement && (!mounted || !isFixedHeader.value || scrollElement !== element)) {
        scrollElement.removeEventListener("scroll", handleScroll);
        scrollElement = null;
      }
      if (!mounted || !isFixedHeader.value || !element) return;
      scrollBarWidth.value = getScrollBarWidth() + "px";
      if (scrollElement !== element) {
        element.addEventListener("scroll", handleScroll);
        scrollElement = element;
      }
      lastScrollPosition.value = -1;
      handleScroll({ currentTarget: element });
      checkScrollbarVisibility();
    }

    watch(isFixedHeader, () => {
      if (isVue2) nextTick(synchronizeFixedHeader);
      else synchronizeFixedHeader();
    }, { flush: "post" });

    onMounted(() => {
      mounted = true;
      if (props.loadOnStart) {
        loadData();
      }
      synchronizeFixedHeader();
    });

    onBeforeUnmount(() => {
      stopColumnInputWatch?.();
      mounted = false;
      disposed = true;
      cancelFilterGate();
      requestGeneration++;
      if (updateHeaderTimer !== null) {
        clearTimeout(updateHeaderTimer);
        updateHeaderTimer = null;
      }
      synchronizeFixedHeader();
    });

    const tableState = {
      ...toRefs(props),
      vuetable,
      $el: computed(() => app?.proxy?.$el),
      isApiMode,
      tableLayout,
      filtering,
      filterLabels,
      groupClass: columnGroups.groupClass,
      getCellProps,
      getSpanProps,
      fixedColumnsEnabled,
      bodySpansActive,
      hasFixedRightColumn: fixedColumns.hasFixedRightColumn,
      headerTableWidth: fixedColumns.headerTableWidth,
      scheduleFixedColumns: fixedColumns.schedule,
      getHeaderWidth: fixedColumns.getHeaderWidth,
      getColumnKey: fixedColumnOrder.getColumnKey,
      tableFields,
      tableData,
      tablePagination,
      selectedTo,
      countVisibleFields,
      dataIsAvailable,
      countTableData,
      displayEmptyDataRow,
      useDetailRow,
      hasRowIdentifier,
      lessThanMinRows,
      blankRows,
      scrollVisible,
      scrollBarWidth: fixedColumns.headerGutterWidth,
      sortOrder: order,
      css: tableCss,
      $_css: tableCss,
      unstyled,
      ariaLabels: computed(() => resolveVuetableAriaLabels(props.ariaLabels)),
      isFieldSlot,
      getColumnSlot,
      getColumnFilterSlot,
      getSlot,
      columnRevision: bodyRevision,
      filterSlotRevision,
      onHeaderEvent,
      setData,
      getFieldTitle,
      orderBy,
      camelCase,
      clearSortOrder,
      toggleDetailRow,
      showDetailRow,
      hideDetailRow,
      isVisibleDetailRow,
      reload,
      fireEvent,
      singleColumnSort,
      removeSortColumn,
      setSortColumnDirection,
      clearSelectedValues,
      showField,
      hideField,
      toggleField,
      onCheckboxToggled,
      onCheckboxToggledAll,
      checkIfRowIdentifierExists,
      changePage,
      resetData,
      refresh,
      isFieldComponent,
      makeTitle,
      getAllQueryParams,
      isSortable,
      getDefaultSortParam,
      getObjectValue,
      isSelectedRow
    };
    const tableContext = reactive(tableState as Omit<typeof tableState, "bodySpansActive"> & { readonly bodySpansActive: typeof bodySpansActive });

    provide("vuetable", tableContext);

    function getScrollBarWidth () {
      const outer = document.createElement("div");
      const inner = document.createElement("div");

      outer.style.visibility = "hidden";
      outer.style.width = "100px";

      inner.style.width = "100%";

      outer.appendChild(inner);
      document.body.appendChild(outer);

      const widthWithoutScrollbar = outer.offsetWidth;
      outer.style.overflow = "scroll";
      const widthWithScrollbar = inner.offsetWidth;
      document.body.removeChild(outer);

      return (widthWithoutScrollbar - widthWithScrollbar);
    }

    //make sure that the header and the body are aligned when scrolling horizontally on a table that is wider than the viewport
    function handleScroll (e: { currentTarget: EventTarget | null }) {
      const element = e.currentTarget as HTMLElement | null;
      if (!element) return;
      const horizontal = element.scrollLeft;

      //don't modify header scroll if we are scrolling vertically
      if (horizontal != lastScrollPosition.value) {
        const header = bodyWrapper.value?.parentElement?.querySelector(".vuetable-head-wrapper");
        if (header != null) {
          header.scrollLeft = horizontal;
        }
        lastScrollPosition.value = horizontal;
      }
    }

    function warn (msg: string) {
      if (!props.silent) {
        console.error(msg);
      }
    }

    function isBodyCellCovered (rowIndex: number, field: Field) {
      return bodySpans.getSpan(rowIndex, field) === null;
    }

    function getBodySpanAttrs (rowIndex: number, field: Field) {
      return bodySpans.getSpan(rowIndex, field)?.attrs;
    }

    function getBodyCellStyle (rowIndex: number, field: Field) {
      const span = bodySpans.getSpan(rowIndex, field);
      return span ? getSpanProps(span.fields, "body").style : [{ width: field.width || undefined }, getCellProps(field).style];
    }

    function bodyClass (base: string, field: Field, rowIndex?: number): any[] {
      const span = rowIndex === undefined ? undefined : bodySpans.getSpan(rowIndex, field);
      if (span) {
        const boundaries = [...new Set(span.fields.flatMap(columnGroups.groupClass))];
        return [base, resolveFieldClass(field, rowIndex), ...boundaries, ...getSpanProps(span.fields, "body").class];
      }
      return [ base, resolveFieldClass(field, rowIndex), ...columnGroups.groupClass(field), ...getCellProps(field).class ];
    }

    function resolveFieldClass (field: Field, rowIndex?: number) {
      const cellClass = field.cellClass !== undefined ? field.cellClass : field.dataClass;
      if (rowIndex === undefined || typeof cellClass !== "function") return cellClass;
      const row = tableData.value?.[rowIndex];
      const value = typeof field.name === "string" ? getObjectValue(row, field.name) : null;
      return cellClass(value, row, rowIndex, field);
    }

    function setColumnOrder (next: readonly string[]): boolean {
      if (props.columnOrder !== undefined) return false;
      internalColumnOrder.value = [...next];
      return true;
    }

    function normalizeFields () {
      if (typeof props.fields === "undefined") {
        columns.reconcile();
        return;
      }

      normalizedFields.value = props.fields.map(newField);
    }

    function newField (field: Field | string, index: number): Field {
      const defaultField = {
        name: "",
        // title:
        // this allow the code to detect undefined title
        // and replace it with capitalized name instead
        titleClass: "",
        dataClass: "",
        sortField: null,
        formatter: null,
        visible: true,
        width: null,
        headerAttrs: null,
        $_index: index,
      };

      if (typeof field === "string") {
        return {
          ...defaultField,
          name: normalizeFieldName(field),
          title: makeTitle(field)
        };
      }

      const obj = Object.assign({}, defaultField, field) as Field;
      if (field.cellClass !== undefined) obj.dataClass = field.cellClass;
      obj.headerAttrs = field.headerAttrs ?? null;
      obj.name = normalizeFieldName(obj.name);
      if (obj.title === undefined) {
        obj.title = makeTitle(obj.name as string);
      }
      if (obj.formatter !== null && typeof obj.formatter !== "function") {
        console.error(obj.name + " field formatter must be a function");
        obj.formatter = null;
      }
      return obj;
    }

    function normalizeFieldName (fieldName: string | DefineComponent) {
      if (fieldName instanceof Object) {
        return markRaw(toRaw(fieldName));
      }

      return fieldName.replace("__", props.fieldPrefix);
    }

    function setData (data: any | null) {
      if (data !== null && data !== undefined) cancelFilterGate();
      reconcileDataSource(data);
    }

    function reconcileDataSource (data: any | null) {
      if (data === null || typeof(data) === "undefined") return;

      const generation = ++requestGeneration;
      applyData(data, generation);
      if (isCurrentRequest(generation) && filterGate) filterGate.generation = generation;
    }

    function isCurrentRequest (generation: number) {
      return !disposed && generation === requestGeneration;
    }

    function applyData (data: any | null, generation: number, managed = false) {
      if (!isCurrentRequest(generation) || data === null || typeof(data) === "undefined") return;

      fireEvent("loading");
      if (!isCurrentRequest(generation)) return;

      if (Array.isArray(data)) {
        localSortSource.value = managed ? null : data;
        if (managed) tableData.value = data;
        else publishLocalRows(generation);
        reconcileVisibleDetailRows(data);
        if (!isCurrentRequest(generation)) return;
        fireEvent("loaded");
        return;
      }

      applyResponseData(data, generation);
    }

    function applyResponseData (body: any, generation: number, warnMissingPagination = false) {
      const source = getObjectValue(body, props.dataPath, null);
      const rows = normalizeResponseRows(source);
      if (!isCurrentRequest(generation)) return;
      if (rows === null && source !== null && source !== undefined) {
        warn(`vuetable: data-path ${ props.dataPath } must contain an array of rows
            or an object with only numeric keys and row objects. No rows are shown.`);
        if (!isCurrentRequest(generation)) return;
      }
      localSortSource.value = null;
      tableData.value = rows;
      reconcileVisibleDetailRows(rows || []);
      if (!isCurrentRequest(generation)) return;
      const pagination = getObjectValue(body, props.paginationPath, null);
      if (!isCurrentRequest(generation)) return;
      tablePagination.value = pagination;
      if (!isCurrentRequest(generation)) return;

      if (warnMissingPagination && tablePagination.value === null) {
        warn(`vuetable: pagination-path ${ props.paginationPath } not found.
            It looks like the data returned from the server does not have pagination information
            or you may have set it incorrectly.\n
            You can explicitly suppress this warning by setting pagination-path="".`);
      }

      nextTick( () => {
        if (!isCurrentRequest(generation)) return;
        checkIfRowIdentifierExists();
        if (!isCurrentRequest(generation)) return;
        updateHeader();
        if (!isCurrentRequest(generation)) return;
        fireEvent("pagination-data", tablePagination.value);
        if (!isCurrentRequest(generation)) return;
        fireEvent("loaded");
      });
    }

    function checkIfRowIdentifierExists () {
      if (!dataIsAvailable.value) {
        return;
      }

      if (!hasRowIdentifier.value) {
        warn("Invalid your data! Use \"track-by\" prop to specify.");
        return false;
      }

      return true;
    }

    function makeTitle (str: string | DefineComponent) {
      return isFieldComponent(str) ? "" : titleCase(str.replace(".", " "));
    }

    function getFieldTitle (field: Field): string {
      if (typeof field.title === "function") {
        return field.title();
      }

      return field.title;
    }

    function renderNormalField (field: Field, item: any) {
      return hasFormatter(field) ? callFormatter(field, item) : getObjectValue(item, field.name, "");
    }

    function isFieldComponent (fieldName: any) {
      if (fieldName instanceof Object) {
        // let's assume it is a Vue component
        return true;
      }

      return fieldName.slice(0, props.fieldPrefix.length) === props.fieldPrefix || fieldName.slice(0, 2) === "__";
    }

    function isFieldSlot (fieldName: any | DefineComponent) {
      return typeof getSlot(fieldName) !== "undefined";
    }

    function getSlot (name: string) {
      return isVue2 ? (app?.proxy as any)?.$scopedSlots?.[name] : slots[name];
    }

    function getFilterSummarySlot () {
      const content = getSlot("filterSummary");
      return content && !tableFields.value.some(field => field.name === "filterSummary") ? content : undefined;
    }

    function titleCase (str: string) {
      return str.replace(/\w+/g, txt => txt.charAt(0).toUpperCase() + txt.substring(1).toLowerCase());
    }

    function camelCase (str: string, delimiter = "_") {
      return str.split(delimiter).map(item => titleCase(item)).join("");
    }

    function invalidateFilterRequests () {
      if (pendingLoad && pendingLoad.generation === requestGeneration) {
        blockedFilterLoad = { success: pendingLoad.success, failed: pendingLoad.failed };
      }
      requestGeneration++;
      if (filterGate) filterGate.generation = requestGeneration;
    }

    function openFilterGate (): FilterGate {
      if (!filterGate) filterGate = { generation: requestGeneration, acceptedChange: false, cancelled: false, scheduled: false };
      return filterGate;
    }

    function cancelFilterGate () {
      blockedFilterLoad = null;
      if (!filterGate) return;
      filterGate.cancelled = true;
      filterGate.explicitIntent?.resolve?.(undefined);
      filterGate.explicitIntent = undefined;
    }

    function requestFilteredData () {
      const gate = openFilterGate();
      gate.generation = ++requestGeneration;
      gate.acceptedChange = true;
      drainFilterGate(gate);
    }

    function drainFilterGate (gate: FilterGate) {
      if (gate.scheduled) return;
      gate.scheduled = true;
      nextTick(() => {
        if (filterGate !== gate) return;
        filterGate = null;
        const intent = gate.explicitIntent;
        if (disposed || (gate.cancelled && !intent) || gate.generation !== requestGeneration) {
          intent?.resolve?.(undefined);
          return;
        }
        if (!intent && (!gate.acceptedChange || (filterMode.value !== "api" && filterMode.value !== "manager"))) return;
        try {
          const result = dispatchLoadData(intent?.success ?? loadSuccess, intent?.failed ?? loadFailed);
          if (intent?.resolve) Promise.resolve(result).then(intent.resolve, intent.reject);
        } catch (failure) {
          if (!intent?.reject) throw failure;
          intent.reject(failure);
        }
      });
    }

    function loadData (success = loadSuccess, failed = loadFailed) {
      if (!filterGate) return dispatchLoadData(success, failed);
      const gate = filterGate;
      gate.explicitIntent?.resolve?.(undefined);
      const intent: LoadIntent = { success, failed };
      gate.explicitIntent = intent;
      gate.generation = requestGeneration;
      if (isDataMode.value) return;
      return new Promise<any>((resolve, reject) => {
        intent.resolve = resolve;
        intent.reject = reject;
      });
    }

    function resolveFilterParams (): { params: VuetableFilterParams; error: VuetableFilterError | null; signature: string } {
      try {
        const params = buildColumnFilterParams(filters.effectiveFilters.value, filterConfiguration.value.fields, props.filterParams);
        return { params, error: null, signature: JSON.stringify(params) };
      } catch (failure) {
        const error = filterError(failure, "invalid-filter-params", "Filter parameters could not be applied.");
        return { params: {}, error, signature: "error:" + JSON.stringify(error) };
      }
    }

    function dispatchLoadData (success = loadSuccess, failed = loadFailed) {
      const generation = ++requestGeneration;
      if (!filters.valid.value || filterConfiguration.value.error) {
        blockedFilterLoad = { success, failed };
        return isDataMode.value ? undefined : Promise.resolve();
      }
      blockedFilterLoad = null;
      if (isDataMode.value) {
        applyDataMode(generation);
        return;
      }

      if (!isCurrentRequest(generation)) return Promise.resolve();
      fireEvent("loading");
      if (!isCurrentRequest(generation)) return Promise.resolve();

      const httpOptions = { ...optionsHttp.value };
      const apiUrl = props.apiUrl;
      const queryParams = getAllQueryParams();
      if (!isCurrentRequest(generation)) return Promise.resolve();
      const params = getAppendParams((snapshotSearchParams(queryParams) || { ...queryParams }) as typeof queryParams);
      if (!isCurrentRequest(generation)) return Promise.resolve();
      const resolvedFilters = resolveFilterParams();
      if (!isCurrentRequest(generation)) return Promise.resolve();
      filterParamsSignature = resolvedFilters.signature;
      let filterFailure = resolvedFilters.error;
      if (!filterFailure) {
        try {
          httpOptions.params = mergeColumnFilterParams(params, resolvedFilters.params);
        } catch (failure) {
          filterFailure = filterError(failure, "invalid-filter-params", "Filter parameters could not be applied.");
        }
      }
      if (filterFailure) {
        filters.reportError(filterFailure);
        if (isCurrentRequest(generation)) fireEvent("loaded");
        return Promise.resolve();
      }
      filters.clearError();

      pendingLoad = { generation, success, failed };
      const transportPromise = fetch(apiUrl, httpOptions);
      if (isCurrentRequest(generation)) instanceFetch.value = transportPromise;

      return transportPromise.then(
        response => {
          if (!isCurrentRequest(generation)) return;
          pendingLoad = null;
          return success === loadSuccess ? applySuccess(response, generation) : success(response);
        },
        response => {
          if (!isCurrentRequest(generation)) return;
          pendingLoad = null;
          return failed === loadFailed ? applyFailure(response, generation) : failed(response);
        }
      ).catch(() => {
        if (!isCurrentRequest(generation)) return;
        return failed === loadFailed ? applyFailure(undefined, generation) : failed();
      });
    }

    async function fetch (apiUrl: string, httpOptions: Record<string, unknown>): Promise<AxiosResponse> {
      const httpFetch = props.httpFetch;
      const method = props.httpMethod;
      if (httpFetch) return httpFetch(apiUrl, httpOptions);
      return await fetchAxios(apiUrl, httpOptions, method);
    }

    function loadSuccess (response: AxiosResponse) {
      applySuccess(response, requestGeneration);
    }

    function applySuccess (response: AxiosResponse, generation: number) {
      if (!isCurrentRequest(generation)) return;
      fireEvent("load-success", response);
      if (!isCurrentRequest(generation)) return;

      const body = props.transform ? props.transform(response!.data) : response!.data;
      if (!isCurrentRequest(generation)) return;

      applyResponseData(body, generation, true);
    }

    function updateHeader () {
      if (disposed) return;
      if (updateHeaderTimer !== null) clearTimeout(updateHeaderTimer);
      // nextTick doesn't seem to work in all cases. This might be because
      // nextTick is finished before the transition element (just my guess)
      //
      // the scrollHeight value does not yet changed, causing scrollVisible
      // to remain "true", therefore, the header gutter never gets updated
      // to reflect the display of scrollbar in the table body.
      // setTimeout 80ms seems to work in this case.
      updateHeaderTimer = setTimeout(() => {
        updateHeaderTimer = null;
        checkScrollbarVisibility();
      }, 80);
    }

    function checkScrollbarVisibility () {
      if (disposed) return;
      nextTick( () => {
        if (disposed) return;
        const elem = bodyWrapper.value;
        if (elem != null) {
          scrollVisible.value = (elem.scrollHeight > elem.clientHeight);
          fireEvent("scrollbar-visible", scrollVisible.value);
        }
      });
    }

    function loadFailed (response?: AxiosResponse) {
      applyFailure(response, requestGeneration);
    }

    function applyFailure (response: AxiosResponse | undefined, generation: number) {
      if (!isCurrentRequest(generation)) return;
      console.error("load-error", response);
      if (!isCurrentRequest(generation)) return;
      fireEvent("load-error", response);
      if (!isCurrentRequest(generation)) return;
      fireEvent("loaded");
    }

    function getAllQueryParams () {
      let params: Record<string, string | number> | string | number = {};

      if (typeof props.queryParams === "function") {
        params = props.queryParams(order.value, currentPage.value, props.perPage) as typeof params;
        return typeof params === "object" ? params : {};
      }

      return filterRecord([
        [props.queryParams.sort, getSortParam()],
        [props.queryParams.page, currentPage.value],
        [props.queryParams.perPage, props.perPage]
      ]) as Record<string, string | number>;
    }

    function getSortParam () {
      if (!order.value || order.value[0]?.field == "") {
        return "";
      }

      if (typeof props.sortParams === "function") {
        return props.sortParams(order.value);
      }

      return getDefaultSortParam();
    }

    function getDefaultSortParam () {
      return order.value.map(item => `${item.sortField || item.field}|${item.direction}`).join(",");
    }

    function getAppendParams (params: Record<string, string | number>) {
      const searchParams = snapshotSearchParams(params);
      for (let x in props.appendParams) {
        const value = props.appendParams[x];
        if (!searchParams) params[x] = value;
        else if (value === null || value === undefined) searchParams.delete(x);
        else searchParams.set(x, String(value));
      }

      return (searchParams || params) as typeof params;
    }

    function isSortable (field: Field) {
      return field.sortField !== null;
    }

    function currentSortOrderPosition (field: Field) {
      if (!isSortable(field)) {
        return false;
      }

      for (let i = 0; i < order.value.length; i++) {
        if (fieldIsInSortOrderPosition(field, i)) {
          return i;
        }
      }

      return false;
    }

    function fieldIsInSortOrderPosition (field: Field, i: number) {
      return order.value[i].field === field.name && order.value[i].sortField === field.sortField;
    }

    function orderBy (field: Field, event: Event & { [key: string]: string }) {
      if (!isSortable(field) ) return;

      const key = props.multiSortKey.toLowerCase() + "Key";

      if (props.multiSort && event[key]) { //adding column to multisort
        multiColumnSort(field);
      } else {
        //no multisort, or resetting sort
        singleColumnSort(field);
      }

      currentPage.value = props.firstPage;    // reset page index
      if (isApiMode.value || props.dataManager) {
        loadData();
      }
    }

    function notifySortOrderChanged () {
      if (!isVue2) triggerRef(order);
    }

    function addSortColumn (field: Field, direction?: "asc" | "desc") {
      order.value.push({
        field: field.name as string,
        sortField: field.sortField!,
        direction: direction || "asc"
      });
      notifySortOrderChanged();
    }

    function removeSortColumn (index: number) {
      order.value.splice(index, 1);
      notifySortOrderChanged();
    }

    function setSortColumnDirection (index: number, direction: "asc" | "desc") {
      order.value[index].direction = direction;
      notifySortOrderChanged();
    }

    function multiColumnSort (field: Field) {
      let i = currentSortOrderPosition(field);

      if (i === false) { //this field is not in the sort array yet
        addSortColumn(field, "asc");
      } else { //this field is in the sort array, now we change its state
        if (order.value[i].direction === "asc") {
          // switch direction
          setSortColumnDirection(i, "desc");
        } else {
          removeSortColumn(i);
        }
      }
    }

    function singleColumnSort (field: Field) {
      if (order.value.length === 0) {
        // this.clearSortOrder()
        addSortColumn(field, "asc");
        return;
      }

      order.value.splice(1); //removes additional columns

      if (fieldIsInSortOrderPosition(field, 0)) {
        if (props.sortReset && order.value[0].direction === "desc") {
          removeSortColumn(0);
          return;
        }
        // change sort direction
        order.value[0].direction = order.value[0].direction === "asc" ? "desc" : "asc";
      } else {
        // reset sort direction
        order.value[0].direction = "asc";
      }
      order.value[0].field = field.name as string;
      order.value[0].sortField = field.sortField!;
      notifySortOrderChanged();
    }

    function clearSortOrder () {
      publicSortOrder.value = ref<SortOrder[]>([]).value;
    }

    function restoreSortOrder () {
      if (!hasLocalSortOrder) return;
      const inputs = isVue2 ? (app?.proxy as any)?.$options.propsData : app?.vnode.props;
      if (inputs?.sortOrder === undefined && inputs?.["sort-order"] === undefined) return;
      hasLocalSortOrder = false;
      order.value = selectSortOrder(props.sortOrder);
      normalizeSortOrder();
    }

    function hasFormatter (item: Field) {
      return typeof item.formatter === "function";
    }

    function callFormatter (field: Field, item: any) {
      if (!hasFormatter(field)) return;

      if (typeof(field.formatter) === "function") {
        return field.formatter(getObjectValue(item, field.name), app?.proxy, item, field);
      }
    }

    function getObjectValue (object: any, path: string | DefineComponent, defaultValue?: any) {
      defaultValue = (typeof defaultValue === "undefined") ? null : defaultValue;

      let obj = object;
      if (path.trim() != "") {
        let keys = path.split(".");
        keys.forEach( (key: string) => {
          if (obj !== null && typeof obj[key] !== "undefined" && obj[key] !== null) {
            obj = obj[key];
          } else {
            obj = defaultValue;
            return;
          }
        });
      }
      return obj;
    }

    function selectId (key: string) {
      if (!isSelectedRow(key)) {
        selectedTo.value.push(key);
      }
    }

    function unselectId (key: string) {
      selectedTo.value = selectedTo.value.filter(item => {
        return item !== key;
      });
    }

    function isSelectedRow (key: string) {
      return selectedTo.value.indexOf(key) >= 0;
    }

    function clearSelectedValues () {
      selectedTo.value = [];
    }

    function gotoPreviousPage () {
      if (currentPage.value > props.firstPage) {
        currentPage.value -= 1;
        loadData();
      }
    }

    function gotoNextPage () {
      const page = Number(currentPage.value);
      if (page < Number(tablePagination.value!.last_page)) {
        currentPage.value = page + 1;
        loadData();
      }
    }

    function gotoPage (page: number) {
      if (page != currentPage.value && (page >= props.firstPage && Number(page) <= Number(tablePagination.value!.last_page))) {
        currentPage.value = page;
        loadData();
      }
    }

    function isVisibleDetailRow (rowId: string) {
      return visibleDetailRows.value.indexOf(rowId) >= 0;
    }

    function reconcileVisibleDetailRows (rows: any[]) {
      if (!visibleDetailRows.value.length) return;

      const currentIds = new Set(rows
        .map(row => row?.[props.trackBy])
        .filter(identity => identity !== undefined && identity !== null));
      const openRows = visibleDetailRows.value;
      const validRows = openRows.filter(rowId => currentIds.has(rowId));
      if (validRows.length === openRows.length && (!isAccordionDetails.value || validRows.length <= 1)) return;

      const nextRows = isAccordionDetails.value ? validRows.slice(-1) : validRows;
      openRows.splice(0, openRows.length, ...nextRows);
      nextTick(() => {
        updateHeader();
        checkScrollbarVisibility();
      });
    }

    function showDetailRow (rowId: string) {
      const openRows = visibleDetailRows.value;
      if (isAccordionDetails.value) {
        if (openRows.length !== 1 || openRows[0] !== rowId) {
          const closesOthers = openRows.some(openRow => openRow !== rowId);
          openRows.splice(0, openRows.length, rowId);
          if (closesOthers) updateHeader();
        }
      } else if (!isVisibleDetailRow(rowId)) {
        openRows.push(rowId);
      }
      checkScrollbarVisibility();
    }

    function hideDetailRow (rowId: string) {
      if (isVisibleDetailRow(rowId)) {
        visibleDetailRows.value.splice(
          visibleDetailRows.value.indexOf(rowId),
          1
        );
        updateHeader();
      }
    }

    function toggleDetailRow (rowId: string) {
      if (isVisibleDetailRow(rowId)) {
        hideDetailRow(rowId);
      } else {
        showDetailRow(rowId);
      }
    }

    function showField (index: number) {
      if (index < 0 || index >= normalizedFields.value.length) return;

      normalizedFields.value[index].visible = true;
    }

    function hideField (index: number) {
      if (index < 0 || index >= normalizedFields.value.length) return;

      normalizedFields.value[index].visible = false;
    }

    function toggleField (index: number) {
      if (index < 0 || index >= normalizedFields.value.length) return;

      normalizedFields.value[index].visible = !normalizedFields.value[index].visible;
    }

    function makePagination (total: number | null = null, per_page: number | null = null, current_page: number | null = null) {
      total = total === null ? 0 : total;
      per_page = per_page === null ? props.perPage : per_page;
      current_page = current_page === null ? currentPage.value : current_page;

      return {
        "total": total,
        "per_page": per_page,
        "current_page": current_page,
        "last_page": Math.ceil(total / per_page) || 0,
        "next_page_url": "",
        "prev_page_url": "",
        "from": (current_page -1) * per_page +1,
        "to": Math.min(current_page * per_page, total)
      };
    }

    function selectSortOrder (source: SortOrder[]) {
      const isImmutable = (value: SortOrder[] | SortOrder) => isReadonly(value) || Object.isFrozen(toRaw(value));
      return isImmutable(source) || source.some(isImmutable)
        ? ref<SortOrder[]>(source.map(item => ({ ...item }))).value
        : source;
    }

    function normalizeSortOrder () {
      let changed = false;
      order.value.forEach(item => {
        const sortField = item.sortField || item.field;
        if (item.sortField !== sortField) {
          set(item, "sortField", sortField);
          changed = true;
        }
      });
      if (changed) notifySortOrderChanged();
    }

    function handleDataMode () {
      applyDataMode(++requestGeneration);
    }

    function applyDataMode (generation: number) {
      if (!isCurrentRequest(generation)) return;
      // data is array
      if (props.data !== null && Array.isArray(props.data)) {
        applyData(props.data, generation);
        return;
      }

      // data must be an object, check if dataManager is present
      if (props.dataManager) {
        applyDataManager(generation);
      } else {
        applyData(props.data, generation);
      }
    }

    function callDataManager () {
      applyDataManager(++requestGeneration);
    }

    function applyDataManager (generation: number) {
      if (!isCurrentRequest(generation)) return;
      if (!filters.valid.value || filterConfiguration.value.error) {
        blockedFilterLoad = { success: loadSuccess, failed: loadFailed };
        return;
      }
      const result = (filterConfiguration.value.fields.length
        ? props.dataManager!(order.value, makePagination(), Object.freeze({ columnFilters: normalizeColumnFilters(filters.effectiveFilters.value) }))
        : props.dataManager!(order.value, makePagination())) as any;
      if (isCurrentRequest(generation)) filters.clearError();

      if (isPromiseObject(result)) {
        if (isCurrentRequest(generation)) pendingLoad = { generation, success: loadSuccess, failed: loadFailed };
        result.then((data: any[]) => {
          if (isCurrentRequest(generation)) pendingLoad = null;
          applyData(data, generation, true);
        });
      } else {
        applyData(result, generation, true);
      }
    }

    function isObject (unknown: AxiosPromise) {
      return typeof unknown === "object" && unknown !== null;
    }

    function isPromiseObject (unknown: any) {
      return isObject(unknown) && typeof(unknown.then) === "function";
    }

    function onRowClass (dataItem: any, index: number) {
      if (typeof props.rowClass === "function") {
        return props.rowClass(dataItem, index);
      }

      return props.rowClass;
    }

    function onDetailRowClass (dataItem: any, index: number): string {
      if (typeof(props.detailRowClass) === "function") {
        return props.detailRowClass(dataItem, index);
      }

      return props.detailRowClass;
    }

    function onRowClicked (data: any, index: number, event: Event) {
      fireEvent("row-clicked", { data, index, event });
      return true;
    }

    function onRowDoubleClicked (data: any, index: number, event: Event) {
      fireEvent("row-dblclicked", { data, index, event });
    }

    function onDetailRowClick (data: any, index: number, event: Event) {
      fireEvent("detail-row-clicked", { data, index, event });
    }

    function onCellClicked (data: any, index: number, field: Field, event: Event) {
      fireEvent("cell-clicked", { data, index, field, event });
    }

    function onCellDoubleClicked (data: any, index: number, field: Field, event: Event) {
      fireEvent("cell-dblclicked", { data, index, field, event });
    }

    function onCellRightClicked (data: any, index: number, field: Field, event: Event) {
      fireEvent("cell-rightclicked", { data, index, field, event });
    }

    function onMouseOver (data: any, index: number, event: Event) {
      fireEvent("row-mouseover", { data, index, event });
    }

    function onFieldEvent (type: string, payload: any) {
      fireEvent("field-event", type, payload, app?.proxy);
    }

    function onHeaderEvent (type: string, payload: any) {
      fireEvent("header-event", type, payload, app?.proxy);
    }

    function onCheckboxToggled (isChecked: boolean, fieldName: string, dataItem: any) {
      if (dataItem[props.trackBy] === undefined) {
        warn(`checkbox field: The "${ props.trackBy }" field does not exist! Make sure the field you specify in "track-by" prop does exist.`);
        return;
      }

      const key = dataItem[props.trackBy];
      if (isChecked) {
        selectId(key);
      } else {
        unselectId(key);
      }

      fireEvent("checkbox-toggled", isChecked, fieldName, dataItem);
    }

    function onCheckboxToggledAll (isChecked: boolean) {
      if (isChecked) {
        tableData.value?.forEach( (dataItem) => {
          selectId(dataItem[props.trackBy]);
        });
      } else {
        tableData.value?.forEach( (dataItem) => {
          unselectId(dataItem[props.trackBy]);
        });
      }

      fireEvent("checkbox-toggled-all", isChecked);
    }

    /*
     * API for externals
     */
    function changePage (page: string | number) {
      if (page === "prev") {
        gotoPreviousPage();
      } else if (page === "next") {
        gotoNextPage();
      } else {
        gotoPage(page as number);
      }
    }

    function reload () {
      return loadData();
    }

    function fireEvent (name: string, ...args: any[]) {
      return emit(`${props.eventPrefix}${name}`, ...args);
    }

    function getRootAttrs () {
      const nodes = isVue2 ? readColumnInputs() : getSlot("default")?.();
      columns.discover(nodes, isVue2 ? columnInputEpoch : undefined);
      if (props.fields === undefined) columns.reconcile();
      filterConfigurationReady.value = true;
      filters.reconcile();
      if (isVue2) return {};
      const eventPrefix = String(props.eventPrefix);
      const prefixes = [eventPrefix, `${eventPrefix}x`.replace(/-(\w)/g, (_, letter) => letter.toUpperCase()).slice(0, -1)]
        .map(prefix => `on${prefix.charAt(0).toUpperCase()}${prefix.slice(1)}`);
      const rootAttrs: Record<string, unknown> = {};
      for (const name in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, name)) continue;
        if (/^onUpdate:column(?:Filters|-filters)(?:Once)?$/.test(name)) continue;
        if (/^on[^a-z]/.test(name)) {
          const listener = name.replace(/(?:Once|Passive|Capture)+$/, "");
          if (!name.startsWith("on:") && !/^on[A-Z][a-z0-9]*$/.test(listener) &&
            (eventPrefix === "" || prefixes.some(prefix => listener.startsWith(prefix)))) continue;
        }
        rootAttrs[name] = attrs[name];
      }
      return rootAttrs;
    }

    function refresh () {
      currentPage.value = props.firstPage;
      return loadData();
    }

    function resetData () {
      cancelFilterGate();
      const generation = ++requestGeneration;
      if (!isCurrentRequest(generation)) return;
      localSortSource.value = null;
      tableData.value = null;
      if (!isCurrentRequest(generation)) return;
      tablePagination.value = null;
      if (!isCurrentRequest(generation)) return;
      fireEvent("data-reset");
    }

    watch(() => props.multiSort, value => {
      if (!value && order.value.length > 1) {
        order.value.splice(1);
        notifySortOrderChanged();
        loadData();
      }
    });

    watch(() => props.apiUrl, (newValue, oldValue) => props.reactiveApiUrl && newValue !== oldValue && refresh());
    watch(() => props.localSort && !props.apiMode && Boolean(props.dataManager), conflict => {
      if (conflict) warn("local-sort is ignored because data-manager is set; the data manager owns sorting of its result.");
    }, { immediate: true });
    watch(() => {
      const generation = requestGeneration;
      return { generation, result: localProcessedRows.value };
    }, ({ generation, result }) => {
      if (filterMode.value !== "local" && Object.keys(filters.acceptedFilters.value).length) return;
      if (!localSortSource.value || result === publishedLocalResult) return;
      if (!result.active && !localRowsProjected) return;
      const reported = filters.error.value;
      if (result.error && reported?.code === result.error.code && reported?.field === result.error.field) return;
      publishLocalRows(generation, result);
    });
    watch(() => isAccordionDetails.value && visibleDetailRows.value.length > 1, collapse => {
      if (!collapse) return;
      visibleDetailRows.value.splice(0, visibleDetailRows.value.length - 1);
      updateHeader();
    }, { immediate: true });
    watch(() => props.data, reconcileDataSource, { immediate: true });
    watch([tableData, countTableData], () => {
      if (isFixedHeader.value) nextTick(updateHeader);
    });
    watch(() => props.tableHeight, (height, previousHeight) => {
      if (height == null || previousHeight != null) checkScrollbarVisibility();
    });
    watch(() => ({ source: props.fields, fields: props.fields?.map(field => ({ source: field, fixed: typeof field === "object" && field !== null ? field.fixed : undefined, fixedOrder: typeof field === "object" && field !== null ? field.fixedOrder : undefined, headerAttrs: typeof field === "object" && field !== null ? field.headerAttrs ?? null : null, filter: typeof field === "object" && field !== null ? field.filter : undefined })) }), (next, previous) => {
      if (!previous || next.source !== previous.source || !next.fields || next.fields.length !== previous.fields?.length || next.fields.some((field, index) => field.source !== previous.fields?.[index].source)) {
        normalizeFields();
        return;
      }
      next.fields.forEach((field, index) => {
        if (field.fixed !== previous.fields?.[index].fixed) normalizedFields.value[index].fixed = field.fixed;
        if (field.fixedOrder !== previous.fields?.[index].fixedOrder) normalizedFields.value[index].fixedOrder = field.fixedOrder;
        if (field.headerAttrs !== previous.fields?.[index].headerAttrs) normalizedFields.value[index].headerAttrs = field.headerAttrs;
        if (field.filter !== previous.fields?.[index].filter) set(normalizedFields.value[index], "filter", field.filter);
      });
    }, { immediate: true });
    watch(() => props.perPage, reload);

    watch(() => props.sortOrder, (source, previous) => {
      if (source !== previous || order.value === source || hasLocalSortOrder) {
        hasLocalSortOrder = false;
        order.value = selectSortOrder(source);
      }
      normalizeSortOrder();
    }, { flush: "sync" });
    watch(() => props.sortOrder.slice(), restoreSortOrder);
    watch(() => props.httpOptions, value => {
      optionsHttp.value = value;
    }, { immediate: true, flush: "sync" });

    const exposed = { ...(!isVue2 ? { sortOrder: publicSortOrder } : {}), bodyRevision, bodySpanRevision, bodySpansActive, isBodyCellCovered, getBodySpanAttrs, getBodyCellStyle, getSlot, getFilterSummarySlot, getRootAttrs, tableContext, fireEvent, bodyWrapper, vuetable, tableFields, setColumnOrder, tableData, rowKeys, tablePagination, currentPage, selectedTo, visibleDetailRows, lastScrollPosition, scrollBarWidth, scrollVisible, order, optionsHttp, instanceFetch, tableCss, dataIsAvailable, useDetailRow, hasRowIdentifier, countVisibleFields, countTableData, displayEmptyDataRow, emptyDataTable, lessThanMinRows, blankRows, isApiMode, isDataMode, isFixedHeader, getScrollBarWidth, handleScroll, warn, bodyClass, normalizeFields, newField, normalizeFieldName, setData, checkIfRowIdentifierExists, makeTitle, getFieldTitle, renderNormalField, isFieldComponent, isFieldSlot, titleCase, camelCase, loadData, fetch, loadSuccess, updateHeader, checkScrollbarVisibility, loadFailed, getAllQueryParams, getSortParam, getDefaultSortParam, getAppendParams, isSortable, currentSortOrderPosition, fieldIsInSortOrderPosition, orderBy, addSortColumn, removeSortColumn, setSortColumnDirection, multiColumnSort, singleColumnSort, clearSortOrder, hasFormatter, callFormatter, getObjectValue, selectId, unselectId, isSelectedRow, clearSelectedValues, gotoPreviousPage, gotoNextPage, gotoPage, isVisibleDetailRow, showDetailRow, hideDetailRow, toggleDetailRow, showField, hideField, toggleField, makePagination, normalizeSortOrder, handleDataMode, callDataManager, isObject, isPromiseObject, onRowClass, onDetailRowClass, onRowClicked, onRowDoubleClicked, onDetailRowClick, onCellClicked, onCellDoubleClicked, onCellRightClicked, onMouseOver, onFieldEvent, onHeaderEvent, onCheckboxToggled, onCheckboxToggledAll, changePage, reload, refresh, resetData, VuetableColGroup };
    return { ...exposed, ...(!isVue2 ? { columnFilters } : {}), setColumnFilter, clearColumnFilters } as Omit<typeof exposed, "bodySpansActive"> & {
      readonly bodySpansActive: typeof bodySpansActive;
      readonly columnFilters: typeof columnFilters;
      setColumnFilter: typeof setColumnFilter;
      clearColumnFilters: typeof clearColumnFilters;
    };
  }
});
export default Vuetable as typeof Vuetable & {
  new(): InstanceType<typeof Vuetable> & { $props: Pick<VuetableProps, "onUpdate:columnFilters"> };
};
</script>
