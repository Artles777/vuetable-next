<template>
  <section>
    <h2>
      3. Declarative columns: persist their names, not their definitions
    </h2>
    <button type="button" @click="columnOrder = []">
      Reset column order
    </button>
    <VuetableDraggable column-drag :rows="rows" :column-order="columnOrder" track-by="id"
                       @update:rows="rows = $event" @update:columnOrder="columnOrder = $event">
      <VuetableColumn field="__handle" label="Move" width="60px" >
      </VuetableColumn>
      <VuetableColumn field="campaign" label="Campaign">
        <template #default="{ row }">
          <strong>
            {{ row.campaign }}
          </strong>
        </template>
      </VuetableColumn>
      <VuetableColumn field="channel" label="Channel" >
      </VuetableColumn>
      <VuetableColumn field="clicks" label="Clicks" >
      </VuetableColumn>
    </VuetableDraggable>
    <p>
      Saved column names: {{ columnOrder.length ? columnOrder.join(', ') : 'declaration order' }}.
    </p>
  </section>
</template>

<script>
import { VuetableColumn } from "vuetable-next";
import { VuetableDraggable } from "vuetable-dnd";

export default {
  components: { VuetableColumn, VuetableDraggable },
  data () {
    return {
      columnOrder: [],
      rows: [
        { id: 21, campaign: "City guide", channel: "Search", clicks: 680 },
        { id: 22, campaign: "Weekend offers", channel: "Email", clicks: 420 },
        { id: 23, campaign: "Travel partners", channel: "Referral", clicks: 260 }
      ]
    };
  }
};
</script>
