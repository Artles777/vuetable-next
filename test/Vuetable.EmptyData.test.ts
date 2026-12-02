import { enableAutoUnmount, mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, reactive } from "vue";
import { afterEach, describe, expect, it } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import { createVuetable } from "../src/components/createVuetable";

enableAutoUnmount(afterEach);

describe("deleting the final local record (upstream #631)", () => {
  for (const variant of ["generic", "factory"]) {
    it.each(["splice", "pop", "replace", "manager"])(`clears the ${variant} table after %s deletion and supports refilling`, async mode => {
      const state = reactive({ rows: [{ id: 1, name: "First" }, { id: 2, name: "Last" }] });
      const Table = variant === "factory" ? createVuetable() : Vuetable;
      const fields = ["name"];
      let table: any;
      const wrapper = mount(defineComponent({
        render () {
          const props = {
            fields, apiMode: false, noDataTemplate: "No records",
            ...(mode === "manager" ? { dataManager: () => state.rows } : { data: state.rows })
          };
          const remove = () => {
            if (mode === "splice") state.rows.splice(0, 1);
            else if (mode === "pop") state.rows.pop();
            else state.rows = state.rows.slice(1);
            if (mode === "manager") table.refresh();
          };
          return h("div", [
            h("button", { onClick: remove }, "Delete record"),
            h(Table, { ...props, ref: instance => { table = instance; } })
          ]);
        }
      }));
      await nextTick();
      const remainingCell = mode === "pop" ? "First" : "Last";
      expect(wrapper.findAll("tbody td").map(cell => cell.text())).toEqual(["First", "Last"]);
      await wrapper.get("button").trigger("click");
      expect(wrapper.findAll("tbody td").map(cell => cell.text())).toEqual([remainingCell]);
      await wrapper.get("button").trigger("click");
      expect(state.rows).toEqual([]);
      expect(table.tableData).toEqual([]);
      expect(wrapper.findAll("tbody td").map(cell => cell.text())).toEqual(["No records"]);
      expect(wrapper.get(".vuetable-empty-result").attributes("colspan")).toBe("1");
      table.refresh();
      await nextTick();
      expect(wrapper.get("tbody").text()).toBe("No records");
      state.rows = [{ id: 3, name: "New record" }];
      if (mode === "manager") table.refresh();
      await nextTick();
      expect(wrapper.findAll("tbody td").map(cell => cell.text())).toEqual(["New record"]);
      expect(wrapper.find(".vuetable-empty-result").exists()).toBe(false);
    });
  }
});
