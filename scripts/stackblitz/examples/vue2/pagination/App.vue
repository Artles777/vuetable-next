<script>
import Vuetable, { VuetablePagination } from "vuetable-next";

export default {
  components: { Vuetable, VuetablePagination },
  data: () => ({ rows: [
    { id: 1, name: "Alex Morgan", email: "alex@example.com", amount: 125 },
    { id: 2, name: "Sam Rivera", email: "sam@example.com", amount: 240 },
    { id: 3, name: "Jordan Lee", email: "jordan@example.com", amount: 80 },
    { id: 4, name: "Taylor Park", email: "taylor@example.com", amount: 310 },
    { id: 5, name: "Casey Brown", email: "casey@example.com", amount: 65 },
    { id: 6, name: "Robin Chen", email: "robin@example.com", amount: 190 },
    { id: 7, name: "Jamie Patel", email: "jamie@example.com", amount: 155 },
    { id: 8, name: "Morgan Davis", email: "morgan@example.com", amount: 275 },
    { id: 9, name: "Avery Wilson", email: "avery@example.com", amount: 95 },
    { id: 10, name: "Riley Thompson", email: "riley@example.com", amount: 420 },
    { id: 11, name: "Quinn Garcia", email: "quinn@example.com", amount: 130 },
    { id: 12, name: "Cameron Brooks", email: "cameron@example.com", amount: 205 },
    { id: 13, name: "Drew Anderson", email: "drew@example.com", amount: 350 },
    { id: 14, name: "Reese Martinez", email: "reese@example.com", amount: 115 },
    { id: 15, name: "Skyler Nguyen", email: "skyler@example.com", amount: 260 },
    { id: 16, name: "Parker Evans", email: "parker@example.com", amount: 180 },
    { id: 17, name: "Rowan Williams", email: "rowan@example.com", amount: 325 },
    { id: 18, name: "Finley Scott", email: "finley@example.com", amount: 145 }
  ], fields: [{ name: "name", title: "Name" }, { name: "email", title: "Email" }], page: 1, totalPages: 0, customButtons: false,
  ariaLabels: { pagination: "Customer pages", page: number => `Customer page ${number}` } }),
  methods: {
    dataManager (sortOrder, pagination) {
      const start = (pagination.current_page - 1) * pagination.per_page;
      return {
        data: this.rows.slice(start, start + pagination.per_page),
        pagination: {
          total: this.rows.length, per_page: pagination.per_page,
          current_page: pagination.current_page, last_page: Math.ceil(this.rows.length / pagination.per_page),
          from: start + 1, to: Math.min(start + pagination.per_page, this.rows.length)
        }
      };
    },
    updatePagination (pagination) {
      this.page = pagination.current_page;
      this.totalPages = pagination.last_page;
      this.$refs.pager.setPaginationData(pagination);
    },
    changePage (page) {
      this.$refs.table.changePage(page);
    }
  }
};
</script>

<template>
  <section>
    <h1>
      Pagination
    </h1>
    <Vuetable ref="table" :api-mode="false" :fields="fields" :data-manager="dataManager" :per-page="3" pagination-path="pagination" @vuetable:pagination-data="updatePagination" >
    </Vuetable>
    <button :aria-pressed="String(customButtons)" class="pagination-toggle" type="button" @click="customButtons = !customButtons">
      Custom buttons
    </button>
    <VuetablePagination ref="pager" unstyled :aria-labels="ariaLabels" class="demo-pagination" @vuetable-pagination:change-page="changePage" >
      <template v-if="customButtons" #first="{ disabled, onClick }">
        <button :disabled="disabled" class="pagination-button" aria-label="First page" type="button" @click="onClick">
          First
        </button>
      </template>
      <template v-if="customButtons" #prev="{ disabled, onClick }">
        <button :disabled="disabled" class="pagination-button" aria-label="Previous page" type="button" @click="onClick">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
            <path d="m10 3-5 5 5 5" fill="none" stroke="currentColor" stroke-width="1.5" />
          </svg>
        </button>
      </template>
      <template v-if="customButtons" #page="{ page: targetPage, active, disabled, onClick }">
        <button :aria-current="active ? 'page' : null" :aria-label="`Page ${targetPage}`" :disabled="disabled" class="pagination-button" type="button" @click="onClick">
          {{ targetPage }}
        </button>
      </template>
      <template v-if="customButtons" #next="{ disabled, onClick }">
        <button :disabled="disabled" class="pagination-button" aria-label="Next page" type="button" @click="onClick">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
            <path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.5" />
          </svg>
        </button>
      </template>
      <template v-if="customButtons" #last="{ disabled, onClick }">
        <button :disabled="disabled" class="pagination-button" aria-label="Last page" type="button" @click="onClick">
          Last
        </button>
      </template>
    </VuetablePagination>
    <p role="status">
      Page {{ page }} of {{ totalPages }}
    </p>
  </section>
</template>
