<template>
  <main class="fixed-example">
    <h1>
      Pin columns without duplicating the table
    </h1>
    <p>
      Scroll horizontally. Pin or unpin a column, change its edge rank, or preserve source order with in-place mode.
    </p>
    <div class="controls">
      <label>Display mode
        <select v-model="fixedMode">
          <option value="edges">
            Pinned edges
          </option><option value="in-place">
            In-place / source flow
          </option>
        </select>
      </label>
      <button type="button" @click="rotateSourceOrder">
        Move first source column to the end
      </button>
    </div>
    <div class="pin-controls">
      <label :key="column.name" v-for="column in columns">
        {{ column.title }}
        <select v-model="column.fixed" :aria-label="'Pin ' + column.title">
          <option value="">
            Unpinned
          </option><option value="left">
            Left
          </option><option value="right">
            Right
          </option>
        </select>
        <input v-if="column.fixed" v-model.number="column.fixedOrder" :aria-label="column.title + ' rank from edge'" type="number" min="1" max="6"/>
      </label>
    </div>
    <h2>
      Object fields
    </h2>
    <Vuetable :fields="fields" :data="rows" :api-mode="false" :fixed-mode="fixedMode" table-height="250px">
      <template #tableFooter="{ visibleFields, getCellProps }">
        <tr>
          <td :key="field.name" v-for="field in visibleFields" v-bind="getCellProps(field, 'footer')">
            {{ field.name === 'revenue' ? totalRevenue.toLocaleString() : field.name === 'customer' ? 'Total revenue' : '—' }}
          </td>
        </tr>
      </template>
    </Vuetable>
    <h2>
      The same controls with declarative columns
    </h2>
    <Vuetable :data="rows" :api-mode="false" :fixed-mode="fixedMode">
      <VuetableColumn :key="column.name" v-for="column in columns" :field="column.name" :label="column.title"
                      :width="column.width" :fixed="column.fixed || undefined" :fixed-order="column.fixedOrder">
        <template #default="{ row }">
          <strong v-if="column.name === 'customer'">
            {{ row.customer }}
          </strong><span v-else>
            {{ row[column.name] }}
          </span>
        </template>
      </VuetableColumn>
    </Vuetable>
    <p>
      Rank 1 is nearest the edge. In-place mode keeps source order and ignores ranks for placement.
    </p>
  </main>
</template>

<script>
import Vuetable, { VuetableColumn } from "vuetable-next";

export default {
  components: { Vuetable, VuetableColumn },
  data () {
    return {
      fixedMode: "edges",
      columns: [
        { name: "id", title: "ID", width: "80px", fixed: "left", fixedOrder: 1 },
        { name: "customer", title: "Customer", width: "200px", fixed: "left", fixedOrder: 2 },
        { name: "campaign", title: "Campaign", width: "320px", fixed: "", fixedOrder: 1 },
        { name: "region", title: "Region", width: "200px", fixed: "", fixedOrder: 1 },
        { name: "clicks", title: "Clicks", width: "160px", fixed: "", fixedOrder: 1 },
        { name: "revenue", title: "Revenue ($)", width: "160px", fixed: "right", fixedOrder: 1 }
      ],
      rows: [
        { id: 101, customer: "Acorn Studio", campaign: "Spring product launch", region: "Europe", clicks: 1240, revenue: 2580 },
        { id: 102, customer: "Harbor Books", campaign: "Newsletter subscriptions", region: "Americas", clicks: 760, revenue: 1920 },
        { id: 103, customer: "Meadow Foods", campaign: "Local store opening", region: "Europe", clicks: 430, revenue: 1440 },
        { id: 104, customer: "Northline Travel", campaign: "Summer destinations", region: "Asia Pacific", clicks: 980, revenue: 2130 }
      ]
    };
  },
  computed: {
    fields () {
      return this.columns.map(column => ({ ...column, fixed: column.fixed || undefined }));
    },
    totalRevenue () {
      return this.rows.reduce((total, row) => total + row.revenue, 0);
    }
  },
  methods: {
    rotateSourceOrder () {
      this.columns = [...this.columns.slice(1), this.columns[0]];
    }
  }
};
</script>

<style>
.fixed-example .controls, .fixed-example .pin-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; margin-bottom: 1rem; }
.fixed-example .pin-controls label { display: grid; gap: .35rem; }
.fixed-example .pin-controls input { width: 4rem; }
.fixed-example .vuetable-root { max-width: 860px; }
.fixed-example table.vuetable { min-width: 1120px; }
.fixed-example .vuetable-body-wrapper { overflow-x: auto; }
.fixed-example tfoot td { background: #f1f5f9; color: #0f172a; font-weight: 600; }
</style>
