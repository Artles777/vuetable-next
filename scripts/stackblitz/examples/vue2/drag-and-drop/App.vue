<template>
  <main class="dnd-example">
    <h1>
      Drag rows and columns
    </h1>
    <p>
      Use a row grip or a column heading grip. Keyboard: focus a grip and press Alt + Up/Down for rows or Alt + Left/Right for columns.
    </p>
    <section>
      <h2>
        1. Wrapper: controlled local rows
      </h2>
      <div class="controls">
        <label>
          <input v-model="manualOnDrop" type="checkbox"/> Sorted rows → manual on drop
        </label>
        <label>
          <input v-model="paused" type="checkbox"/> Pause reordering
        </label>
        <button type="button" @click="sortOrder = []">
          Restore manual order
        </button>
      </div>
      <p>
        Click a heading to sort. Sorting normally blocks row moves. Manual-on-drop accepts the proposed rows and clears sorting together.
      </p>
      <VuetableDraggable column-drag sort-reset :rows="displayedRows" :fields="fields"
                         :sort-order="sortOrder" :loading="paused" :sorted-row-drag="manualOnDrop ? 'manual-on-drop' : 'block'" track-by="id" @reorder="acceptOrder">
        <template #tableFooter="{ visibleFields, getCellProps, getSpanProps }">
          <tr>
            <td v-bind="getSpanProps(visibleFields.slice(0, 2), 'footer')" :colspan="2">
              Total
            </td>
            <td :key="field.name" v-for="field in visibleFields.slice(2)" v-bind="getCellProps(field, 'footer')">
              {{ totals[field.name] == null ? '—' : totals[field.name].toLocaleString() }}
            </td>
          </tr>
        </template>
      </VuetableDraggable>
      <p>
        View: {{ sortOrder.length ? sortOrder[0].sortField + ' · ' + sortOrder[0].direction : 'manual order' }}.
      </p>
    </section>
    <ComposableExample >
    </ComposableExample>
    <DeclarativeExample >
    </DeclarativeExample>
    <p>
      Each table owns its own data. SortableJS is the optional DnD peer; ordinary Vuetable imports do not enable dragging.
    </p>
  </main>
</template>

<script>
import { VuetableDraggable } from "vuetable-dnd";
import ComposableExample from "./ComposableExample.vue";
import DeclarativeExample from "./DeclarativeExample.vue";

export default {
  components: { VuetableDraggable, ComposableExample, DeclarativeExample },
  data () {
    return {
      manualOnDrop: false,
      paused: false,
      sortOrder: [],
      manualRows: [
        { id: 1, campaign: "Spring search", clicks: 1240, leads: 86, revenue: 2580 },
        { id: 2, campaign: "Newsletter", clicks: 760, leads: 62, revenue: 1920 },
        { id: 3, campaign: "Partner referrals", clicks: 430, leads: 48, revenue: 1440 },
        { id: 4, campaign: "Summer preview", clicks: 980, leads: 71, revenue: 2130 }
      ],
      fields: [
        { name: "__handle", title: "Move", width: "60px", fixed: "left" },
        { name: "__checkbox", title: "Select", width: "60px", fixed: "left" },
        { name: "campaign", title: "Campaign", width: "230px", sortField: "campaign" },
        { name: "clicks", title: "Clicks", sortField: "clicks" },
        { name: "leads", title: "Leads", sortField: "leads" },
        { name: "revenue", title: "Revenue ($)", sortField: "revenue" }
      ]
    };
  },
  computed: {
    displayedRows () {
      const rows = [...this.manualRows];
      const sorting = this.sortOrder[0];
      if (!sorting) return rows;
      const { sortField, direction } = sorting;
      return rows.sort((left, right) => {
        const compared = typeof left[sortField] === "number"
          ? left[sortField] - right[sortField]
          : left[sortField].localeCompare(right[sortField]);
        return compared * (direction === "asc" ? 1 : -1);
      });
    },
    totals () {
      return Object.fromEntries(["clicks", "leads", "revenue"].map(name => [
        name, this.manualRows.reduce((total, row) => total + row[name], 0)
      ]));
    }
  },
  methods: {
    acceptOrder (event) {
      this.manualRows = event.rows;
      if (event.nextSortOrder) this.sortOrder = event.nextSortOrder;
    }
  }
};
</script>

<style>
.dnd-example section { margin-bottom: 2rem; }
.dnd-example .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; }
.dnd-example tfoot td { background: #f1f5f9; color: #0f172a; font-weight: 600; }
</style>
