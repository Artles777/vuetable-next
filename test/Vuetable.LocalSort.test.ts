import { enableAutoUnmount, mount } from "@vue/test-utils";
import { defineComponent, h, markRaw, nextTick, reactive } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import VuetableColumn from "../src/components/VuetableColumn";
import { compareLocalSortValues, readLocalSortValue, sortLocalRows } from "../src/components/useVuetableLocalSort";

enableAutoUnmount(afterEach);

const sort = (field: string, direction: "asc" | "desc", sortField = field) => ({ field, sortField, direction });
const fields = [{ name: "name", sortField: "name" }, { name: "amount", sortField: "amount" }];
const source = () => [
  { id: 1, name: "Sam", amount: 240, team: { rank: 2 } },
  { id: 2, name: "Alex", amount: 125, team: { rank: 1 } },
  { id: 3, name: "Jordan", amount: 125, team: { rank: 3 } },
  { id: 4, name: "Casey", amount: null, team: null }
];

function setup (props: Record<string, any> = {}) {
  return mount(Vuetable, { props: { fields, apiMode: false, localSort: true, data: source(), ...props } });
}

const ids = (wrapper: { vm: any }) => wrapper.vm.tableData.map((row: any) => row.id);
const cells = (wrapper: ReturnType<typeof mount>) => wrapper.findAll("tbody tr").map(row => row.find("td").text());

describe("local sort helper", () => {
  it("compares numbers, strings and missing values deterministically", () => {
    expect(compareLocalSortValues(2, 10)).toBeLessThan(0);
    expect(compareLocalSortValues("b", "a")).toBeGreaterThan(0);
    expect(compareLocalSortValues(readLocalSortValue({}, "a"), 1)).toBeGreaterThan(0);
    expect(compareLocalSortValues(Number.NaN, 1)).toBeGreaterThan(0);
    expect(compareLocalSortValues(1, "1")).toBeLessThan(0);
    expect(compareLocalSortValues(new Date(2), new Date(1))).toBeGreaterThan(0);
    expect(compareLocalSortValues("2024-02-01", "2024-10-01")).toBeLessThan(0);
  });

  it("sorts a stable copy, keeps missing values last ascending and first descending", () => {
    const rows = source();
    const before = rows.slice();
    expect(sortLocalRows(rows, [sort("amount", "asc")]).map(row => row.id)).toEqual([2, 3, 1, 4]);
    expect(sortLocalRows(rows, [sort("amount", "desc")]).map(row => row.id)).toEqual([4, 1, 2, 3]);
    expect(sortLocalRows(rows, [sort("rank", "asc", "team.rank")]).map(row => row.id)).toEqual([2, 1, 3, 4]);
    expect(sortLocalRows(rows, [sort("amount", "asc"), sort("name", "desc")]).map(row => row.id)).toEqual([3, 2, 1, 4]);
    expect(sortLocalRows(rows, [])).not.toBe(rows);
    expect(rows).toEqual(before);
  });
});

describe("localSort prop", () => {
  it("defaults to false and leaves local data order untouched", async () => {
    const data = source();
    const wrapper = mount(Vuetable, { props: { fields, apiMode: false, data, sortOrder: [sort("name", "asc")] } });
    expect(wrapper.props("localSort")).toBe(false);
    expect(ids(wrapper)).toEqual([1, 2, 3, 4]);
    await wrapper.find("th").trigger("click");
    expect(ids(wrapper)).toEqual([1, 2, 3, 4]);
  });

  it("applies the initial sortOrder before the first render", () => {
    const wrapper = setup({ sortOrder: [sort("name", "asc")] });
    expect(cells(wrapper)).toEqual(["Alex", "Casey", "Jordan", "Sam"]);
  });

  it("reorders on header clicks without mutating the input array or its records", async () => {
    const data = source();
    const snapshot = JSON.stringify(data);
    const order = data.slice();
    const wrapper = setup({ data });
    expect(ids(wrapper)).toEqual([1, 2, 3, 4]);
    const amount = wrapper.findAll("th")[1];
    await amount.trigger("click");
    expect(ids(wrapper)).toEqual([2, 3, 1, 4]);
    await amount.trigger("click");
    expect(ids(wrapper)).toEqual([4, 1, 2, 3]);
    expect(data).toEqual(order);
    expect(data.every((row, index) => row === order[index])).toBe(true);
    expect(JSON.stringify(data)).toBe(snapshot);
    expect(wrapper.vm.tableData).not.toBe(data);
  });

  it("restores the input order with sort-reset and clearSortOrder", async () => {
    const wrapper = setup({ sortReset: true });
    const name = wrapper.find("th");
    await name.trigger("click");
    expect(ids(wrapper)).toEqual([2, 4, 3, 1]);
    await name.trigger("click");
    expect(ids(wrapper)).toEqual([1, 3, 4, 2]);
    await name.trigger("click");
    expect(wrapper.vm.order).toEqual([]);
    expect(ids(wrapper)).toEqual([1, 2, 3, 4]);
    await name.trigger("click");
    wrapper.vm.clearSortOrder();
    await nextTick();
    expect(ids(wrapper)).toEqual([1, 2, 3, 4]);
  });

  it("supports modifier multi-sort", async () => {
    const wrapper = setup({ multiSort: true, sortOrder: [sort("amount", "asc")] });
    expect(ids(wrapper)).toEqual([2, 3, 1, 4]);
    await wrapper.find("th").trigger("click", { altKey: true });
    await wrapper.find("th").trigger("click", { altKey: true });
    expect(wrapper.vm.order).toEqual([sort("amount", "asc"), sort("name", "desc")]);
    expect(ids(wrapper)).toEqual([3, 2, 1, 4]);
  });

  it("reapplies sorting to replaced data, sortOrder changes and mutated records", async () => {
    const data = reactive(source());
    const wrapper = setup({ data, sortOrder: [sort("amount", "asc")] });
    expect(ids(wrapper)).toEqual([2, 3, 1, 4]);
    data[0].amount = 1;
    await nextTick();
    expect(ids(wrapper)).toEqual([1, 2, 3, 4]);
    data.push({ id: 5, name: "Zed", amount: 0, team: null });
    await nextTick();
    expect(ids(wrapper)).toEqual([5, 1, 2, 3, 4]);
    await wrapper.setProps({ data: [{ id: 9, amount: 3 }, { id: 8, amount: 2 }] });
    expect(ids(wrapper)).toEqual([8, 9]);
    await wrapper.setProps({ sortOrder: [sort("amount", "desc")] });
    expect(ids(wrapper)).toEqual([9, 8]);
    wrapper.vm.setData([{ id: 7, amount: 1 }, { id: 6, amount: 5 }]);
    await nextTick();
    expect(ids(wrapper)).toEqual([6, 7]);
  });

  it("sorts by sortField paths, not formatter output", () => {
    const formatted = [
      { name: "name", sortField: "name", formatter: (value: string) => value === "Sam" ? "AAA" : value },
      { name: "rank", sortField: "team.rank" }
    ];
    const wrapper = setup({ fields: formatted, sortOrder: [sort("name", "asc")] });
    expect(cells(wrapper)).toEqual(["Alex", "Casey", "Jordan", "AAA"]);
    const byRank = setup({ fields: formatted, sortOrder: [{ field: "rank", sortField: "team.rank", direction: "asc" }] });
    expect(ids(byRank)).toEqual([2, 1, 3, 4]);
  });

  it("keeps selection and open details with their records", async () => {
    const detail = markRaw(defineComponent({ props: { rowData: Object }, render () { return h("span", { class: "detail" }, `Detail ${this.rowData!.id}`); } }));
    const wrapper = setup({ detailRowComponent: detail });
    wrapper.vm.selectId(1);
    wrapper.vm.showDetailRow(1);
    await wrapper.find("th").trigger("click");
    expect(ids(wrapper)).toEqual([2, 4, 3, 1]);
    const bodyRows = wrapper.findAll("tbody tr");
    expect(bodyRows.at(-1)!.text()).toBe("Detail 1");
    expect(wrapper.vm.selectedTo).toEqual([1]);
    expect(wrapper.vm.isVisibleDetailRow(1)).toBe(true);
  });

  it("can be enabled and disabled at runtime", async () => {
    const data = source();
    const wrapper = setup({ data, localSort: false, sortOrder: [sort("name", "asc")] });
    expect(ids(wrapper)).toEqual([1, 2, 3, 4]);
    await wrapper.setProps({ localSort: true });
    expect(ids(wrapper)).toEqual([2, 4, 3, 1]);
    await wrapper.setProps({ localSort: false });
    expect(ids(wrapper)).toEqual([1, 2, 3, 4]);
    expect(wrapper.vm.tableData).toEqual(data);
  });

  it("ignores localSort in API mode and with a dataManager", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const manager = vi.fn(() => source());
    const managed = mount(Vuetable, { props: { fields, apiMode: false, localSort: true, dataManager: manager, sortOrder: [sort("name", "asc")] } });
    await nextTick();
    expect(ids(managed)).toEqual([1, 2, 3, 4]);
    expect(manager).toHaveBeenCalled();
    expect(error.mock.calls.flat().join(" ")).toMatch(/local-sort is ignored/);
    error.mockReset();
    const silent = mount(Vuetable, { props: { fields, apiMode: false, localSort: true, silent: true, dataManager: manager } });
    expect(silent.exists()).toBe(true);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();

    const api = mount(Vuetable, { props: { fields, apiMode: true, loadOnStart: false, localSort: true, sortOrder: [sort("name", "asc")] } });
    api.vm.setData(source());
    await nextTick();
    expect(ids(api)).toEqual([1, 2, 3, 4]);
  });

  it("leaves object data with a data path unsorted", () => {
    const wrapper = setup({ data: { data: source() }, sortOrder: [sort("name", "asc")] });
    expect(ids(wrapper)).toEqual([1, 2, 3, 4]);
  });

  it("works with declarative columns", async () => {
    const wrapper = mount(defineComponent({
      setup () {
        return () => h(Vuetable as any, { apiMode: false, localSort: true, data: source() }, {
          default: () => [h(VuetableColumn as any, { field: "name", sortable: true }), h(VuetableColumn as any, { field: "amount", sortable: true })]
        });
      }
    }));
    await nextTick();
    const table = wrapper.findComponent(Vuetable);
    await wrapper.findAll("th")[0].trigger("click");
    expect(ids(table)).toEqual([2, 4, 3, 1]);
  });
});
