<template>
  <section id="columns-source-vue3">
    <h2>
      Declarative columns · Vue 3
    </h2>
    <Vuetable :data="rows" :api-mode="false" group-by="group">
      <template #afterHeader="{ columnCount }">
        <tr>
          <th :colspan="columnCount">
            Current page · {{ rows.length }} customers
          </th>
        </tr>
      </template>
      <template #afterFooter="{ columnCount }">
        <tr>
          <td :colspan="columnCount">
            Total: ${{ rows.reduce((total, row) => total + row.amount, 0).toFixed(2) }}
          </td>
        </tr>
      </template>
      <VuetableColumn sortable field="name" label="Customer" group="Identity" width="220px" fixed="left">
        <template #header="{ column, index }">
          <span>
            {{ index + 1 }}. {{ column.title }}
          </span>
        </template>
        <template #default="{ row, index }">
          <strong>
            {{ row.name }} (#{{ index + 1 }})
          </strong>
        </template>
      </VuetableColumn>
      <VuetableColumn field="campaign" label="Campaign" group="Activity" width="440px">
      </VuetableColumn>
      <VuetableColumn sortable field="amount" label="Amount" group="Finance" width="180px" fixed="right">
        <template #default="{ row }">
          <span>
            ${{ row.amount.toFixed(2) }}
          </span>
        </template>
      </VuetableColumn>
    </Vuetable>
  </section>
</template>

<script setup lang="ts">
import { ref } from "vue";
import Vuetable, { VuetableColumn } from "vuetable-next";
import "vuetable-next/style.css";

const rows = ref([{ id: 1, name: "Alex Morgan", campaign: "Partner campaign", amount: 125 }, { id: 2, name: "Sam Rivera", campaign: "Newsletter campaign", amount: 240 }]);
</script>
