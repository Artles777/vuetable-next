import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import { VuetablePagination, VuetablePaginationInfo } from "../src";

enableAutoUnmount(afterEach);

describe("optional Tailwind class preset", () => {
  it("exports matching default and named plain class maps", async () => {
    const preset = await import("../src/themes/tailwind");
    expect(preset.default).toBe(preset.tailwind);
    expect(Object.keys(preset.tailwind)).toEqual(["table", "pagination", "paginationInfo"]);
    expect(preset.tailwind.table.tableClass).toContain("dark:");
    expect(preset.tailwind.table.tableClass).toContain("[&>tbody>tr>.vuetable-fixed-column]:bg-white");
    expect(preset.tailwind.table.tableClass).toContain("dark:[&>tbody>tr>.vuetable-fixed-column]:bg-slate-900");
  });

  it("uses existing table and pagination CSS contracts without Semantic icon classes", async () => {
    const { tailwind } = await import("../src/themes/tailwind");
    const table = mount(Vuetable, { props: {
      unstyled: true, css: tailwind.table, apiMode: false, loadOnStart: false,
      fields: [{ name: "name", fixed: "left", sortField: "name", width: "120px" }, "__handle"],
      data: [{ id: 1, name: "Alpha" }]
    } });
    expect(table.get("table").classes()).toContain("w-full");
    expect(table.get("table").classes()).toContain("bg-white");
    expect(table.get("table").classes()).toContain("dark:bg-slate-900");
    expect(table.get("table").classes()).not.toContain("ui");
    expect(table.get("tbody td").attributes("style")).not.toContain("background");
    expect(table.findAll("i")).toHaveLength(0);
    const pagination = mount(VuetablePagination, { props: { unstyled: true, css: tailwind.pagination } });
    expect(pagination.classes()).toContain("flex");
    expect(pagination.text()).toContain("Previous");
    const info = mount(VuetablePaginationInfo, { props: { unstyled: true, css: tailwind.paginationInfo } });
    expect(info.classes()).toContain("dark:text-slate-300");
  });
});
