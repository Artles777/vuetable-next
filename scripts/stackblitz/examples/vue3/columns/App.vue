<script setup>
import { ref } from "vue";
import Vuetable, { VuetableColumn } from "vuetable-next";

const rows = [
  { id: 1, name: "Alex Morgan", email: "alex@example.com", amount: 125 },
  { id: 2, name: "Sam Rivera", email: "sam@example.com", amount: 240 },
  { id: 3, name: "Jordan Lee", email: "jordan@example.com", amount: 80 },
  { id: 4, name: "Taylor Park", email: "taylor@example.com", amount: 310 },
  { id: 5, name: "Casey Brown", email: "casey@example.com", amount: 65 },
  { id: 6, name: "Robin Chen", email: "robin@example.com", amount: 190 }
];
const columns = ref([{ field: "name", label: "Customer" }, { field: "amount", label: "Amount" }]);
const amountVisible = ref(true);
const headerAttrsEnabled = ref(true);
const revision = ref(0);

function headerAttrs (column) {
  return headerAttrsEnabled.value ? {
    "data-testid": `${column.field}-header`,
    title: column.field === "name" ? `${column.label}: customer name` : `${column.label}: order total in USD`,
    "aria-label": column.label,
    scope: "col"
  } : null;
}

function updateCaption () {
  revision.value += 1;
  columns.value = columns.value.map(column => column.field === "name"
    ? { ...column, label: `Customer · revision ${revision.value}` }
    : column);
}
</script>

<template>
  <section>
    <h1>
      Declarative columns
    </h1>
    <Vuetable :api-mode="false" :data="rows">
      <VuetableColumn
        :key="column.field"
        v-for="column in columns"
        sortable
        :field="column.field"
        :label="column.label"
        :visible="column.field !== 'amount' || amountVisible"
        :header-attrs="headerAttrs(column)">
        <template #header="{ column: headerColumn, rows: displayedRows }">
          <span>
            {{ headerColumn.title }} ({{ displayedRows.length }})
          </span>
        </template>
      </VuetableColumn>
    </Vuetable>
    <button :aria-pressed="String(amountVisible)" type="button" @click="amountVisible = !amountVisible">
      Toggle amount
    </button><button type="button" @click="columns = columns.slice().reverse()">
      Reverse columns
    </button>
    <button type="button" @click="updateCaption">
      Update caption
    </button>
    <button :aria-pressed="String(headerAttrsEnabled)" type="button" @click="headerAttrsEnabled = !headerAttrsEnabled">
      Header attributes
    </button>
    <p>
      Hover over a header for a native tooltip. These attributes apply to headers, not body cells.
      The count beside each title uses only the displayed rows.
    </p>
  </section>
</template>
