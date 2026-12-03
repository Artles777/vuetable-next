import { describe, expect, it, vi } from "vitest";

describe("component-only table entry", () => {
  it("has matching default and named components without a global installer", async () => {
    const entry = await import("../src/table");
    expect(entry.default).toBe(entry.Vuetable);
    expect(entry.default).not.toHaveProperty("install");
    expect(entry).not.toHaveProperty("install");
    expect(entry.createVuetable).toBeTypeOf("function");
    expect(entry.VuetableColumn).toBeDefined();
    const legacy = await import("../src/index");
    expect(legacy.default).toBe(legacy.Vuetable);
    expect(legacy.default.install).toBe(legacy.install);
    expect(entry.default).not.toHaveProperty("install");
  });

  it("also omits install when the legacy root loads first", async () => {
    vi.resetModules();
    const legacy = await import("../src/index");
    const entry = await import("../src/table");
    expect(legacy.default.install).toBe(legacy.install);
    expect(entry.default).not.toHaveProperty("install");
  });
});
