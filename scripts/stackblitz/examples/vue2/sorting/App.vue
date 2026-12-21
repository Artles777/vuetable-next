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
  fields: [{ name: "name", title: "Name", sortField: "name", cellClass: (value, row) => ["customer", [row.id === 1 && "highlighted"], null] }, { name: "amount", title: "Amount", sortField: "amount", formatter: (value, table, row) => `${row.email}: ${value}` }],
  ariaLabels: { sortColumn: column => `Sort by ${column}` },
  sortOrder: [],
  sortReset: new URLSearchParams(location.search).get("sort-reset") === "1",
  sortCss: {
    ascendingIcon: "sort-up", descendingIcon: "sort-down", sortableIcon: "sort-none",
    renderIcon: classes => classes.includes("sort-up") ? "↑" : classes.includes("sort-down") ? "↓" : "↕"
  } })
};
</script>

<template>
  <section>
    <h1>
      Sorting
    </h1>
    <Vuetable local-sort :api-mode="false" :fields="fields" :data="rows" :sort-order="sortOrder" :sort-reset="sortReset" :css="sortCss" :aria-labels="ariaLabels" >
      <template #sort-icon="{ direction, sorted, sortIndex }">
        <span aria-hidden="true" class="sort-slot">
          {{ sorted ? direction : "none" }} {{ sortIndex === false ? "" : sortIndex + 1 }}
        </span>
      </template>
    </Vuetable>
    <p>
      Click a heading, or Tab to its sort button and press Enter or Space. local-sort sorts a copy of rows; with sort-reset=1, the third activation restores the original order.
    </p>
  </section>
</template>
