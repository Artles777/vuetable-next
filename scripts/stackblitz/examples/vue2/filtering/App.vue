<script>
import Vuetable from "vuetable-next";
import FilterChoices from "./FilterChoices.vue";
const source = [
  { id: 1, name: "Alex", status: "new", region: "eu", amount: 10 },
  { id: 2, name: "Sam", status: "confirmed", region: "us", amount: 30 },
  { id: 3, name: "Jordan", status: "confirmed", region: "eu", amount: 20 },
  { id: 4, name: "Taylor", status: "closed", region: "eu", amount: 40 }
];
const baseFields = [
  { name: "name", title: "Name", sortField: "name" },
  { name: "status", title: "Status", sortField: "status", filter: { options: [{ value: "new", label: "New" }, { value: "confirmed", label: "Confirmed" }, { value: "closed", label: "Closed" }] } },
  { name: "region", title: "Region", sortField: "region", filter: { options: [{ value: "eu", label: "Europe" }, { value: "us", label: "America" }] } },
  { name: "amount", title: "Amount", sortField: "amount" }
];
const sortCss = {
  sortableIcon: "docs-sort-none", ascendingIcon: "docs-sort-asc", descendingIcon: "docs-sort-desc",
  renderIcon: classes => {
    const direction = classes.includes("docs-sort-asc") ? "asc" : classes.includes("docs-sort-desc") ? "desc" : "none";
    const upward = direction === "desc" ? "0.25" : "1";
    const downward = direction === "asc" ? "0.25" : "1";
    return `<svg class="sort-icon" data-direction="${direction}" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false" style="float:right;margin-left:8px;vertical-align:middle;flex-shrink:0"><path d="M5 12V3m-3 3 3-3 3 3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="${upward}"/><path d="M11 4v9m-3-3 3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="${downward}"/></svg>`;
  }
};
function filterSource (filters) {
  return source.filter(row => ["status", "region"].every(field => !filters[field]?.length || filters[field].includes(row[field])));
}
function sortRows (rows, order) {
  const sort = order[0];
  if (sort) rows.sort((left, right) => (left[sort.field] < right[sort.field] ? -1 : left[sort.field] > right[sort.field] ? 1 : 0) * (sort.direction === "asc" ? 1 : -1));
  return rows;
}
function requestOrder (sort) {
  return sort ? sort.split(",").map(value => {
    const [field, direction] = value.split("|");
    return { field, direction };
  }) : [];
}
function page (rows, current, size) {
  return { data: rows.slice((current - 1) * size, current * size), pagination: {
    current_page: current, per_page: size, total: rows.length, first_page: 1,
    last_page: Math.ceil(rows.length / size), from: rows.length ? (current - 1) * size + 1 : 0, to: Math.min(current * size, rows.length)
  } };
}
function dataManager (order, pagination, context) {
  const rows = sortRows(filterSource(context?.columnFilters || {}), order);
  return page(rows, pagination.current_page, pagination.per_page);
}
function filterParams (filters) { return { status: filters.status || [], region: filters.region || [] }; }
function filteringFor (scope) {
  return { getFilter: name => name === scope.field.name ? scope : undefined };
}

export default {
  components: { Vuetable, FilterChoices },
  data: () => ({ source, sortCss, emptySource: {}, implementation: "mixin", mode: "local", filters: {}, controlled: false, accept: true, localSort: true, hidden: false, fixed: false, sort: [], rowCount: source.length, requests: 0, params: {}, pagination: null }),
  computed: {
    fields () {
      return baseFields.map(field => ({
        ...field,
        ...(field.sortField ? { sortField: this.mode !== "local" || this.localSort ? field.sortField : null } : {}),
        visible: field.name !== "status" || !this.hidden
      }));
    },
    modeDescription () {
      return {
        local: "Local array: the table filters and sorts the entire four-row array; all matching rows are shown together.",
        api: "Mock API: a simulated asynchronous request filters and sorts the entire source, then returns two rows per page. No network service is used.",
        manager: "Data manager: an app callback filters and sorts the entire source, then returns two rows per page; no HTTP request is made."
      }[this.mode];
    },
    implementationDescription () {
      return {
        mixin: "Active: VuetableFilterMixin. FilterChoices.vue uses the public mixin: it reads filterValue and proposes changes with setFilterValue.",
        slot: "Active: filter slot. App.vue renders the same chips directly from the slot scope and proposes changes with setValue."
      }[this.implementation];
    },
    sortStatus () {
      if (this.mode === "local" && !this.localSort) return "Sorting disabled: local rows keep source order; column headers are not sortable. Filters remain available.";
      const active = this.sort[0];
      const title = active && baseFields.find(field => field.name === active.field)?.title;
      return active ? `Sort: ${title || active.field} ${active.direction === "asc" ? "↑ ascending" : "↓ descending"} · entire filtered source before pagination` : "Sort: source order · click Name, Status, Region or Amount to sort the entire filtered source.";
    },
    boundFilters: {
      get () { return this.controlled ? this.filters : undefined; },
      set (next) { this.acceptFilters(next); }
    }
  },
  mounted () {
    this.$watch(() => {
      const table = this.$refs.table;
      return table ? [table.tableData, table.order, table.currentPage] : null;
    }, this.syncTableState, { deep: true, immediate: true });
  },
  methods: {
    filterParams, dataManager, filteringFor,
    acceptFilters (next) { if (!this.controlled || this.accept) this.filters = next; },
    clearFilters () { this.$refs.table.clearColumnFilters(); },
    async syncTableState () {
      await this.$nextTick();
      const table = this.$refs.table;
      if (!table) return;
      this.sort = table.order.map(descriptor => ({ ...descriptor }));
      this.rowCount = table.tableData?.length || 0;
      if (!this.controlled) this.filters = table.columnFilters;
    },
    captureFilters () { this.filters = { ...this.$refs.table.columnFilters }; },
    resetLocalSort () { this.$refs.table.clearSortOrder(); },
    async toggleFilter (scope, value, event) {
      if (!scope.disabled) {
        scope.setValue(event.target.checked ? [...scope.value, value] : scope.value.filter(selected => selected !== value));
      }
      await this.$nextTick();
      event.target.checked = (this.$refs.table.columnFilters[scope.field.name] || []).includes(value);
    },
    async refreshMode () {
      await this.$nextTick();
      await this.$nextTick();
      if (this.mode === "local" && !this.localSort) this.resetLocalSort();
      await this.$refs.table.refresh();
      this.syncTableState();
    },
    async httpFetch (_url, configuration) {
      this.requests++;
      this.params = configuration.params;
      const request = configuration.params;
      const rows = sortRows(filterSource(request), requestOrder(request.sort));
      await new Promise(resolve => setTimeout(resolve, 20));
      return { data: page(rows, request.page, request.per_page) };
    }
  }
};
</script>
<template>
  <section class="filtering-example ds-panel">
    <h1>
      Column filters
    </h1>
    <p class="filters-note">
      Filter by status and region, then sort any column. OR within a column; AND between columns.
    </p>
    <div class="filters-toolbar">
      <label>
        Data mode <select v-model="mode" id="filters-mode" class="ds-field" @change="refreshMode">
          <option value="local">
            Local array
          </option><option value="api">
            Mock API
          </option><option value="manager">
            Data manager
          </option>
        </select>
      </label>
      <label>
        Control implementation <select v-model="implementation" id="filters-implementation" class="ds-field">
          <option value="mixin">
            VuetableFilterMixin
          </option><option value="slot">
            Filter slot
          </option>
        </select>
      </label>
      <button id="filters-clear" type="button" class="ds-button ds-compact" @click="clearFilters">
        Clear filters
      </button>
    </div>
    <p id="filters-implementation-status" class="filters-note" role="status">
      {{ implementationDescription }} Switching keeps the data mode, sorting, page and filters.
    </p>
    <p id="filters-sort-status" class="filters-note" role="status">
      {{ sortStatus }}
    </p>
    <div class="filters-table-scroll">
      <Vuetable ref="table" :fields="fields" :css="sortCss" :data="mode === 'local' ? source : mode === 'manager' ? emptySource : null"
                :api-mode="mode === 'api'" :http-fetch="httpFetch" :filter-params="filterParams" :data-manager="mode === 'manager' ? dataManager : null"
                :per-page="2" :local-sort="mode === 'local' && localSort" :column-filters.sync="boundFilters" :table-height="fixed ? '320px' : null"
                api-url="/mock-records" pagination-path="pagination" @vuetable:pagination-data="pagination = $event; syncTableState()" @vuetable:loaded="syncTableState" >
        <template #filter="scope">
          <FilterChoices v-if="implementation === 'mixin'" :field-name="scope.field.name" :filtering="filteringFor(scope)"
                         :label="scope.field.title || scope.field.name" :unavailable-label="scope.labels.unavailable">
          </FilterChoices>
          <fieldset v-else :disabled="scope.disabled" :data-filter-field="scope.field.name" class="example-filter-control">
            <legend>
              Filter by {{ scope.field.title || scope.field.name }}
            </legend>
            <div class="example-filter-options">
              <label :key="`${typeof option.value}:${option.value}`" v-for="option in scope.options" :data-selected="String(scope.value.includes(option.value))" class="example-filter-choice">
                <input :checked="scope.value.includes(option.value)" type="checkbox" @change="toggleFilter(scope, option.value, $event)"/>
                <span>
                  {{ option.label }}
                </span>
              </label>
            </div>
            <p v-if="scope.disabled" class="example-filter-unavailable">
              {{ scope.disabledReason || scope.labels.unavailable }}
            </p>
          </fieldset>
        </template>
      </Vuetable>
    </div>
    <nav class="filters-pagination" aria-label="Filtered results pagination">
      <button id="filters-previous" :disabled="mode === 'local' || !pagination || pagination.current_page <= 1" type="button" class="ds-button ds-compact" @click="$refs.table.changePage('prev')">
        Previous page
      </button>
      <span id="filters-page-status" role="status">
        {{ mode === 'local' ? `All ${rowCount} matching rows` : `Page ${pagination ? pagination.current_page : 1} of ${pagination ? pagination.last_page || 1 : 1}` }}
      </span>
      <button id="filters-next" :disabled="mode === 'local' || !pagination || pagination.current_page >= pagination.last_page" type="button" class="ds-button ds-compact" @click="$refs.table.changePage('next')">
        Next page
      </button>
    </nav>
    <details class="filters-settings">
      <summary>
        Advanced settings
      </summary>
      <p id="filters-mode-description" class="filters-note">
        {{ modeDescription }} The mode changes data ownership, not the app-owned filter UI.
      </p>
      <div class="filters-settings-controls">
        <label>
          <input v-model="localSort" id="filters-sort" :disabled="mode !== 'local'" type="checkbox" @change="resetLocalSort"/> Local sorting: {{ localSort ? 'on' : 'off' }} {{ mode === 'local' ? '' : '(local mode only)' }}
        </label>
        <label>
          <input v-model="controlled" id="filters-controlled" type="checkbox" @change="captureFilters"/> Controlled state: {{ controlled ? 'on' : 'off' }}
        </label>
        <label>
          <input v-model="accept" id="filters-accept" :disabled="!controlled" type="checkbox"/> Accept proposals: {{ accept ? 'on' : 'off' }} {{ controlled ? '' : '(controlled only)' }}
        </label>
        <button id="filters-hide" :aria-pressed="String(hidden)" type="button" class="ds-button ds-compact" @click="hidden = !hidden">
          Status column: {{ hidden ? 'hidden' : 'visible' }}
        </button>
        <button id="filters-fixed" :aria-pressed="String(fixed)" type="button" class="ds-button ds-compact" @click="fixed = !fixed">
          Fixed header: {{ fixed ? 'on — scroll the table body' : 'off' }}
        </button>
      </div>
      <p class="filters-note">
        Filter controls belong to the app: replace the filter slot with any UI-kit select and pass typed values to scope.setValue. Clear filters also clears hidden columns.
      </p>
      <details class="filters-debug">
        <summary>
          Debug state
        </summary>
        <pre id="filters-result">{{ JSON.stringify({ implementation, mode, controlled, accept, localSort, hidden, fixed, sort, filters, requests, params, pagination }, null, 2) }}</pre>
      </details>
    </details>
  </section>
</template>

<style>
.filtering-example .filters-table-scroll { max-width: 100%; overflow-x: auto; }
.filtering-example { --example-filter-bg: var(--docs-bg, var(--ds-bg)); --example-filter-fg: var(--docs-fg, var(--ds-text)); --example-filter-soft: var(--docs-soft, var(--ds-surface-soft)); --example-filter-line: var(--docs-line, var(--ds-surface-line)); --example-filter-accent: var(--docs-accent, var(--ds-accent)); padding: var(--ds-inset); overflow: visible; color: var(--example-filter-fg); }
.filtering-example .filters-toolbar, .filtering-example .filters-settings-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 16px 0; }
.filtering-example .filters-toolbar label, .filtering-example .filters-settings-controls > label { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 13px; }
.filtering-example .ds-field { margin: 0; }
.filtering-example .filters-settings { margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--example-filter-line); }
.filtering-example summary { color: var(--example-filter-fg); font-size: 13px; font-weight: 600; cursor: pointer; }
.filtering-example :is(button, input, summary):not(.ds-button):focus-visible { outline: 2px solid var(--example-filter-accent); outline-offset: 3px; }
.filtering-example .filters-note { color: var(--example-filter-fg); opacity: .8; font-size: 12px; line-height: 1.7; }
.filtering-example .filters-debug { margin-top: 16px; }
.filtering-example .filters-debug pre { max-height: 250px; overflow: auto; margin: 12px 0 0; padding: 14px; border-radius: 8px; background: var(--example-filter-soft); color: var(--example-filter-fg); font: 12px/1.65 ui-monospace, monospace; }
.filtering-example .vuetable.vuetable-styled { --vuetable-fixed-background: var(--example-filter-bg); --vuetable-fixed-header-background: var(--example-filter-soft); }
.filtering-example .vuetable.vuetable-styled > thead > tr > th.sortable:hover { color: inherit; }
.filtering-example .vuetable .vuetable-filter-row .vuetable-filter-cell { background: var(--example-filter-soft); color: var(--example-filter-fg); }
.filtering-example .example-filter-control { min-width: 0; margin: 0; padding: 0; border: 0; color: var(--example-filter-fg); font: inherit; text-transform: none; letter-spacing: normal; }
.filtering-example .example-filter-control legend { margin-bottom: 8px; padding: 0; font-size: 13px; font-weight: 600; }
.filtering-example .example-filter-options { display: flex; flex-wrap: wrap; gap: 6px; }
.filtering-example .example-filter-choice { box-sizing: border-box; display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 6px 10px; border: 1px solid var(--example-filter-line); border-radius: 20px; background: var(--example-filter-bg); color: var(--example-filter-fg); font-size: 13px; cursor: pointer; }
.filtering-example .example-filter-choice[data-selected="true"] { background: var(--example-filter-soft); border-color: var(--example-filter-accent); }
.filtering-example .example-filter-choice input { width: 16px; height: 16px; margin: 0; accent-color: var(--example-filter-accent); }
.filtering-example .example-filter-choice:has(input:focus-visible) { outline: 2px solid var(--example-filter-accent); outline-offset: 2px; }
.filtering-example .example-filter-choice:has(input:focus-visible) input { outline: none; }
@media (hover: hover) and (pointer: fine) {
  .filtering-example .example-filter-control:not(:disabled) .example-filter-choice:hover { border-color: var(--example-filter-accent); background: var(--ds-surface-hover); }
}
.filtering-example .example-filter-control:disabled .example-filter-choice { opacity: .6; cursor: not-allowed; }
.filtering-example .example-filter-unavailable { max-width: 24rem; margin: 8px 0 0; color: var(--example-filter-accent); font-size: 12px; }
.filtering-example label:has(input:disabled) { opacity: .6; cursor: not-allowed; }
.filtering-example .sort-icon { float: right; margin-left: 8px; vertical-align: middle; flex-shrink: 0; }
.filtering-example .vuetable-body-wrapper tbody td { height: 40px; }
.filtering-example .filters-pagination { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 16px; }
</style>
