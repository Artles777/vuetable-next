import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";

enableAutoUnmount(afterEach);

function response (page: number) {
  return {
    data: [{ id: page, name: `Page ${page}` }],
    pagination: { current_page: page, last_page: 5, per_page: 10, total: 50 }
  };
}

describe("initial-page in API mode (upstream #727)", () => {
  it.each([undefined, 0])("keeps firstPage separate from initialPage=%s", async initialPage => {
    const pages: number[] = [];
    const wrapper = mount(Vuetable, { props: {
      fields: ["name"], apiUrl: "/articles", firstPage: 0,
      ...(initialPage === undefined ? {} : { initialPage }),
      paginationPath: "pagination",
      httpFetch: (_url, options: any) => {
        pages.push(options.params.page);
        return Promise.resolve({ data: response(options.params.page) });
      }
    } });
    await flushPromises();
    expect(pages).toEqual([initialPage === undefined ? 1 : 0]);
    await wrapper.vm.refresh();
    await flushPromises();
    expect(pages.at(-1)).toBe(0);
  });

  it("requests and renders page three on the first GET without requesting page one", async () => {
    const adapter = new MockAdapter(axios);
    try {
      adapter.onGet("/articles").reply(configuration => [200, response(configuration.params.page)]);
      const wrapper = mount(Vuetable, { props: {
        fields: ["name"], apiUrl: "/articles", initialPage: 3, paginationPath: "pagination"
      } });
      await flushPromises();
      expect(adapter.history.get).toHaveLength(1);
      expect(adapter.history.get[0].params.page).toBe(3);
      expect(wrapper.vm.currentPage).toBe(3);
      expect(wrapper.find("tbody").text()).toBe("Page 3");
      expect(wrapper.emitted("vuetable:pagination-data")?.[0][0]).toMatchObject({ current_page: 3 });
    } finally {
      adapter.restore();
    }
  });

  it("sends the initial page in the first POST body", async () => {
    const adapter = new MockAdapter(axios);
    try {
      adapter.onPost("/articles").reply(configuration => [200, response(JSON.parse(configuration.data).page)]);
      const wrapper = mount(Vuetable, { props: {
        fields: ["name"], apiUrl: "/articles", httpMethod: "post", initialPage: 3, paginationPath: "pagination"
      } });
      await flushPromises();
      expect(adapter.history.post).toHaveLength(1);
      expect(JSON.parse(adapter.history.post[0].data).page).toBe(3);
      expect(wrapper.find("tbody").text()).toBe("Page 3");
    } finally {
      adapter.restore();
    }
  });

  it.each(["mapping", "callback"])("passes initial-page through a custom query %s", async mode => {
    const queryParams = mode === "mapping"
      ? { sort: "sort", page: "page_number", perPage: "limit" }
      : vi.fn((_sortOrder, page, perPage) => ({ page_number: page, limit: perPage }));
    const httpFetch = vi.fn((_url, options) => Promise.resolve({ data: response(options.params.page_number) }));
    const wrapper = mount(Vuetable, { props: {
      fields: ["name"], apiUrl: "/articles", initialPage: 3, queryParams, httpFetch, paginationPath: "pagination"
    } });
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledTimes(1);
    expect(httpFetch.mock.calls[0][1].params).toMatchObject({ page_number: 3, limit: 10 });
    expect(wrapper.find("tbody").text()).toBe("Page 3");
  });

  it("keeps the initial page for a deferred first load and reload, but refresh resets to firstPage", async () => {
    const pages: number[] = [];
    const httpFetch = vi.fn((_url, options) => {
      const page = options.params.page;
      pages.push(page);
      return Promise.resolve({ data: response(page) });
    });
    const wrapper = mount(Vuetable, { props: {
      fields: ["name"], apiUrl: "/articles", initialPage: 3, firstPage: 1,
      loadOnStart: false, httpFetch, paginationPath: "pagination"
    } });
    await flushPromises();
    expect(httpFetch).not.toHaveBeenCalled();
    await wrapper.vm.reload();
    await flushPromises();
    expect(pages).toEqual([3]);
    await wrapper.vm.reload();
    await flushPromises();
    expect(pages).toEqual([3, 3]);
    await wrapper.vm.refresh();
    await flushPromises();
    expect(pages).toEqual([3, 3, 1]);
  });
});
