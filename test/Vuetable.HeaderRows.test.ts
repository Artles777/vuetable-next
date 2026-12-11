import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { h, nextTick } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import VuetableColumn from "../src/components/VuetableColumn";
import type { VuetableColumnHeaderScope } from "../src/components/VuetableColumn";

enableAutoUnmount(afterEach);

describe.each([false, true])("header displayed rows (fixed=%s)", fixed => {
  function fixture (props: Record<string, any> = {}) {
    const scopes: VuetableColumnHeaderScope[] = [];
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, loadOnStart: false, tableHeight: fixed ? "200px" : null, ...props },
      slots: { default: () => [
        h(VuetableColumn, { field: "name", sortable: true }, {
          header: (scope: VuetableColumnHeaderScope) => {
            scopes.push(scope);
            return h("b", { class: "row-summary" }, scope.rows?.map(row => row.name).join(",") ?? "missing");
          }
        }),
        h(VuetableColumn, { field: "id" }, {
          header: ({ column, index }: VuetableColumnHeaderScope) => h("b", { class: "legacy-header" }, `${column.name}:${index}`)
        }),
        h(VuetableColumn, { field: "other" })
      ] }
    });
    const table = wrapper.vm as any;
    const scope = () => scopes[scopes.length - 1];
    return { wrapper, table, scope };
  }

  it("preserves displayed array identity and reacts to edits, replacement and empty data", async () => {
    const { wrapper, table, scope } = fixture({ data: [{ id: 1, name: "Ada", other: "unchanged" }], minRows: 4, detailRowComponent: "div" });
    expect(scope().rows).toBe(table.tableData);
    expect(scope().column).toBe(table.tableFields[0]);
    expect(scope().index).toBe(0);
    expect(wrapper.find(".legacy-header").text()).toBe("id:1");
    expect(wrapper.find("th#_other").text()).toBe("Other");
    expect(wrapper.find("td").text()).toBe("Ada");
    table.showDetailRow(1);
    await nextTick();
    expect(scope().rows).toHaveLength(1);
    table.tableData[0].name = "Grace";
    await nextTick();
    expect(wrapper.find(".row-summary").text()).toBe("Grace");
    const previous = scope().rows;
    await wrapper.setProps({ data: [{ id: 2, name: "Lin" }, { id: 3, name: "Margaret" }] });
    expect(scope().rows).toBe(table.tableData);
    expect(scope().rows).not.toBe(previous);
    expect(wrapper.find(".row-summary").text()).toBe("Lin,Margaret");
    await wrapper.setProps({ data: [] });
    const empty = table.tableData;
    expect(scope().rows).toBe(empty);
    table.$forceUpdate();
    await nextTick();
    expect(scope().rows).toBe(empty);
    expect(scope().rows).toEqual([]);
  });

  it("provides empty rows before loading and after reset, excluding filler rows", async () => {
    const { wrapper, table, scope } = fixture({ minRows: 3 });
    expect(table.tableData).toBeNull();
    expect(scope().rows).toEqual([]);
    table.setData([{ id: 1, name: "Ada" }]);
    await nextTick();
    expect(scope().rows).toBe(table.tableData);
    table.resetData();
    await nextTick();
    expect(table.tableData).toBeNull();
    expect(scope().rows).toEqual([]);
    expect(wrapper.find(".row-summary").text()).toBe("");
  });

  it("exposes only the manager's filtered, sorted current page without calling it on render", async () => {
    const source = [{ id: 1, name: "Ada", active: true }, { id: 2, name: "Lin", active: false }, { id: 3, name: "Grace", active: true }];
    const manager = vi.fn((order, pagination) => {
      const filtered = source.filter(row => row.active);
      if (order.length) filtered.sort((left, right) => right.name.localeCompare(left.name));
      return {
        data: filtered.slice(pagination.current_page - 1, pagination.current_page),
        links: { pagination: { ...pagination, total: filtered.length, last_page: filtered.length } }
      };
    });
    const { wrapper, table, scope } = fixture({ dataManager: manager, perPage: 1 });
    expect(manager).not.toHaveBeenCalled();
    table.loadData();
    await nextTick();
    expect(scope().rows).toBe(table.tableData);
    expect(wrapper.find(".row-summary").text()).toBe("Ada");
    table.orderBy(table.tableFields[0], {});
    await nextTick();
    expect(wrapper.find(".row-summary").text()).toBe("Grace");
    table.gotoPage(2);
    await nextTick();
    expect(wrapper.find(".row-summary").text()).toBe("Ada");
    expect(scope().rows).toBe(table.tableData);
    expect(manager).toHaveBeenCalledTimes(3);
    table.$forceUpdate();
    await nextTick();
    expect(manager).toHaveBeenCalledTimes(3);
  });

  it("retains displayed rows during API loading and replaces them on resolution without extra requests", async () => {
    let resolveResponse!: (response: any) => void;
    const httpFetch = vi.fn(() => new Promise(resolve => { resolveResponse = resolve; }));
    const { wrapper, table, scope } = fixture({ apiMode: true, apiUrl: "/rows", httpFetch, paginationPath: "", data: [{ id: 1, name: "Ada" }] });
    expect(httpFetch).not.toHaveBeenCalled();
    const displayed = table.tableData;
    table.loadData();
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledTimes(1);
    expect(scope().rows).toBe(displayed);
    table.$forceUpdate();
    await nextTick();
    expect(scope().rows).toBe(displayed);
    expect(wrapper.find(".row-summary").text()).toBe("Ada");
    expect(httpFetch).toHaveBeenCalledTimes(1);
    resolveResponse({ data: { data: [{ id: 2, name: "Grace" }] } });
    await flushPromises();
    expect(scope().rows).toBe(table.tableData);
    expect(scope().rows).not.toBe(displayed);
    expect(wrapper.find(".row-summary").text()).toBe("Grace");
    expect(httpFetch).toHaveBeenCalledTimes(1);
  });
});
