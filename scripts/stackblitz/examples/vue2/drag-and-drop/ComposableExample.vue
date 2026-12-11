<template>
  <section>
    <h2>
      2. Composables: enhance an existing table
    </h2>
    <div class="controls">
      <label>
        <input v-model="paused" type="checkbox"/> Pause both controllers
      </label>
      <button :disabled="!rowsReady || paused" type="button" @click="moveFirstRow">
        Move first row to the end
      </button>
    </div>
    <Vuetable ref="table" :fields="fields" :data="rows" :api-mode="false" track-by="id" >
    </Vuetable>
    <p v-if="rowError || columnError" role="alert">
      Dragging could not start: {{ (rowError || columnError).message }}
    </p>
    <p v-else>
      {{ rowsReady && columnsReady ? 'Row and column controllers are ready.' : 'Loading the drag engine…' }}
    </p>
  </section>
</template>

<script>
import { ref } from "@vue/composition-api";
import Vuetable from "vuetable-next";
import { useRowDrag, useColumnDrag } from "vuetable-dnd";

export default {
  components: { Vuetable },
  setup () {
    const table = ref(null);
    const paused = ref(false);
    const rows = ref([
      { id: 11, campaign: "Welcome email", clicks: 320, revenue: 960 },
      { id: 12, campaign: "Product announcement", clicks: 540, revenue: 1620 },
      { id: 13, campaign: "Returning customers", clicks: 410, revenue: 1230 }
    ]);
    const fields = ["__handle", "campaign", "clicks", "revenue"];
    const { ready: rowsReady, error: rowError, move } = useRowDrag(table, {
      loading: () => paused.value,
      onReorder: event => { rows.value = event.rows; }
    });
    const { ready: columnsReady, error: columnError } = useColumnDrag(table, {
      loading: () => paused.value
    });
    function moveFirstRow () {
      move(0, rows.value.length - 1);
    }
    return { table, paused, rows, fields, rowsReady, columnsReady, rowError, columnError, moveFirstRow };
  }
};
</script>
