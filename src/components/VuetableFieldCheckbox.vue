<template>
  <th
    v-if="isHeader"
    v-bind="$attrs"
    :title="headerTitle"
    scope="col"
    class="vuetable-th-component-checkbox">
    <input
      ref="checkbox"
      :aria-label="ariaLabels.selectAllRows"
      :indeterminate.prop="isIndeterminate"
      :checked="isAllItemsInCurrentPageSelected()"
      type="checkbox"
      @change="toggleAllCheckbox($event)"/>
  </th>
  <td
    v-else
    v-bind="$attrs"
    class="vuetable-td-component-checkbox">
    <input
      ref="checkbox"
      :aria-label="rowLabel"
      :checked="isSelected(rowData)"
      type="checkbox"
      @change="toggleCheckbox(rowData, $event)"/>
  </td>
</template>

<script lang="ts">
import { defineComponent } from "vue-demi";
import { computed, inject, ref } from "vue-demi";
import type { VuetableContext } from "./VuetableContext";
import { sanitizeHeaderAttrs } from "./headerAttrs";
import { resolveVuetableAriaLabels } from "./resolveVuetableAriaLabels";

type CustomEvent = Event & { target: { checked: boolean } };

export default defineComponent({

  name: "vuetable-field-checkbox",
  inheritAttrs: false,
  props: {
    rowData: { type: Object, required: false },
    rowIndex: { type: Number, required: false },
    rowField: { type: Object, required: false, default: null },
    isHeader: { type: Boolean, required: false, default: false },
    title: { type: String, required: false }
  },
  setup (props) {

    const vuetable = inject<VuetableContext>("vuetable")!;
    const ariaLabels = computed(() => resolveVuetableAriaLabels(vuetable.ariaLabels));
    const rowLabel = computed(() => ariaLabels.value.selectRow((vuetable.tablePagination?.from ?? 1) + (props.rowIndex || 0)));

    const checkbox = ref<HTMLInputElement | null>(null);
    const headerTitle = computed(() => sanitizeHeaderAttrs(props.rowField?.headerAttrs).title);
    const selectedCount = computed(() => (vuetable.tableData || [])
      .filter((item: { [key: string]: any }) => vuetable.isSelectedRow(item[vuetable.trackBy])).length);
    const isIndeterminate = computed(() => selectedCount.value > 0 && selectedCount.value < (vuetable.tableData?.length || 0));

    function toggleCheckbox (dataItem: { [key: string]: unknown } | undefined, event: Event) {
      if (!dataItem) return;
      vuetable.onCheckboxToggled((event as CustomEvent).target.checked, props.rowField?.name, dataItem);
    }

    function toggleAllCheckbox (event: Event) {
      vuetable.onCheckboxToggledAll((event as CustomEvent).target.checked);
    }

    function isSelected (rowData: { [key: string]: any } | undefined): boolean {
      return !!rowData && vuetable.isSelectedRow(rowData[vuetable.trackBy]);
    }

    function isAllItemsInCurrentPageSelected () {
      return selectedCount.value > 0;
    }

    return { vuetable, ariaLabels, rowLabel, checkbox, headerTitle, isIndeterminate, toggleCheckbox, toggleAllCheckbox, isSelected, isAllItemsInCurrentPageSelected };
  }
});
</script>

<style scoped>

</style>
