import { enableAutoUnmount, mount } from "@vue/test-utils";
import { compile, computed, defineComponent, h, nextTick, reactive, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { parse } from "@vue/compiler-sfc";
import legacyCompiler from "vue-template-compiler/build.js";
import VuetableFilterRow from "../src/components/VuetableFilterRow.vue";
import Vuetable from "../src/components/Vuetable.vue";
import VuetableColumn from "../src/components/VuetableColumn";
import type { VuetableFilterScope, VuetableFilteringScope } from "../src/components/VuetablePublicTypes";
import { filterOptionKey } from "../src/components/vuetableFilters";
import { resolveVuetableFilterLabels } from "../src/components/resolveVuetableFilterLabels";
import { resolveVuetableCss } from "../src/components/resolveVuetableCss";
import { tailwind } from "../src/themes/tailwind";

enableAutoUnmount(afterEach);

const applicationText = {
  filterColumn: (column: string) => `Filter by ${column}`,
  clearColumn: (column: string) => `Clear filter: ${column}`,
  clearAll: "Clear all filters",
  notApplied: "Filters not applied",
  unavailableValue: (value: unknown) => `Unavailable value: ${String(value)}`
};

function applicationFilter (scope: VuetableFilterScope) {
  const options = new Map(scope.options.map(option => [filterOptionKey(option.value), option]));
  for (const value of scope.value) {
    const key = filterOptionKey(value);
    if (!options.has(key)) options.set(key, { value, label: applicationText.unavailableValue(value) });
  }
  const title = String(scope.field.title || scope.field.name);
  return [h("div", { "data-filter-field": scope.field.name }, [
    h("label", [applicationText.filterColumn(title), h("select", {
      multiple: true, disabled: scope.disabled,
      title: scope.disabled ? scope.disabledReason || scope.labels.unavailable : undefined,
      onChange: (event: Event) => {
        const select = event.target as HTMLSelectElement;
        const selected = [...select.selectedOptions].map(option => options.get(option.value));
        if (selected.some(option => !option)) console.error("application: Ignored a stale filter option token.");
        else if (!scope.disabled) scope.setValue(selected.map(option => option!.value));
        for (const option of [...select.options]) option.selected = scope.value.some(value => filterOptionKey(value) === option.value);
      }
    }, [...options].map(([key, option]) => h("option", { key, value: key, selected: scope.value.includes(option.value) }, option.label))), scope.disabled ? scope.disabledReason : null]),
    h("button", { type: "button", "aria-label": applicationText.clearColumn(title), onClick: scope.clear }, applicationText.clearColumn(title))
  ])];
}

function applicationSummary (filtering: VuetableFilteringScope, allScopes: Iterable<VuetableFilterScope>, labels = resolveVuetableFilterLabels()) {
  const unavailable = [...allScopes].filter(scope => scope.disabled);
  if (!filtering.activeFilters.length && !filtering.error && !unavailable.length) return [];
  return h("section", { class: "application-summary" }, [
    ...filtering.activeFilters.map(scope => {
      const title = String(scope.field.title || scope.field.name);
      return h("div", { key: scope.field.name }, [title, ": ", scope.value.map(value => scope.options.find(option => option.value === value)?.label ?? applicationText.unavailableValue(value)).join(", "),
        h("button", { type: "button", "aria-label": applicationText.clearColumn(title), onClick: scope.clear }, applicationText.clearColumn(title))]);
    }),
    h("button", { type: "button", "aria-label": applicationText.clearAll, onClick: () => filtering.clearColumnFilters() }, applicationText.clearAll),
    filtering.error ? h("p", { role: "alert" }, `${applicationText.notApplied}: ${filtering.error.message}`) : null,
    unavailable.length ? h("p", { role: "status" }, `${labels.unavailable}: ${unavailable.map(scope => scope.disabledReason).join("; ")}`) : null
  ]);
}

function fixture (settings: { accept?: boolean; unstyled?: boolean; css?: Record<string, string>; slots?: Record<string, any>; columnSlots?: Record<string, any> } = {}) {
  const state = reactive<Record<string, (string | number | boolean)[]>>({ status: [false, "1"], region: ["west"] });
  const tableFields = reactive<any[]>([
    { name: "name", title: "Name", visible: true },
    { name: "status", title: "Status", visible: true, width: "160px", filter: { options: [
      { value: 0, label: "Zero" }, { value: false, label: "False" }, { value: "", label: "Empty" },
      { value: 1, label: "Number one" }, { value: "1", label: "String one" }
    ] } },
    { name: "region", title: "Region", visible: false, filter: { options: [{ value: "west", label: "West" }] } }
  ]);
  const labels = resolveVuetableFilterLabels();
  const disabled = reactive({ value: false, reason: null as string | null });
  const setColumnFilter = vi.fn((name: string, values: readonly (string | number | boolean)[]) => {
    if (settings.accept !== false) state[name] = [...values];
    return true;
  });
  const clearColumnFilters = vi.fn((name?: string) => {
    if (name) delete state[name];
    else for (const key of Object.keys(state)) delete state[key];
    return true;
  });
  const scopes = new Map(tableFields.filter(field => field.filter).map(field => [field.name, {
    field,
    get value () { return state[field.name] || []; },
    get options () { return field.filter.options; },
    get disabled () { return disabled.value; },
    get disabledReason () { return disabled.reason; },
    labels,
    setValue: (values: readonly (string | number | boolean)[]) => setColumnFilter(field.name, values),
    clear: () => clearColumnFilters(field.name)
  }]));
  const filtering = reactive({
    state,
    activeFilters: computed(() => [...scopes.values()].filter(scope => scope.value.length)),
    error: null as { code: string; message: string } | null,
    getFilter: (name: string) => scopes.get(name),
    setColumnFilter,
    clearColumnFilters
  });
  const slots = reactive({ ...(settings.slots ?? { filter: applicationFilter }) });
  const columnSlots = reactive({ ...settings.columnSlots });
  const context = reactive({
    tableFields, filtering, filterLabels: labels, columnRevision: 0, filterSlotRevision: 0,
    tableLayout: { visibleFields: computed(() => tableFields.filter(field => field.visible)), filtering, isFixedHeader: false },
    css: resolveVuetableCss("table", settings.css || {}, settings.unstyled),
    unstyled: !!settings.unstyled, scrollVisible: false, scrollBarWidth: "17px", hasFixedRightColumn: false,
    getCellProps: vi.fn((field: any, region: string) => ({
      "data-vuetable-column": field.name,
      class: field.fixed ? ["vuetable-fixed-column", "vuetable-fixed-header"] : [],
      style: field.fixed ? { position: "sticky", [field.fixed]: "0px" } : {},
      "data-region": region
    })),
    getHeaderWidth: vi.fn((field: any) => field.width),
    getColumnKey: (field: any) => field.name,
    groupClass: (field: any) => field.name === "status" ? ["vuetable-group-end"] : [],
    getColumnFilterSlot: (name: string) => columnSlots[name],
    getSlot: (name: string) => slots[name],
    scheduleFixedColumns: vi.fn(),
    updateHeader: vi.fn()
  });
  const sort = vi.fn();
  const Host = defineComponent({
    setup: () => () => h("div", { class: ["vuetable-root", context.unstyled ? "vuetable-unstyled" : "vuetable-styled"] }, [
      applicationSummary(filtering, scopes.values(), labels),
      h("table", { class: ["vuetable", context.unstyled ? "vuetable-unstyled" : "vuetable-styled"] }, [
        h("thead", { onClick: sort }, [h(VuetableFilterRow)])
      ])
    ])
  });
  const wrapper = mount(Host, { global: { provide: { vuetable: context } }, attachTo: document.body });
  return { wrapper, context, state, tableFields, scopes, disabled, filtering, slots, columnSlots, setColumnFilter, clearColumnFilters, sort };
}

describe("headless filtering with application-provided controls", () => {
  it("resolves only the unavailable label and its override", () => {
    expect(resolveVuetableFilterLabels()).toEqual({ unavailable: "Filtering unavailable for this data mode" });
    expect(resolveVuetableFilterLabels({})).toEqual({ unavailable: "Filtering unavailable for this data mode" });
    expect(resolveVuetableFilterLabels({ unavailable: "Indisponible" })).toEqual({ unavailable: "Indisponible" });
  });

  it("passes the overridden unavailable label to disabled filter scopes", () => {
    const wrapper = mount(Vuetable, { props: {
      apiMode: false, data: [{ id: 1, status: "new" }], dataManager: () => [], filterLabels: { unavailable: "Indisponible" },
      fields: [{ name: "status", filter: { options: [{ value: "new", label: "New" }] } }]
    } });
    expect(wrapper.vm.tableContext.filtering.getFilter("status")).toMatchObject({ disabled: true, disabledReason: "Indisponible", labels: { unavailable: "Indisponible" } });
  });

  it("renders one td per visible column and an associated native multi-select without IDs", () => {
    const { wrapper, context } = fixture();
    expect(wrapper.findAll("thead td")).toHaveLength(2);
    expect(wrapper.findAll("thead th")).toHaveLength(0);
    expect(wrapper.findAll("select[multiple]")).toHaveLength(1);
    const select = wrapper.get("select");
    expect(select.element.closest("label")?.textContent).toContain("Filter by Status");
    expect(select.attributes("id")).toBeUndefined();
    expect(wrapper.get("td[data-vuetable-column='status']").attributes("style")).toContain("width: 160px");
    expect(context.getCellProps).toHaveBeenCalledWith(context.tableFields[1], "header");
    expect(wrapper.get("td[data-vuetable-column='status']").classes()).toContain("vuetable-group-end");
    expect(wrapper.findAll("button").every(button => button.attributes("type") === "button")).toBe(true);
  });

  it("round-trips falsy values and number/string distinctions through stable DOM tokens", async () => {
    const { wrapper, setColumnFilter, sort } = fixture();
    const options = wrapper.findAll("select option");
    expect(new Set(options.map(option => option.attributes("value"))).size).toBe(5);
    for (const option of options) (option.element as HTMLOptionElement).selected = true;
    await wrapper.get("select").trigger("change");
    expect(setColumnFilter).toHaveBeenLastCalledWith("status", [0, false, "", 1, "1"]);
    await wrapper.get("select").trigger("click");
    await wrapper.get("select").trigger("keydown", { key: "ArrowDown" });
    expect(sort).not.toHaveBeenCalled();
  });

  it("retains tokens, effective selection and focus across option reorder", async () => {
    const { wrapper, tableFields } = fixture();
    const select = wrapper.get("select").element as HTMLSelectElement;
    select.focus();
    const tokens = new Map([...select.options].map(option => [option.text, option.value]));
    tableFields[1].filter.options.reverse();
    await nextTick();
    expect(document.activeElement).toBe(select);
    for (const option of [...select.options]) expect(option.value).toBe(tokens.get(option.text));
    expect([...select.selectedOptions].map(option => option.text)).toEqual(["String one", "False"]);
  });

  it("shows removed selected options with fallback labels and preserves their typed values", async () => {
    const { wrapper, tableFields, setColumnFilter } = fixture();
    tableFields[1].filter.options = [{ value: 0, label: "Zero" }];
    await nextTick();
    expect(wrapper.findAll("option").map(option => option.text())).toEqual(["Zero", "Unavailable value: false", "Unavailable value: 1"]);
    expect(wrapper.get(".application-summary").text()).toContain("Unavailable value: false");
    await wrapper.get("select").trigger("change");
    expect(setColumnFilter).toHaveBeenLastCalledWith("status", [false, "1"]);
  });

  it("rejects stale DOM tokens diagnostically rather than substituting another value", async () => {
    const { wrapper, setColumnFilter } = fixture();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const stale = document.createElement("option");
      stale.value = "stale-token";
      stale.selected = true;
      wrapper.get("select").element.appendChild(stale);
      await wrapper.get("select").trigger("change");
      expect(setColumnFilter).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledWith(expect.stringMatching(/stale.*filter|filter.*stale/i));
    } finally { error.mockRestore(); }
  });

  it("restores native selection when a controlled proposal is not accepted", async () => {
    const { wrapper, setColumnFilter } = fixture({ accept: false });
    const select = wrapper.get("select").element as HTMLSelectElement;
    for (const option of [...select.options]) option.selected = option.text === "Zero";
    await wrapper.get("select").trigger("change");
    expect(setColumnFilter).toHaveBeenCalledWith("status", [0]);
    expect([...select.selectedOptions].map(option => option.text)).toEqual(["False", "String one"]);
  });

  it("summarizes hidden and visible criteria once and delegates individual/all clear", async () => {
    const { wrapper, clearColumnFilters } = fixture();
    expect(wrapper.findAll(".application-summary")).toHaveLength(1);
    expect(wrapper.get(".application-summary").text()).toContain("West");
    await wrapper.get(".application-summary button[aria-label='Clear filter: Region']").trigger("click");
    expect(clearColumnFilters).toHaveBeenLastCalledWith("region");
    await wrapper.get("td button[aria-label='Clear filter: Status']").trigger("click");
    expect(clearColumnFilters).toHaveBeenLastCalledWith("status");
    expect(wrapper.find(".application-summary").exists()).toBe(false);
  });

  it("clears all active criteria without changing other state", async () => {
    const { wrapper, clearColumnFilters } = fixture();
    await wrapper.get("button[aria-label='Clear all filters']").trigger("click");
    expect(clearColumnFilters).toHaveBeenLastCalledWith();
    expect(wrapper.find(".application-summary").exists()).toBe(false);
  });

  it("uses field-specific then declarative then global slot precedence with the same scope", async () => {
    const seen: any[] = [];
    const slot = (text: string) => (scope: any) => { seen.push(scope); return [h("button", { type: "button", onClick: scope.clear }, text)]; };
    const { wrapper, slots, columnSlots, context, clearColumnFilters } = fixture({
      slots: { "filter-status": slot("Specific"), filter: slot("Global") }, columnSlots: { status: slot("Declarative") }
    });
    expect(wrapper.get("td[data-vuetable-column='status']").text()).toBe("Specific");
    expect(seen[0].field).toBe(context.tableFields[1]);
    expect(seen[0].value).toEqual([false, "1"]);
    await wrapper.get("td button").trigger("click");
    expect(clearColumnFilters).toHaveBeenCalledWith("status");
    delete slots["filter-status"];
    await nextTick();
    expect(wrapper.get("td[data-vuetable-column='status']").text()).toBe("Declarative");
    delete columnSlots.status;
    context.filterSlotRevision++;
    await nextTick();
    expect(wrapper.get("td[data-vuetable-column='status']").text()).toBe("Global");
    delete slots.filter;
    await nextTick();
    expect(wrapper.find(".vuetable-filter-row").exists()).toBe(false);
  });

  it("explains disabled controls but keeps clearing available, including with no active criteria", async () => {
    const { wrapper, disabled, state, setColumnFilter } = fixture();
    disabled.value = true;
    disabled.reason = "A complete local dataset is required";
    await nextTick();
    expect(wrapper.get("select").attributes("disabled")).toBeDefined();
    expect(wrapper.get("label").text()).toContain(disabled.reason);
    expect(wrapper.get("select").attributes("title")).toBe(disabled.reason);
    expect(wrapper.get("td button").attributes("disabled")).toBeUndefined();
    await wrapper.get("select").trigger("change");
    expect(setColumnFilter).not.toHaveBeenCalled();
    for (const key of Object.keys(state)) delete state[key];
    await nextTick();
    expect(wrapper.get("[role='status']").text()).toContain("Filtering unavailable for this data mode");
  });

  it("announces errors even without active criteria and renders messages as text", async () => {
    const { wrapper, filtering, state, tableFields } = fixture();
    tableFields[1].title = "<img src=x onerror=alert(1)>";
    filtering.error = { code: "invalid-state", message: "<script>unsafe</script>" };
    await nextTick();
    expect(wrapper.get("[role='alert']").text()).toContain("Filters not applied");
    expect(wrapper.get("[role='alert']").text()).toContain("<script>unsafe</script>");
    expect(wrapper.findAll("script, img")).toHaveLength(0);
    for (const key of Object.keys(state)) delete state[key];
    await nextTick();
    expect(wrapper.get("[role='alert']").exists()).toBe(true);
    filtering.error = null;
    await nextTick();
    expect(wrapper.find(".application-summary").exists()).toBe(false);
  });

  it("follows visible layout order, pinned header props and the existing gutter", async () => {
    const { wrapper, context, tableFields } = fixture();
    tableFields[1].fixed = "right";
    context.tableLayout.isFixedHeader = true;
    context.hasFixedRightColumn = true;
    context.scrollVisible = true;
    tableFields.reverse();
    await nextTick();
    expect(wrapper.findAll("td").map(cell => cell.attributes("data-vuetable-column"))).toEqual(["status", "name"]);
    expect(wrapper.get("td").classes()).toContain("vuetable-fixed-header");
    expect(wrapper.get("td").attributes("style")).toContain("right: 0px");
    expect(wrapper.get(".vuetable-th-gutter").attributes("style")).toContain("width: 17px");
    expect(wrapper.get(".vuetable-th-gutter").attributes("style")).toContain("position: sticky");
    tableFields.find(field => field.name === "status").visible = false;
    await nextTick();
    expect(wrapper.findAll("select")).toHaveLength(0);
    expect(wrapper.get(".application-summary").text()).toContain("Status");
  });

  it("styles only filter cells and leaves application controls to the application", () => {
    const { wrapper } = fixture({ unstyled: true, css: { filterCellClass: "custom-cell" } });
    expect(wrapper.get("td").classes()).toContain("custom-cell");
    expect(wrapper.get("select").attributes("class")).toBeUndefined();
    expect(wrapper.get("td button").attributes("class")).toBeUndefined();
    for (const preset of [resolveVuetableCss("table"), resolveVuetableCss("table", {}, true), tailwind.table]) {
      expect(Object.keys(preset).filter(key => key.startsWith("filter"))).toEqual(["filterCellClass"]);
    }
    expect(resolveVuetableCss("table").filterCellClass).toBe("vuetable-semantic-filter-cell");
    expect(resolveVuetableCss("table", {}, true).filterCellClass).toBe("");
    expect(tailwind.table.filterCellClass).toContain("dark:");
  });

  it("preserves selection through repeated hide, pin and fixed-header layout changes", async () => {
    const { wrapper, context, tableFields, state, setColumnFilter } = fixture();
    const status = tableFields.find(field => field.name === "status");
    for (const fixed of ["left", "right", undefined]) {
      status.visible = false;
      status.fixed = fixed;
      context.tableLayout.isFixedHeader = !context.tableLayout.isFixedHeader;
      await nextTick();
      expect(wrapper.findAll("select")).toHaveLength(0);
      expect(wrapper.get(".application-summary").text()).toContain("False, String one");
      status.visible = true;
      await nextTick();
      const select = wrapper.get("select").element as HTMLSelectElement;
      expect([...select.selectedOptions].map(option => option.text)).toEqual(["False", "String one"]);
      expect(wrapper.findAll("thead td")).toHaveLength(2);
      expect(state.status).toEqual([false, "1"]);
    }
    expect(setColumnFilter).not.toHaveBeenCalled();
  });

  it("keeps filter pointer and keyboard interactions out of header handlers", async () => {
    const { wrapper, sort } = fixture();
    const header = wrapper.get("thead").element;
    const handler = vi.fn();
    const eventTypes = ["click", "keydown", "mousedown", "pointerdown"];
    for (const eventType of eventTypes) header.addEventListener(eventType, handler);
    for (const eventType of eventTypes) await wrapper.get("select").trigger(eventType, eventType === "keydown" ? { key: " " } : {});
    expect(handler).not.toHaveBeenCalled();
    expect(sort).not.toHaveBeenCalled();
    expect(wrapper.get("select").element.dispatchEvent(new Event("dragstart", { bubbles: true, cancelable: true }))).toBe(false);
  });

  it("keeps the headless table templates compatible with the Vue 2 compiler", () => {
    for (const name of ["VuetableFilterRow"]) {
      const source = readFileSync(`src/components/${name}.vue`, "utf8");
      const template = parse(source).descriptor.template!.content;
      expect(legacyCompiler.compile(template).errors).toEqual([]);
    }
  });

  it("preserves pinned filter cell classes in the exact Vue 2 render template", () => {
    const LegacyVue = createRequire(import.meta.url)("vue2");
    const template = parse(readFileSync("src/components/VuetableFilterRow.vue", "utf8")).descriptor.template!.content;
    const compiled = legacyCompiler.compileToFunctions(template);
    const host = new LegacyVue({
      ...compiled,
      data: () => ({
        hasFilters: () => true,
        cells: [{ field: { name: "status", width: "160px" }, scope: undefined }],
        vuetable: {
          css: { filterCellClass: "custom-filter-cell" },
          scrollVisible: false,
          getCellProps: () => ({ class: ["vuetable-fixed-column", "vuetable-fixed-header"], style: { position: "sticky", right: "0px" }, "data-vuetable-column": "status" }),
          getHeaderWidth: () => "160px",
          getColumnKey: () => "status",
          groupClass: () => ["vuetable-group-end"]
        }
      })
    }).$mount();
    try {
      const cell = host.$el.querySelector("td");
      expect(cell.classList.contains("vuetable-fixed-column")).toBe(true);
      expect(cell.classList.contains("vuetable-fixed-header")).toBe(true);
      expect(cell.classList.contains("custom-filter-cell")).toBe(true);
      expect(cell.style.position).toBe("sticky");
    } finally { host.$destroy(); }
  });
});

describe("explicit headless filter outlets", () => {
  const options = [{ value: "new", label: "New" }, { value: "confirmed", label: "Confirmed" }];
  const fields = [{ name: "status", filter: { options } }, { name: "id" }, { name: "hidden", visible: false, filter: { options } }];
  const rows = [{ id: 1, status: "new" }, { id: 2, status: "confirmed" }];
  const noFilterUI = (wrapper: ReturnType<typeof mount>) => {
    expect(wrapper.find(".vuetable-filter-row").exists()).toBe(false);
    expect(wrapper.find(".vuetable-filter-summary, .vuetable-filter-error, select, input, button, [role='alert'], [role='status']").exists()).toBe(false);
  };

  it.each([false, true])("keeps configured empty-state markup identical without slots (fixed=%s)", fixed => {
    const props = { apiMode: false, data: [], tableHeight: fixed ? "200px" : null };
    const baseline = mount(Vuetable, { props: { ...props, fields: fields.map(field => ({ ...field, filter: undefined })) } });
    const configured = mount(Vuetable, { props: { ...props, fields, filterLabels: { unavailable: "Never rendered" }, css: { filterCellClass: "never-rendered" } } });
    expect(configured.html()).toBe(baseline.html());
    noFilterUI(configured);
  });

  it("keeps initial, external and programmatic accepted filters headless", async () => {
    const wrapper = mount(Vuetable, { props: { apiMode: false, data: rows, fields, initialColumnFilters: { status: ["new"] } } });
    expect(wrapper.vm.tableData.map(row => row.id)).toEqual([1]);
    noFilterUI(wrapper);
    await wrapper.setProps({ columnFilters: { status: ["confirmed"] } });
    expect(wrapper.vm.tableData.map(row => row.id)).toEqual([2]);
    noFilterUI(wrapper);
    await wrapper.setProps({ columnFilters: undefined });
    expect(wrapper.vm.setColumnFilter("status", ["new"])).toBe(true);
    await nextTick();
    expect(wrapper.vm.tableData.map(row => row.id)).toEqual([1]);
    noFilterUI(wrapper);
  });

  it("does not render error or disabled UI for invalid filters or unsupported data modes", async () => {
    const wrapper = mount(Vuetable, { props: { apiMode: false, data: rows, fields, columnFilters: { status: [null] } as any } });
    expect(wrapper.vm.tableContext.filtering.error?.code).toBe("invalid-state");
    noFilterUI(wrapper);
    await wrapper.setProps({ columnFilters: {}, data: { data: rows }, paginationPath: "" });
    expect(wrapper.vm.tableContext.filtering.getFilter("status")?.disabled).toBe(true);
    noFilterUI(wrapper);
  });

  it("ignores unmatched, non-filterable and hidden-only slots", () => {
    const ignored = vi.fn(() => h("input"));
    const wrapper = mount(Vuetable, { props: { apiMode: false, data: rows, fields }, slots: {
      "filter-missing": ignored, "filter-id": ignored, "filter-hidden": ignored
    } });
    noFilterUI(wrapper);
    expect(ignored).not.toHaveBeenCalled();
  });

  it("preserves aligned empty cells and never falls back from an empty explicit slot", () => {
    const specific = vi.fn(() => []);
    const declarative = vi.fn(() => h("input"));
    const general = vi.fn(() => h("select"));
    const { wrapper } = fixture({ slots: { "filter-status": specific, filter: general }, columnSlots: { status: declarative } });
    expect(wrapper.findAll(".vuetable-filter-row td")).toHaveLength(2);
    expect(wrapper.get("td[data-vuetable-column='name']").text()).toBe("");
    expect(wrapper.get("td[data-vuetable-column='status']").text()).toBe("");
    expect(wrapper.find("select, input, td button").exists()).toBe(false);
    expect(specific).toHaveBeenCalledTimes(1);
    expect(declarative).not.toHaveBeenCalled();
    expect(general).not.toHaveBeenCalled();
  });

  it("rechecks a nonreactive slot registry on filter slot revision without calling slots for presence", async () => {
    const { wrapper, context } = fixture({ slots: {} });
    const registry: Record<string, any> = {};
    const content = vi.fn(() => []);
    context.getSlot = name => registry[name];
    await nextTick();
    expect(wrapper.find(".vuetable-filter-row").exists()).toBe(false);
    registry["filter-status"] = content;
    context.filterSlotRevision++;
    await nextTick();
    expect(wrapper.find(".vuetable-filter-row").exists()).toBe(true);
    expect(content).toHaveBeenCalledTimes(1);
    delete registry["filter-status"];
    context.filterSlotRevision++;
    await nextTick();
    expect(wrapper.find(".vuetable-filter-row").exists()).toBe(false);
    expect(content).toHaveBeenCalledTimes(1);
  });

  it.each([false, true])("adds and removes the last parent slot dynamically (fixed=%s)", async fixed => {
    const active = ref(false);
    const wrapper = mount(defineComponent({ setup: () => () => h(Vuetable, {
      apiMode: false, data: rows, fields, tableHeight: fixed ? "200px" : null
    }, active.value ? { "filter-status": applicationFilter } : {}) }));
    noFilterUI(wrapper);
    active.value = true;
    await nextTick();
    expect(wrapper.findAll(".vuetable-filter-row")).toHaveLength(1);
    expect(wrapper.findAll("select")).toHaveLength(1);
    active.value = false;
    await nextTick();
    noFilterUI(wrapper);
  });

  it.each([false, true])("uses real declarative slots between specific and general precedence (fixed=%s)", async fixed => {
    const mode = ref("specific");
    const wrapper = mount(defineComponent({ setup: () => () => h(Vuetable, {
      apiMode: false, data: rows, tableHeight: fixed ? "200px" : null
    }, {
      default: () => [h(VuetableColumn, { field: "status", filter: { options } }, mode.value !== "general" ? { filter: () => h("b", "Declarative") } : {})],
      ...(mode.value === "specific" ? { "filter-status": () => h("b", "Specific") } : {}),
      filter: () => h("b", "General")
    }) }));
    expect(wrapper.get(".vuetable-filter-row").text()).toBe("Specific");
    mode.value = "declarative";
    await nextTick();
    expect(wrapper.get(".vuetable-filter-row").text()).toBe("Declarative");
    mode.value = "general";
    await nextTick();
    expect(wrapper.get(".vuetable-filter-row").text()).toBe("General");
  });

  it("adds and removes a declarative #filter on otherwise stable column metadata", async () => {
    const wrapper = mount(defineComponent({
      components: { Vuetable, VuetableColumn },
      data: () => ({ active: false, options, rows }),
      render: compile('<Vuetable :api-mode="false" :data="rows"><VuetableColumn field="status" :filter="{ options }"><template v-if="active" #filter="scope"><button @click="scope.clear()">Application clear</button></template></VuetableColumn></Vuetable>')
    }));
    noFilterUI(wrapper);
    await wrapper.setData({ active: true });
    expect(wrapper.get(".vuetable-filter-row button").text()).toBe("Application clear");
    await wrapper.setData({ active: false });
    noFilterUI(wrapper);
  });

  it.each([false, true])("keeps row alignment through hide, reorder, groups and pinning (fixed=%s)", async fixed => {
    const wrapper = mount(Vuetable, { props: {
      apiMode: false, data: rows, tableHeight: fixed ? "200px" : null, groupBy: "section", fixedMode: "in-place",
      fields: [{ ...fields[0], section: "State", fixed: "right" }, { name: "id", section: "Identity" }]
    }, slots: { "filter-status": applicationFilter } });
    const row = () => wrapper.get(".vuetable-filter-row");
    expect(row().findAll("td").map(cell => cell.findAll("[data-filter-field]").map(control => control.attributes("data-filter-field")))).toEqual([["status"], []]);
    expect(row().get("td").classes()).toContain("vuetable-fixed-column");
    expect(row().get("td").classes()).toContain("vuetable-group-end");
    expect(row().get("td").attributes("style")).toContain("position: sticky");
    expect(wrapper.findAll(".vuetable-header-groups")).toHaveLength(1);
    wrapper.vm.setColumnOrder(["id", "status"]);
    await nextTick();
    expect(row().findAll("td").map(cell => cell.findAll("[data-filter-field]").map(control => control.attributes("data-filter-field")))).toEqual([[], ["status"]]);
    wrapper.vm.hideField(0);
    await nextTick();
    expect(wrapper.find(".vuetable-filter-row").exists()).toBe(false);
    wrapper.vm.showField(0);
    await nextTick();
    expect(row().findAll("td")).toHaveLength(2);
  });

  it.each([false, true])("passes direct filtering scope without a summary wrapper, independently of custom headers (fixed=%s)", async fixed => {
    const seen: VuetableFilteringScope[] = [];
    const wrapper = mount(Vuetable, { props: {
      apiMode: false, data: rows, fields, tableHeight: fixed ? "200px" : null, initialColumnFilters: { hidden: ["new"] }
    }, slots: {
      tableHeader: () => h("tr", { class: "application-header" }, [h("th", "Custom header")]),
      filter: applicationFilter,
      filterSummary: (scope: VuetableFilteringScope) => {
        seen.push(scope);
        return [h("button", { class: "summary-clear-one", onClick: () => scope.getFilter("hidden")!.clear() }, "Clear hidden"),
          h("button", { class: "summary-set", onClick: () => scope.setColumnFilter("status", ["new"]) }, "Set"),
          h("button", { class: "summary-clear-all", onClick: () => scope.clearColumnFilters() }, "Clear all")];
      }
    } });
    expect(seen.at(-1)).toBe(wrapper.vm.tableContext.filtering);
    expect(seen.at(-1)!.activeFilters.map(scope => scope.field.name)).toEqual(["hidden"]);
    expect(wrapper.findAll(".application-header")).toHaveLength(1);
    expect(wrapper.find(".vuetable-filter-row, .vuetable-filter-summary").exists()).toBe(false);
    expect(wrapper.get(".summary-set").element.parentElement).toBe(wrapper.element);
    await wrapper.get(".summary-clear-one").trigger("click");
    expect(wrapper.vm.columnFilters).toEqual({});
    await wrapper.get(".summary-set").trigger("click");
    expect(wrapper.vm.columnFilters).toEqual({ status: ["new"] });
    await wrapper.get(".summary-clear-all").trigger("click");
    expect(wrapper.vm.columnFilters).toEqual({});
  });

  it.each([true, false])("keeps summary actions controlled until the parent accepts (accept=%s)", async accept => {
    const state = ref({ status: ["new"] });
    const proposed = vi.fn((next: any) => { if (accept) state.value = next; });
    let instance: any;
    const wrapper = mount(defineComponent({ setup: () => () => h(Vuetable, {
      ref: (value: any) => { instance = value; }, apiMode: false, data: rows, fields, columnFilters: state.value,
      "onUpdate:columnFilters": proposed
    }, { filterSummary: (scope: VuetableFilteringScope) => h("button", { onClick: () => scope.clearColumnFilters() }, JSON.stringify(scope.state)) }) }));
    await wrapper.get("button").trigger("click");
    expect(proposed).toHaveBeenCalledTimes(1);
    expect(proposed).toHaveBeenCalledWith({});
    expect(instance.columnFilters).toEqual(accept ? {} : { status: ["new"] });
    expect(wrapper.get("button").text()).toBe(JSON.stringify(instance.columnFilters));
  });

  it("lets summary slots render errors or return nothing without native fallback", async () => {
    const active = ref(true);
    const wrapper = mount(defineComponent({ setup: () => () => h(Vuetable, {
      apiMode: false, data: rows, fields, columnFilters: { status: [null] } as any
    }, active.value ? { filterSummary: (scope: VuetableFilteringScope) => h("output", scope.error?.code) } : { filterSummary: () => [] }) }));
    expect(wrapper.get("output").text()).toBe("invalid-state");
    expect(wrapper.get("output").element.parentElement?.classList.contains("vuetable-root")).toBe(true);
    active.value = false;
    await nextTick();
    noFilterUI(wrapper);
    expect(wrapper.find("output").exists()).toBe(false);
  });

  it("keeps an ordinary cell slot for a column named filterSummary out of the summary area", () => {
    const summary = vi.fn(({ rowData }: any) => h("b", { class: "summary-cell" }, String(rowData.filterSummary)));
    const wrapper = mount(Vuetable, { props: { apiMode: false, data: [{ id: 1, filterSummary: "Total" }], fields: ["filterSummary"] }, slots: { filterSummary: summary } });
    expect(wrapper.findAll(".summary-cell").map(cell => cell.text())).toEqual(["Total"]);
    expect(wrapper.get("tbody .summary-cell").text()).toBe("Total");
  });
});
