import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { afterEach, describe, expect, it } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import VuetablePagination from "../src/components/VuetablePagination.vue";
import VuetablePaginationDropdown from "../src/components/VuetablePaginationDropdown.vue";
import { createVuetable } from "../src/components/createVuetable";

enableAutoUnmount(afterEach);

describe("zero-based API pagination (upstream #627)", () => {
  for (const variant of ["generic", "factory"]) {
    it.each(["links", "dropdown"])(`keeps zero-based navigation and resets aligned for ${variant} with %s`, async mode => {
      const Table = variant === "factory" ? createVuetable() : Vuetable;
      const Pagination = mode === "links" ? VuetablePagination : VuetablePaginationDropdown;
      const pages: number[] = [];
      const fields = [{ name: "name", sortField: "name" }];
      const httpFetch = (_url: string, options: any) => {
        const page = options.params.page;
        pages.push(page);
        return Promise.resolve({ data: {
          data: [{ id: page, name: `Page ${page}` }],
          pagination: { current_page: page, last_page: 2, per_page: 1, total: 3, from: page + 1, to: page + 1 }
        } });
      };
      let table: any;
      let pagination: any;
      const wrapper = mount(defineComponent({
        render () {
          return h("div", [
            h(Table, {
              fields, httpFetch, apiUrl: "/records", paginationPath: "pagination", firstPage: 0, initialPage: 0,
              ref: instance => { table = instance; },
              "onVuetable:pagination-data": data => pagination.setPaginationData(data)
            }),
            h(Pagination, {
              firstPage: 0, ref: instance => { pagination = instance; },
              "onVuetable-pagination:change-page": page => table.changePage(page)
            })
          ]);
        }
      }));
      await flushPromises();
      const pager = wrapper.findComponent(Pagination);
      expect(pages).toEqual([0]);
      expect(pagination.totalPage).toBe(3);
      expect(pagination.isOnFirstPage).toBe(true);
      expect(pagination.isCurrentPage(0)).toBe(true);
      if (mode === "links") {
        expect(pager.findAll("a.item:not(.btn-nav)").map(link => link.text())).toEqual(["1", "2", "3"]);
        await pager.findAll("a.item:not(.btn-nav)")[1].trigger("click");
      } else {
        expect(pager.findAll("option").map(option => option.attributes("value"))).toEqual(["0", "1", "2"]);
        await pager.get("select").setValue("1");
      }
      await flushPromises();
      expect(pages).toEqual([0, 1]);
      expect(table.currentPage).toBe(1);
      expect(pagination.isCurrentPage(1)).toBe(true);
      pagination.loadPage(2);
      await flushPromises();
      expect(table.currentPage).toBe(2);
      expect(pagination.isOnLastPage).toBe(true);
      const lastCount = pages.length;
      pagination.loadPage("next");
      await flushPromises();
      expect(pages).toHaveLength(lastCount);
      pagination.loadPage(0);
      await flushPromises();
      expect(table.currentPage).toBe(0);
      const firstCount = pages.length;
      pagination.loadPage("prev");
      await flushPromises();
      expect(pages).toHaveLength(firstCount);
      pagination.loadPage(2);
      await flushPromises();
      await wrapper.findComponent(Table).get("th").trigger("click");
      await flushPromises();
      expect(pages.at(-1)).toBe(0);
      expect(pagination.isOnFirstPage).toBe(true);
      pagination.loadPage(2);
      await flushPromises();
      table.refresh();
      await flushPromises();
      expect(pages.at(-1)).toBe(0);
      expect(pagination.isCurrentPage(0)).toBe(true);
    });
  }
});
