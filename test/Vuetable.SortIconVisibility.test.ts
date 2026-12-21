import { readFileSync } from "node:fs";
import { enableAutoUnmount, mount } from "@vue/test-utils";
import { h } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import VuetableColumn from "../src/components/VuetableColumn";

enableAutoUnmount(afterEach);

let host: HTMLDivElement;
let style: HTMLStyleElement;

beforeEach(() => {
  style = document.createElement("style");
  style.textContent = readFileSync("src/styles/structure.css", "utf8");
  document.head.append(style);
  host = document.createElement("div");
  document.body.append(host);
});

afterEach(() => {
  host.remove();
  style.remove();
});

const fields = [{ name: "amount", title: "Amount", sortField: "amount" }];
const props = { apiMode: false, loadOnStart: false, fields, data: [{ id: 1, amount: 12 }], sortReset: true };

describe("single visible sort indicator", () => {
  it.each(["builtin", "renderIcon", "sort-icon", "sort-icon-amount", "field-slot"])("preserves %s across neutral/asc/desc with icons enabled and disabled", async mode => {
    const iconSlot = ({ direction }: { direction: string | null }) => h("span", { class: "custom-sort-icon", "data-direction": direction ?? "neutral" });
    const slots = mode === "sort-icon-amount"
      ? { "sort-icon": () => h("span", { class: "losing-sort-icon" }), "sort-icon-amount": iconSlot }
      : mode === "sort-icon" ? { "sort-icon": iconSlot } : mode === "field-slot" ? { amount: () => h("span", "12") } : {};
    const css = mode === "renderIcon" ? {
      sortableIcon: "", ascendingIcon: "", descendingIcon: "",
      renderIcon: (classes: string[], options: string) => `<svg class="${classes.join(" ")}" ${options}></svg>`
    } : {};
    const wrapper = mount(Vuetable, { attachTo: host, props: { ...props, css }, slots });

    for (const showSortIcons of [true, false]) {
      await wrapper.setProps({ showSortIcons });
      for (const direction of [null, "asc", "desc", null]) {
        const header = wrapper.get("thead th.sortable");
        const button = header.get<HTMLButtonElement>(".vuetable-sort-button");
        expect(header.text()).toBe("Amount");
        expect(header.attributes("aria-sort")).toBe(direction === "asc" ? "ascending" : direction === "desc" ? "descending" : undefined);
        expect(header.findAll(".sort-icon, .custom-sort-icon")).toHaveLength(showSortIcons ? 1 : 0);
        expect(header.find(".losing-sort-icon").exists()).toBe(false);
        if (showSortIcons && mode.startsWith("sort-icon")) {
          expect(header.get(".custom-sort-icon").attributes("data-direction")).toBe(direction ?? "neutral");
        } else if (showSortIcons && mode !== "renderIcon") {
          expect(header.get(".sort-icon").classes()).toContain(direction === "asc" ? "up" : direction === "desc" ? "down" : "grey");
        }
        expect(button.attributes("aria-label")).toBe("Sort by Amount");
        expect(button.attributes("type")).toBe("button");
        expect(button.attributes("tabindex")).toBeUndefined();
        expect(getComputedStyle(button.element).position).toBe("absolute");
        expect(getComputedStyle(button.element).clipPath).toBe("inset(50%)");
        await button.trigger("click");
      }
      await wrapper.setProps({ sortOrder: [] });
    }
  });

  it.each([
    { fixedHeader: false, pinned: false },
    { fixedHeader: true, pinned: false },
    { fixedHeader: false, pinned: true },
    { fixedHeader: true, pinned: true }
  ])("SORT-001: keeps the focused control within its header and out of flow (fixedHeader=$fixedHeader, pinned=$pinned)", ({ fixedHeader, pinned }) => {
    const wrapper = mount(Vuetable, {
      attachTo: host,
      props: {
        ...props,
        tableHeight: fixedHeader ? "200px" : null,
        fields: [{ ...fields[0], width: "100px", fixed: pinned ? "left" : undefined }]
      }
    });
    const header = wrapper.get("th.sortable");
    const button = wrapper.get<HTMLButtonElement>(".vuetable-sort-button");
    expect(wrapper.find(".vuetable-head-wrapper").exists()).toBe(fixedHeader);
    expect(getComputedStyle(header.element).position).toBe(pinned ? "sticky" : "relative");
    button.element.focus();
    expect(document.activeElement).toBe(button.element);
    const focusedStyle = getComputedStyle(button.element);
    expect(focusedStyle.position).toBe("absolute");
    expect(focusedStyle.pointerEvents, "SORT-002: focused overlay must not intercept header controls").toBe("none");
    expect(focusedStyle.clipPath).not.toBe("inset(50%)");
    expect(focusedStyle.inset).toBe("2px");
    expect(focusedStyle.inlineSize).toBe("calc(100% - 4px)");
    expect(focusedStyle.blockSize).toBe("calc(100% - 4px)");
    expect(focusedStyle.minInlineSize).toBe("0");
    expect(focusedStyle.minBlockSize).toBe("0");
    expect(focusedStyle.margin).toBe("0px");
    expect(focusedStyle.boxSizing).toBe("border-box");
    expect(focusedStyle.overflow).toBe("hidden");
    expect(focusedStyle.whiteSpace).toBe("nowrap");
    expect(focusedStyle.textOverflow).toBe("ellipsis");
    expect(focusedStyle.outline).toBe("2px solid currentColor");
    expect(focusedStyle.outlineOffset).toBe("-2px");
    const rules = Array.from(style.sheet!.cssRules) as CSSStyleRule[];
    const buttonContents = rules.filter(rule => rule.selectorText?.includes(".vuetable-sort-button") && rule.style.content);
    expect(buttonContents).toHaveLength(1);
    expect(button.element.matches(buttonContents[0].selectorText.replace("::before", ""))).toBe(true);
    expect(buttonContents[0].style.content).toBe("attr(aria-label)");
    expect(wrapper.get("th").text()).toBe("Amount");
    expect(wrapper.findAll(".sort-icon")).toHaveLength(1);
    button.element.blur();
    const hiddenRule = rules.find(rule => rule.selectorText === ".vuetable-sort-button:not(:focus)")!;
    expect(button.element.matches(hiddenRule.selectorText)).toBe(true);
    expect(hiddenRule.style.getPropertyValue("clip-path")).toBe("inset(50%)");
  });

  it.each([false, true])("keeps grouped declarative controls outside the keyboard button (fixed=%s)", async fixed => {
    const action = vi.fn();
    const wrapper = mount(Vuetable, {
      attachTo: host,
      props: { ...props, fields: undefined, tableHeight: fixed ? "200px" : null, groupBy: "group" },
      slots: {
        default: () => h(VuetableColumn, { field: "amount", label: "Amount", sortable: true, group: "Totals", fixed: "left" }, {
          header: () => h("input", { class: "header-filter", "aria-label": "Filter" })
        }),
        "sort-icon-amount": () => h("button", { class: "custom-sort-icon", onClick: action }, "Custom")
      }
    });
    const header = wrapper.get("th.sortable");
    const button = header.get(".vuetable-sort-button");
    expect(wrapper.find("th[scope='colgroup']").text()).toBe("Totals");
    expect(wrapper.find(".vuetable-head-wrapper").exists()).toBe(fixed);
    expect(button.find("input, button, .custom-sort-icon").exists()).toBe(false);
    await header.get(".header-filter").trigger("click");
    await header.get(".custom-sort-icon").trigger("click");
    expect(action).toHaveBeenCalledTimes(1);
    expect(header.attributes("aria-sort")).toBeUndefined();
    expect(getComputedStyle(button.element).clipPath).toBe("inset(50%)");
    await button.trigger("click");
    expect(header.attributes("aria-sort")).toBe("ascending");
  });
});
