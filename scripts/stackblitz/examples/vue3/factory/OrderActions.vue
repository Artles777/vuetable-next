<script setup>
import { useVuetableField } from "vuetable-next";

const props = defineProps({
  rowData: Object,
  rowIndex: Number,
  rowField: Object,
  isHeader: Boolean,
  title: String,
  vuetable: Object
});
const { vuetable: tableContext } = useVuetableField(props);

function toggleDetails () {
  tableContext.value.toggleDetailRow(props.rowData.id);
}

function prepareOrder () {
  tableContext.value.fireEvent("row-action", props.rowData);
}
</script>

<template>
  <component :is="isHeader ? 'th' : 'td'" class="order-actions">
    <span v-if="isHeader">
      {{ title }}
    </span>
    <template v-else>
      <button :aria-label="'Toggle details for order ' + rowData.id" type="button" @click.stop="toggleDetails">
        Details
      </button>
      <button :aria-label="'Prepare order ' + rowData.id" type="button" @click.stop="prepareOrder">
        Prepare
      </button>
    </template>
  </component>
</template>
