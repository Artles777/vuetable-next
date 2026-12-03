import { describe, expect, it, vi } from "vitest";
import { installVuetableConfig, resolveVuetableUnstyled } from "../src/components/useVuetableConfig";

describe("portable plugin configuration", () => {
  it("uses Vue 2.7 constructor defaults without calling setup-only provide", () => {
    const constructor = Object.assign(function VueConstructor () {}, { component () {}, provide: vi.fn() });
    installVuetableConfig(constructor, { unstyled: true });
    expect(resolveVuetableUnstyled(undefined, Object.create(constructor.prototype))).toBe(true);
    expect(constructor.provide).not.toHaveBeenCalled();
  });

  it("shares the injection key across independently loaded modules", async () => {
    const provides: Record<symbol, any> = {};
    installVuetableConfig({ component () {}, provide (key, value) { provides[key] = value; } }, { unstyled: true });
    vi.resetModules();
    const independent = await import("../src/components/useVuetableConfig");
    expect(independent.resolveVuetableUnstyled(undefined, undefined, provides)).toBe(true);
    expect(independent.resolveVuetableUnstyled(false, undefined, provides)).toBe(false);
  });

  it("copies Vue 2 constructor defaults without changing another constructor", () => {
    const first = { component () {}, prototype: {} };
    const second = { component () {}, prototype: {} };
    const options = { unstyled: true };
    installVuetableConfig(first, options);
    installVuetableConfig(second);
    options.unstyled = false;
    const firstInstance = Object.create(first.prototype);
    const secondInstance = Object.create(second.prototype);
    expect(resolveVuetableUnstyled(undefined, firstInstance)).toBe(true);
    expect(resolveVuetableUnstyled(undefined, secondInstance)).toBe(false);
    expect(resolveVuetableUnstyled(false, firstInstance)).toBe(false);
    firstInstance.$root = { $options: { vuetable: { unstyled: false } } };
    expect(resolveVuetableUnstyled(undefined, firstInstance)).toBe(false);
    expect(resolveVuetableUnstyled(undefined, Object.create(first.prototype))).toBe(true);
  });
});
