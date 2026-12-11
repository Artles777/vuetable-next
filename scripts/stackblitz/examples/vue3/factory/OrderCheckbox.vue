<script setup>
import { useVuetableFieldCheckbox } from "vuetable-next";

const props = defineProps({
  rowData: Object,
  rowIndex: Number,
  rowField: Object,
  isHeader: Boolean,
  title: String,
  vuetable: Object
});
const {
  checkbox, isIndeterminate, isSelected, isAllItemsInCurrentPageSelected,
  toggleCheckbox, toggleAllCheckbox
} = useVuetableFieldCheckbox(props);

function changeSelection (event) {
  if (props.isHeader) toggleAllCheckbox(event);
  else toggleCheckbox(props.rowData, event);
}
</script>

<template>
  <component :is="isHeader ? 'th' : 'td'">
    <input ref="checkbox" :aria-label="isHeader ? 'Select all orders on this page' : 'Select order ' + rowData.id"
           :checked="isHeader ? !isIndeterminate && isAllItemsInCurrentPageSelected() : isSelected(rowData)"
           type="checkbox"
           @click.stop @change="changeSelection"/>
  </component>
</template>
