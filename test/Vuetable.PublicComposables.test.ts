import * as library from "../src/index";

describe("public mixin and composable API", () => {
  it.each([
    ["VuetableFieldMixin", "useVuetableField"],
    ["VuetableFieldCheckboxMixin", "useVuetableFieldCheckbox"],
    ["VuetableFilterMixin", "useVuetableFilter"],
    ["VuetablePaginationMixin", "useVuetablePagination"],
    ["VuetablePaginationInfoMixin", "useVuetablePaginationInfo"]
  ])("keeps %s and exports its %s alternative", (mixin, composable) => {
    const exports = library as Record<string, unknown>;
    expect(exports[mixin]).toBeDefined();
    expect(exports[composable]).toBeTypeOf("function");
  });
});
