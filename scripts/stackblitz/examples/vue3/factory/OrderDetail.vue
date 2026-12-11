<script setup>
defineProps({ rowData: { type: Object, required: true } });
</script>

<template>
  <div class="order-detail">
    <strong>
      Order #{{ rowData.id }} · {{ rowData.customer }}
    </strong>
    <p>
      {{ rowData.description }} · {{ rowData.email }}
    </p>
  </div>
</template>
