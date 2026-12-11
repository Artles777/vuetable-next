import { isReadonly, ref, shallowRef } from "vue";
import { describe, expect, it, vi } from "vitest";
import { useVuetableSpans } from "../src/components/useVuetableSpans";

describe("sparse body span planner", () => {
  it("does not inspect rows, fields or boundaries without an opted-in callback", () => {
    const unexpected = () => { throw new Error("No-span path must not plan"); };
    const planner = useVuetableSpans({
      rows: { get value (): never { return unexpected(); } }, fields: { get value (): never { return unexpected(); } },
      callback: () => undefined, groups: unexpected, isBarrier: unexpected, hasDetail: unexpected, warn: unexpected
    });
    expect(planner.plan.value).toBeNull();
    expect(planner.active.value).toBe(false);
    expect(isReadonly(planner.active)).toBe(true);
  });

  it("caches callbacks centrally and allocates no occupancy for singleton results", () => {
    const callback = vi.fn(() => ({}));
    const fields = ref([{ name: "id", visible: true }, { name: "name", visible: true }]);
    const rows = ref([{ id: 1 }, { id: 2 }]);
    const planner = useVuetableSpans({ rows, fields, callback: () => callback, groups: () => [], isBarrier: () => false, hasDetail: () => false, warn: vi.fn() });
    expect(planner.plan.value?.cells.size).toBe(0);
    expect(planner.active.value).toBe(false);
    expect(planner.getSpan(0, fields.value[0])).toBeUndefined();
    expect(callback).toHaveBeenCalledTimes(4);
    expect(Object.isFrozen(callback.mock.calls[0][0].rows)).toBe(true);
    expect(Object.isFrozen(callback.mock.calls[0][0].visibleFields)).toBe(true);
  });

  it("accepts finite integers larger than safe integers, clamping before occupancy", () => {
    const fields = ref([{ name: "id", visible: true }, { name: "name", visible: true }]);
    const callback = vi.fn(() => ({ rowspan: 1e30, colspan: 1e30 }));
    const planner = useVuetableSpans({ rows: ref([{ id: 1 }, { id: 2 }]), fields, callback: () => callback, groups: () => [], isBarrier: () => false, hasDetail: () => false, warn: vi.fn() });
    expect(planner.getSpan(0, fields.value[0])?.attrs).toEqual({ rowspan: 2, colspan: 2 });
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("SPAN-BOUNDS-01 clamps rowspan to native 65534 before marking coverage", () => {
    const fields = shallowRef([{ name: "id", visible: true }]);
    const rows = shallowRef(Array.from({ length: 65535 }, (_, id) => ({ id })));
    const callback = vi.fn(({ rowIndex }: { rowIndex: number }) => rowIndex === 0 ? { rowspan: 65535 } : null);
    const planner = useVuetableSpans({ rows, fields, callback: () => callback, groups: () => [], isBarrier: () => false, hasDetail: () => false, warn: vi.fn() });
    expect(planner.getSpan(0, fields.value[0])?.attrs).toEqual({ rowspan: 65534 });
    expect(planner.getSpan(65533, fields.value[0])).toBeNull();
    expect(planner.getSpan(65534, fields.value[0])).toBeUndefined();
    expect(callback.mock.calls.map(([context]) => context.rowIndex)).toEqual([0, 65534]);
  });
});
