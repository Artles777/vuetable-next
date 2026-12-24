import { mount } from "@vue/test-utils";
import { defineComponent, h, isReactive, markRaw, nextTick, reactive, readonly, shallowReactive, shallowReadonly, watch } from "vue";
import Vuetable from "../src/components/Vuetable.vue";

describe("mutable owner sort-order compatibility", () => {
  const wrappers: ReturnType<typeof mount>[] = [];
  const fields = [{ name: "name", sortField: "name" }, { name: "rank", sortField: "rank" }];
  const rows = [{ id: 1, name: "Beta", rank: 1 }, { id: 2, name: "Alpha", rank: 2 }];

  function setup (initial: any[] = [{ field: "name", direction: "desc" }]) {
    const owner = reactive({ sortOrder: initial, multiSort: true });
    const dataManager = vi.fn<(order: any[]) => any[]>(() => sortedRows());
    function sortedRows () {
      const sort = owner.sortOrder[0];
      return sort ? [...rows].sort((left, right) => {
        const comparison = String(left[sort.field as "name"]).localeCompare(String(right[sort.field as "name"]));
        return sort.direction === "asc" ? comparison : -comparison;
      }) : [...rows];
    }
    const wrapper = mount(defineComponent({
      render: () => h(Vuetable, {
        fields, apiMode: false, loadOnStart: false, dataManager,
        sortOrder: owner.sortOrder, multiSort: owner.multiSort
      })
    }));
    wrappers.push(wrapper);
    const table = wrapper.findComponent(Vuetable).vm;
    return { owner, table, wrapper, dataManager, sortedRows };
  }

  afterEach(() => {
    wrappers.splice(0).forEach(wrapper => wrapper.unmount());
    vi.restoreAllMocks();
  });

  it("keeps default sort arrays reactive and isolated between tables", async () => {
    const first = mount(Vuetable, { props: { fields, apiMode: false, loadOnStart: false } });
    const second = mount(Vuetable, { props: { fields, apiMode: false, loadOnStart: false } });
    wrappers.push(first, second);
    const array = first.vm.sortOrder;
    await first.find("th").trigger("click");
    expect(first.vm.order).toBe(array);
    expect(first.find("th").classes()).toContain("sorted-asc");
    await first.find("th").trigger("click");
    expect(first.find("th").classes()).toContain("sorted-desc");
    expect(second.vm.order).toHaveLength(0);
    first.vm.clearSortOrder();
    const cleared = first.vm.order;
    await nextTick();
    expect(first.find("th").classes()).not.toContain("sorted-desc");
    expect(cleared).not.toBe(array);
    expect(isReactive(cleared)).toBe(true);
    expect(array[0].direction).toBe("desc");
    await first.find("th").trigger("click");
    expect(first.find("th").classes()).toContain("sorted-asc");
    expect(first.vm.order).toBe(cleared);
    expect(second.vm.order).toHaveLength(0);
  });

  it("normalizes in place without replacing owner arrays or entries", () => {
    const { owner, table } = setup();
    expect(table.order).toBe(owner.sortOrder);
    expect(table.order[0]).toBe(owner.sortOrder[0]);
    expect(owner.sortOrder[0].sortField).toBe("name");
    const entry = owner.sortOrder[0];
    table.normalizeSortOrder();
    expect(owner.sortOrder[0]).toBe(entry);
  });

  it("sorts visible owner-managed rows and passes live ascending payload synchronously", async () => {
    const { owner, table, wrapper, dataManager } = setup();
    const entry = owner.sortOrder[0];
    table.orderBy(table.tableFields[0], {});
    expect(table.tableData.map((row: any) => row.name)).toEqual(["Alpha", "Beta"]);
    expect(owner.sortOrder[0]).toBe(entry);
    expect(entry.direction).toBe("asc");
    expect(dataManager).toHaveBeenCalledTimes(1);
    expect(dataManager.mock.calls[0][0]).toBe(owner.sortOrder);
    expect(table.tableData.map((row: any) => row.name)).toEqual(["Alpha", "Beta"]);
    await nextTick();
    expect(wrapper.findAll("tbody tr").map(row => row.find("td").text())).toEqual(["Alpha", "Beta"]);
    expect(dataManager).toHaveBeenCalledTimes(1);
  });

  it("supports custom remove, single-column sort and direction setters before caller sorting", async () => {
    const { owner, table, sortedRows, dataManager } = setup([
      { field: "rank", sortField: "rank", direction: "asc" },
      { field: "name", sortField: "name", direction: "desc" }
    ]);
    table.removeSortColumn(0);
    expect(owner.sortOrder.map(item => item.field)).toEqual(["name"]);
    const entry = owner.sortOrder[0];
    table.singleColumnSort(table.tableFields[0]);
    expect(entry.direction).toBe("asc");
    expect(sortedRows().map(row => row.name)).toEqual(["Alpha", "Beta"]);
    table.setSortColumnDirection(0, "desc");
    expect(entry.direction).toBe("desc");
    expect(sortedRows().map(row => row.name)).toEqual(["Beta", "Alpha"]);
    await nextTick();
    expect(table.order[0]).toBe(entry);
    expect(dataManager).not.toHaveBeenCalled();
  });

  it("cycles multi-sort and observes direct owner removal without feedback loads", async () => {
    const { owner, table, dataManager } = setup([]);
    table.multiColumnSort(table.tableFields[0]);
    const entry = owner.sortOrder[0];
    expect(entry.direction).toBe("asc");
    table.multiColumnSort(table.tableFields[1]);
    expect(owner.sortOrder.map(item => item.field)).toEqual(["name", "rank"]);
    table.multiColumnSort(table.tableFields[0]);
    expect(entry.direction).toBe("desc");
    table.multiColumnSort(table.tableFields[0]);
    expect(owner.sortOrder.map(item => item.field)).toEqual(["rank"]);
    owner.sortOrder.splice(0, 1);
    expect(table.order).toHaveLength(0);
    await nextTick();
    expect(dataManager).not.toHaveBeenCalled();
  });

  it("SINGER-004 truncates multiSort=false and restores the source after a detached owner push", async () => {
    const { owner, table, dataManager } = setup([
      { field: "name", sortField: "name", direction: "desc" },
      { field: "rank", sortField: "rank", direction: "asc" }
    ]);
    const array = owner.sortOrder;
    const entry = array[0];
    owner.multiSort = false;
    await nextTick();
    expect(array).toHaveLength(1);
    expect(array[0]).toBe(entry);
    expect(dataManager).toHaveBeenCalledTimes(1);
    table.clearSortOrder();
    const cleared = table.order;
    expect(cleared).not.toBe(array);
    expect(cleared).toHaveLength(0);
    expect(isReactive(cleared)).toBe(true);
    expect(array).toEqual([entry]);
    table.singleColumnSort(table.tableFields[1]);
    expect(cleared[0]).toMatchObject({ field: "rank", direction: "asc" });
    expect(entry.direction).toBe("desc");
    array.push({ field: "name", direction: "desc" });
    await nextTick();
    expect(table.order).toBe(array);
    expect(table.sortOrder).toBe(array);
    expect(dataManager).toHaveBeenCalledTimes(1);
    table.callDataManager();
    expect(dataManager.mock.calls[1][0]).toBe(array);
    owner.sortOrder = [{ field: "name", direction: "asc" }];
    await nextTick();
    expect(table.order).toBe(owner.sortOrder);
  });

  it("adopts parent replacement, normalizes synchronously and isolates the old array", async () => {
    const { owner, table, dataManager } = setup();
    const previous = owner.sortOrder;
    owner.sortOrder = [{ field: "rank", direction: "desc" }];
    await nextTick();
    const replacement = owner.sortOrder;
    expect(table.order).toBe(replacement);
    expect(replacement[0].sortField).toBe("rank");
    table.setSortColumnDirection(0, "asc");
    expect(replacement[0].direction).toBe("asc");
    expect(previous[0].direction).toBe("desc");
    previous.splice(0);
    expect(table.order).toHaveLength(1);
    expect(dataManager).not.toHaveBeenCalled();
  });

  it.each(["parent render", "owner push"])("SINGER-004 exposes local sortOrder and restores input on %s", async action => {
    const owner = reactive({ sortOrder: [{ field: "name", sortField: "name", direction: "desc" }], marker: 0 });
    const rowClass = vi.fn(() => "row");
    const warnings = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const dataManager = vi.fn(() => rows);
    const tableProps = { fields, data: rows, rowClass, dataManager, apiMode: false, loadOnStart: false };
    const parent = mount(defineComponent({ render: () => h("div", [
      h("span", String(owner.marker)),
      h(Vuetable, { ...tableProps, sortOrder: owner.sortOrder })
    ]) }));
    wrappers.push(parent);
    const table = parent.findComponent(Vuetable).vm;
    const source = owner.sortOrder;
    await nextTick();
    table.clearSortOrder();
    const local = table.order;
    table.singleColumnSort(table.tableFields[1]);
    expect(table.sortOrder).toBe(local);
    expect(table.sortOrder[0]).toMatchObject({ field: "rank", direction: "asc" });
    expect(table.$props.sortOrder).toBe(source);
    expect(source[0].direction).toBe("desc");
    await nextTick();
    expect(table.sortOrder).toBe(local);
    if (action === "parent render") owner.marker++;
    else source.push({ field: "rank", sortField: "rank", direction: "desc" });
    await nextTick();
    expect(table.sortOrder).toBe(source);
    expect(table.order).toBe(source);
    expect(table.getSortParam()).toBe(action === "parent render" ? "name|desc" : "name|desc,rank|desc");
    expect(dataManager).not.toHaveBeenCalled();
    rowClass.mockClear();
    for (let marker = 2; marker <= 6; marker++) {
      owner.marker = marker;
      await nextTick();
    }
    expect(rowClass).not.toHaveBeenCalled();
    expect(warnings).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    warnings.mockRestore();
    errors.mockRestore();
  });

  it("SINGER-004 removes unmounted tables from shared parent update synchronization", async () => {
    const owner = reactive({ showFirst: true, marker: 0, sortOrder: [{ field: "name", sortField: "name", direction: "desc" }] });
    const tableProps = { fields, data: rows, apiMode: false, loadOnStart: false };
    const parent = mount(defineComponent({ render: () => h("div", [
      h("span", String(owner.marker)),
      owner.showFirst ? h(Vuetable, { ...tableProps, key: "first", sortOrder: owner.sortOrder }) : null,
      h(Vuetable, { ...tableProps, key: "second", sortOrder: owner.sortOrder })
    ]) }));
    wrappers.push(parent);
    const [first, second] = parent.findAllComponents(Vuetable).map(wrapper => wrapper.vm);
    first.clearSortOrder();
    second.clearSortOrder();
    owner.marker++;
    await nextTick();
    expect(first.sortOrder).toBe(owner.sortOrder);
    expect(second.sortOrder).toBe(owner.sortOrder);
    owner.showFirst = false;
    await nextTick();
    first.clearSortOrder();
    const removedOrder = first.order;
    second.clearSortOrder();
    owner.marker++;
    await nextTick();
    expect(first.order).toBe(removedOrder);
    expect(second.sortOrder).toBe(owner.sortOrder);
    owner.showFirst = true;
    await nextTick();
    const remounted = parent.findAllComponents(Vuetable)[0].vm;
    remounted.clearSortOrder();
    owner.marker++;
    await nextTick();
    expect(remounted.sortOrder).toBe(owner.sortOrder);
  });

  it("SINGER-004 retains the local default order when no parent sortOrder input exists", async () => {
    const owner = reactive({ marker: 0 });
    const tableProps = { fields, data: rows, apiMode: false, loadOnStart: false };
    const parent = mount(defineComponent({ render: () => h("div", [
      h("span", String(owner.marker)), h(Vuetable, tableProps)
    ]) }));
    wrappers.push(parent);
    const table = parent.findComponent(Vuetable).vm;
    table.singleColumnSort(table.tableFields[0]);
    table.clearSortOrder();
    const local = table.order;
    table.singleColumnSort(table.tableFields[1]);
    await nextTick();
    owner.marker++;
    await nextTick();
    expect(table.sortOrder).toBe(local);
    expect(table.getSortParam()).toBe("rank|asc");
  });

  it("keeps reload, refresh, reset events and data-manager calls bounded", async () => {
    const { owner, table, wrapper, dataManager } = setup();
    const array = owner.sortOrder;
    table.currentPage = 3;
    table.reload();
    expect(table.currentPage).toBe(3);
    expect(dataManager).toHaveBeenCalledTimes(1);
    table.refresh();
    expect(table.currentPage).toBe(1);
    expect(dataManager).toHaveBeenCalledTimes(2);
    table.resetData();
    expect(table.tableData).toBeNull();
    expect(table.tablePagination).toBeNull();
    expect(wrapper.findComponent(Vuetable).emitted("vuetable:data-reset")).toHaveLength(1);
    expect(table.order).toBe(array);
    table.clearSortOrder();
    const cleared = table.order;
    table.addSortColumn(table.tableFields[0]);
    table.callDataManager();
    await nextTick();
    expect(dataManager).toHaveBeenCalledTimes(3);
    expect(table.order).toBe(cleared);
    expect(cleared).not.toBe(array);
    expect(dataManager.mock.calls[2][0]).toBe(cleared);
  });
});

describe("T4-VUETABLE-002 immutable sort-order compatibility", () => {
  const wrappers: ReturnType<typeof mount>[] = [];
  const fields = [{ name: "name", sortField: "name" }, { name: "rank", sortField: "rank" }];
  const rows = [{ id: 1, name: "Beta", rank: 1 }, { id: 2, name: "Alpha", rank: 2 }];
  const cases = [
    { name: "readonly array", wrap: (source: any[]) => readonly(source) },
    { name: "shallowReadonly array", wrap: (source: any[]) => shallowReadonly(source) },
    { name: "readonly entry", wrap: (source: any[]) => [readonly(source[0]), source[1]] },
    { name: "shallowReadonly entry", wrap: (source: any[]) => [shallowReadonly(source[0]), source[1]] },
    { name: "later readonly entry", wrap: (source: any[]) => [source[0], readonly(source[1])] },
    { name: "frozen array", wrap: (source: any[]) => Object.freeze(source) },
    { name: "frozen entry", wrap: (source: any[]) => [Object.freeze(source[0]), source[1]] },
    { name: "later frozen entry", wrap: (source: any[]) => [source[0], Object.freeze(source[1])] },
    { name: "frozen array and entries", wrap: (source: any[]) => Object.freeze(source.map(entry => Object.freeze(entry))) }
  ];

  function setup (initial: readonly any[]) {
    const owner = shallowReactive({ sortOrder: initial, multiSort: true, marker: "initial" });
    const dataManager = vi.fn<(order: any[]) => any[]>(order => {
      const sort = order[0];
      return sort ? [...rows].sort((left, right) => {
        const comparison = String(left[sort.field as "name"]).localeCompare(String(right[sort.field as "name"]));
        return sort.direction === "asc" ? comparison : -comparison;
      }) : [...rows];
    });
    const wrapper = mount(defineComponent({
      render: () => h(Vuetable, {
        fields, apiMode: false, loadOnStart: false, dataManager,
        sortOrder: owner.sortOrder, multiSort: owner.multiSort, class: owner.marker
      })
    }));
    wrappers.push(wrapper);
    return { owner, wrapper, table: wrapper.findComponent(Vuetable).vm, dataManager };
  }

  afterEach(() => {
    wrappers.splice(0).forEach(wrapper => wrapper.unmount());
    vi.restoreAllMocks();
  });

  it.each(cases)("isolates all entries for $name while keeping sorting reactive and loads bounded", async ({ wrap }) => {
    const source = [{ field: "name", direction: "desc" }, { field: "rank", direction: "asc" }];
    const input = wrap(source);
    const warnings = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { owner, wrapper, table, dataManager } = setup(input);
    const active = table.order;
    expect(active).not.toBe(input);
    expect(isReactive(active)).toBe(true);
    input.forEach((entry, index) => {
      expect(active[index]).not.toBe(entry);
      expect(active[index]).not.toBe(source[index]);
      expect(isReactive(active[index])).toBe(true);
    });
    expect(active.map((entry: any) => entry.sortField)).toEqual(["name", "rank"]);
    expect(wrapper.find("th").classes()).toContain("sorted-desc");
    table.orderBy(table.tableFields[0], {});
    expect(active[0].direction).toBe("asc");
    expect(dataManager.mock.calls[0][0]).toBe(active);
    expect(table.tableData.map((row: any) => row.name)).toEqual(["Alpha", "Beta"]);
    await nextTick();
    expect(wrapper.find("th").classes()).toContain("sorted-asc");
    expect(wrapper.findAll("tbody tr").map(row => row.find("td").text())).toEqual(["Alpha", "Beta"]);
    owner.marker = "unrelated-rerender";
    await nextTick();
    expect(table.order).toBe(active);
    expect(active[0].direction).toBe("asc");
    table.setSortColumnDirection(0, "desc");
    table.addSortColumn(table.tableFields[1]);
    table.removeSortColumn(0);
    table.singleColumnSort(table.tableFields[0]);
    expect(active[0]).toMatchObject({ field: "name", direction: "asc" });
    table.clearSortOrder();
    const cleared = table.order;
    expect(cleared).not.toBe(active);
    expect(cleared).toHaveLength(0);
    expect(isReactive(cleared)).toBe(true);
    expect(active).toHaveLength(1);
    table.multiColumnSort(table.tableFields[0]);
    table.multiColumnSort(table.tableFields[1]);
    table.multiColumnSort(table.tableFields[0]);
    expect(cleared[0].direction).toBe("desc");
    table.multiColumnSort(table.tableFields[0]);
    expect(cleared.map((entry: any) => entry.field)).toEqual(["rank"]);
    table.multiColumnSort(table.tableFields[0]);
    owner.multiSort = false;
    await nextTick();
    const restored = table.order;
    expect(cleared).toHaveLength(2);
    expect(restored).not.toBe(cleared);
    expect(restored).toHaveLength(1);
    expect(dataManager).toHaveBeenCalledTimes(2);
    table.clearSortOrder();
    const clearedAgain = table.order;
    table.orderBy(table.tableFields[0], {});
    await nextTick();
    expect(table.order).toBe(clearedAgain);
    expect(clearedAgain).not.toBe(cleared);
    expect(wrapper.find("th").classes()).toContain("sorted-asc");
    expect(dataManager).toHaveBeenCalledTimes(3);
    expect(dataManager.mock.calls.map(([order]) => order)).toEqual([active, restored, clearedAgain]);
    expect(input).toEqual([{ field: "name", direction: "desc" }, { field: "rank", direction: "asc" }]);
    expect(source).toEqual([{ field: "name", direction: "desc" }, { field: "rank", direction: "asc" }]);
    expect(warnings).not.toHaveBeenCalled();
  });

  it("synchronously rebinds mutable, immutable and replacement immutable arrays without writeback", async () => {
    const initial = reactive([{ field: "name", direction: "desc" }]);
    const { owner, table, dataManager } = setup(initial);
    expect(table.order).toBe(initial);
    const normalized: string[] = [];
    const stop = watch(() => table.$props.sortOrder, () => {
      normalized.push(table.order[0].sortField);
      table.orderBy(table.tableFields[0], {});
    }, { flush: "sync" });
    const immutable = shallowReadonly([{ field: "rank", direction: "desc" }]);
    owner.sortOrder = immutable;
    await nextTick();
    const firstFallback = table.order;
    expect(firstFallback).not.toBe(immutable);
    expect(firstFallback[0]).toMatchObject({ field: "name", sortField: "name", direction: "asc" });
    expect(immutable[0]).toEqual({ field: "rank", direction: "desc" });
    const nextImmutable = Object.freeze([{ field: "rank", direction: "asc" }]);
    owner.sortOrder = nextImmutable;
    await nextTick();
    const secondFallback = table.order;
    expect(secondFallback).not.toBe(firstFallback);
    expect(secondFallback).not.toBe(nextImmutable);
    expect(secondFallback[0]).not.toBe(nextImmutable[0]);
    expect(nextImmutable[0]).toEqual({ field: "rank", direction: "asc" });
    const mutable = reactive([{ field: "name", direction: "desc" }]);
    const entry = mutable[0];
    owner.sortOrder = mutable;
    await nextTick();
    expect(table.order).toBe(mutable);
    expect(table.order[0]).toBe(entry);
    expect(entry).toEqual({ field: "name", sortField: "name", direction: "asc" });
    expect(normalized).toEqual(["rank", "rank", "name"]);
    expect(dataManager).toHaveBeenCalledTimes(3);
    expect(dataManager.mock.calls.map(([order]) => order)).toEqual([firstFallback, secondFallback, mutable]);
    firstFallback.splice(0);
    secondFallback.splice(0);
    initial.splice(0);
    expect(table.order).toHaveLength(1);
    stop();
  });
});

describe("T4-VUETABLE-005 mutable non-deep-reactive sorting", () => {
  const cases = [
    { name: "plain array and entries", wrap: (source: any[]) => source },
    { name: "shallowReactive array and plain entries", wrap: (source: any[]) => shallowReactive(source) },
    { name: "deepReactive array and shallowReactive entries", wrap: (source: any[]) => reactive(source.map(entry => shallowReactive(entry))) },
    { name: "deepReactive array and markRaw entries", wrap: (source: any[]) => reactive(source.map(entry => markRaw(entry))) },
    { name: "shallowReactive array and markRaw entries", wrap: (source: any[]) => shallowReactive(source.map(entry => markRaw(entry))) }
  ];

  it.each(cases)("updates rendered classes and icons without replacing $name", async ({ wrap }) => {
    const input = wrap([{ field: "name", sortField: "name", direction: "desc" }]);
    const entry = input[0];
    let observedDirection: string | undefined;
    const snapshots: (string | undefined)[] = [];
    const dataManager = vi.fn((order: any[]) => {
      expect(order).toBe(input);
      expect(observedDirection).toBe(order[0]?.direction);
      snapshots.push(order[0]?.direction);
      return [{ id: 1, name: "Alpha", rank: 1 }];
    });
    const wrapper = mount(Vuetable, { props: {
      fields: [{ name: "name", sortField: "name" }, { name: "rank", sortField: "rank" }],
      sortOrder: input, multiSort: true, apiMode: false, loadOnStart: false, dataManager
    } });
    const table = wrapper.vm;
    const stop = watch(() => table.order[0]?.direction, value => { observedDirection = value; }, { immediate: true, flush: "sync" });
    const assertHeader = (index: number, direction?: string) => {
      const header = wrapper.findAll("th")[index];
      expect(header.classes().includes("sorted-asc")).toBe(direction === "asc");
      expect(header.classes().includes("sorted-desc")).toBe(direction === "desc");
      expect(header.find(".sort-icon").classes()).toContain(direction === "asc" ? "up" : direction === "desc" ? "down" : "grey");
    };
    try {
      assertHeader(0, "desc");
      table.orderBy(table.tableFields[0], {});
      expect(entry.direction).toBe("asc");
      expect(table.order).toBe(input);
      expect(input[0]).toBe(entry);
      await nextTick();
      assertHeader(0, "asc");
      table.orderBy(table.tableFields[0], {});
      await nextTick();
      assertHeader(0, "desc");
      table.setSortColumnDirection(0, "asc");
      await nextTick();
      assertHeader(0, "asc");
      table.removeSortColumn(0);
      await nextTick();
      assertHeader(0);
      table.addSortColumn(table.tableFields[1], "desc");
      await nextTick();
      assertHeader(1, "desc");
      const retained = input[0];
      table.singleColumnSort(table.tableFields[0]);
      expect(input[0]).toBe(retained);
      await nextTick();
      assertHeader(0, "asc");
      assertHeader(1);
      input[0].sortField = "";
      table.setSortColumnDirection(0, "desc");
      await nextTick();
      assertHeader(0);
      table.normalizeSortOrder();
      await nextTick();
      assertHeader(0, "desc");
      table.multiColumnSort(table.tableFields[1]);
      await nextTick();
      assertHeader(1, "asc");
      await wrapper.setProps({ multiSort: false });
      expect(input).toHaveLength(1);
      assertHeader(1);
      table.clearSortOrder();
      const cleared = table.order;
      await nextTick();
      assertHeader(0);
      table.singleColumnSort(table.tableFields[0]);
      await nextTick();
      assertHeader(0, "asc");
      expect(table.order).toBe(cleared);
      expect(cleared).not.toBe(input);
      expect(input[0]).toMatchObject({ field: "name", direction: "desc" });
      expect(snapshots).toEqual(["asc", "desc", "desc"]);
      expect(dataManager).toHaveBeenCalledTimes(3);
    } finally {
      stop();
      wrapper.unmount();
    }
  });
});

describe("sort parameter before normalization", () => {
  function setup (props: Record<string, any> = {}) {
    const owner = reactive({ sortOrder: [] as any[] });
    const requests: any[] = [];
    const wrapper = mount(defineComponent({
      render: () => h(Vuetable as any, {
        fields: ["name"], apiUrl: "/records", loadOnStart: false, paginationPath: "", sortOrder: owner.sortOrder,
        httpFetch: (_url: string, options: any) => { requests.push(options.params.sort); return Promise.resolve({ data: { data: [] } }); },
        ...props
      })
    }));
    return { owner, requests, wrapper, table: wrapper.findComponent(Vuetable).vm as any };
  }

  it("falls back to the field name when an in-place push is refreshed immediately", () => {
    const { owner, requests, wrapper, table } = setup();
    owner.sortOrder.push({ field: "name", direction: "asc" }, { field: "rank", sortField: "score", direction: "desc" });
    table.refresh();
    expect(requests).toEqual(["name|asc,score|desc"]);
    expect(owner.sortOrder[0]).toEqual({ field: "name", direction: "asc" });
    wrapper.unmount();
  });

  it("passes the untouched owner order to a custom sortParams callback", () => {
    const sortParams = vi.fn<(order: any[]) => string>(order => order.map(item => Object.keys(item).join("+")).join(","));
    const { owner, requests, wrapper, table } = setup({ sortParams });
    owner.sortOrder.push({ field: "name", direction: "asc" });
    const [entry] = owner.sortOrder;
    table.refresh();
    expect(requests).toEqual(["field+direction"]);
    expect(sortParams.mock.calls[0][0]).toBe(owner.sortOrder);
    expect(sortParams.mock.calls[0][0][0]).toBe(entry);
    wrapper.unmount();
  });
});
