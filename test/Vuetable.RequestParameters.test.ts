import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import { afterEach, describe, expect, it } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";

enableAutoUnmount(afterEach);

describe("filter query parameters (upstream #650 and #646)", () => {
  it.each(["%", "100%", "%25", "A&B", "+", "#", "café"])("preserves the literal filter %s through query serialization", async filter => {
    const adapter = new MockAdapter(axios);
    try {
      adapter.onGet("/records").reply(200, { data: [{ id: 1, name: filter }] });
      const wrapper = mount(Vuetable, { props: {
        fields: ["name"], apiUrl: "/records", paginationPath: "", appendParams: { filter }
      } });
      await flushPromises();
      expect(adapter.history.get).toHaveLength(1);
      const configuration = adapter.history.get[0];
      const url = new URL(axios.getUri(configuration), "http://localhost");
      expect(url.searchParams.get("filter")).toBe(filter);
      if (filter === "%") expect(url.search).toContain("filter=%25");
      expect(wrapper.find("tbody").text()).toBe(filter);
    } finally {
      adapter.restore();
    }
  });

  it("forwards the existing Axios serializer for repeated query keys", async () => {
    const adapter = new MockAdapter(axios);
    const values = ["2019-11-22T00:00:00.00", "2019-11-22T23:59:59.99"];
    try {
      adapter.onGet("/reports").reply(200, { data: [] });
      mount(Vuetable, { props: {
        fields: ["name"], apiUrl: "/reports", paginationPath: "", appendParams: { lastReport: values } as any,
        httpOptions: { paramsSerializer: { indexes: null } }
      } });
      await flushPromises();
      expect(adapter.history.get).toHaveLength(1);
      const url = new URL(axios.getUri(adapter.history.get[0]), "http://localhost");
      expect(url.searchParams.getAll("lastReport")).toEqual(values);
      expect(url.searchParams.has("lastReport[]")).toBe(false);
      expect(url.searchParams.get("page")).toBe("1");
    } finally {
      adapter.restore();
    }
  });
});
