import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import VuetableFilterRow from "../src/components/VuetableFilterRow.vue";
import VuetableRowHeader from "../src/components/VuetableRowHeader.vue";
import { SlotOutlet } from "../src/components/VuetableRenderBoundary";

describe("Vuetable slot outlet registration", () => {
  it.each([
    ["Vuetable", Vuetable],
    ["VuetableFilterRow", VuetableFilterRow],
    ["VuetableRowHeader", VuetableRowHeader]
  ] as const)("registers SlotOutlet only under the slot-outlet tag used by %s", (name, component) => {
    const { components } = component as { components: Record<string, unknown> };
    expect(Object.keys(components).filter(key => components[key] === SlotOutlet)).toEqual(["slot-outlet"]);
    const source = readFileSync(`src/components/${name}.vue`, "utf8");
    expect(source).toMatch(/<slot-outlet[\s>]/);
    expect(source).not.toMatch(/<SlotOutlet[\s>]/);
  });
});
