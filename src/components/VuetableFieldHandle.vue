<template>
  <th v-if="isHeader"
      v-bind="$attrs"
      class="vuetable-th-component-handle"
      v-html="title">
  </th>
  <td v-else
      v-bind="$attrs"
      class="vuetable-td-component-handle"
      v-html="renderIconTag(['handle-icon', vuetable.css.handleIcon])">
  </td>
</template>

<script lang="ts">
import { defineComponent } from "vue-demi";
import { inject } from "vue-demi";
import type { VuetableContext } from "./VuetableContext";

export default defineComponent({

  name: "vuetable-field-handle",
  inheritAttrs: false,
  props: {
    isHeader: { type: Boolean, required: false, default: false },
    title: { type: String, required: false, default: "" }
  },
  setup () {

    const vuetable = inject<VuetableContext>("vuetable")!;

    function renderIconTag (classes: string[], options = "") {
      if (!vuetable.css.handleIcon && typeof vuetable.css.renderIcon !== "function") return "";
      return typeof(vuetable.css.renderIcon) === "undefined"
        ? `<i class="${classes.join(" ")}" ${options}></i>`
        : vuetable.css.renderIcon(classes, options);
    }

    return { vuetable, renderIconTag };
  }
});
</script>

<style scoped>

</style>
