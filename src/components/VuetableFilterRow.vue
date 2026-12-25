<template>
  <tr v-if="hasFilters()" class="vuetable-filter-row" @click.stop @keydown.stop @mousedown.stop @pointerdown.stop @dragstart.prevent>
    <td :key="vuetable.getColumnKey(cell.field)" v-for="cell in cells"
        v-bind="vuetable.getCellProps(cell.field, 'header')"
        :class="['vuetable-filter-cell', vuetable.css.filterCellClass, vuetable.getCellProps(cell.field, 'header').class, vuetable.groupClass(cell.field)]"
        :style="[{ width: vuetable.getHeaderWidth(cell.field) || cell.field.width }, vuetable.getCellProps(cell.field, 'header').style]">
      <slot-outlet v-if="cell.scope" :content="getFilterSlot(cell.field.name)" :scope="cell.scope">
      </slot-outlet>
    </td>
    <vuetable-col-gutter v-if="vuetable.scrollVisible">
    </vuetable-col-gutter>
  </tr>
</template>

<script lang="ts">
import { computed, defineComponent, inject } from "vue-demi";
import type { VuetableContext } from "./VuetableContext";
import type { VuetableFilterScope } from "./VuetablePublicTypes";
import { SlotOutlet } from "./VuetableRenderBoundary";
import VuetableColGutter from "./VuetableColGutter.vue";

export default defineComponent({
  name: "VuetableFilterRow",
  components: { "slot-outlet": SlotOutlet, VuetableColGutter },
  setup () {
    const vuetable = inject<VuetableContext>("vuetable")!;
    const cells = computed(() => vuetable.tableLayout.visibleFields.map(field => ({
      field,
      scope: vuetable.filtering.getFilter(field.name) as (VuetableFilterScope & Record<string, unknown>) | undefined
    })));

    function hasFilters () {
      return cells.value.some(cell => cell.scope && getFilterSlot(cell.field.name));
    }

    function getFilterSlot (name: string) {
      void vuetable.filterSlotRevision;
      return vuetable.getSlot(`filter-${name}`) || vuetable.getColumnFilterSlot(name) || vuetable.getSlot("filter");
    }

    return { vuetable, cells, hasFilters, getFilterSlot };
  }
});
</script>
