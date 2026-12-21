<script setup>
import { nextTick, ref } from "vue";
import Vuetable, { VuetableFieldCheckbox } from "vuetable-next";

const rows = [
  { id: 1, name: "Alex Morgan", email: "alex@example.com", amount: 125 },
  { id: 2, name: "Sam Rivera", email: "sam@example.com", amount: 240 },
  { id: 3, name: "Jordan Lee", email: "jordan@example.com", amount: 80 },
  { id: 4, name: "Taylor Park", email: "taylor@example.com", amount: 310 },
  { id: 5, name: "Casey Brown", email: "casey@example.com", amount: 65 },
  { id: 6, name: "Robin Chen", email: "robin@example.com", amount: 190 }
];
const fields = [{ name: VuetableFieldCheckbox }, { name: "name", title: "Name" }, { name: "email", title: "Email" }];
const table = ref(null);
const ariaLabels = { selectAllRows: "Select all customers", selectRow: number => `Select customer ${number}` };
const selectedCount = ref(0);
async function updateSelection () {
  await nextTick();
  selectedCount.value = table.value.selectedTo.length;
}
function clearSelection () {
  table.value.clearSelectedValues();
  updateSelection();
}
</script>

<template>
  <section>
    <h1>
      Row selection
    </h1>
    <Vuetable ref="table" :aria-labels="ariaLabels" :api-mode="false" :data="rows" :fields="fields" track-by="id" @vuetable:checkbox-toggled="updateSelection" @vuetable:checkbox-toggled-all="updateSelection" >
    </Vuetable>
    <div class="actions">
      <button type="button" @click="clearSelection">
        Clear selection
      </button><span role="status">
        Selected: {{ selectedCount }}
      </span>
    </div>
  </section>
</template>
