<template>
  <div v-bind="getRootAttrs()" :class="tableCss.tableWrapper">
    <div
      v-if="isFixedHeader"
      class="vuetable-head-wrapper">
      <table :class="['vuetable', tableCss.tableClass, tableCss.tableHeaderClass]">
        <vuetable-col-group is-header>
        </vuetable-col-group>
        <thead>
          <slot
            :fields="tableFields"
            name="tableHeader">
            <component
              :is="header"
              :key="headerIndex"
              v-for="(header, headerIndex) in headerRows"
              :index="headerIndex"
              :vuetable="tableContext"
              @vuetable:header-event="onHeaderEvent">
            </component>
          </slot>
        </thead>
      </table>
    </div>

    <render-boundary :revision="bodyRevision">
      <div
        ref="bodyWrapper"
        :class="{'fixed-header' : isFixedHeader}"
        :style="{ height: tableHeight }"
        class="vuetable-body-wrapper">
        <table :class="['vuetable', isFixedHeader ? 'fixed-header' : '', tableCss.tableClass, tableCss.tableBodyClass]">
          <vuetable-col-group>
          </vuetable-col-group>
          <thead v-if="!isFixedHeader">
            <slot-outlet
              :content="getSlot('tableHeader')"
              :scope="{ fields: tableFields }">
              <component
                :is="header"
                :key="headerIndex"
                v-for="(header, headerIndex) in headerRows"
                :index="headerIndex"
                :vuetable="tableContext"
                @vuetable:header-event="onHeaderEvent">
              </component>
            </slot-outlet>
          </thead>
          <tfoot>
            <slot-outlet
              :content="getSlot('tableFooter')"
              :scope="{ fields: tableFields }">
            </slot-outlet>
          </tfoot>
          <tbody
            v-cloak
            class="vuetable-body">
            <template :key="itemIndex" v-for="(item, itemIndex) in tableData">
              <tr
                :item-index="itemIndex"
                :class="onRowClass(item, itemIndex)"
                @click="onRowClicked(item, itemIndex, $event)"
                @dblclick="onRowDoubleClicked(item, itemIndex, $event)"
                @mouseover="onMouseOver(item, itemIndex, $event)">
                <template v-for="(field, fieldIndex) in tableFields">
                  <template v-if="field.visible">
                    <template v-if="isFieldComponent(field.name)">
                      <component
                        :is="field.name"
                        :key="fieldIndex"
                        :row-data="item"
                        :row-index="itemIndex"
                        :row-field="field"
                        :vuetable="tableContext"
                        :class="bodyClass('vuetable-component', field)"
                        :style="{ width: field.width || undefined }"
                        @vuetable:field-event="onFieldEvent">
                      </component>
                    </template>
                    <template v-else-if="isFieldSlot(field.name)">
                      <td
                        :key="fieldIndex"
                        :class="bodyClass('vuetable-slot', field)"
                        :style="{ width: field.width || undefined }">
                        <slot-outlet
                          :content="getSlot(field.name)"
                          :scope="{ rowData: item, rowIndex: itemIndex, rowField: field }">
                        </slot-outlet>
                      </td>
                    </template>
                    <template v-else>
                      <td
                        :key="fieldIndex"
                        :class="bodyClass('vuetable-td-'+field.name, field)"
                        :style="{ width: field.width || undefined }"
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
                  :key="itemIndex"
                  :name="detailRowTransition">
                  <tr
                    v-if="isVisibleDetailRow(item[trackBy])"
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
                <template v-for="(field, fieldIndex) in tableFields">
                  <td v-if="field.visible" :key="fieldIndex">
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
import { defineComponent } from "vue-demi";
import type { AxiosPromise, AxiosResponse } from "axios";
import axios from "axios";
import VuetableRowHeader from "./VuetableRowHeader.vue";
import VuetableColGroup from "./VuetableColGroup.vue";
import VuetableDetailHost from "./VuetableDetailHost.vue";
import VuetableFieldCheckbox from "./VuetableFieldCheckbox.vue";
import VuetableFieldHandle from "./VuetableFieldHandle.vue";
import VuetableFieldSequence from "./VuetableFieldSequence.vue";
import { RenderBoundary, SlotOutlet } from "./VuetableRenderBoundary";
import CssSemanticUI from "./VuetableCssSemanticUI";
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
  onMounted,
  onBeforeUpdate,
  onBeforeUnmount,
  watch,
  set,
  provide,
  toRefs
} from "vue-demi";
import type { DefineComponent, PropType } from "vue-demi";

type SortOrder = { field: string; sortField: string; direction: "asc" | "desc"; };

interface Props {
  fields: any[]
  loadOnStart?: boolean
  apiUrl?: string
  httpMethod?: "get" | "post"
  reactiveApiUrl?: boolean
  apiMode?: boolean
  data?: any | null
  dataManager?: ((sortOrder: SortOrder[], pagination: { [key: string]: any }) => any[]) | null
  dataPath?: string
  paginationPath?: string
  queryParams?: { [key: string]: string | number } | ((sortOrder: SortOrder[] | string, currentPage: number, perPage: number) => { [key: string]: string | number } | string | number)
  appendParams?: { [key: string]: string | number }
  httpOptions?: Record<string, unknown>
  httpFetch?: ((apiUrl: string, httpOptions: Record<string, unknown>) => AxiosResponse) | null
  perPage?: number
  initialPage?: number /** Page that should be displayed when the table is first displayed */
  firstPage?: number /** First page number. Set this prop to 0 for zero based pagination */
  sortOrder?: SortOrder[]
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
  trackBy?: string
  css?: { [key: string]: any }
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
  name: any | DefineComponent
  sortField: string | null
  title: string | ((str?: any) => string)
  titleClass: string
  dataClass: string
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

export default defineComponent({

  name: "Vuetable",
  inheritAttrs: isVue2,
  components: {
    RenderBoundary,
    SlotOutlet,
    VuetableRowHeader,
    VuetableColGroup,
    VuetableDetailHost,
    "vuetable-field-checkbox": VuetableFieldCheckbox,
    "vuetable-field-handle": VuetableFieldHandle,
    "vuetable-field-sequence": VuetableFieldSequence
  },
  props: {
    fields: { type: Array as PropType<Props["fields"]>, required: true },
    loadOnStart: { type: Boolean, required: false, default: true },
    apiUrl: { type: String, required: false, default: "" },
    httpMethod: { type: String as PropType<Props["httpMethod"]>, required: false, default: "get" },
    reactiveApiUrl: { type: Boolean, required: false, default: true },
    apiMode: { type: Boolean, required: false, default: true },
    data: { type: null, required: false, default: null },
    dataManager: { type: Function as PropType<Props["dataManager"]>, required: false, default: null },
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
    multiSort: { type: Boolean, required: false, default: false },
    tableHeight: { type: String, required: false, default: null },
    multiSortKey: { type: String as PropType<Props["multiSortKey"]>, required: false, default: "alt" },
    rowClass: { type: [String, Function] as PropType<Props["rowClass"]>, required: false, default: "" },
    detailRowComponent: { type: [String, Object] as PropType<Props["detailRowComponent"]>, required: false, default: "" },
    detailRowTransition: { type: String, required: false, default: "" },
    detailRowClass: { type: [String, Function] as PropType<Props["detailRowClass"]>, required: false, default: "vuetable-detail-row" },
    detailRowOptions: { type: Object as PropType<Props["detailRowOptions"]>, required: false, default: () => ({}) },
    trackBy: { type: String, required: false, default: "id" },
    css: { type: Object as PropType<Props["css"]>, required: false, default: () => ({}) },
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

    const bodyWrapper = ref();
    const bodyRevision = ref(0);
    let previousRenderInputs: Record<string, unknown> = { ...props, ...attrs };
    let hadSlots = Object.keys(slots).length > 0;

    onBeforeUpdate(() => {
      if (isVue2) return;
      const inputs: Record<string, unknown> = { ...props, ...attrs };
      const names = Object.keys(inputs);
      const unchanged = names.length === Object.keys(previousRenderInputs).length &&
        names.every(name => inputs[name] === previousRenderInputs[name]);
      const hasSlots = Object.keys(slots).length > 0;
      if (unchanged || hadSlots || hasSlots) bodyRevision.value++;
      hadSlots = hasSlots;
      previousRenderInputs = inputs;
    });
    const vuetable = computed(() => app?.proxy);
    const tableFields = ref<Field[]>([]);
    const tableData = ref<any[] | null>(null);
    const tablePagination = ref<Pagination | null>(null);
    const currentPage = ref(props.initialPage);
    const selectedTo = ref<string[]>([]);
    const visibleDetailRows = ref<any[]>([]);
    const lastScrollPosition = ref(0);
    const scrollBarWidth = ref("17px");
    const scrollVisible = ref(false);
    const initialSortOrder = selectSortOrder(props.sortOrder);
    const order = isVue2 ? ref<SortOrder[]>(initialSortOrder) : shallowRef<SortOrder[]>(initialSortOrder);
    const optionsHttp = ref<Record<string, unknown>>(props.httpOptions);
    const instanceFetch = ref<Promise<AxiosResponse>>();

    const tableCss = computed(() => ({ ...CssSemanticUI.table, ...props.css }));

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
    const isFixedHeader = computed(() => props.tableHeight != null);

    normalizeFields();
    normalizeSortOrder();

    nextTick( () => {
      fireEvent("initialized", tableFields.value);
    });

    onMounted(() => {
      if (props.loadOnStart) {
        loadData();
      }

      if (isFixedHeader.value) {
        scrollBarWidth.value = getScrollBarWidth() + "px";

        const elem = bodyWrapper.value;
        if (elem != null) {
          elem.addEventListener("scroll", handleScroll);
        }
      }
    });

    onBeforeUnmount(() => {
      const elem = bodyWrapper.value;
      if (elem != null) {
        elem.removeEventListener("scroll", handleScroll);
      }
    });

    const tableContext = reactive({
      ...toRefs(props),
      vuetable,
      $el: computed(() => app?.proxy?.$el),
      isApiMode,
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
      scrollBarWidth,
      sortOrder: order,
      css: tableCss,
      $_css: tableCss,
      isFieldSlot,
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
    });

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
    function handleScroll (e: { currentTarget: HTMLElement }) {
      const horizontal = e.currentTarget?.scrollLeft;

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

    function bodyClass (base: string, field: Field): string[] {
      return [ base, field.dataClass ];
    }

    function normalizeFields () {
      if (typeof props.fields === "undefined") {
        warn("You need to provide \"fields\" prop.");
        return;
      }

      tableFields.value = [];

      props.fields.forEach( (field, i) => {
        tableFields.value.push(newField(field, i));
      });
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
      if (data === null || typeof(data) === "undefined") return;

      fireEvent("loading");

      if (Array.isArray(data)) {
        tableData.value = data;
        fireEvent("loaded");
        return;
      }

      tableData.value = getObjectValue(data, props.dataPath, null);
      tablePagination.value = getObjectValue(data, props.paginationPath, null);

      nextTick( () => {
        checkIfRowIdentifierExists();
        updateHeader();
        fireEvent("pagination-data", tablePagination.value);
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

    function titleCase (str: string) {
      return str.replace(/\w+/g, txt => txt.charAt(0).toUpperCase() + txt.substring(1).toLowerCase());
    }

    function camelCase (str: string, delimiter = "_") {
      return str.split(delimiter).map(item => titleCase(item)).join("");
    }

    function loadData (success = loadSuccess, failed = loadFailed) {
      if (isDataMode.value) {
        handleDataMode();
        return;
      }

      fireEvent("loading");

      optionsHttp.value["params"] = getAppendParams(getAllQueryParams());

      instanceFetch.value = fetch(props.apiUrl, optionsHttp.value);

      return instanceFetch.value.then(
        success,
        failed
      ).catch(() => failed());
    }

    async function fetch (apiUrl: string, httpOptions: Record<string, unknown>): Promise<AxiosResponse> {
      if (props.httpFetch) {
        return props.httpFetch(apiUrl, httpOptions);
      }
      if (props.httpMethod === "get") {
        return axios.get(apiUrl, httpOptions);
      }
      else { // Is a POST request
        const params = await optionsHttp.value.params;
        delete httpOptions.params;
        delete optionsHttp.value.params;
        return axios.post(apiUrl, params, optionsHttp.value);
      }
    }

    function loadSuccess (response: AxiosResponse) {
      fireEvent("load-success", response);

      const body = props.transform ? props.transform(response!.data) : response!.data;

      tableData.value = getObjectValue(body, props.dataPath, null);
      tablePagination.value = getObjectValue(body, props.paginationPath, null);

      if (tablePagination.value === null) {
        warn(`vuetable: pagination-path ${ props.paginationPath } not found.
            It looks like the data returned from the server does not have pagination information
            or you may have set it incorrectly.\n
            You can explicitly suppress this warning by setting pagination-path="".`);
      }

      nextTick( () => {
        checkIfRowIdentifierExists();
        updateHeader();
        fireEvent("pagination-data", tablePagination.value);
        fireEvent("loaded");
      });
    }

    function updateHeader () {
      // nextTick doesn't seem to work in all cases. This might be because
      // nextTick is finished before the transition element (just my guess)
      //
      // the scrollHeight value does not yet changed, causing scrollVisible
      // to remain "true", therefore, the header gutter never gets updated
      // to reflect the display of scrollbar in the table body.
      // setTimeout 80ms seems to work in this case.
      setTimeout(checkScrollbarVisibility, 80);
    }

    function checkScrollbarVisibility () {
      nextTick( () => {
        const elem = bodyWrapper.value;
        if (elem != null) {
          scrollVisible.value = (elem.scrollHeight > elem.clientHeight);
          fireEvent("scrollbar-visible", scrollVisible.value);
        }
      });
    }

    function loadFailed (response?: AxiosResponse) {
      console.error("load-error", response);
      fireEvent("load-error", response);
      fireEvent("loaded");
    }

    function getAllQueryParams () {
      let params: Record<string, string | number> | string | number = {};

      if (typeof props.queryParams === "function") {
        params = props.queryParams(order.value, currentPage.value, props.perPage);
        return typeof params === "object" ? params : {};
      }

      params[props.queryParams.sort] = getSortParam();
      params[props.queryParams.page] = currentPage.value;
      params[props.queryParams.perPage] = props.perPage;

      return params;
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
      return order.value.map(item => `${item.sortField}|${item.direction}`).join(",");
    }

    function getAppendParams (params: Record<string, string | number>) {
      for (let x in props.appendParams) {
        params[x] = props.appendParams[x];
      }

      return params;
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
      order.value = ref<SortOrder[]>([]).value;
    }

    function hasFormatter (item: Field) {
      return typeof item.formatter === "function";
    }

    function callFormatter (field: Field, item: any) {
      if (!hasFormatter(field)) return;

      if (typeof(field.formatter) === "function") {
        return field.formatter(getObjectValue(item, field.name), app?.proxy);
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
      if (currentPage.value < tablePagination.value!.last_page) {
        currentPage.value += 1;
        loadData();
      }
    }

    function gotoPage (page: number) {
      if (page != currentPage.value && (page >= props.firstPage && page <= tablePagination.value!.last_page)) {
        currentPage.value = page;
        loadData();
      }
    }

    function isVisibleDetailRow (rowId: string) {
      return visibleDetailRows.value.indexOf(rowId) >= 0;
    }

    function showDetailRow (rowId: string) {
      if (!isVisibleDetailRow(rowId)) {
        visibleDetailRows.value.push(rowId);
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
      if (index < 0 || index > tableFields.value.length) return;

      tableFields.value[index].visible = true;
    }

    function hideField (index: number) {
      if (index < 0 || index > tableFields.value.length) return;

      tableFields.value[index].visible = false;
    }

    function toggleField (index: number) {
      if (index < 0 || index > tableFields.value.length) return;

      tableFields.value[index].visible = !tableFields.value[index].visible;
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
      // data is array
      if (props.data !== null && Array.isArray(props.data)) {
        setData(props.data);
        return;
      }

      // data must be an object, check if dataManager is present
      if (props.dataManager) {
        callDataManager();
      } else {
        setData(props.data);
      }
    }

    function callDataManager () {
      const result = props.dataManager!(order.value, makePagination()) as any;

      if (isPromiseObject(result)) {
        result.then((data: any[]) => setData(data));
      } else {
        setData(result);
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

      fireEvent("checkbox-toggled", isChecked, fieldName);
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
      if (isVue2) return {};
      const prefixes = [props.eventPrefix, `${props.eventPrefix}x`.replace(/-(\w)/g, (_, letter) => letter.toUpperCase()).slice(0, -1)]
        .map(prefix => `on${prefix.charAt(0).toUpperCase()}${prefix.slice(1)}`);
      const rootAttrs: Record<string, unknown> = {};
      for (const name in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, name)) continue;
        if (/^on[^a-z]/.test(name)) {
          const listener = name.replace(/(?:Once|Passive|Capture)+$/, "");
          if (!name.startsWith("on:") && !/^on[A-Z][a-z0-9]*$/.test(listener) &&
            (props.eventPrefix === "" || prefixes.some(prefix => listener.startsWith(prefix)))) continue;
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
      tableData.value = null;
      tablePagination.value = null;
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
    watch(() => props.data, setData, { immediate: true });
    watch(() => props.tableHeight, checkScrollbarVisibility);
    watch(() => props.fields, normalizeFields, { immediate: true });
    watch(() => props.perPage, reload);

    watch(() => props.sortOrder, (source, previous) => {
      if (source !== previous || order.value === source) {
        order.value = selectSortOrder(source);
      }
      normalizeSortOrder();
    }, { flush: "sync" });
    watch(() => props.httpOptions, value => {
      optionsHttp.value = value;
    }, { immediate: true });

    return { bodyRevision, getSlot, getRootAttrs, tableContext, fireEvent, bodyWrapper, vuetable, tableFields, tableData, tablePagination, currentPage, selectedTo, visibleDetailRows, lastScrollPosition, scrollBarWidth, scrollVisible, order, optionsHttp, instanceFetch, tableCss, dataIsAvailable, useDetailRow, hasRowIdentifier, countVisibleFields, countTableData, displayEmptyDataRow, emptyDataTable, lessThanMinRows, blankRows, isApiMode, isDataMode, isFixedHeader, getScrollBarWidth, handleScroll, warn, bodyClass, normalizeFields, newField, normalizeFieldName, setData, checkIfRowIdentifierExists, makeTitle, getFieldTitle, renderNormalField, isFieldComponent, isFieldSlot, titleCase, camelCase, loadData, fetch, loadSuccess, updateHeader, checkScrollbarVisibility, loadFailed, getAllQueryParams, getSortParam, getDefaultSortParam, getAppendParams, isSortable, currentSortOrderPosition, fieldIsInSortOrderPosition, orderBy, addSortColumn, removeSortColumn, setSortColumnDirection, multiColumnSort, singleColumnSort, clearSortOrder, hasFormatter, callFormatter, getObjectValue, selectId, unselectId, isSelectedRow, clearSelectedValues, gotoPreviousPage, gotoNextPage, gotoPage, isVisibleDetailRow, showDetailRow, hideDetailRow, toggleDetailRow, showField, hideField, toggleField, makePagination, normalizeSortOrder, handleDataMode, callDataManager, isObject, isPromiseObject, onRowClass, onDetailRowClass, onRowClicked, onRowDoubleClicked, onDetailRowClick, onCellClicked, onCellDoubleClicked, onCellRightClicked, onMouseOver, onFieldEvent, onHeaderEvent, onCheckboxToggled, onCheckboxToggledAll, changePage, reload, refresh, resetData, VuetableColGroup };
  }
});
</script>

<style>
  [v-cloak] {
    display: none;
  }
  table.vuetable.fixed-header {
    table-layout: fixed;
  }
  .vuetable th.sortable:hover {
    color: #2185d0;
    cursor: pointer;
  }
  .vuetable-head-wrapper {
    overflow-x: hidden;
  }
  .vuetable-head-wrapper table.vuetable {
    border-bottom-left-radius: 0px;
    border-bottom-right-radius: 0px;
  }
  .vuetable-body-wrapper.fixed-header {
    position:relative;
    overflow-y:auto;
  }
  .vuetable-body-wrapper table.vuetable.fixed-header {
    border-top:none !important;
    margin-top:0 !important;
    border-top-left-radius: 0px;
    border-top-right-radius: 0px;
  }
  .vuetable-empty-result {
    text-align: center;
  }
</style>
