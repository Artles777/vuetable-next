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
                     :title="renderTitle(field, false, false)"
                     :data-vuetable-column="headerTable.getCellProps(field, 'header')['data-vuetable-column']"
                     :class="headerClass('vuetable-th-component', field)"
                     :style="[{ width: field.width }, headerTable.getCellProps(field, 'header').style]"
                     @vuetable:header-event="headerTable.onHeaderEvent"
                     @click="onColumnHeaderClicked(field, $event)">
          </component>
        </template>
        <template v-else-if="headerTable.isFieldSlot(field.name)">
          <th :key="headerTable.getColumnKey(field)"
              v-bind="getHeaderAttrs(field)"
              :data-vuetable-column="headerTable.getCellProps(field, 'header')['data-vuetable-column']"
              :class="headerClass('vuetable-th-slot', field)"
              :style="[{ width: field.width }, headerTable.getCellProps(field, 'header').style]"
              @click="onColumnHeaderClicked(field, $event)">
            <span v-html="renderTitle(field)">
            </span>
            <slot-outlet :content="getSortIconSlot(field)" :scope="sortIconScope(field)">
            </slot-outlet>
            <button v-if="headerTable.isSortable(field)" :aria-label="sortLabel(field)" type="button" class="vuetable-sort-button" @click.stop="onSortButtonClicked(field, $event)">
              <span aria-hidden="true">
              </span>
            </button>
          </th>
        </template>
        <template v-else-if="getHeaderSlot(field)">
          <th :key="headerTable.getColumnKey(field)"
              v-bind="getHeaderAttrs(field)"
              :id="'_' + field.name"
              :data-vuetable-column="headerTable.getCellProps(field, 'header')['data-vuetable-column']"
              :class="headerClass('vuetable-th', field)"
              :style="[{ width: field.width }, headerTable.getCellProps(field, 'header').style]"
              @click="onColumnHeaderClicked(field, $event)">
            <slot-outlet :content="getHeaderSlot(field)" :scope="{ column: field, index: fieldIndex, rows: headerTable.tableData || [] }">
            </slot-outlet>
            <span v-html="renderTitle(field, true)">
            </span>
            <slot-outlet :content="getSortIconSlot(field)" :scope="sortIconScope(field)">
            </slot-outlet>
            <button v-if="headerTable.isSortable(field)" :aria-label="sortLabel(field)" type="button" class="vuetable-sort-button" @click.stop="onSortButtonClicked(field, $event)">
              <span aria-hidden="true">
              </span>
            </button>
          </th>
        </template>
        <template v-else>
          <th v-if="getSortIconSlot(field)"
              :key="headerTable.getColumnKey(field)"
              v-bind="getHeaderAttrs(field)"
              :id="'_' + field.name"
              :data-vuetable-column="headerTable.getCellProps(field, 'header')['data-vuetable-column']"
              :class="headerClass('vuetable-th', field)"
              :style="[{ width: field.width }, headerTable.getCellProps(field, 'header').style]"
              @click="onColumnHeaderClicked(field, $event)">
            <span v-html="renderTitle(field)">
            </span>
            <slot-outlet :content="getSortIconSlot(field)" :scope="sortIconScope(field)">
            </slot-outlet>
            <button v-if="headerTable.isSortable(field)" :aria-label="sortLabel(field)" type="button" class="vuetable-sort-button" @click.stop="onSortButtonClicked(field, $event)">
              <span aria-hidden="true">
              </span>
            </button>
          </th>
          <th v-else-if="headerTable.isSortable(field)"
              :key="headerTable.getColumnKey(field)"
              v-bind="getHeaderAttrs(field)"
              :id="'_' + field.name"
              :data-vuetable-column="headerTable.getCellProps(field, 'header')['data-vuetable-column']"
              :class="headerClass('vuetable-th', field)"
              :style="[{ width: field.width }, headerTable.getCellProps(field, 'header').style]"
              @click="onColumnHeaderClicked(field, $event)">
            <span v-html="renderTitle(field)">
            </span>
            <button :aria-label="sortLabel(field)" type="button" class="vuetable-sort-button" @click.stop="onSortButtonClicked(field, $event)">
              <span aria-hidden="true">
              </span>
            </button>
          </th>
          <th v-else
              :key="headerTable.getColumnKey(field)"
              v-bind="getHeaderAttrs(field)"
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
import type { VuetableCellClass, VuetableHeaderAttrs } from "./VuetablePublicTypes";

export interface Field {
  headerAttrs?: VuetableHeaderAttrs | null
  fixed?: VuetableFixedSide
  fixedOrder?: number
  $_columnKey?: string
  name: string | DefineComponent
  sortField: string | null
  title: string | ((str?: any) => string)
  titleClass: string
  dataClass: VuetableCellClass
  formatter: (<T>(...args: any[]) => T) | null
  visible: boolean
  width: string | null
  $_index: number
  [key: string]: unknown
}

export default defineComponent({

  name: "vuetable-row-header",
  components: {
    "slot-outlet": SlotOutlet,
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

    function getSortIconSlot (field: Field) {
      void headerTable.columnRevision;
      if (!headerTable.showSortIcons || !headerTable.isSortable(field)) return undefined;
      return headerTable.getSlot(`sort-icon-${String(field.name)}`) || headerTable.getSlot("sort-icon") || headerTable.getSlot("sortIcon");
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

    function renderTitle (field: Field, headerSlot = false, allowSortSlot = true) {
      const title = headerSlot ? "" : getTitle(field);

      if (allowSortSlot && getSortIconSlot(field)) return title;

      if ((headerSlot || title.length > 0) && isInCurrentSortGroup(field) || hasSortableIcon(field)) {
        const style = `opacity:${sortIconOpacity(field)};position:relative;float:right`;
        const iconTag = headerTable.showSortIcons && (sortIcon(field) || headerTable.css.renderIcon)
          ? renderIconTag(["sort-icon", sortIcon(field)].filter(Boolean), `style="${style}"`) : "";
        return title + " " + iconTag;
      }

      return title;
    }

    function sortIconScope (field: Field) {
      const index = currentSortOrderPosition(field);
      return {
        field,
        index,
        sortIndex: index,
        sortField: field.sortField,
        direction: index === false ? null : headerTable.sortOrder![index].direction,
        sorted: index !== false
      };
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
      if (event.defaultPrevented) return;
      const target = event.target as Element | null;
      const interactive = target?.closest?.('a, button, input, select, textarea, label, summary, [contenteditable]:not([contenteditable="false"]), [role="button"], [role="link"], [tabindex]');
      if (interactive && interactive !== event.currentTarget && (event.currentTarget as Element | null)?.contains(interactive)) return;
      onSortButtonClicked(field, event);
    }

    function onSortButtonClicked (field: Field, event: Event): void {
      if (event.defaultPrevented) return;
      headerTable.orderBy(field, event as Event & { [key: string]: string });
    }

    function getHeaderAttrs (field: Field) {
      const attrs = sanitizeHeaderAttrs(field.headerAttrs);
      delete attrs["aria-sort"];
      if (currentSortOrderPosition(field) === 0) attrs["aria-sort"] = headerTable.sortOrder[0].direction === "asc" ? "ascending" : "descending";
      return { scope: "col", ...attrs };
    }

    function sortLabel (field: Field) {
      const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
      const title = getTitle(field)
        .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
        .replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, "")
        .replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (entity, code: string) => {
          if (!code.startsWith("#")) return entities[code.toLowerCase()];
          const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
          return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff) ? String.fromCodePoint(point) : entity;
        }).trim();
      return headerTable.ariaLabels.sortColumn(title || String(field.name));
    }

    return { headerTable, sanitizeHeaderAttrs, getHeaderAttrs, sortLabel, onSortButtonClicked, getHeaderSlot, getSortIconSlot, sortIconScope, stripPrefix, headerClass, toSnakeCase, sortClass, sortIcon, isInCurrentSortGroup, hasSortableIcon, currentSortOrderPosition, fieldIsInSortOrderPosition, renderTitle, getTitle, sortIconOpacity, renderIconTag, onColumnHeaderClicked, VuetableColGutter };
  }
});
</script>

<style scoped>

</style>
