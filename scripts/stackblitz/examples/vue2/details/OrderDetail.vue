<script>
export default {
  props: { rowData: { type: Object, required: true } }
};
</script>

<template>
  <div class="order-detail">
    {{ rowData.name }} · {{ rowData.team }} team · order total ${{ rowData.amount }}
  </div>
</template>
