<script>
import Vuetable from "vuetable-next";

export default {
  components: { Vuetable },
  data: () => ({ rows: [
    { id: 1, name: "Alex Morgan", email: "alex@example.com", amount: 125 },
    { id: 2, name: "Sam Rivera", email: "sam@example.com", amount: 240 },
    { id: 3, name: "Jordan Lee", email: "jordan@example.com", amount: 80 },
    { id: 4, name: "Taylor Park", email: "taylor@example.com", amount: 310 },
    { id: 5, name: "Casey Brown", email: "casey@example.com", amount: 65 },
    { id: 6, name: "Robin Chen", email: "robin@example.com", amount: 190 }
  ],
  fields: [{ name: "name", title: "Name", sortField: "name" }, { name: "amount", title: "Amount", sortField: "amount" }],
  sortOrder: [],
  sortReset: new URLSearchParams(location.search).get("sort-reset") === "1",
  sortCss: {
    ascendingIcon: "sort-up", descendingIcon: "sort-down", sortableIcon: "sort-none",
    renderIcon: classes => classes.includes("sort-up") ? "↑" : classes.includes("sort-down") ? "↓" : "↕"
  } }),
  methods: {
    dataManager (sortOrder) {
      return this.rows.slice().sort((left, right) => {
        for (const sort of sortOrder) {
          const field = sort.sortField || sort.field;
          const comparison = typeof left[field] === "number"
            ? left[field] - right[field]
            : left[field].localeCompare(right[field]);
          if (comparison) return sort.direction === "asc" ? comparison : -comparison;
        }
        return 0;
      });
    }
  }
};
</script>

<template>
  <section>
    <h1>
      Sorting
    </h1>
    <Vuetable :api-mode="false" :fields="fields" :data-manager="dataManager" :sort-order="sortOrder" :sort-reset="sortReset" :css="sortCss" >
    </Vuetable>
    <p>
      Click a heading to sort ascending or descending. With sort-reset=1, the third click restores the original order.
    </p>
  </section>
</template>
