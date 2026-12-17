<script>
import Vuetable from "vuetable-next";
import OrderDetail from "./OrderDetail.vue";

export default {
  components: { Vuetable },
  data: () => ({
    rows: [
      { id: 1, name: "Alex Morgan", team: "Search", amount: 125 },
      { id: 2, name: "Sam Rivera", team: "Social", amount: 240 },
      { id: 3, name: "Jordan Lee", team: "Direct", amount: 80 },
      { id: 4, name: "Taylor Park", team: "Search", amount: 310 },
      { id: 5, name: "Casey Brown", team: "Social", amount: 65 },
      { id: 6, name: "Robin Chen", team: "Direct", amount: 190 }
    ],
    fields: [
      { name: "name", title: "Name", sortField: "name" },
      { name: "team", title: "Team", sortField: "team" },
      { name: "amount", title: "Amount", sortField: "amount" }
    ],
    sortOrder: [{ field: "amount", sortField: "amount", direction: "desc" }],
    accordion: true
  }),
  created () {
    this.OrderDetail = OrderDetail;
  },
  methods: {
    toggleDetail ({ data }) {
      this.$refs.table.toggleDetailRow(data.id);
    },
    rotateRows () {
      this.rows = [...this.rows.slice(1), this.rows[0]];
    }
  }
};
</script>

<template>
  <section>
    <h1>
      Detail rows
    </h1>
    <div class="actions">
      <button :aria-pressed="String(accordion)" type="button" @click="accordion = !accordion">
        Accordion mode
      </button>
      <button type="button" @click="rotateRows">
        Rotate source rows
      </button>
      <button type="button" @click="$refs.table.clearSortOrder()">
        Reset sorting
      </button>
    </div>
    <Vuetable ref="table" local-sort sort-reset multi-sort :api-mode="false"
              :fields="fields" :data="rows" :sort-order="sortOrder" :detail-row-component="OrderDetail"
              :detail-row-mode="accordion ? 'accordion' : 'multiple'" track-by="id"
              @vuetable:row-clicked="toggleDetail" >
    </Vuetable>
    <p>
      Click a row to open its details. In accordion mode, opening another record closes the previous one. local-sort sorts a copy of rows; Alt+click adds a sort column.
    </p>
  </section>
</template>
