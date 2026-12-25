<script>
import { VuetableFilterMixin } from "vuetable-next";

export default {
  name: "FilterChoices",
  mixins: [VuetableFilterMixin],
  props: {
    label: { type: String, required: true },
    unavailableLabel: { type: String, default: "" }
  },
  methods: {
    async toggleChoice (value, event) {
      const input = event.target;
      if (!this.filterDisabled) {
        this.setFilterValue(input.checked ? [...this.filterValue, value] : this.filterValue.filter(selected => selected !== value));
      }
      await this.$nextTick();
      input.checked = this.filterValue.includes(value);
    }
  }
};
</script>
<template>
  <fieldset :disabled="filterDisabled" :data-filter-field="fieldName" class="example-filter-control">
    <legend>
      Filter by {{ label }}
    </legend>
    <div class="example-filter-options">
      <label :key="`${typeof option.value}:${option.value}`" v-for="option in filterOptions" :data-selected="String(filterValue.includes(option.value))" class="example-filter-choice">
        <input :checked="filterValue.includes(option.value)" type="checkbox" @change="toggleChoice(option.value, $event)"/>
        <span>
          {{ option.label }}
        </span>
      </label>
    </div>
    <p v-if="filterDisabled" class="example-filter-unavailable">
      {{ filterDisabledReason || unavailableLabel }}
    </p>
  </fieldset>
</template>
