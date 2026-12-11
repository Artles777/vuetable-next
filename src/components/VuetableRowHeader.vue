<template>
  <tr>
    <template :key="headerTable.getColumnKey(field)" v-for="(field, fieldIndex) in headerTable.tableFields">
      <template v-if="field.visible">
        <template v-if="headerTable.isFieldComponent(field.name)">
          <component :is="field.name"
                     v-bind="sanitizeHeaderAttrs(field.headerAttrs, false)"
                     :key="headerTable.getColumnKey(field)"
                     is-header
                     :vuetable="headerTable"
                     :row-field="field"
                     :title="renderTitle(field)"
                     :data-vuetable-column="headerTable.getCellProps(field, 'header')['data-vuetable-column']"
                     :class="headerClass('vuetable-th-component', field)"
                     :style="[{ width: field.width }, headerTable.getCellProps(field, 'header').style]"
                     @vuetable:header-event="headerTable.onHeaderEvent"
                     @click="onColumnHeaderClicked(field, $event)">
          </component>
        </template>
        <template v-else-if="headerTable.isFieldSlot(field.name)">
          <th :key="headerTable.getColumnKey(field)"
              v-bind="sanitizeHeaderAttrs(field.headerAttrs)"
              :data-vuetable-column="headerTable.getCellProps(field, 'header')['data-vuetable-column']"
              :class="headerClass('vuetable-th-slot', field)"
              :style="[{ width: field.width }, headerTable.getCellProps(field, 'header').style]"
              v-html="renderTitle(field)"
              @click="onColumnHeaderClicked(field, $event)">
          </th>
        </template>
        <template v-else-if="getHeaderSlot(field)">
          <th :key="headerTable.getColumnKey(field)"
              v-bind="sanitizeHeaderAttrs(field.headerAttrs)"
              :id="'_' + field.name"
              :data-vuetable-column="headerTable.getCellProps(field, 'header')['data-vuetable-column']"
              :class="headerClass('vuetable-th', field)"
              :style="[{ width: field.width }, headerTable.getCellProps(field, 'header').style]"
              @click="onColumnHeaderClicked(field, $event)">
            <slot-outlet :content="getHeaderSlot(field)" :scope="{ column: field, index: fieldIndex, rows: headerTable.tableData || [] }">
            </slot-outlet>
            <span v-html="renderTitle(field, true)">
            </span>
          </th>
        </template>
        <template v-else>
          <th :key="headerTable.getColumnKey(field)"
              v-bind="sanitizeHeaderAttrs(field.headerAttrs)"
              :id="'_' + field.name"
              :data-vuetable-column="headerTable.getCellProps(field, 'header')['data-vuetable-column']"
              :class="headerClass('vuetable-th', field)"
              :style="[{ width: field.width }, headerTable.getCellProps(field, 'header').style]"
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
import type { VuetableFixedSide } from "./useVuetableFixedColumns";
import { SlotOutlet } from "./VuetableRenderBoundary";
import { sanitizeHeaderAttrs } from "./headerAttrs";
import type { VuetableHeaderAttrs } from "./VuetablePublicTypes";

export interface Field {
  headerAttrs?: VuetableHeaderAttrs | null
  fixed?: VuetableFixedSide
  fixedOrder?: number
  $_columnKey?: string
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
    SlotOutlet,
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

    function getHeaderSlot (field: Field) {
      void headerTable.columnRevision;
      return headerTable.getColumnSlot(field.name as string, true);
    }

    function stripPrefix (name: string) {
      return name.replace(headerTable.fieldPrefix, "");
    }

    function headerClass (base: string, field: Field) {
      return [
        `${ base }-${ toSnakeCase(field.name) }`,
        field.titleClass || "",
        headerTable.groupClass(field),
        headerTable.getCellProps(field, "header").class,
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
      return headerTable.isSortable(field) && (!!headerTable.css!.sortableIcon || typeof headerTable.css.renderIcon === "function");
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

    function renderTitle (field: Field, headerSlot = false) {
      const title = headerSlot ? "" : getTitle(field);

      if ((headerSlot || title.length > 0) && isInCurrentSortGroup(field) || hasSortableIcon(field)) {
        const style = `opacity:${sortIconOpacity(field)};position:relative;float:right`;
        const iconTag = headerTable.showSortIcons && (sortIcon(field) || headerTable.css.renderIcon)
          ? renderIconTag(["sort-icon", sortIcon(field)].filter(Boolean), `style="${style}"`) : "";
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

    return { headerTable, sanitizeHeaderAttrs, getHeaderSlot, stripPrefix, headerClass, toSnakeCase, sortClass, sortIcon, isInCurrentSortGroup, hasSortableIcon, currentSortOrderPosition, fieldIsInSortOrderPosition, renderTitle, getTitle, sortIconOpacity, renderIconTag, onColumnHeaderClicked, VuetableColGutter };
  }
});
</script>

<style scoped>

</style>
