import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import type { VNode } from "vue";
import { afterEach, describe, expect, it } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import VuetablePagination from "../src/components/VuetablePagination.vue";
import VuetablePaginationDropdown from "../src/components/VuetablePaginationDropdown.vue";

enableAutoUnmount(afterEach);

interface Scope {
  page: number;
  active: boolean;
  disabled: boolean;
  onClick: () => void;
}
type Name = "first" | "prev" | "page" | "next" | "last";
const names: Name[] = ["first", "prev", "page", "next", "last"];
const event = "vuetable-pagination:change-page";

function customSlots (scopes: Partial<Record<Name, Scope[]>>, wired = true) {
  return Object.fromEntries(names.map(name => [name, (scope: Scope) => {
    (scopes[name] ??= []).push(scope);
    return h("button", { "data-slot": name, "data-page": scope.page, onClick: wired ? scope.onClick : undefined }, [
      h("svg", { viewBox: "0 0 10 10" }, [h("path", { d: "M0 0L10 10" })]), String(scope.page)
    ]);
  }]));
}

async function setData (wrapper: ReturnType<typeof mount>, current = 2, last = 3) {
  (wrapper.vm as any).setPaginationData({ current_page: current, last_page: last });
  await nextTick();
}

describe("whole-button pagination slots", () => {
  it("preserves no-slot anchors, classes and icons while naming controls and guarding disabled events", async () => {
    const wrapper = mount(VuetablePagination);
    await setData(wrapper, 1);
    expect(wrapper.element.outerHTML).toMatchSnapshot();
    for (const anchor of wrapper.findAll("a")) await anchor.trigger("click");
    expect(wrapper.emitted(event)).toEqual([[1], [2], [3], ["next"], [3]]);
    (wrapper.vm as any).resetData();
    await nextTick();
    await wrapper.find('[aria-label="Next page"]').trigger("click");
    expect(wrapper.emitted(event)).toHaveLength(5);
  });

  it("preserves text fallbacks and numeric labels in the window branch", async () => {
    const wrapper = mount(VuetablePagination, { props: { css: { icons: { first: "", prev: "", next: "", last: "" } } } });
    await setData(wrapper, 5, 12);
    expect(wrapper.findAll("a > span").map(item => item.text())).toEqual(["First", "Previous", "Next", "Last"]);
    expect(wrapper.findAll("a.item:not(.btn-nav)").map(item => item.text())).toEqual(["3", "4", "5", "6", "7"]);
    await wrapper.findAll("a")[4].trigger("click");
    expect(wrapper.emitted(event)).toEqual([[5]]);
  });

  it("replaces only the supplied slot without an anchor or wrapper", async () => {
    const wrapper = mount(VuetablePagination, { slots: { next: ({ page, onClick }: Scope) => h("button", { onClick }, `Go ${page}`) } });
    await setData(wrapper);
    expect(wrapper.findAll("a")).toHaveLength(6);
    expect(wrapper.findAll("div")).toHaveLength(1);
    expect(wrapper.find("button").element.parentElement).toBe(wrapper.element);
    expect(wrapper.find('[aria-label="Next page"]').exists()).toBe(false);
    expect(wrapper.find("button").text()).toBe("Go 3");
    await wrapper.find("button").trigger("click");
    expect(wrapper.emitted(event)).toEqual([["next"]]);
  });

  it("supplies all five scopes, SVG and exact legacy payloads without double emits", async () => {
    const scopes: Partial<Record<Name, Scope[]>> = {};
    const wrapper = mount(VuetablePagination, { slots: customSlots(scopes) });
    await setData(wrapper);
    expect(wrapper.findAll("a")).toHaveLength(0);
    expect(wrapper.findAll("button")).toHaveLength(7);
    expect(wrapper.findAll("svg path")).toHaveLength(7);
    expect(Array.from(wrapper.element.children).every(child => child.tagName === "BUTTON")).toBe(true);
    expect(names.map(name => scopes[name]?.at(-1)?.page)).toEqual([1, 1, 3, 3, 3]);
    expect(scopes.page?.slice(-3).map(({ page, active, disabled }) => [page, active, disabled])).toEqual([[1, false, false], [2, true, false], [3, false, false]]);
    expect(names.filter(name => name !== "page").every(name => scopes[name]?.at(-1)?.active === false)).toBe(true);
    for (const button of wrapper.findAll("button")) await button.trigger("click");
    expect(wrapper.emitted(event)).toEqual([[1], ["prev"], [1], [2], [3], ["next"], [3]]);
  });

  it("does not attach a handler to custom content automatically", async () => {
    const wrapper = mount(VuetablePagination, { slots: customSlots({}, false) });
    await setData(wrapper);
    for (const button of wrapper.findAll("button")) await button.trigger("click");
    expect(wrapper.emitted(event)).toBeUndefined();
  });

  it.each([0, 1, 4])("PAG-SLOTS-001: uses firstPage %i for every inert initial/reset slot target", async firstPage => {
    const scopes: Partial<Record<Name, Scope[]>> = {};
    const wrapper = mount(VuetablePagination, { props: { firstPage }, slots: customSlots(scopes) });
    function expectInertScopes () {
      const currentScopes = names.map(name => name === "page"
        ? (wrapper.vm as any).getSlotScope(name, firstPage + 7) as Scope
        : scopes[name]!.at(-1)!);
      expect(currentScopes.map(scope => scope.page)).toEqual(names.map(() => firstPage));
      expect(currentScopes.every(scope => scope.disabled && !scope.active)).toBe(true);
      for (const scope of currentScopes) scope.onClick();
      expect(wrapper.emitted(event)).toBeUndefined();
    }
    expectInertScopes();
    await setData(wrapper, firstPage + 1, firstPage + 2);
    (wrapper.vm as any).resetData();
    await nextTick();
    expectInertScopes();
  });

  it("PAG-SLOTS-002: resolves retained Last live and rejects numbered targets after range shrink", async () => {
    const scopes: Partial<Record<Name, Scope[]>> = {};
    const wrapper = mount(VuetablePagination, { slots: customSlots(scopes) });
    await setData(wrapper, 5, 12);
    const retainedLast = scopes.last!.at(-1)!;
    const retainedPage = scopes.page!.findLast(scope => scope.page === 7)!;
    const retainedValidPage = scopes.page!.findLast(scope => scope.page === 3)!;
    const retainedPrev = scopes.prev!.at(-1)!;
    const retainedNext = scopes.next!.at(-1)!;
    await setData(wrapper, 2, 3);
    retainedLast.onClick();
    expect(wrapper.emitted(event)).toEqual([[3]]);
    retainedPage.onClick();
    expect(wrapper.emitted(event)).toEqual([[3]]);
    retainedValidPage.onClick();
    retainedPrev.onClick();
    retainedNext.onClick();
    expect(wrapper.emitted(event)).toEqual([[3], [3], ["prev"], ["next"]]);
  });

  it.each([
    { initial: 0, updated: 1 },
    { initial: 1, updated: 0 },
    { initial: 1, updated: 4 }
  ])("PAG-SLOTS-002: resolves retained First live when firstPage changes $initial → $updated", async ({ initial, updated }) => {
    const scopes: Partial<Record<Name, Scope[]>> = {};
    const wrapper = mount(VuetablePagination, { props: { firstPage: initial, onEachSide: 10 }, slots: customSlots(scopes) });
    await setData(wrapper, 5, 12);
    const retainedFirst = scopes.first!.at(-1)!;
    const retainedPage = scopes.page!.findLast(scope => scope.page === initial)!;
    await wrapper.setProps({ firstPage: updated });
    retainedFirst.onClick();
    expect(wrapper.emitted(event)).toEqual([[updated]]);
    retainedPage.onClick();
    expect(wrapper.emitted(event)).toEqual(initial < updated ? [[updated]] : [[updated], [initial]]);
  });

  it.each([
    { firstPage: 0, current: 1, last: 2, expected: [0, 1, 2] },
    { firstPage: 0, current: 5, last: 12, expected: [2, 3, 4, 5, 6] },
    { firstPage: 1, current: 5, last: 12, expected: [3, 4, 5, 6, 7] },
    { firstPage: 0, current: 12, last: 12, expected: [8, 9, 10, 11, 12] }
  ])("uses absolute firstPage-aware targets for $firstPage/$current/$last", async ({ firstPage, current, last, expected }) => {
    const scopes: Partial<Record<Name, Scope[]>> = {};
    const wrapper = mount(VuetablePagination, { props: { firstPage }, slots: customSlots(scopes) });
    await setData(wrapper, current, last);
    expect(scopes.page?.slice(-expected.length).map(scope => scope.page)).toEqual(expected);
    expect(scopes.page?.slice(-expected.length).filter(scope => scope.active).map(scope => scope.page)).toEqual([current]);
    expect(scopes.first?.at(-1)?.page).toBe(firstPage);
    expect(scopes.prev?.at(-1)?.page).toBe(current - 1);
    expect(scopes.next?.at(-1)?.page).toBe(Math.min(current + 1, last));
    expect(scopes.last?.at(-1)?.page).toBe(last);
    await wrapper.find(`[data-slot="page"][data-page="${current}"]`).trigger("click");
    expect(wrapper.emitted(event)).toEqual([[current]]);
  });

  it("clamps navigation targets and guards only custom callbacks at boundaries and reset", async () => {
    const scopes: Partial<Record<Name, Scope[]>> = {};
    const wrapper = mount(VuetablePagination, { props: { firstPage: 0 }, slots: customSlots(scopes) });
    expect(names.filter(name => name !== "page").every(name => scopes[name]?.at(-1)?.disabled)).toBe(true);
    for (const name of names) scopes[name]?.at(-1)?.onClick();
    expect(wrapper.emitted(event)).toBeUndefined();
    await setData(wrapper, 0, 2);
    expect(scopes.prev?.at(-1)?.page).toBe(0);
    expect(scopes.first?.at(-1)?.disabled).toBe(true);
    expect(scopes.prev?.at(-1)?.disabled).toBe(true);
    await wrapper.find('[data-slot="first"]').trigger("click");
    await wrapper.find('[data-slot="prev"]').trigger("click");
    expect(wrapper.emitted(event)).toBeUndefined();
    await setData(wrapper, 2, 2);
    expect(scopes.next?.at(-1)?.page).toBe(2);
    expect(scopes.next?.at(-1)?.disabled).toBe(true);
    expect(scopes.last?.at(-1)?.disabled).toBe(true);
    await wrapper.find('[data-slot="next"]').trigger("click");
    await wrapper.find('[data-slot="last"]').trigger("click");
    expect(wrapper.emitted(event)).toBeUndefined();
    const stalePage = scopes.page?.at(-1);
    (wrapper.vm as any).resetData();
    await nextTick();
    stalePage?.onClick();
    expect(wrapper.emitted(event)).toBeUndefined();
    expect((wrapper.element as HTMLElement).style.display).toBe("none");
    (wrapper.vm as any).loadPage("prev");
    expect(wrapper.emitted(event)).toEqual([["prev"]]);
  });

  it("reacts to pagination, firstPage, window size and replacing/removing slots", async () => {
    const replacement = ref(false);
    const enabled = ref(true);
    const firstPage = ref(1);
    const onEachSide = ref(2);
    const Host = defineComponent({
      setup () {
        return () => h(VuetablePagination, { ref: "pagination", firstPage: firstPage.value, onEachSide: onEachSide.value }, enabled.value ? {
          page: (scope: Scope): VNode => h(replacement.value ? "strong" : "button", { "data-page": scope.page, onClick: scope.onClick }, String(scope.page))
        } : {});
      }
    });
    const host = mount(Host);
    const wrapper = host.findComponent(VuetablePagination);
    await setData(wrapper, 5, 12);
    expect(wrapper.findAll("button").map(item => item.text())).toEqual(["3", "4", "5", "6", "7"]);
    firstPage.value = 0;
    onEachSide.value = 1;
    replacement.value = true;
    await nextTick();
    expect(wrapper.findAll("strong").map(item => item.text())).toEqual(["3", "4", "5"]);
    expect(wrapper.findAll("button")).toHaveLength(0);
    enabled.value = false;
    await nextTick();
    expect(wrapper.findAll("strong")).toHaveLength(0);
    expect(wrapper.findAll("a")).toHaveLength(7);
    enabled.value = true;
    await nextTick();
    expect(wrapper.findAll("strong")).toHaveLength(3);
    (wrapper.vm as any).resetData();
    await nextTick();
    expect(wrapper.findAll("strong")).toHaveLength(0);
  });
});

describe("numeric string pagination values", () => {
  it.each([
    ["2", "10", false, 1, 3],
    ["9", "10", false, 8, 10],
    ["10", "10", true, 9, 10],
    [9, 10, false, 8, 10],
    [10, 10, true, 9, 10]
  ])("guards next and last for page %j of %j", async (current, last, disabled, previous, next) => {
    const scopes: Partial<Record<Name, Scope[]>> = {};
    const wrapper = mount(VuetablePagination, { slots: customSlots(scopes) });
    const data = { current_page: current, last_page: last };
    (wrapper.vm as any).setPaginationData(data);
    await nextTick();
    expect(names.filter(name => name !== "page").map(name => scopes[name]!.at(-1)!.disabled)).toEqual([false, false, disabled, disabled]);
    expect([scopes.prev!.at(-1)!.page, scopes.next!.at(-1)!.page]).toEqual([previous, next]);
    for (const name of ["prev", "next", "last"]) await wrapper.find(`[data-slot="${name}"]`).trigger("click");
    expect(wrapper.emitted(event)).toEqual(disabled ? [["prev"]] : [["prev"], ["next"], [last]]);
    expect(data).toEqual({ current_page: current, last_page: last });
    expect((wrapper.vm as any).lastPage).toBe(last);
  });

  it.each([
    ["2", "10", false],
    ["9", "10", false],
    ["10", "10", true],
    [10, 10, true]
  ])("guards the dropdown next control for page %j of %j", async (current, last, disabled) => {
    const wrapper = mount(VuetablePaginationDropdown);
    (wrapper.vm as any).setPaginationData({ current_page: current, last_page: last });
    await nextTick();
    const [previous, next] = wrapper.findAll("a");
    expect([previous, next].map(control => control.attributes("aria-disabled"))).toEqual(["false", String(disabled)]);
    await previous.trigger("click");
    await next.trigger("click");
    expect(wrapper.emitted(event)).toEqual(disabled ? [["prev"]] : [["prev"], ["next"]]);
  });

  it.each([[0, 1, true, false], [1, 2, false, false], [2, 2, false, true]])("keeps zero-based guards for page %i", async (current, next, onFirst, onLast) => {
    const scopes: Partial<Record<Name, Scope[]>> = {};
    const wrapper = mount(VuetablePagination, { props: { firstPage: 0 }, slots: customSlots(scopes) });
    await setData(wrapper, current, 2);
    expect([scopes.prev!.at(-1)!.disabled, scopes.next!.at(-1)!.disabled]).toEqual([onFirst, onLast]);
    expect(scopes.next!.at(-1)!.page).toBe(next);
    const dropdown = mount(VuetablePaginationDropdown, { props: { firstPage: 0 } });
    await setData(dropdown, current, 2);
    expect(dropdown.findAll("a").map(control => control.attributes("aria-disabled"))).toEqual([String(onFirst), String(onLast)]);
  });
});

describe("current page and boundary styling for numeric string metadata", () => {
  const cases = [
    { firstPage: 1, current: 1, last: 3, pages: [1, 2, 3] },
    { firstPage: 1, current: 2, last: 3, pages: [1, 2, 3] },
    { firstPage: 1, current: 1, last: 12, pages: [1, 2, 3, 4, 5] },
    { firstPage: 1, current: 6, last: 12, pages: [4, 5, 6, 7, 8] },
    { firstPage: 1, current: 12, last: 12, pages: [8, 9, 10, 11, 12] },
    { firstPage: 0, current: 0, last: 12, pages: [0, 1, 2, 3, 4] },
    { firstPage: 0, current: 6, last: 12, pages: [3, 4, 5, 6, 7] },
    { firstPage: 0, current: 12, last: 12, pages: [8, 9, 10, 11, 12] }
  ].flatMap(item => [
    { ...item, data: { current_page: item.current, last_page: item.last } },
    { ...item, data: { current_page: String(item.current), last_page: String(item.last) } },
    { ...item, data: { current_page: String(item.current), last_page: item.last } },
    { ...item, data: { current_page: item.current, last_page: String(item.last) } }
  ]);

  it.each(cases)("styles pagination links for $data from firstPage $firstPage", async ({ firstPage, current, last, pages, data }) => {
    const wrapper = mount(VuetablePagination, { props: { firstPage } });
    (wrapper.vm as any).setPaginationData(data);
    await nextTick();
    const links = wrapper.findAll("a:not(.btn-nav)");
    const label = `Page ${current - firstPage + 1}`;
    expect(links.map(link => link.attributes("aria-label"))).toEqual(pages.map(page => `Page ${page - firstPage + 1}`));
    expect(links.filter(link => link.classes("active")).map(link => link.attributes("aria-label"))).toEqual([label]);
    expect(links.filter(link => link.attributes("aria-current") === "page").map(link => link.attributes("aria-label"))).toEqual([label]);
    const boundaries = [current === firstPage, current === firstPage, current === last, current === last];
    const controls = wrapper.findAll("a.btn-nav");
    expect(controls.map(control => control.classes("disabled"))).toEqual(boundaries);
    expect(controls.map(control => control.attributes("aria-disabled"))).toEqual(boundaries.map(String));
    await links[pages.indexOf(current)].trigger("click");
    await controls[3].trigger("click");
    expect(wrapper.emitted(event)).toEqual(current === last ? [[current]] : [[current], [data.last_page]]);
    expect((wrapper.vm as any).lastPage).toBe(data.last_page);
  });

  it.each(cases)("selects the dropdown page for $data from firstPage $firstPage", async ({ firstPage, current, last, data }) => {
    const wrapper = mount(VuetablePaginationDropdown, { props: { firstPage } });
    const select = wrapper.get("select").element as HTMLSelectElement;
    expect(select.disabled).toBe(true);
    (wrapper.vm as any).setPaginationData(data);
    await nextTick();
    expect(select.disabled).toBe(false);
    expect(select.options).toHaveLength(last - firstPage + 1);
    expect(select.value).toBe(String(current));
    const boundaries = [current === firstPage, current === last];
    const controls = wrapper.findAll("a");
    expect(controls.map(control => control.classes("disabled"))).toEqual(boundaries);
    expect(controls.map(control => control.attributes("aria-disabled"))).toEqual(boundaries.map(String));
    select.selectedIndex = 1;
    await wrapper.get("select").trigger("change");
    expect(wrapper.emitted(event)).toEqual([[firstPage + 1]]);
    (wrapper.vm as any).resetData();
    await nextTick();
    expect(select.disabled).toBe(true);
    expect(controls.map(control => control.classes("disabled"))).toEqual([true, true]);
  });
});

describe("table navigation with numeric string pages", () => {
  async function setup (lastPage: string | number) {
    const server = { last: lastPage };
    const pages: any[] = [];
    const stringPages = typeof lastPage === "string";
    let table: any;
    let pager: any;
    const wrapper = mount(defineComponent({
      render: () => h("div", [
        h(Vuetable as any, {
          fields: ["name"], apiUrl: "/records", paginationPath: "pagination",
          httpFetch: (_url: string, options: any) => {
            const page = options.params.page;
            pages.push(page);
            return Promise.resolve({ data: { data: [{ id: 1, name: "Ada" }], pagination: { current_page: stringPages ? String(page) : page, last_page: server.last } } });
          },
          ref: (instance: any) => { table = instance; },
          "onVuetable:pagination-data": (data: any) => pager.setPaginationData(data)
        }),
        h(VuetablePagination, {
          ref: (instance: any) => { pager = instance; },
          "onVuetable-pagination:change-page": (page: any) => table.changePage(page)
        })
      ])
    }));
    await flushPromises();
    const press = async (label: string) => { await wrapper.get(`[aria-label="${label}"]`).trigger("click"); await flushPromises(); };
    const go = async (page: string | number) => { table.changePage(page); await flushPromises(); };
    return { server, pages, press, go, pager: wrapper.findComponent(VuetablePagination), table: () => table };
  }

  it("continues from the last page after the server adds another one", async () => {
    const { server, pages, press, pager, table } = await setup("10");
    server.last = "11";
    await press("Last page");
    expect(table().currentPage).toBe("10");
    await press("Next page");
    await press("Next page");
    expect(pages).toEqual([1, "10", 11]);
    await press("Previous page");
    expect(pages).toEqual([1, "10", 11, 10]);
    expect(pager.emitted(event)).toEqual([["10"], ["next"], ["prev"]]);
  });

  it.each(["10", 10])("loads a string page and moves on from it when last_page is %j", async last => {
    const { pages, go } = await setup(last);
    await go("3");
    await go("next");
    await go("9");
    await go("next");
    await go("next");
    await go("11");
    await go("0");
    expect(pages).toEqual([1, "3", 4, "9", 10]);
  });

  it("keeps numeric navigation and its bounds unchanged", async () => {
    const { pages, go } = await setup(3);
    await go(2);
    await go("next");
    await go("next");
    await go(4);
    await go(3);
    await go("prev");
    expect(pages).toEqual([1, 2, 3, 2]);
  });
});
