import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h, markRaw, nextTick } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";

enableAutoUnmount(afterEach);

function createField (identityField = "id") {
  const fetchDescription = vi.fn((identity: string | number) => Promise.resolve(`Description ${identity}`));
  const field = markRaw(defineComponent({
    props: { rowData: Object, isHeader: Boolean },
    data: () => ({ description: "" }),
    async mounted () {
      if (!this.isHeader) this.description = await fetchDescription(this.rowData![identityField]);
    },
    render () { return h(this.isHeader ? "th" : "td", this.isHeader ? "Description" : this.description); }
  }));
  return { field, fetchDescription };
}

describe("row identity across pagination", () => {
  it("loads mounted-only field data for the new records after an API page change", async () => {
    const { field, fetchDescription } = createField();
    const httpFetch = vi.fn((_url: string, options: any) => {
      const currentPage = options.params.page;
      const identities = currentPage === 1 ? [1, 2] : [3, 4];
      return Promise.resolve({ data: {
        data: identities.map(id => ({ id })),
        pagination: { current_page: currentPage, last_page: 2, total: 4, per_page: 2 }
      } });
    });
    const wrapper = mount(Vuetable, { props: {
      apiUrl: "/articles", fields: [{ name: field }], httpFetch, paginationPath: "pagination", perPage: 2
    } });
    await flushPromises();
    expect(wrapper.findAll("tbody td").map(cell => cell.text())).toEqual(["Description 1", "Description 2"]);
    (wrapper.vm as any).changePage(2);
    await flushPromises();
    expect(httpFetch).toHaveBeenCalledTimes(2);
    expect(wrapper.findAll("tbody td").map(cell => cell.text())).toEqual(["Description 3", "Description 4"]);
    expect(fetchDescription).toHaveBeenCalledTimes(4);
    expect(fetchDescription.mock.calls).toEqual(expect.arrayContaining([[1], [2], [3], [4]]));
  });

  it("keeps field instances with their record when rows are reordered", async () => {
    const { field, fetchDescription } = createField();
    const wrapper = mount(Vuetable, { props: {
      apiMode: false, loadOnStart: false, fields: [{ name: field }], data: [{ id: 1 }, { id: 2 }]
    } });
    await flushPromises();
    (wrapper.vm as any).setData([{ id: 2 }, { id: 1 }]);
    await flushPromises();
    expect(wrapper.findAll("tbody td").map(cell => cell.text())).toEqual(["Description 2", "Description 1"]);
    expect(fetchDescription).toHaveBeenCalledTimes(2);
  });

  it("does not remount a field when the same record is refreshed", async () => {
    const { field, fetchDescription } = createField();
    const wrapper = mount(Vuetable, { props: {
      apiMode: false, loadOnStart: false, fields: [{ name: field }], data: [{ id: 1 }]
    } });
    await flushPromises();
    (wrapper.vm as any).setData([{ id: 1, title: "Changed title" }]);
    await nextTick();
    expect(fetchDescription).toHaveBeenCalledTimes(1);
    expect(wrapper.find("tbody td").text()).toBe("Description 1");
  });

  it.each(["uuid", "record.id"])("uses the literal custom trackBy property '%s'", async trackBy => {
    const { field, fetchDescription } = createField("label");
    const records = [
      { id: 1, [trackBy]: "first", record: { id: "same" }, label: "First" },
      { id: 1, [trackBy]: "second", record: { id: "same" }, label: "Second" }
    ];
    const wrapper = mount(Vuetable, { props: {
      apiMode: false, loadOnStart: false, fields: [{ name: field }], trackBy, data: records
    } });
    await flushPromises();
    const originalCells = wrapper.findAll("tbody td").map(cell => cell.element);

    wrapper.vm.setData([...records].reverse());
    await flushPromises();
    expect(wrapper.findAll("tbody td").map(cell => cell.text())).toEqual(["Description Second", "Description First"]);
    expect(wrapper.findAll("tbody td").map(cell => cell.element)).toEqual([...originalCells].reverse());
    expect(fetchDescription).toHaveBeenCalledTimes(2);
  });

  it("keeps numeric, string, zero, empty and delimiter-containing identities distinct", async () => {
    const { field, fetchDescription } = createField("label");
    const identities = [1, "1", 0, "", -2, 1.5, '["index",0]', '["id",1]', "id:1", "index:0", 'a:|["b"]'];
    const records = identities.map((id, index) => ({ id, label: `Record ${index}` }));
    const warnings: string[] = [];
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, loadOnStart: false, fields: [{ name: field }], data: records },
      global: { config: { warnHandler: message => warnings.push(message) } }
    });
    await flushPromises();
    const originalCells = wrapper.findAll("tbody td").map(cell => cell.element);

    wrapper.vm.setData([...records].reverse());
    await flushPromises();
    expect(wrapper.findAll("tbody td").map(cell => cell.text())).toEqual(
      [...records].reverse().map(record => `Description ${record.label}`)
    );
    expect(wrapper.findAll("tbody td").map(cell => cell.element)).toEqual([...originalCells].reverse());
    expect(fetchDescription).toHaveBeenCalledTimes(records.length);
    expect(warnings).toEqual([]);
  });

  it("falls back to the index for invalid identities and every duplicate without key warnings", async () => {
    const { field, fetchDescription } = createField("label");
    const invalidIdentities = [undefined, null, NaN, Infinity, -Infinity, true, false, {}, [], Symbol("row"), BigInt(1)];
    const fallbackRecords = [
      { label: "Missing" },
      ...invalidIdentities.map((id, index) => ({ id, label: `Invalid ${index}` })),
      ...[7, 7, 0, -0, "duplicate", "duplicate", "", ""].map((id, index) => ({ id, label: `Duplicate ${index}` }))
    ];
    const uniqueRecords = [{ id: '["index",0]', label: "Unique first" }, { id: "index:0", label: "Unique second" }];
    const warnings: string[] = [];
    const wrapper = mount(Vuetable, {
      props: {
        apiMode: false, loadOnStart: false, fields: [{ name: field }], data: [...fallbackRecords, ...uniqueRecords]
      },
      global: { config: { warnHandler: message => warnings.push(message) } }
    });
    await flushPromises();
    const originalCells = wrapper.findAll("tbody td").map(cell => cell.element);

    wrapper.vm.setData([...fallbackRecords].reverse().concat([...uniqueRecords].reverse()));
    await flushPromises();
    expect(wrapper.findAll("tbody td").map(cell => cell.element)).toEqual([
      ...originalCells.slice(0, fallbackRecords.length), ...originalCells.slice(fallbackRecords.length).reverse()
    ]);
    expect(wrapper.findAll("tbody td").map(cell => cell.text())).toEqual([
      ...fallbackRecords, ...[...uniqueRecords].reverse()
    ].map(record => `Description ${record.label}`));
    expect(fetchDescription).toHaveBeenCalledTimes(fallbackRecords.length + uniqueRecords.length);
    expect(warnings).toEqual([]);
  });

  it("remounts every affected row when identities become duplicates and unique again", async () => {
    const { field, fetchDescription } = createField("label");
    const stableRecord = { id: "stable", label: "Stable" };
    const wrapper = mount(Vuetable, { props: {
      apiMode: false, loadOnStart: false, fields: [{ name: field }],
      data: [{ id: 1, label: "First" }, { id: 2, label: "Second" }, stableRecord]
    } });
    await flushPromises();
    const originalCells = wrapper.findAll("tbody td").map(cell => cell.element);

    wrapper.vm.setData([{ id: 1, label: "Duplicate first" }, { id: 1, label: "Duplicate second" }, stableRecord]);
    await flushPromises();
    const duplicateCells = wrapper.findAll("tbody td").map(cell => cell.element);
    expect(duplicateCells[0]).not.toBe(originalCells[0]);
    expect(duplicateCells[1]).not.toBe(originalCells[1]);
    expect(duplicateCells[2]).toBe(originalCells[2]);
    expect(wrapper.findAll("tbody td").map(cell => cell.text())).toEqual([
      "Description Duplicate first", "Description Duplicate second", "Description Stable"
    ]);

    wrapper.vm.setData([{ id: 1, label: "Unique first" }, { id: 2, label: "Unique second" }, stableRecord]);
    await flushPromises();
    const uniqueCells = wrapper.findAll("tbody td").map(cell => cell.element);
    expect(uniqueCells[0]).not.toBe(duplicateCells[0]);
    expect(uniqueCells[1]).not.toBe(duplicateCells[1]);
    expect(uniqueCells[2]).toBe(originalCells[2]);
    expect(wrapper.findAll("tbody td").map(cell => cell.text())).toEqual([
      "Description Unique first", "Description Unique second", "Description Stable"
    ]);
    expect(fetchDescription).toHaveBeenCalledTimes(7);
  });

  it("recomputes row identity when trackBy changes", async () => {
    const { field, fetchDescription } = createField("label");
    const records = [{ id: 1, uuid: "first", label: "First" }, { id: 2, uuid: "second", label: "Second" }];
    const wrapper = mount(Vuetable, { props: {
      apiMode: false, loadOnStart: false, fields: [{ name: field }], data: records
    } });
    await flushPromises();
    const originalCells = wrapper.findAll("tbody td").map(cell => cell.element);

    await wrapper.setProps({ trackBy: "uuid" });
    await flushPromises();
    const customCells = wrapper.findAll("tbody td").map(cell => cell.element);
    expect(customCells[0]).not.toBe(originalCells[0]);
    expect(customCells[1]).not.toBe(originalCells[1]);
    expect(fetchDescription).toHaveBeenCalledTimes(4);

    wrapper.vm.setData([...records].reverse());
    await flushPromises();
    expect(wrapper.findAll("tbody td").map(cell => cell.element)).toEqual([...customCells].reverse());
    expect(fetchDescription).toHaveBeenCalledTimes(4);

    await wrapper.setProps({ trackBy: "missing" });
    await flushPromises();
    const fallbackCells = wrapper.findAll("tbody td").map(cell => cell.element);
    expect(fallbackCells[0]).not.toBe(customCells[1]);
    expect(fallbackCells[1]).not.toBe(customCells[0]);
    expect(fetchDescription).toHaveBeenCalledTimes(6);
  });

  it.each(["", "detail-slide"])("keeps mounted-only detail state with its record through the real '%s' transition", async detailRowTransition => {
    const mountedDetail = vi.fn();
    const detail = markRaw(defineComponent({
      props: { rowData: Object },
      data: () => ({ mountedIdentity: null as number | null }),
      mounted () {
        this.mountedIdentity = this.rowData!.id;
        mountedDetail(this.rowData!.id);
      },
      render () { return h("span", { class: "detail-state" }, `${this.rowData!.id}:${this.mountedIdentity}`); }
    }));
    const wrapper = mount(Vuetable, {
      props: {
        apiMode: false, loadOnStart: false, fields: ["id"], data: [{ id: 1 }, { id: 2 }],
        detailRowComponent: detail, detailRowTransition
      },
      global: { stubs: { transition: false } }
    });
    wrapper.vm.showDetailRow(1);
    wrapper.vm.showDetailRow(2);
    await nextTick();
    const originalDetails = wrapper.findAll(".detail-state").map(element => element.element);
    expect(wrapper.findAll(".detail-state").map(element => element.text())).toEqual(["1:1", "2:2"]);

    wrapper.vm.setData([{ id: 1, title: "Refreshed" }, { id: 2, title: "Refreshed" }]);
    await nextTick();
    expect(wrapper.findAll(".detail-state").map(element => element.element)).toEqual(originalDetails);
    expect(mountedDetail).toHaveBeenCalledTimes(2);

    wrapper.vm.setData([{ id: 2 }, { id: 1 }]);
    await nextTick();
    expect(wrapper.findAll(".detail-state").map(element => element.text())).toEqual(["2:2", "1:1"]);
    expect(wrapper.findAll(".detail-state").map(element => element.element)).toEqual([...originalDetails].reverse());
    expect(mountedDetail).toHaveBeenCalledTimes(2);

    wrapper.vm.showDetailRow(3);
    wrapper.vm.showDetailRow(4);
    wrapper.vm.setData([{ id: 3 }, { id: 4 }]);
    await vi.waitFor(() => {
      expect(wrapper.findAll(".detail-state").map(element => element.text())).toEqual(["3:3", "4:4"]);
    });
    expect(mountedDetail).toHaveBeenCalledTimes(4);
    expect(mountedDetail.mock.calls).toEqual(expect.arrayContaining([[1], [2], [3], [4]]));
  });
});
