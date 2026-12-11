<template>
  <main class="spans-example">
    <h1>
      Three ways to merge body cells
    </h1>
    <label>
      <input v-model="mergeCells" type="checkbox"/> Merge cells
    </label>
    <h2>
      1. Vertical: adjacent records in the same region
    </h2>
    <Vuetable :fields="fields" :data="rows" :api-mode="false" :cell-span="regionSpan" >
    </Vuetable>
    <h2>
      2. Horizontal: a campaign banner spans two columns
    </h2>
    <Vuetable :fields="bannerFields" :data="bannerRows" :api-mode="false" :cell-span="bannerSpan">
      <template #campaign="{ rowData }">
        <strong v-if="rowData.banner">
          {{ rowData.campaign }}
        </strong><span v-else>
          {{ rowData.campaign }}
        </span>
      </template>
    </Vuetable>
    <h2>
      3. Rectangle: a summary spans two rows and two columns
    </h2>
    <Vuetable :fields="fields" :data="blockRows" :api-mode="false" :cell-span="blockSpan" >
    </Vuetable>
    <p>
      The callback uses displayed coordinates. Vuetable omits covered cells; do not return zero spans or modify the data.
    </p>
  </main>
</template>

<script>
import Vuetable from "vuetable-next";

export default {
  components: { Vuetable },
  data () {
    return {
      mergeCells: true,
      fields: [
        { name: "region", title: "Region" },
        { name: "campaign", title: "Campaign" },
        { name: "clicks", title: "Clicks" },
        { name: "revenue", title: "Revenue ($)" }
      ],
      rows: [
        { id: 1, region: "Europe", campaign: "Spring search", clicks: 1240, revenue: 2580 },
        { id: 2, region: "Europe", campaign: "Newsletter", clicks: 760, revenue: 1920 },
        { id: 3, region: "Americas", campaign: "Partner referrals", clicks: 430, revenue: 1440 },
        { id: 4, region: "Americas", campaign: "Summer preview", clicks: 980, revenue: 2130 }
      ],
      bannerRows: [
        { id: 10, campaign: "April campaigns · regional launch", clicks: null, revenue: 4500, banner: true },
        { id: 11, campaign: "Spring search", clicks: 1240, revenue: 2580 },
        { id: 12, campaign: "Newsletter", clicks: 760, revenue: 1920 }
      ],
      blockRows: [
        { id: 20, region: "Europe · April campaign summary", campaign: "Spring search", clicks: 1240, revenue: 2580 },
        { id: 21, region: "Europe", campaign: "Newsletter", clicks: 760, revenue: 1920 },
        { id: 22, region: "Americas", campaign: "Partner referrals", clicks: 430, revenue: 1440 }
      ]
    };
  },
  computed: {
    bannerFields () {
      return this.fields.slice(1);
    }
  },
  methods: {
    regionSpan ({ row, rowIndex, field, rows }) {
      if (!this.mergeCells || field.name !== "region") return null;
      let end = rowIndex + 1;
      while (end < rows.length && rows[end].region === row.region) end++;
      return { rowspan: end - rowIndex };
    },
    bannerSpan ({ row, field }) {
      return this.mergeCells && row.banner && field.name === "campaign" ? { colspan: 2 } : null;
    },
    blockSpan ({ rowIndex, columnIndex }) {
      return this.mergeCells && rowIndex === 0 && columnIndex === 0 ? { rowspan: 2, colspan: 2 } : null;
    }
  }
};
</script>

<style>
.spans-example td[rowspan], .spans-example td[colspan] { background: #eff6ff; color: #1e3a8a; vertical-align: middle; font-weight: 600; }
</style>
