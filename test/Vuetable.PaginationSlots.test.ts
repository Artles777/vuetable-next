import { enableAutoUnmount, mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import type { VNode } from "vue";
import { afterEach, describe, expect, it } from "vitest";
import VuetablePagination from "../src/components/VuetablePagination.vue";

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
  it("preserves no-slot DOM, classes, labels, icons and unguarded legacy events", async () => {
    const wrapper = mount(VuetablePagination);
    await setData(wrapper, 1);
    expect(wrapper.element.outerHTML).toBe('<div class="ui right floated pagination menu vuetable-styled" style=""><a class="btn-nav icon item disabled" aria-label="First page"><i class="angle double left icon"></i></a><a class="btn-nav icon item disabled" aria-label="Previous page"><i class="left chevron icon"></i></a><a class="item active large">1</a><a class="item">2</a><a class="item">3</a><a class="btn-nav icon item" aria-label="Next page"><i class="right chevron icon"></i></a><a class="btn-nav icon item" aria-label="Last page"><i class="angle double right icon"></i></a></div>');
    for (const anchor of wrapper.findAll("a")) await anchor.trigger("click");
    expect(wrapper.emitted(event)).toEqual([[1], ["prev"], [1], [2], [3], ["next"], [3]]);
    (wrapper.vm as any).resetData();
    await nextTick();
    await wrapper.find('[aria-label="Next page"]').trigger("click");
    expect(wrapper.emitted(event)?.at(-1)).toEqual(["next"]);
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
