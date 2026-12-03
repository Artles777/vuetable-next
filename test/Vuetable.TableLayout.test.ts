import { enableAutoUnmount, mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { parse } from "@vue/compiler-sfc";
import legacyCompiler from "vue-template-compiler/build.js";
import Vuetable from "../src/components/Vuetable.vue";
import VuetableColumn from "../src/components/VuetableColumn";

enableAutoUnmount(afterEach);
const rows = [{ id: 1, name: "Ada", amount: 12, extra: "X" }];
const fields = [
  { name: "id", group: "Identity" },
  { name: "name", group: "Identity" },
  { name: "amount", group: "Money" },
  { name: "extra", group: "Identity" }
];

describe("table layout and contiguous groups", () => {
  it.each(["queued", "pending"])("does not recreate header refresh timers after teardown (%s)", async mode => {
    vi.useFakeTimers();
    const wrapper = mount(Vuetable, { props: { apiMode: false, fields: ["id"], data: [{ id: 1 }], loadOnStart: false, tableHeight: "100px" } });
    const updateHeader = (wrapper.vm as any).updateHeader;
    try {
      await nextTick();
      await vi.runAllTimersAsync();
      if (mode === "queued") (wrapper.vm as any).setData({ data: [{ id: 2 }] });
      else updateHeader();
      expect(vi.getTimerCount()).toBe(mode === "queued" ? 0 : 1);
      wrapper.unmount();
      expect(vi.getTimerCount()).toBe(0);
      await nextTick();
      expect(vi.getTimerCount()).toBe(0);
      updateHeader();
      expect(vi.getTimerCount()).toBe(0);
    } finally { wrapper.unmount(); vi.clearAllTimers(); vi.useRealTimers(); }
  });

  it("debounces header measurements until 80ms after the last row update", async () => {
    vi.useFakeTimers();
    const wrapper = mount(Vuetable, { props: { apiMode: false, fields: ["height"], data: [{ id: 1, height: 40 }], loadOnStart: false, tableHeight: "100px" } });
    const body = wrapper.find(".vuetable-body-wrapper").element as HTMLElement;
    Object.defineProperties(body, {
      clientHeight: { configurable: true, value: 100 },
      scrollHeight: { configurable: true, get: () => Number(body.querySelector("tbody td")?.textContent || 0) }
    });
    try {
      await nextTick();
      await vi.runAllTimersAsync();
      const before = wrapper.emitted("vuetable:scrollbar-visible")?.length || 0;
      await wrapper.setProps({ data: [{ id: 1, height: 120 }] });
      await nextTick();
      await nextTick();
      expect(vi.getTimerCount()).toBe(2);
      await vi.advanceTimersByTimeAsync(70);
      await wrapper.setProps({ data: [{ id: 1, height: 180 }] });
      await nextTick();
      await nextTick();
      expect(vi.getTimerCount()).toBe(2);
      await vi.advanceTimersByTimeAsync(10);
      expect(wrapper.emitted("vuetable:scrollbar-visible")?.slice(before)).toEqual([]);
      await vi.advanceTimersByTimeAsync(69);
      expect(wrapper.emitted("vuetable:scrollbar-visible")?.slice(before)).toEqual([]);
      await vi.advanceTimersByTimeAsync(1);
      await nextTick();
      expect(wrapper.emitted("vuetable:scrollbar-visible")?.slice(before)).toEqual([[true]]);
      await vi.runAllTimersAsync();
      await nextTick();
      expect(vi.getTimerCount()).toBe(0);
    } finally { wrapper.unmount(); vi.clearAllTimers(); vi.useRealTimers(); }
  });

  it.each([null, "200px"])("emits once for initial fixed mount and each height transition (initial=%s)", async tableHeight => {
    const wrapper = mount(Vuetable, { props: { apiMode: false, fields: ["id"], data: [{ id: 1 }], loadOnStart: false, tableHeight } });
    await nextTick();
    await nextTick();
    expect(wrapper.emitted("vuetable:scrollbar-visible")?.length || 0).toBe(tableHeight === null ? 0 : 1);
    for (const height of tableHeight === null ? ["100px", "140px", null] : ["240px", null, "200px"]) {
      const before = wrapper.emitted("vuetable:scrollbar-visible")?.length || 0;
      await wrapper.setProps({ tableHeight: height });
      await nextTick();
      await nextTick();
      expect(wrapper.emitted("vuetable:scrollbar-visible")?.slice(before)).toEqual([[false]]);
    }
  });

  it.each([null, "100px"])("refreshes same-length array replacements after row height changes (height=%s)", async tableHeight => {
    vi.useFakeTimers();
    const wrapper = mount(Vuetable, { props: { apiMode: false, fields: ["height"], data: [{ id: 1, height: 40 }], loadOnStart: false, tableHeight } });
    const body = wrapper.find(".vuetable-body-wrapper").element as HTMLElement;
    Object.defineProperties(body, {
      clientHeight: { configurable: true, value: 100 },
      scrollHeight: { configurable: true, get: () => Number(body.querySelector("tbody td")?.textContent || 0) }
    });
    try {
      await nextTick();
      await vi.runAllTimersAsync();
      expect((wrapper.vm as any).scrollVisible).toBe(false);
      for (const height of [180, 40]) {
        await wrapper.setProps({ data: [{ id: 1, height }] });
        await nextTick();
        await nextTick();
        expect(wrapper.find("tbody td").text()).toBe(String(height));
        const timers = vi.getTimerCount();
        await vi.runAllTimersAsync();
        await nextTick();
        const visible = tableHeight !== null && height > 100;
        expect((wrapper.vm as any).scrollVisible).toBe(visible);
        expect(timers).toBe(tableHeight === null ? 0 : 2);
        expect(wrapper.findAll(".vuetable-head-wrapper col.vuetable-col-gutter")).toHaveLength(visible ? 1 : 0);
      }
    } finally { wrapper.unmount(); vi.clearAllTimers(); vi.useRealTimers(); }
  });

  it.each([[null, "api"], ["100px", "api"], [null, "object"], ["100px", "object"]])("coalesces scrollbar refresh events per data load (height=%s, mode=%s)", async (tableHeight, mode) => {
    vi.useFakeTimers();
    const wrapper = mount(Vuetable, { props: { apiMode: mode === "api", fields: ["id"], loadOnStart: false, tableHeight } });
    const body = wrapper.find(".vuetable-body-wrapper").element as HTMLElement;
    Object.defineProperties(body, {
      clientHeight: { configurable: true, value: 100 },
      scrollHeight: { configurable: true, get: () => body.querySelectorAll("tbody > tr").length * 40 }
    });
    try {
      await nextTick();
      await vi.runAllTimersAsync();
      for (const count of [4, 1]) {
        const before = wrapper.emitted("vuetable:scrollbar-visible")?.length || 0;
        const payload = { data: Array.from({ length: count }, (_, index) => ({ id: index + 1 })), links: { pagination: { current_page: 1, last_page: 1, total: count, per_page: count, from: 1, to: count } } };
        if (mode === "api") (wrapper.vm as any).loadSuccess({ data: payload });
        else await wrapper.setProps({ data: payload });
        await nextTick();
        await nextTick();
        expect(wrapper.findAll("tbody > tr")).toHaveLength(count);
        const timers = vi.getTimerCount();
        await vi.runAllTimersAsync();
        await nextTick();
        expect(wrapper.emitted("vuetable:scrollbar-visible")?.slice(before)).toEqual([[count > 2]]);
        expect(timers).toBe(tableHeight === null ? 1 : 2);
      }
    } finally { wrapper.unmount(); vi.clearAllTimers(); vi.useRealTimers(); }
  });

  it.each([[null, "replacement"], ["100px", "replacement"], [null, "in-place"], ["100px", "in-place"]])("refreshes array-data scrollbar visibility only for fixed headers (height=%s, mode=%s)", async (tableHeight, mode) => {
    vi.useFakeTimers();
    const data = ref([{ id: 1 }]);
    const wrapper = mount(Vuetable, { props: { apiMode: false, fields: ["id"], data: data.value, loadOnStart: false, tableHeight } });
    const body = wrapper.find(".vuetable-body-wrapper").element as HTMLElement;
    Object.defineProperties(body, {
      clientHeight: { configurable: true, value: 100 },
      scrollHeight: { configurable: true, get: () => body.querySelectorAll("tbody > tr").length * 40 }
    });
    try {
      await nextTick();
      await vi.runAllTimersAsync();
      expect((wrapper.vm as any).scrollVisible).toBe(false);
      if (mode === "replacement") await wrapper.setProps({ data: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }] });
      else data.value.push({ id: 2 }, { id: 3 }, { id: 4 });
      await nextTick();
      await nextTick();
      expect(wrapper.findAll("tbody > tr")).toHaveLength(4);
      const growthTimers = vi.getTimerCount();
      await vi.runAllTimersAsync();
      await nextTick();
      expect((wrapper.vm as any).scrollVisible).toBe(tableHeight !== null);
      expect(growthTimers).toBe(tableHeight === null ? 0 : 2);
      expect(wrapper.findAll(".vuetable-head-wrapper col.vuetable-col-gutter")).toHaveLength(tableHeight === null ? 0 : 1);
      if (mode === "replacement") await wrapper.setProps({ data: [{ id: 1 }] });
      else data.value.splice(1);
      await nextTick();
      await nextTick();
      expect(wrapper.findAll("tbody > tr")).toHaveLength(1);
      const shrinkTimers = vi.getTimerCount();
      await vi.runAllTimersAsync();
      await nextTick();
      expect((wrapper.vm as any).scrollVisible).toBe(false);
      expect(shrinkTimers).toBe(tableHeight === null ? 0 : 2);
      expect(wrapper.findAll(".vuetable-head-wrapper col.vuetable-col-gutter")).toHaveLength(0);
    } finally { wrapper.unmount(); vi.clearAllTimers(); vi.useRealTimers(); }
  });

  it.each([null, "group"])("keeps fixed header and body on the same table layout (groupBy=%s)", async groupBy => {
    const wrapper = mount(Vuetable, { props: { apiMode: false, fields: fields.map(field => ({ ...field, width: "130px" })), data: rows, loadOnStart: false, groupBy } });
    expect(wrapper.find(".vuetable-body-wrapper table").classes()).not.toContain("fixed-header");
    await wrapper.setProps({ tableHeight: "200px" });
    const header = wrapper.find(".vuetable-head-wrapper table");
    const body = wrapper.find(".vuetable-body-wrapper table");
    expect(header.classes()).toContain("fixed-header");
    expect(body.classes()).toContain("fixed-header");
    expect(header.findAll("col").map(column => column.attributes("style"))).toEqual(body.findAll("col").map(column => column.attributes("style")));
    await nextTick();
    (wrapper.vm as any).scrollVisible = true;
    await nextTick();
    expect(header.findAll("col:not(.vuetable-col-gutter)").map(column => column.attributes("style"))).toEqual(body.findAll("col").map(column => column.attributes("style")));
    expect(header.findAll("colgroup").length).toBe(body.findAll("colgroup").length + (groupBy ? 1 : 0));
  });

  it.each([null, "200px"])("synchronizes and cleans up fixed-header scrolling through height toggles (initial=%s)", async initialHeight => {
    const add = vi.spyOn(HTMLElement.prototype, "addEventListener");
    const remove = vi.spyOn(HTMLElement.prototype, "removeEventListener");
    const wrapper = mount(Vuetable, { props: { apiMode: false, fields, data: rows, loadOnStart: false, tableHeight: initialHeight } });
    const body = wrapper.find(".vuetable-body-wrapper").element as HTMLElement;
    Object.defineProperties(body, { scrollHeight: { configurable: true, value: 200 }, clientHeight: { configurable: true, value: 100 } });
    const count = (spy: typeof add) => spy.mock.calls.filter((args, index) => args[0] === "scroll" && spy.mock.instances[index] === body).length;
    try {
      await nextTick();
      body.scrollLeft = 64;
      if (initialHeight) {
        body.dispatchEvent(new Event("scroll"));
        expect((wrapper.find(".vuetable-head-wrapper").element as HTMLElement).scrollLeft).toBe(64);
        await wrapper.setProps({ tableHeight: null });
        await nextTick();
      }
      const before = count(add);
      await wrapper.setProps({ tableHeight: "220px" });
      const header = wrapper.find(".vuetable-head-wrapper").element as HTMLElement;
      expect(header.scrollLeft).toBe(64);
      expect((wrapper.vm as any).scrollBarWidth).toBe("0px");
      expect(count(add)).toBe(before + 1);
      body.scrollLeft = 80;
      body.dispatchEvent(new Event("scroll"));
      expect(header.scrollLeft).toBe(80);
      await nextTick();
      expect((wrapper.vm as any).scrollVisible).toBe(true);
      await wrapper.setProps({ tableHeight: "240px" });
      expect(count(add)).toBe(before + 1);
      await wrapper.setProps({ tableHeight: null });
      expect(count(remove)).toBe(count(add));
      body.scrollLeft = 96;
      body.dispatchEvent(new Event("scroll"));
      expect(header.scrollLeft).toBe(80);
      await wrapper.setProps({ tableHeight: "220px" });
      expect((wrapper.find(".vuetable-head-wrapper").element as HTMLElement).scrollLeft).toBe(96);
      wrapper.unmount();
      expect(count(remove)).toBe(count(add));
    } finally { wrapper.unmount(); add.mockRestore(); remove.mockRestore(); }
  });

  it.each([false, true])("keeps exact compiled Vue 2 header/footer slot text without inter-outlet whitespace (fixed=%s)", fixed => {
    const LegacyVue = createRequire(import.meta.url)("vue2");
    const { descriptor } = parse(readFileSync("src/components/Vuetable.vue", "utf8"));
    const headers = descriptor.template!.content.match(/<thead(?:\s[^>]*)?>[\s\S]*?<\/thead>/g)!;
    const footer = descriptor.template!.content.match(/<tfoot>[\s\S]*?<\/tfoot>/)![0];
    const compiled = legacyCompiler.compileToFunctions(`<table>${headers[fixed ? 0 : 1]}${footer}</table>`);
    const Child = {
      ...compiled,
      components: {
        SlotOutlet: {
          functional: true, props: ["content", "scope"],
          render: (_element: any, context: any) => context.props.content?.(context.props.scope) ?? context.scopedSlots.default?.()
        }
      },
      data: () => ({ isFixedHeader: fixed, headerRows: [], scrollVisible: false, tableContext: { tableLayout: { groups: [], fields: ["id", "name"] } } }),
      methods: { getSlot (this: any, name: string) { return this.$scopedSlots[name]; } }
    };
    const host = new LegacyVue({ render (element: any) {
      return element(Child, { scopedSlots: {
        tableHeader: ({ fields }: any) => element("tr", [element("th", `header:first:${fields.length}`)]),
        tableFooter: ({ fields }: any) => element("tr", [element("td", `footer:first:${fields.length}`)])
      } });
    } }).$mount();
    try {
      expect(host.$el.querySelector("thead").textContent).toBe("header:first:2");
      expect(host.$el.querySelector("tfoot").textContent).toBe("footer:first:2");
    } finally { host.$destroy(); }
  });

  it("does not compile whitespace nodes between default group cells and the gutter", () => {
    const { descriptor } = parse(readFileSync("src/components/Vuetable.vue", "utf8"));
    const { ast } = legacyCompiler.compile(descriptor.template!.content);
    const groupRows: any[] = [];
    function visit (node: any) {
      if (node.tag === "tr" && node.attrsMap?.class === "vuetable-header-groups") groupRows.push(node);
      node.children?.forEach(visit);
      node.ifConditions?.slice(1).forEach((condition: any) => visit(condition.block));
    }
    visit(ast);
    expect(groupRows).toHaveLength(2);
    expect(groupRows.map(row => row.children.filter((child: any) => child.type === 3 && child.text.trim() === "").length)).toEqual([0, 0]);
  });

  it.each([false, true])("tracks newly added own group metadata while excluding inherited labels (inherited=%s)", async inherited => {
    const wrapper = mount(Vuetable, { props: { apiMode: false, data: rows, fields: ["id", { name: "name", group: "G" }] } });
    const table = wrapper.vm as any;
    if (inherited) Object.setPrototypeOf(table.tableFields[0], { group: "Inherited" });
    await wrapper.setProps({ groupBy: "group" });
    expect(table.tableContext.tableLayout.groups.map((group: any) => group.value)).toEqual([null, "G"]);
    expect(wrapper.findAll("colgroup")).toHaveLength(2);
    table.tableFields[0].group = "G";
    await nextTick();
    expect(table.tableContext.tableLayout.groups.map((group: any) => [group.value, group.colspan])).toEqual([["G", 2]]);
    expect(wrapper.findAll("colgroup")).toHaveLength(1);
    expect(wrapper.find(".vuetable-header-groups th").attributes("colspan")).toBe("2");
    expect(wrapper.find("tbody td").classes()).toContain("vuetable-group-start");
    expect(wrapper.find("tbody td").classes()).not.toContain("vuetable-group-end");
    expect(wrapper.findAll("tbody td")[1].classes()).toContain("vuetable-group-end");
    expect(wrapper.find("col").classes()).not.toContain("vuetable-group-end");
    expect(wrapper.findAll("thead tr")[1].find("th").classes()).not.toContain("vuetable-group-end");
  });

  it("derives adjacent runs from visible normalized field references", async () => {
    const wrapper = mount(Vuetable, { props: { apiMode: false, data: rows, fields, groupBy: "group" } });
    expect(wrapper.findAll(".vuetable-header-groups th").map(cell => [cell.text(), cell.attributes("colspan")])).toEqual([
      ["Identity", "2"], ["Money", "1"], ["Identity", "1"]
    ]);
    const table = wrapper.vm as any;
    const scope = table.tableContext.tableLayout;
    expect(scope.fields).toBe(table.tableFields);
    expect(scope.visibleFields[0]).toBe(table.tableFields[0]);
    expect(scope.groups.map((group: any) => [group.value, group.startIndex, group.endIndex, group.colspan])).toEqual([
      ["Identity", 0, 1, 2], ["Money", 2, 2, 1], ["Identity", 3, 3, 1]
    ]);
    expect(scope.groups[0].fields[1]).toBe(table.tableFields[1]);
    expect(new Set(scope.groups.map((group: any) => group.key)).size).toBe(3);
    table.hideField(2);
    await nextTick();
    expect(wrapper.findAll(".vuetable-header-groups th").map(cell => [cell.text(), cell.attributes("colspan")])).toEqual([["Identity", "3"]]);
    expect(table.tableContext.tableLayout.columnCount).toBe(3);
  });

  it("normalizes unsupported labels, keeps number/string distinct and escapes labels", () => {
    const values = [1, "1", "", undefined, null, {}, Infinity, NaN, "   ", "<img src=x>"];
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, data: rows, groupBy: "group", fields: values.map((group, index) => ({ name: `field${index}`, group })) }
    });
    expect(wrapper.findAll(".vuetable-header-groups th").map(cell => [cell.text(), cell.attributes("colspan")])).toEqual([
      ["1", "1"], ["1", "1"], ["", "7"], ["<img src=x>", "1"]
    ]);
    expect(wrapper.find(".vuetable-header-groups img").exists()).toBe(false);
  });

  it("uses own metadata only, disables grouping by default and has no row for zero visible columns", async () => {
    const wrapper = mount(Vuetable, { props: { apiMode: false, fields: ["id", "name"], data: rows } });
    expect(wrapper.find(".vuetable-header-groups").exists()).toBe(false);
    expect(wrapper.findAll("colgroup")).toHaveLength(1);
    await wrapper.setProps({ groupBy: "toString" });
    expect(wrapper.find(".vuetable-header-groups th").text()).toBe("");
    const table = wrapper.vm as any;
    expect(table.tableContext.tableLayout.groups[0].value).toBeNull();
    table.hideField(0);
    table.hideField(1);
    await nextTick();
    expect(wrapper.find(".vuetable-header-groups").exists()).toBe(false);
    expect(table.tableContext.tableLayout.columnCount).toBe(0);
  });

  it("does not evaluate a group override while grouping is disabled or all columns are hidden", async () => {
    const override = vi.fn(() => h("tr", { class: "override" }, [h("th", "custom")]));
    const wrapper = mount(Vuetable, { props: { apiMode: false, fields: ["id"], data: rows }, slots: { tableHeaderGroups: override } });
    expect(override).not.toHaveBeenCalled();
    await wrapper.setProps({ groupBy: "group" });
    expect(wrapper.find(".override").exists()).toBe(true);
    override.mockClear();
    (wrapper.vm as any).hideField(0);
    await nextTick();
    expect(wrapper.find(".override").exists()).toBe(false);
    expect(override).not.toHaveBeenCalled();
  });

  it.each([false, true])("surrounds header/footer exactly once and exposes the common scope (fixed=%s)", fixed => {
    const seen: any[] = [];
    const slot = (text: string) => (scope: any) => {
      seen.push(scope);
      return h("tr", { class: text }, [h("th", { colspan: scope.columnCount }, text)]);
    };
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, fields, data: rows, groupBy: "group", tableHeight: fixed ? "200px" : null },
      slots: { beforeHeader: slot("before-header"), afterHeader: slot("after-header"), beforeFooter: slot("before-footer"), tableFooter: slot("footer"), afterFooter: slot("after-footer") }
    });
    expect(wrapper.findAll("thead tr").map(row => row.text())).toEqual(["before-header", "IdentityMoneyIdentity", "IdNameAmountExtra", "after-header"]);
    expect(wrapper.findAll("tfoot tr").map(row => row.text())).toEqual(["before-footer", "footer", "after-footer"]);
    expect(wrapper.findAll("tfoot")).toHaveLength(1);
    expect(seen.length).toBeGreaterThanOrEqual(5);
    expect(seen.every(scope => scope.fields.length === 4 && scope.visibleFields.length === 4 && scope.groups.length === 3 && scope.columnCount === 4 && scope.isFixedHeader === fixed && typeof scope.scrollVisible === "boolean" && typeof scope.scrollBarWidth === "string")).toBe(true);
  });

  it("preserves custom full headers and distinguishes an empty group override", async () => {
    const enabled = ref(true);
    const revision = ref(0);
    const wrapper = mount(defineComponent({ render () {
      const captured = revision.value;
      return h(Vuetable, { apiMode: false, fields, data: rows, groupBy: "group" }, {
        beforeHeader: () => h("tr", { class: "captured" }, [h("th", `${captured}`)]),
        ...enabled.value ? { tableHeaderGroups: () => [] } : {}
      });
    } }));
    expect(wrapper.find(".vuetable-header-groups").exists()).toBe(false);
    expect(wrapper.findAll("thead tr")).toHaveLength(2);
    enabled.value = false;
    revision.value++;
    await nextTick();
    expect(wrapper.find(".vuetable-header-groups").exists()).toBe(true);
    expect(wrapper.find(".captured").text()).toBe("1");
    const replaced = mount(Vuetable, {
      props: { apiMode: false, fields, data: rows, groupBy: "group" },
      slots: { beforeHeader: () => h("tr", [h("th", "before")]), tableHeader: () => h("tr", [h("th", "replacement")]), afterHeader: () => h("tr", [h("th", "after")]) }
    });
    expect(replaced.findAll("thead tr").map(row => row.text())).toEqual(["before", "replacement", "after"]);
  });

  it.each([false, true])("treats a forwarded empty override as present without replacing custom headerRows (fixed=%s)", async fixed => {
    const active = ref(true);
    const CustomHeader = defineComponent({ render () { return h("tr", { class: "custom-header" }, [h("th", "custom-row")]); } });
    const Forwarder = defineComponent({ setup (_props, { slots }) {
      return () => h(Vuetable, { apiMode: false, fields, data: rows, groupBy: "group", tableHeight: fixed ? "200px" : null, headerRows: [CustomHeader] }, {
        ...active.value ? { tableHeaderGroups: () => slots.groups?.() } : {}
      });
    } });
    const wrapper = mount(Forwarder, { slots: { groups: () => [] } });
    expect(wrapper.findAll("thead tr").map(row => row.text())).toEqual(["custom-row"]);
    active.value = false;
    await nextTick();
    expect(wrapper.findAll("thead tr").map(row => row.text())).toEqual(["IdentityMoneyIdentity", "custom-row"]);
    const groupOverride = vi.fn(() => h("tr", [h("th", "group-override")]));
    const replaced = mount(Vuetable, {
      props: { apiMode: false, fields, data: rows, groupBy: "group", tableHeight: fixed ? "200px" : null },
      slots: { tableHeader: () => h("tr", [h("th", "full-header")]), tableHeaderGroups: groupOverride }
    });
    expect(replaced.find("thead").text()).toBe("full-header");
    expect(groupOverride).not.toHaveBeenCalled();
  });

  it("keeps explicit grouping metadata authoritative over matching declarations", () => {
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, fields: [{ name: "id", group: "Explicit" }], data: rows, groupBy: "group" },
      slots: { default: () => h(VuetableColumn, { field: "id", group: "Declaration" }) }
    });
    expect(wrapper.find(".vuetable-header-groups th").text()).toBe("Explicit");
  });

  it("renders real colgroups, original CSS indices, boundaries and a separate fixed gutter", async () => {
    const wrapper = mount(Vuetable, { props: { apiMode: false, fields, data: rows, groupBy: "group", tableHeight: "200px" } });
    const table = wrapper.vm as any;
    table.scrollVisible = true;
    table.scrollBarWidth = "17px";
    table.hideField(0);
    await nextTick();
    const header = wrapper.find(".vuetable-head-wrapper table");
    const body = wrapper.find(".vuetable-body-wrapper table");
    expect(header.findAll("colgroup")).toHaveLength(4);
    expect(body.findAll("colgroup")).toHaveLength(3);
    expect(header.findAll("colgroup")[3].find("col").classes()).toContain("vuetable-col-gutter");
    expect(header.find("col").classes()).toEqual(expect.arrayContaining(["name-1", "vuetable-group-start", "vuetable-group-end"]));
    expect(header.findAll(".vuetable-header-groups th")).toHaveLength(4);
    expect(header.findAll("thead tr")[1].find("th").classes()).toEqual(expect.arrayContaining(["vuetable-group-start", "vuetable-group-end"]));
    expect(body.find("tbody td").classes()).toEqual(expect.arrayContaining(["vuetable-group-start", "vuetable-group-end"]));
  });

  it("updates declaration groups without remounting stateful cells or resetting hidden columns", async () => {
    const group = ref("A");
    const reverse = ref(false);
    let mounts = 0;
    const Cell = defineComponent({ props: ["value"], data: () => ({ identity: ++mounts }), render () { return h("b", `${this.value}:${this.identity}`); } });
    const wrapper = mount(defineComponent({ render () {
      const names = reverse.value ? ["name", "id"] : ["id", "name"];
      return h(Vuetable, { apiMode: false, data: rows, groupBy: "group" }, { default: () => names.map(field => h(VuetableColumn, { key: field, field, group: group.value }, { default: ({ row }: any) => h(Cell, { value: row[field] }) })) });
    } }));
    await nextTick();
    const original = wrapper.findAll("b").map(cell => cell.element);
    group.value = "B";
    reverse.value = true;
    await nextTick();
    expect(wrapper.find(".vuetable-header-groups th").text()).toBe("B");
    expect(wrapper.findAll("b").map(cell => cell.element)).toEqual(original.reverse());
    expect(mounts).toBe(2);
    (wrapper.findComponent(Vuetable).vm as any).hideField(0);
    await nextTick();
    group.value = "C";
    await nextTick();
    expect(wrapper.findAll("tbody td")).toHaveLength(1);
  });

  it("does not render rows for fresh listener-only updates in a fields-based table", async () => {
    const revision = ref(0);
    const rowClass = vi.fn(() => "row");
    const wrapper = mount(defineComponent({ render () {
      const captured = revision.value;
      return h(Vuetable, { apiMode: false, fields, data: rows, rowClass, "onVuetable:row-clicked": () => captured });
    } }));
    await nextTick();
    rowClass.mockClear();
    for (let index = 0; index < 5; index++) {
      revision.value++;
      await nextTick();
    }
    expect(rowClass).not.toHaveBeenCalled();
    expect(wrapper.find("tbody td").text()).toBe("1");
  });
});
