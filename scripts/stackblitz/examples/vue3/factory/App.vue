<script setup>
import { computed, markRaw, ref } from "vue";
import { createVuetable } from "vuetable-next";
import OrderCheckbox from "./OrderCheckbox.vue";
import OrderActions from "./OrderActions.vue";
import OrderDetail from "./OrderDetail.vue";

const OrdersTable = createVuetable({ eventPrefix: "orders:", events: ["row-action"] });
const table = ref(null);
const pagination = ref(null);
const perPage = ref(3);
const lastAction = ref("Choose an order action.");
const selectedCount = computed(() => table.value ? table.value.selectedTo.length : 0);
const fields = [
  { name: markRaw(OrderCheckbox), title: "Select", width: "70px" },
  { name: "customer", title: "Customer", sortField: "customer" },
  { name: "amount", title: "Amount", sortField: "amount", formatter: value => `$${value.toFixed(2)}` },
  { name: "status", title: "Status" },
  { name: markRaw(OrderActions), title: "Actions", width: "220px" }
];
const rows = [
  { id: 101, customer: "Acorn Studio", email: "orders@acorn.example.com", amount: 125, status: "Paid", description: "Spring launch artwork" },
  { id: 102, customer: "Harbor Books", email: "orders@harbor.example.com", amount: 210, status: "Pending", description: "Newsletter campaign" },
  { id: 103, customer: "Meadow Foods", email: "orders@meadow.example.com", amount: 85, status: "Paid", description: "Store opening promotion" },
  { id: 104, customer: "Northline Travel", email: "orders@northline.example.com", amount: 340, status: "Paid", description: "Summer destinations campaign" },
  { id: 105, customer: "Oak Workshop", email: "orders@oak.example.com", amount: 160, status: "Pending", description: "Product photography" },
  { id: 106, customer: "River Coffee", email: "orders@river.example.com", amount: 95, status: "Paid", description: "Local search campaign" }
];

function dataManager (sortOrder, paginationData) {
  const sortedRows = [...rows];
  if (sortOrder.length) {
    const { sortField, direction } = sortOrder[0];
    sortedRows.sort((left, right) => {
      const compared = typeof left[sortField] === "number"
        ? left[sortField] - right[sortField]
        : left[sortField].localeCompare(right[sortField]);
      return compared * (direction === "asc" ? 1 : -1);
    });
  }
  const page = {
    ...paginationData,
    total: rows.length,
    last_page: Math.ceil(rows.length / paginationData.per_page),
    to: Math.min(paginationData.current_page * paginationData.per_page, rows.length)
  };
  return { data: sortedRows.slice(page.from - 1, page.to), links: { pagination: page } };
}

function onOrderAction (row) {
  lastAction.value = `Prepared order #${row.id} for ${row.customer}. No request was sent.`;
}
</script>

<template>
  <main class="factory-example">
    <h1>
      A Vue 3 table factory with custom fields
    </h1>
    <p>
      <code>
        createVuetable
      </code> declares the <code>
        orders:
      </code> prefix and the additional <code>
        row-action
      </code> event once. Use the resulting table like a normal component.
    </p>
    <label>Orders per page
      <select v-model.number="perPage">
        <option :value="3">
          3
        </option><option :value="4">
          4
        </option>
      </select>
    </label>
    <OrdersTable ref="table" sort-reset :fields="fields" :api-mode="false"
                 :data-manager="dataManager" :per-page="perPage" :detail-row-component="OrderDetail" track-by="id"
                 @orders:pagination-data="pagination = $event" @orders:row-action="onOrderAction">
      <template #status="{ rowData }">
        <span :class="['status', { paid: rowData.status === 'Paid' }]">
          {{ rowData.status }}
        </span>
      </template>
    </OrdersTable>
    <div class="controls">
      <button :disabled="!pagination || pagination.current_page <= 1" type="button" @click="table.changePage('prev')">
        Previous
      </button>
      <span v-if="pagination">
        {{ pagination.from }}–{{ pagination.to }} of {{ pagination.total }} · page {{ pagination.current_page }} / {{ pagination.last_page }}
      </span>
      <button :disabled="!pagination || pagination.current_page >= pagination.last_page" type="button" @click="table.changePage('next')">
        Next
      </button>
    </div>
    <p>
      {{ selectedCount }} selected across pages. <button :disabled="!selectedCount" type="button" @click="table.clearSelectedValues()">
        Clear selection
      </button>
    </p>
    <p role="status">
      {{ lastAction }}
    </p>
    <p>
      Open the three small child components to see a checkbox composable, a custom action field and detail content. The data manager sorts and paginates locally; no server or private data is involved.
    </p>
  </main>
</template>

<style>
.factory-example .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; }
.factory-example .status { padding: .2rem .5rem; border-radius: .3rem; background: #fef3c7; color: #92400e; }
.factory-example .status.paid { background: #dcfce7; color: #166534; }
.factory-example .order-detail { padding: 1rem; background: #f1f5f9; color: #0f172a; }
.factory-example .order-actions { white-space: nowrap; }
</style>
