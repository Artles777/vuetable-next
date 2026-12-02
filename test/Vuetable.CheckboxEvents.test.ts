import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import { createVuetable } from "../src/components/createVuetable";

enableAutoUnmount(afterEach);

describe("checkbox row event payload (upstream #716)", () => {
  it.each(["generic", "factory"])("includes the full row when the built-in checkbox is toggled in the %s table", async variant => {
    const calls: unknown[][] = [];
    const onToggle = (...arguments_: unknown[]) => {
      calls.push(arguments_);
      expect(table.isSelectedRow("article-1")).toBe(arguments_[0]);
    };
    const wrapper = mount(variant === "factory" ? createVuetable() : Vuetable, { props: {
      fields: ["__checkbox", "name"], apiMode: false, loadOnStart: false, trackBy: "uuid",
      data: [{ uuid: "article-1", name: "Article", metadata: { status: "ready" } }],
      "onVuetable:checkbox-toggled": onToggle
    } });
    const table = wrapper.vm;
    const row = table.tableData[0];
    const fieldName = table.tableFields[0].name;
    const checkbox = wrapper.find("tbody input[type=checkbox]");
    await checkbox.setValue(true);
    expect(calls).toEqual([[true, fieldName, row]]);
    expect(calls[0][2]).toBe(row);
    await checkbox.setValue(false);
    expect(calls).toEqual([[true, fieldName, row], [false, fieldName, row]]);
    expect(calls[1][2]).toBe(row);
  });

  it("preserves the first two arguments for existing handlers and supports custom event prefixes", () => {
    const oldHandler = vi.fn((checked, fieldName) => [checked, fieldName]);
    const wrapper = mount(Vuetable, { props: {
      fields: ["__checkbox"], apiMode: false, loadOnStart: false,
      eventPrefix: "records:", data: [{ id: 8, name: "Eight" }],
      "onRecords:checkbox-toggled": oldHandler
    } });
    const row = wrapper.vm.tableData![0];
    wrapper.vm.onCheckboxToggled(true, "selection", row);
    expect(oldHandler.mock.results[0].value).toEqual([true, "selection"]);
    expect(wrapper.emitted("records:checkbox-toggled")).toEqual([[true, "selection", row]]);
    expect(wrapper.emitted("vuetable:checkbox-toggled")).toBeUndefined();
  });

  it("leaves the bulk event unchanged and does not invent a single row for select-all", async () => {
    const wrapper = mount(Vuetable, { props: {
      fields: ["__checkbox"], apiMode: false, loadOnStart: false, data: [{ id: 1 }, { id: 2 }]
    } });
    await wrapper.find("thead input[type=checkbox]").setValue(true);
    expect(wrapper.vm.selectedTo).toEqual([1, 2]);
    expect(wrapper.emitted("vuetable:checkbox-toggled-all")).toEqual([[true]]);
    expect(wrapper.emitted("vuetable:checkbox-toggled")).toBeUndefined();
  });

  it("still rejects a row without the configured identifier", () => {
    const wrapper = mount(Vuetable, { props: {
      fields: ["__checkbox"], apiMode: false, loadOnStart: false, silent: true, data: []
    } });
    wrapper.vm.onCheckboxToggled(true, "selection", { name: "Missing ID" });
    expect(wrapper.vm.selectedTo).toEqual([]);
    expect(wrapper.emitted("vuetable:checkbox-toggled")).toBeUndefined();
  });
});
