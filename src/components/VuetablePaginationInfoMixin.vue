<script lang="ts">
import { defineComponent } from "vue-demi";
import { resolveVuetableCss } from "./resolveVuetableCss";
import { resolveVuetableUnstyled } from "./useVuetableConfig";

interface TablePagination {
  from: number;
  to: number;
  total: number;
}

interface Data {
  tablePagination: TablePagination | null
  customCss: Record<string, any>
}

export default defineComponent({
  props: {
    unstyled: { type: Boolean, default: undefined },
    css: {
      type: Object,
      default: () => ({})
    },
    infoTemplate: {
      type: String,
      default: "Displaying {from} to {to} of {total} items"
    },
    noDataTemplate: {
      type: String,
      default: "No relevant data"
    },
  },
  data () {
    return <Data>{
      tablePagination: null,
      customCss: {}
    };
  },
  computed: {
    resolvedUnstyled () {
      return resolveVuetableUnstyled(this.unstyled, this, (this as any).$?.appContext?.provides);
    },
    paginationInfo () {
      const total: unknown = this.tablePagination?.total;
      if (this.tablePagination == null || total === 0 || (typeof total === "string" && total.trim() !== "" && Number(total) === 0)) {
        return this.noDataTemplate;
      }

      return this.infoTemplate
        .replace("{from}", `${ this.tablePagination.from || 0 }`)
        .replace("{to}", `${ this.tablePagination.to || 0 }`)
        .replace("{total}", `${ this.tablePagination.total || 0}`);
    },
  },
  created () {
    this.mergeCss();
  },
  watch: {
    resolvedUnstyled () {
      this.mergeCss();
    }
  },
  methods: {
    mergeCss () {
      this.customCss = resolveVuetableCss("paginationInfo", this.css, this.resolvedUnstyled);
    },
    setPaginationData (tablePagination: TablePagination) {
      this.tablePagination = tablePagination;
    },
    resetData () {
      this.tablePagination = null;
    }
  },
});
</script>
