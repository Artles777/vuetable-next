<template>
  <tr>
    <template v-for="(field, fieldIndex) in headerTable.tableFields">
      <template v-if="field.visible">
        <template v-if="headerTable.isFieldComponent(field.name)">
          <component :is="field.name"
                     :key="fieldIndex"
                     is-header
                     :vuetable="headerTable"
                     :row-field="field"
                     :title="renderTitle(field)"
                     :class="headerClass('vuetable-th-component', field)"
                     :style="{width: field.width}"
                     @vuetable:header-event="headerTable.onHeaderEvent"
                     @click="onColumnHeaderClicked(field, $event)">
          </component>
        </template>
        <template v-else-if="headerTable.isFieldSlot(field.name)">
          <th :key="fieldIndex"
              :class="headerClass('vuetable-th-slot', field)"
              :style="{ width: field.width }"
              v-html="renderTitle(field)"
              @click="onColumnHeaderClicked(field, $event)">
          </th>
        </template>
        <template v-else>
          <th :key="fieldIndex"
              :id="'_' + field.name"
              :class="headerClass('vuetable-th', field)"
              :style="{ width: field.width }"
              v-html="renderTitle(field)"
              @click="onColumnHeaderClicked(field, $event)">
          </th>
        </template>
      </template>
    </template>
    <VuetableColGutter v-if="headerTable.scrollVisible">
    </VuetableColGutter>
  </tr>
</template>

<script lang="ts">
import { defineComponent } from "vue-demi";
import VuetableFieldCheckbox from "./VuetableFieldCheckbox.vue";
import VuetableFieldHandle from "./VuetableFieldHandle.vue";
import VuetableFieldSequence from "./VuetableFieldSequence.vue";
import VuetableColGutter from "./VuetableColGutter.vue";
import type { DefineComponent } from "vue-demi";
import { inject } from "vue-demi";
import type { VuetableContext } from "./VuetableContext";

export interface Field {
  name: string | DefineComponent
  sortField: string | null
  title: string | ((str?: any) => string)
  titleClass: string
  dataClass: string
  formatter: (<T>(...args: any[]) => T) | null
  visible: boolean
  width: string | null
  $_index: number
  [key: string]: unknown
}

export default defineComponent({

  name: "vuetable-row-header",
  components: {
    "vuetable-field-checkbox": VuetableFieldCheckbox,
    "vuetable-field-handle": VuetableFieldHandle,
    "vuetable-field-sequence": VuetableFieldSequence,
    VuetableColGutter
  },
  props: {
    vuetable: { type: Object, default: null }
  },
  setup () {

    const headerTable = inject<VuetableContext>("vuetable")!;

    function stripPrefix (name: string) {
      return name.replace(headerTable.fieldPrefix, "");
    }

    function headerClass (base: string, field: Field) {
      return [
        `${ base }-${ toSnakeCase(field.name) }`,
        field.titleClass || "",
        sortClass(field),
        { "sortable": headerTable.isSortable(field) }
      ];
    }

    function toSnakeCase (str: Field["name"]) {
      return typeof(str) === "string" && str.replace(/([A-Z])/g, (chr) => "_"+chr.toLowerCase())
        .replace(" ", "_")
        .replace(".", "_");
    }

    function sortClass (field: Field) {
      const index = currentSortOrderPosition(field);
      return index !== false ? (headerTable.sortOrder![index].direction == "asc") ? headerTable.css!.ascendingClass : headerTable.css!.descendingClass : "";
    }

    function sortIcon (field: Field) {
      const index = currentSortOrderPosition(field);

      return index === false ? headerTable.css!.sortableIcon : (headerTable.sortOrder![index].direction == "asc") ? headerTable.css!.ascendingIcon : headerTable.css!.descendingIcon;
    }

    function isInCurrentSortGroup (field: Field) {
      return currentSortOrderPosition(field) !== false;
    }

    function hasSortableIcon (field: Field) {
      return headerTable.isSortable(field) && headerTable.css!.sortableIcon != "";
    }

    function currentSortOrderPosition (field: Field): number | false {
      if ( !headerTable.isSortable(field)) {
        return false;
      }

      for (let i = 0; i < headerTable.sortOrder!.length; i++) {
        if (fieldIsInSortOrderPosition(field, i)) {
          return i;
        }
      }

      return false;
    }

    function fieldIsInSortOrderPosition (field: Field, index: number) {
      return headerTable.sortOrder![index].field === field.name && headerTable.sortOrder![index].sortField === field.sortField;
    }

    function renderTitle (field: Field) {
      const title = getTitle(field);

      if (title.length > 0 && isInCurrentSortGroup(field) || hasSortableIcon(field)) {
        const style = `opacity:${sortIconOpacity(field)};position:relative;float:right`;
        const iconTag = headerTable.showSortIcons ? renderIconTag(["sort-icon", sortIcon(field)], `style="${style}"`) : "";
        return title + " " + iconTag;
      }

      return title;
    }

    function getTitle (field: Field) {
      if (typeof field.title === "function") return field.title();

      return typeof field.title === "undefined"
        ? field.name.toString().replace(".", " ")
        : field.title;
    }

    function sortIconOpacity (field: Field) {
      /*
      * fields with stronger precedence have darker color
      *
      * if there are few fields, we go down by 0.3
      * ex. 2 fields are selected: 1.0, 0.7
      *
      * if there are more we go down evenly on the given spectrum
      * ex. 6 fields are selected: 1.0, 0.86, 0.72, 0.58, 0.44, 0.3
      */
      const max = 1.0;
      const min = 0.3;
      let step = 0.3;

      const count = headerTable.sortOrder!.length;
      const current = currentSortOrderPosition(field);

      if (max - count * step < min) {
        step = (max - min) / (count-1);
      }

      return max - (current === false ? 0 : current) * step;
    }

    function renderIconTag (classes: string[], options = "") {
      return typeof headerTable.css!.renderIcon === "undefined"
        ? `<i class="${classes.join(" ")}" ${options}></i>`
        : headerTable.css!.renderIcon(classes, options);
    }

    function onColumnHeaderClicked (field: Field, event: Event): void {
      headerTable.orderBy(field, event as Event & { [key: string]: string });
    }

    return { headerTable, stripPrefix, headerClass, toSnakeCase, sortClass, sortIcon, isInCurrentSortGroup, hasSortableIcon, currentSortOrderPosition, fieldIsInSortOrderPosition, renderTitle, getTitle, sortIconOpacity, renderIconTag, onColumnHeaderClicked, VuetableColGutter };
  }
});
</script>

<style scoped>

</style>
