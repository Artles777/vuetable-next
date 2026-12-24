import { enableAutoUnmount, mount } from "@vue/test-utils";
import { defineComponent, h, markRaw, nextTick, reactive } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import vue2Compiler from "vue-template-compiler/build.js";
import Vuetable from "../src/components/Vuetable.vue";

enableAutoUnmount(afterEach);

const detail = markRaw(defineComponent({
  props: { rowData: Object },
  render () { return h("span", { class: "detail-content" }, `Detail ${this.rowData!.id}`); }
}));
const rows = [{ id: 1, name: "Ada" }, { id: 2, name: "Lin" }, { id: 3, name: "Kay" }];

function setup (props: Record<string, any> = {}) {
  return mount(Vuetable, {
    props: { apiMode: false, fields: ["name"], data: rows, detailRowComponent: detail, ...props }
  });
}

const details = (wrapper: ReturnType<typeof setup>) => wrapper.findAll(".detail-content").map(element => element.text());
const frame = () => new Promise(done => requestAnimationFrame(done));
const settle = async () => { for (let count = 0; count < 3; count += 1) await frame(); };

describe("detail row mode", () => {
  it("keeps the default multiple-open behavior", async () => {
    const wrapper = setup();
    expect(wrapper.props("detailRowMode")).toBe("multiple");
    wrapper.vm.showDetailRow(1);
    wrapper.vm.toggleDetailRow(2);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([1, 2]);
    expect(details(wrapper)).toEqual(["Detail 1", "Detail 2"]);
  });

  it("keeps at most one open detail through showDetailRow and toggleDetailRow", async () => {
    const wrapper = setup({ detailRowMode: "accordion" });
    const openRows = wrapper.vm.visibleDetailRows;
    wrapper.vm.showDetailRow(1);
    await nextTick();
    expect(details(wrapper)).toEqual(["Detail 1"]);
    wrapper.vm.toggleDetailRow(2);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([2]);
    expect(details(wrapper)).toEqual(["Detail 2"]);
    wrapper.vm.showDetailRow(2);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([2]);
    wrapper.vm.toggleDetailRow(2);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([]);
    expect(details(wrapper)).toEqual([]);
    expect(wrapper.vm.visibleDetailRows).toBe(openRows);
  });

  it("treats hideDetailRow for another record as a no-op", async () => {
    const wrapper = setup({ detailRowMode: "accordion" });
    wrapper.vm.showDetailRow(3);
    wrapper.vm.hideDetailRow(1);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([3]);
    wrapper.vm.hideDetailRow(3);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([]);
  });

  it("opens details from row clicks through the same accordion path", async () => {
    const wrapper = mount(defineComponent({
      setup () {
        return () => h(Vuetable as any, {
          apiMode: false, fields: ["name"], data: rows, detailRowComponent: detail, detailRowMode: "accordion", ref: "table",
          "onVuetable:row-clicked": ({ data }: any) => (wrapperTable() as any).toggleDetailRow(data.id)
        });
      }
    }));
    const wrapperTable = () => wrapper.findComponent(Vuetable).vm;
    const bodyRows = () => wrapper.findAll("tbody tr:not(.vuetable-detail-row)");
    await bodyRows()[0].trigger("click");
    await bodyRows()[1].trigger("click");
    expect(wrapperTable().visibleDetailRows).toEqual([2]);
    expect(wrapper.findAll(".detail-content").map(element => element.text())).toEqual(["Detail 2"]);
  });

  it("collapses to the last opened detail when switching from multiple to accordion", async () => {
    const wrapper = setup();
    wrapper.vm.showDetailRow(3);
    wrapper.vm.showDetailRow(1);
    await nextTick();
    await wrapper.setProps({ detailRowMode: "accordion" });
    expect(wrapper.vm.visibleDetailRows).toEqual([1]);
    expect(details(wrapper)).toEqual(["Detail 1"]);
    await wrapper.setProps({ detailRowMode: "multiple" });
    expect(wrapper.vm.visibleDetailRows).toEqual([1]);
    wrapper.vm.showDetailRow(2);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([1, 2]);
  });

  it("collapses direct pushes to visibleDetailRows in accordion mode", async () => {
    const wrapper = setup({ detailRowMode: "accordion" });
    wrapper.vm.visibleDetailRows.push(1, 2);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([2]);
  });

  it("follows record identity across data replacement without opening another record", async () => {
    const wrapper = setup({ detailRowMode: "accordion" });
    wrapper.vm.showDetailRow(2);
    await nextTick();
    await wrapper.setProps({ data: [{ id: 3, name: "Kay" }, { id: 2, name: "Lin" }] });
    expect(details(wrapper)).toEqual(["Detail 2"]);
    await wrapper.setProps({ data: [{ id: 4, name: "Max" }] });
    expect(wrapper.vm.visibleDetailRows).toEqual([]);
    expect(wrapper.vm.isVisibleDetailRow(2)).toBe(false);
    expect(details(wrapper)).toEqual([]);
    wrapper.vm.showDetailRow(4);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([4]);
  });

  it("removes stale details from multiple mode without collapsing valid records", async () => {
    const wrapper = setup();
    wrapper.vm.showDetailRow(1);
    wrapper.vm.showDetailRow(2);
    await nextTick();
    await wrapper.setProps({ data: [{ id: 2, name: "Lin" }, { id: 3, name: "Kay" }] });
    expect(wrapper.vm.visibleDetailRows).toEqual([2]);
    expect(wrapper.vm.isVisibleDetailRow(1)).toBe(false);
    expect(wrapper.vm.isVisibleDetailRow(2)).toBe(true);
  });

  it("keeps nested tables independent", async () => {
    const inner = markRaw(defineComponent({
      props: { rowData: Object },
      render () {
        return h(Vuetable as any, { apiMode: false, fields: ["name"], data: rows, detailRowComponent: detail, class: "inner" });
      }
    }));
    const wrapper = setup({ detailRowMode: "accordion", detailRowComponent: inner });
    wrapper.vm.showDetailRow(1);
    await nextTick();
    const nested = wrapper.findAllComponents(Vuetable).find(component => component.classes("inner"))!;
    expect(nested.props("detailRowMode")).toBe("multiple");
    nested.vm.showDetailRow(1);
    nested.vm.showDetailRow(2);
    await nextTick();
    expect(nested.vm.visibleDetailRows).toEqual([1, 2]);
    expect(wrapper.vm.visibleDetailRows).toEqual([1]);
  });

  it("rejects unknown modes with a validator warning and falls back to multiple behavior", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    const wrapper = setup({ detailRowMode: "single" });
    expect(warning.mock.calls.flat().join(" ")).toMatch(/detailRowMode/);
    warning.mockRestore();
    wrapper.vm.showDetailRow(1);
    wrapper.vm.showDetailRow(2);
    await nextTick();
    expect(wrapper.vm.visibleDetailRows).toEqual([1, 2]);
  });

  it("works with reactive owner data and selection", async () => {
    const data = reactive(rows.map(row => ({ ...row })));
    const wrapper = setup({ detailRowMode: "accordion", data });
    wrapper.vm.selectId(1);
    wrapper.vm.showDetailRow(1);
    wrapper.vm.showDetailRow(3);
    await nextTick();
    expect(wrapper.vm.selectedTo).toEqual([1]);
    expect(details(wrapper)).toEqual(["Detail 3"]);
  });
});

describe("detail row identity while sorting", () => {
  it.each(["multiple", "accordion"])("keeps Vue 3 detail elements in %s mode", async detailRowMode => {
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, fields: ["name"], data: rows, detailRowComponent: detail, detailRowMode },
      global: { stubs: { transition: false } }
    });
    wrapper.vm.showDetailRow(1);
    wrapper.vm.showDetailRow(2);
    await settle();
    const elements = wrapper.findAll(".vuetable-detail-row").map(row => row.element);
    expect(elements).toHaveLength(detailRowMode === "accordion" ? 1 : 2);
    await wrapper.setProps({ data: [...rows].reverse() });
    expect(wrapper.findAll(".vuetable-detail-row").map(row => row.element)).toEqual(elements.reverse());
    expect(wrapper.findAll(".vuetable-detail-row").every((row, index) => row.element === elements[index])).toBe(true);
  });

  it("leaves the Vue 3 built-in transition registration untouched", () => {
    expect((Vuetable as any).components).not.toHaveProperty("transition");
  });

  it("animates Vue 3 toggles but not records that arrive already open", async () => {
    const wrapper = mount(Vuetable, {
      props: { apiMode: false, fields: ["name"], data: [rows[0]], detailRowComponent: detail, detailRowTransition: "fade" },
      global: { stubs: { transition: false } }
    });
    const classes = () => wrapper.findAll(".vuetable-detail-row").map(row => row.classes().filter(name => name.startsWith("fade")));
    wrapper.vm.showDetailRow(1);
    await nextTick();
    expect(classes()).toEqual([["fade-enter-from", "fade-enter-active"]]);
    await settle();
    await wrapper.setProps({ data: [rows[1]] });
    await settle();
    await wrapper.setProps({ data: [rows[0]] });
    expect(classes()).toEqual([]);
    const update = wrapper.setProps({ data: [rows[1]] });
    wrapper.vm.visibleDetailRows.push(2);
    await update;
    expect(classes()).toEqual([[]]);
    wrapper.vm.hideDetailRow(2);
    await nextTick();
    expect(classes()).toEqual([["fade-leave-from", "fade-leave-active"]]);
  });
});

describe("Vue 2 detail row transition", () => {
  const Vue2 = createRequire(import.meta.url)("vue2");
  const source = readFileSync(resolve(__dirname, "../src/components/Vuetable.vue"), "utf8");
  const detailTemplate = source.slice(source.indexOf("<transition"), source.indexOf("</transition>") + "</transition>".length);
  const mounted: any[] = [];

  afterEach(() => {
    mounted.splice(0).forEach(instance => { instance.$destroy(); instance.$el.remove(); });
    vi.doUnmock("vue-demi");
    vi.resetModules();
  });

  async function legacyComponents () {
    vi.resetModules();
    vi.doMock("vue-demi", async importOriginal => ({ ...await importOriginal<object>(), isVue2: true, isVue3: false }));
    const { transition } = ((await import("../src/components/Vuetable.vue")).default as any).components;
    return transition ? { transition } : {};
  }

  function mountLegacy (template: string, options: Record<string, any>) {
    const compiled = vue2Compiler.compileToFunctions(template);
    const host = document.body.appendChild(document.createElement("div"));
    const instance = new Vue2({ ...options, render: compiled.render, staticRenderFns: compiled.staticRenderFns }).$mount(host);
    mounted.push(instance);
    return instance;
  }

  async function setupLegacy (open: number[], accordion = false) {
    const legacyDetail = {
      name: "LegacyDetail",
      props: ["rowData"],
      render (this: any, createElement: any) {
        return createElement("span", { class: "detail-content" }, `Detail ${this.rowData.id}`);
      }
    };
    const detailHost = {
      props: ["detailComponent", "rowData", "rowIndex", "options"],
      render (this: any, createElement: any) {
        return createElement(this.detailComponent, { props: { rowData: this.rowData } });
      }
    };
    return mountLegacy(`<table><tbody><template v-for="(item, itemIndex) in tableData">
      <tr :key="rowKeys[itemIndex]" class="record"><td>{{ item.name }}</td></tr>
      ${detailTemplate}
    </template></tbody></table>`, {
      components: { ...await legacyComponents(), "vuetable-detail-host": detailHost },
      data: () => ({
        tableData: rows, open, trackBy: "id", countVisibleFields: 1,
        detailRowTransition: "", detailRowComponent: legacyDetail, detailRowOptions: {}
      }),
      computed: { rowKeys (this: any) { return this.tableData.map((row: any) => `row:${row.id}`); } },
      methods: {
        isVisibleDetailRow (this: any, id: number) { return this.open.includes(id); },
        show (this: any, id: number) { this.open = accordion ? [id] : [...this.open, id]; },
        onDetailRowClass: () => "vuetable-detail-row",
        onDetailRowClick: () => {}
      }
    });
  }

  const legacyRows = (instance: any): Element[] => [...instance.$el.querySelectorAll(".vuetable-detail-row")];
  const order = (instance: any) => [...instance.$el.querySelectorAll("tr")].map(row => row.textContent.trim());

  it("moves every open detail element with its record", async () => {
    const instance = await setupLegacy([1, 2, 3]);
    const elements = legacyRows(instance);
    instance.tableData = [rows[2], rows[0], rows[1]];
    await instance.$nextTick();
    expect(order(instance)).toEqual(["Kay", "Detail 3", "Ada", "Detail 1", "Lin", "Detail 2"]);
    expect(legacyRows(instance).map(row => elements.indexOf(row))).toEqual([2, 0, 1]);
    await settle();
    expect(legacyRows(instance).map(row => elements.indexOf(row))).toEqual([2, 0, 1]);
  });

  it("never shows a duplicate accordion detail while sorting", async () => {
    const instance = await setupLegacy([1], true);
    const [element] = legacyRows(instance);
    instance.tableData = [...rows].reverse();
    await instance.$nextTick();
    expect(order(instance)).toEqual(["Kay", "Lin", "Ada", "Detail 1"]);
    expect(legacyRows(instance)[0] === element).toBe(true);
    instance.show(2);
    await settle();
    expect(order(instance)).toEqual(["Kay", "Lin", "Detail 2", "Ada"]);
  });

  it("removes the detail of a record that leaves the data", async () => {
    const instance = await setupLegacy([1, 2]);
    const element = legacyRows(instance)[1];
    instance.tableData = [rows[2], rows[1]];
    await settle();
    expect(order(instance)).toEqual(["Kay", "Lin", "Detail 2"]);
    expect(legacyRows(instance)[0] === element).toBe(true);
  });

  it("animates toggles but not records that arrive already open", async () => {
    const instance = await setupLegacy([]);
    const classes = () => legacyRows(instance).map(row => [...row.classList].filter(name => name.startsWith("fade")));
    instance.detailRowTransition = "fade";
    instance.tableData = [rows[0]];
    await instance.$nextTick();
    instance.open = [1];
    await instance.$nextTick();
    expect(classes()).toEqual([["fade-enter", "fade-enter-active"]]);
    await settle();
    instance.open = [];
    await instance.$nextTick();
    expect(classes()).toEqual([["fade-leave", "fade-leave-active"]]);
    await settle();
    instance.tableData = [rows[1]];
    instance.open = [2];
    await instance.$nextTick();
    expect(classes()).toEqual([[]]);
    instance.open = [];
    await instance.$nextTick();
    expect(classes()).toEqual([["fade-leave", "fade-leave-active"]]);
  });

  it("keeps the legacy parent chain of detail components", async () => {
    const instance = await setupLegacy([2]);
    expect(instance.$children).toHaveLength(1);
    const [component] = instance.$children[0].$children;
    expect(component.$options.name).toBe("LegacyDetail");
    expect(component.$parent.$parent === instance).toBe(true);
    expect(component.$parent.$parent.$parent).toBeUndefined();
  });

  it("forwards transition attributes and hooks without replaying them on sort", async () => {
    const calls: string[] = [];
    const instance = mountLegacy(`<ul><transition v-for="id in ids" :key="id" name="fade" appear
      @before-enter="log('before-enter', id)" @after-enter="log('after-enter', id)"
      @before-leave="log('before-leave', id)" @after-leave="log('after-leave', id)">
      <li v-if="open.includes(id)" :key="id">{{ id }}</li>
    </transition></ul>`, {
      components: await legacyComponents(),
      data: () => ({ ids: [1, 2], open: [1, 2] }),
      methods: { log: (name: string, id: number) => { calls.push(`${name}:${id}`); } }
    });
    const items = (): Element[] => [...instance.$el.children];
    expect(items().map(item => item.className)).toEqual(["fade-enter fade-enter-active", "fade-enter fade-enter-active"]);
    await settle();
    expect(calls.splice(0)).toEqual(["before-enter:1", "before-enter:2", "after-enter:1", "after-enter:2"]);
    const [first, second] = items();
    instance.ids = [2, 1];
    await settle();
    expect(items()[0] === second && items()[1] === first).toBe(true);
    expect(calls).toEqual([]);
    instance.open = [2];
    await instance.$nextTick();
    expect(first.className).toBe("fade-leave fade-leave-active");
    await settle();
    expect(calls).toEqual(["before-leave:1", "after-leave:1"]);
    expect(items()).toEqual([second]);
  });
});
