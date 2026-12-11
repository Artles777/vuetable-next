<template>
  <main class="groups-example">
    <h1>
      Grouped headers and totals
    </h1>
    <p>
      Groups follow adjacent visible columns. Split Traffic with Finance, then hide Finance to join Traffic again.
    </p>
    <div class="controls">
      <label>
        <input v-model="showLeads" type="checkbox"/> Show leads
      </label>
      <label>
        <input v-model="splitTraffic" type="checkbox"/> Split Traffic
      </label>
      <label>
        <input v-model="joinTraffic" type="checkbox"/> Hide Finance / join Traffic
      </label>
      <label>
        <input v-model="customHeader" type="checkbox"/> Custom group header
      </label>
      <label>
        <input v-model="showFooter" type="checkbox"/> Show totals
      </label>
    </div>
    <Vuetable :fields="fields" :data="rows" :api-mode="false" group-by="group" table-height="260px">
      <template #beforeHeader="{ columnCount, isFixedHeader, scrollVisible }">
        <tr>
          <th :colspan="columnCount">
            Campaign report · April
          </th>
          <VuetableColGutter v-if="isFixedHeader && scrollVisible" aria-hidden="true" >
          </VuetableColGutter>
        </tr>
      </template>
      <template v-if="customHeader" #tableHeaderGroups="{ groups, isFixedHeader, scrollVisible }">
        <tr>
          <th :key="group.key" v-for="group in groups" :colspan="group.colspan" scope="colgroup">
            {{ group.value || 'Overview' }} <small>
              ({{ group.colspan }} columns)
            </small>
          </th>
          <VuetableColGutter v-if="isFixedHeader && scrollVisible" aria-hidden="true" >
          </VuetableColGutter>
        </tr>
      </template>
      <template v-if="showFooter" #tableFooter="{ visibleFields }">
        <tr>
          <td :key="field.name" v-for="field in visibleFields">
            {{ field.name === 'campaign' ? 'Total' : totals[field.name].toLocaleString() }}
          </td>
        </tr>
      </template>
      <template v-if="showFooter" #afterFooter="{ columnCount }">
        <tr>
          <td :colspan="columnCount">
            Totals follow the visible field order; hiding a field does not change the data.
          </td>
        </tr>
      </template>
    </Vuetable>
  </main>
</template>

<script>
import Vuetable, { VuetableColGutter } from "vuetable-next";

export default {
  components: { Vuetable, VuetableColGutter },
  data () {
    return {
      showLeads: true,
      splitTraffic: false,
      joinTraffic: false,
      customHeader: false,
      showFooter: true,
      rows: [
        { id: 1, campaign: "Spring search", clicks: 1240, leads: 86, revenue: 2580 },
        { id: 2, campaign: "Newsletter", clicks: 760, leads: 62, revenue: 1920 },
        { id: 3, campaign: "Partner referrals", clicks: 430, leads: 48, revenue: 1440 },
        { id: 4, campaign: "Summer preview", clicks: 980, leads: 71, revenue: 2130 }
      ]
    };
  },
  computed: {
    fields () {
      const campaign = { name: "campaign", title: "Campaign", width: "240px" };
      const clicks = { name: "clicks", title: "Clicks", group: "Traffic" };
      const leads = { name: "leads", title: "Leads", group: "Traffic", visible: this.showLeads };
      const revenue = { name: "revenue", title: "Revenue ($)", group: "Finance", visible: !this.joinTraffic };
      return this.splitTraffic ? [campaign, clicks, revenue, leads] : [campaign, clicks, leads, revenue];
    },
    totals () {
      return Object.fromEntries(["clicks", "leads", "revenue"].map(name => [
        name, this.rows.reduce((total, row) => total + row[name], 0)
      ]));
    }
  }
};
</script>

<style>
.groups-example .controls { display: flex; flex-wrap: wrap; gap: 1rem; margin-bottom: 1rem; }
.groups-example .vuetable-group-end { border-right: 2px solid #cbd5e1; }
.groups-example tfoot td { font-weight: 600; }
</style>
