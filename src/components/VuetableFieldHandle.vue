<script lang="ts">
import { defineComponent, h, inject, isVue2 } from "vue-demi";
import type { VuetableContext } from "./VuetableContext";
import { renderHandleIcon } from "./VuetableHandleIcon";
import { sanitizeHeaderAttrs } from "./headerAttrs";

export default defineComponent({

  name: "vuetable-field-handle",
  inheritAttrs: false,
  props: {
    rowField: { type: Object, required: false, default: null },
    isHeader: { type: Boolean, required: false, default: false },
    title: { type: String, required: false, default: "" }
  },
  setup (props, { attrs }) {

    const vuetable = inject<VuetableContext>("vuetable")!;

    return () => {
      const className = props.isHeader ? "vuetable-th-component-handle" : "vuetable-td-component-handle";
      const nativeAttrs = props.isHeader ? { ...attrs, title: sanitizeHeaderAttrs(props.rowField?.headerAttrs).title } : attrs;
      const data = isVue2
        ? { attrs: nativeAttrs, class: className, ...(props.isHeader ? { domProps: { innerHTML: props.title } } : {}) }
        : { ...nativeAttrs, class: [className, attrs.class], ...(props.isHeader ? { innerHTML: props.title } : {}) };
      return h(props.isHeader ? "th" : "td", data, props.isHeader ? undefined : [renderHandleIcon(vuetable.css)]);
    };
  }
});
</script>

<style scoped>

</style>
