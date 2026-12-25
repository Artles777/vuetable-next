<script lang="ts">
import { defineComponent } from "vue-demi";
import type { PropType } from "vue-demi";
import { clearFilterScope, readFilterScope, resolveFilterScope, setFilterScopeValue } from "./vuetableFilterBindings";
import type { VuetableFilterContext, VuetableFilterSource } from "./vuetableFilterBindings";
import type { VuetableFilteringScope, VuetableFilterOption, VuetableFilterValue } from "./VuetablePublicTypes";

function currentScope (instance: VuetableFilterSource & { readonly vuetableFilterMixinContext?: unknown }) {
  return resolveFilterScope(instance, instance.vuetableFilterMixinContext as VuetableFilterContext | null | undefined);
}

export default defineComponent({
  inject: {
    vuetableFilterMixinContext: {
      from: "vuetable",
      default: null
    }
  },

  props: {
    fieldName: {
      type: String,
      required: true
    },
    filtering: {
      type: Object as PropType<VuetableFilteringScope | null>,
      default: null
    }
  },

  computed: {
    filterAvailable (): boolean {
      return readFilterScope(currentScope(this)).filterAvailable;
    },

    filterActive (): boolean {
      return readFilterScope(currentScope(this)).filterActive;
    },

    filterValue (): readonly VuetableFilterValue[] {
      return readFilterScope(currentScope(this)).filterValue;
    },

    filterOptions (): readonly VuetableFilterOption[] {
      return readFilterScope(currentScope(this)).filterOptions;
    },

    filterDisabled (): boolean {
      return readFilterScope(currentScope(this)).filterDisabled;
    },

    filterDisabledReason (): string | null {
      return readFilterScope(currentScope(this)).filterDisabledReason;
    }
  },

  methods: {
    setFilterValue (values: readonly VuetableFilterValue[]): boolean {
      return setFilterScopeValue(currentScope(this), values);
    },

    clearFilter (): boolean {
      return clearFilterScope(currentScope(this));
    }
  }
});
</script>
