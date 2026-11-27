import { afterEach, describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent, h, isRef, nextTick, reactive, ref } from "vue-demi";
import { useVuetableField } from "../src/components/useVuetableField";
import type { VuetableFieldContext, VuetableFieldProps, VuetableFieldResult, VuetableFieldRow } from "../src/components/useVuetableField";
import { useVuetableFieldCheckbox } from "../src/components/useVuetableFieldCheckbox";
import type { VuetableFieldCheckboxContext, VuetableFieldCheckboxProps, VuetableFieldCheckboxResult } from "../src/components/useVuetableFieldCheckbox";

const fieldProps: Array<keyof VuetableFieldProps> = ["rowData", "rowIndex", "rowField", "isHeader", "title", "vuetable"];
const cleanup: Array<() => void> = [];

afterEach(() => {
  cleanup.splice(0).forEach(unmount => unmount());
  vi.restoreAllMocks();
});

function mountField (props: VuetableFieldProps = {}, provider?: VuetableFieldContext) {
  let bindings!: VuetableFieldResult;
  const Consumer = defineComponent({
    props: fieldProps,
    setup (values) {
      bindings = useVuetableField(values);
      return () => h("span", bindings.title.value);
    }
  });
  const wrapper = mount(Consumer, {
    props,
    global: { provide: provider ? { vuetable: provider } : {} }
  });
  cleanup.push(() => wrapper.unmount());
  return { wrapper, bindings };
}

interface SelectionContext extends VuetableFieldCheckboxContext {
  selectedTo: unknown[];
}

function makeTable () {
  return reactive({
    trackBy: "uuid",
    tableData: [{ uuid: "first" }, { uuid: "second" }] as VuetableFieldRow[] | null | undefined,
    selectedTo: [] as unknown[],
    isSelectedRow: vi.fn(function (this: SelectionContext, identifier: unknown) {
      return this.selectedTo.includes(identifier);
    }),
    onCheckboxToggled: vi.fn(),
    onCheckboxToggledAll: vi.fn()
  });
}

function mountCheckbox (props: VuetableFieldCheckboxProps = {}, provider = makeTable(), renderSelection = true) {
  let bindings!: VuetableFieldCheckboxResult;
  const showInput = ref(true);
  const rendered = vi.fn();
  const Consumer = defineComponent({
    props: fieldProps,
    setup (values) {
      bindings = useVuetableFieldCheckbox(values);
      return () => {
        rendered();
        return h(bindings.isHeader.value ? "th" : "td", showInput.value ? [h("input", {
          ref: bindings.checkbox,
          type: "checkbox",
          checked: renderSelection ? (bindings.isHeader.value ? bindings.isAllItemsInCurrentPageSelected() : bindings.isSelected(bindings.rowData.value)) : undefined
        })] : []);
      };
    }
  });
  const wrapper = mount(Consumer, { props, global: { provide: { vuetable: provider } } });
  cleanup.push(() => wrapper.unmount());
  return { wrapper, bindings, provider, showInput, rendered };
}

function checkboxEvent (checked: boolean): Event {
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = checked;
  const event = new Event("change");
  input.dispatchEvent(event);
  return event;
}

describe("useVuetableField", () => {
  it("exposes refs with legacy defaults without requiring a table provider", () => {
    const { bindings } = mountField();
    Object.values(bindings).forEach(binding => expect(isRef(binding)).toBe(true));
    expect(bindings.rowData.value).toBeNull();
    expect(bindings.rowIndex.value).toBeUndefined();
    expect(bindings.rowField.value).toBeUndefined();
    expect(bindings.isHeader.value).toBe(false);
    expect(bindings.title.value).toBe("");
    expect(bindings.vuetable.value).toBeNull();
  });

  it("keeps all declared field props live across replacement and clearing", async () => {
    const { wrapper, bindings } = mountField();
    const rowData = { uuid: "replacement" };
    const rowField = { name: "selection" };
    await wrapper.setProps({ rowData, rowIndex: 0, rowField, isHeader: true, title: "Select" });
    expect(bindings.rowData.value).toBe(rowData);
    expect(bindings.rowIndex.value).toBe(0);
    expect(bindings.rowField.value).toBe(rowField);
    expect(bindings.isHeader.value).toBe(true);
    expect(bindings.title.value).toBe("Select");
    await wrapper.setProps({ rowData: { uuid: "next" }, rowIndex: 7, rowField: { name: "next" }, isHeader: false, title: "Next" });
    expect(bindings.rowData.value).toEqual({ uuid: "next" });
    expect(bindings.rowIndex.value).toBe(7);
    expect(bindings.rowField.value?.name).toBe("next");
    expect(bindings.title.value).toBe("Next");
    await wrapper.setProps({ rowData: undefined, rowIndex: undefined, rowField: undefined, isHeader: undefined, title: undefined });
    expect(bindings.rowData.value).toBeNull();
    expect(bindings.rowIndex.value).toBeUndefined();
    expect(bindings.rowField.value).toBeUndefined();
    expect(bindings.isHeader.value).toBe(false);
    expect(bindings.title.value).toBe("");
  });

  it("preserves a live injected structural table without checkbox requirements", () => {
    const table = reactive({ trackBy: "uuid", tableData: [{ uuid: "first" }], reload: vi.fn() });
    const { bindings } = mountField({}, table);
    expect(bindings.vuetable.value).toBe(table);
    table.trackBy = "id";
    table.tableData = [{ uuid: "second" }];
    expect(bindings.vuetable.value?.trackBy).toBe("id");
    expect(bindings.vuetable.value?.tableData).toEqual([{ uuid: "second" }]);
  });

  it("reactively prefers the explicit context and falls back on null or undefined", async () => {
    const provider = makeTable();
    const explicit = { trackBy: "id", tableData: [] };
    const replacement = { trackBy: "slug", tableData: [] };
    const { wrapper, bindings } = mountField({ vuetable: explicit }, provider);
    expect(bindings.vuetable.value).toBe(explicit);
    await wrapper.setProps({ vuetable: replacement });
    expect(bindings.vuetable.value).toBe(replacement);
    await wrapper.setProps({ vuetable: null });
    expect(bindings.vuetable.value).toBe(provider);
    await wrapper.setProps({ vuetable: undefined });
    expect(bindings.vuetable.value).toBe(provider);
  });
});

describe("useVuetableFieldCheckbox", () => {
  it("retains the field bindings and forwards the original row, checked state and current field name with the receiver", async () => {
    const { wrapper, bindings, provider } = mountCheckbox({ rowIndex: 2, rowField: { name: "select" }, title: "Select" });
    const row = { uuid: "first" };
    expect(bindings.rowIndex.value).toBe(2);
    expect(bindings.title.value).toBe("Select");
    bindings.toggleCheckbox(row, checkboxEvent(true));
    expect(provider.onCheckboxToggled).toHaveBeenLastCalledWith(true, "select", row);
    expect(provider.onCheckboxToggled.mock.lastCall?.[2]).toBe(row);
    expect(provider.onCheckboxToggled.mock.contexts[0]).toBe(provider);
    await wrapper.setProps({ rowField: { name: "replacement" } });
    bindings.toggleCheckbox(row, checkboxEvent(false));
    expect(provider.onCheckboxToggled).toHaveBeenLastCalledWith(false, "replacement", row);
    await wrapper.setProps({ rowField: null });
    bindings.toggleCheckbox(row, checkboxEvent(true));
    expect(provider.onCheckboxToggled).toHaveBeenLastCalledWith(true, undefined, row);
    await wrapper.setProps({ rowField: undefined });
    bindings.toggleCheckbox(row, checkboxEvent(true));
    expect(provider.onCheckboxToggled).toHaveBeenLastCalledWith(true, undefined, row);
  });

  it("forwards header events without detaching the context method", () => {
    const { bindings, provider } = mountCheckbox({ isHeader: true });
    bindings.toggleAllCheckbox(checkboxEvent(true));
    bindings.toggleAllCheckbox(checkboxEvent(false));
    expect(provider.onCheckboxToggledAll.mock.calls).toEqual([[true], [false]]);
    expect(provider.onCheckboxToggledAll.mock.contexts).toEqual([provider, provider]);
  });

  it("accepts an explicit table with no provider and an Object-style nullable rowField", () => {
    const table = makeTable();
    const rowField: Record<string, unknown> | null = { name: "select" };
    let bindings!: VuetableFieldCheckboxResult;
    const Consumer = defineComponent({
      props: fieldProps,
      setup (props) {
        bindings = useVuetableFieldCheckbox(props);
        return () => h("span");
      }
    });
    const wrapper = mount(Consumer, { props: { vuetable: table, rowField } });
    cleanup.push(() => wrapper.unmount());
    expect(bindings.vuetable.value).toBe(table);
    bindings.toggleAllCheckbox(checkboxEvent(true));
    expect(table.onCheckboxToggledAll.mock.contexts[0]).toBe(table);
  });

  it("ignores missing rows before reading the event or invoking selection methods", () => {
    const { bindings, provider } = mountCheckbox();
    provider.isSelectedRow.mockClear();
    bindings.toggleCheckbox(null, new Event("change"));
    bindings.toggleCheckbox(undefined, new Event("change"));
    expect(bindings.isSelected(null)).toBe(false);
    expect(bindings.isSelected(undefined)).toBe(false);
    expect(provider.onCheckboxToggled).not.toHaveBeenCalled();
    expect(provider.isSelectedRow).not.toHaveBeenCalled();
  });

  it("uses trackBy and preserves the selection callback receiver", () => {
    const { bindings, provider } = mountCheckbox();
    provider.selectedTo = ["first"];
    expect(bindings.isSelected({ id: "wrong", uuid: "first" })).toBe(true);
    expect(bindings.isSelected({ id: "first", uuid: "other" })).toBe(false);
    expect(provider.isSelectedRow.mock.contexts.every(context => context === provider)).toBe(true);
    provider.trackBy = "id";
    expect(bindings.isSelected({ id: "first", uuid: "wrong" })).toBe(true);
  });

  it("counts selected current-page rows rather than all selected identifiers", () => {
    const { bindings, provider } = mountCheckbox();
    provider.selectedTo = ["off-page"];
    expect(bindings.selectedCount.value).toBe(0);
    expect(bindings.isIndeterminate.value).toBe(false);
    expect(bindings.isAllItemsInCurrentPageSelected()).toBe(false);
    provider.selectedTo = ["off-page", "first"];
    expect(bindings.selectedCount.value).toBe(1);
    expect(bindings.isIndeterminate.value).toBe(true);
    expect(bindings.isAllItemsInCurrentPageSelected()).toBe(true);
    provider.tableData = [{ uuid: "third" }];
    expect(bindings.selectedCount.value).toBe(0);
    provider.trackBy = "id";
    provider.tableData = [{ id: "first" }];
    expect(bindings.selectedCount.value).toBe(1);
    expect(bindings.isIndeterminate.value).toBe(false);
  });

  it("keeps the legacy missing/empty/partial/full return values without mutating the input", () => {
    const { bindings, provider } = mountCheckbox();
    const input = bindings.checkbox.value!;
    input.indeterminate = true;
    provider.tableData = undefined;
    expect(bindings.isAllItemsInCurrentPageSelected()).toBeUndefined();
    provider.tableData = null;
    expect(bindings.isAllItemsInCurrentPageSelected()).toBeUndefined();
    expect(bindings.selectedCount.value).toBe(0);
    expect(bindings.isIndeterminate.value).toBe(false);
    provider.tableData = [];
    expect(bindings.isAllItemsInCurrentPageSelected()).toBe(false);
    provider.tableData = [{ uuid: "first" }, { uuid: "second" }];
    expect(bindings.isAllItemsInCurrentPageSelected()).toBe(false);
    expect(input.indeterminate).toBe(true);
    provider.selectedTo = ["first"];
    input.indeterminate = false;
    expect(bindings.isAllItemsInCurrentPageSelected()).toBe(true);
    expect(input.indeterminate).toBe(false);
    provider.selectedTo = ["first", "second"];
    expect(bindings.isAllItemsInCurrentPageSelected()).toBe(true);
    expect(input.indeterminate).toBe(false);
  });

  it("renders none, partial, all and cleared selection with the correct checkbox state", async () => {
    const { wrapper, bindings, provider } = mountCheckbox({ isHeader: true });
    const input = wrapper.get("input").element as HTMLInputElement;
    expect(input.checked).toBe(false);
    expect(input.indeterminate).toBe(false);
    provider.selectedTo = ["first"];
    await nextTick();
    expect(input.checked).toBe(true);
    expect(input.indeterminate).toBe(true);
    provider.selectedTo.push("second");
    await nextTick();
    expect(bindings.selectedCount.value).toBe(2);
    expect(input.checked).toBe(true);
    expect(input.indeterminate).toBe(false);
    provider.selectedTo = [];
    await nextTick();
    expect(input.checked).toBe(false);
    expect(input.indeterminate).toBe(false);
  });

  it("sets initial partial selection after mounting", () => {
    const provider = makeTable();
    provider.selectedTo = ["first"];
    const { wrapper } = mountCheckbox({ isHeader: true }, provider);
    expect((wrapper.get("input").element as HTMLInputElement).indeterminate).toBe(true);
  });

  it("updates indeterminate reactively even when the consumer does not render selection state", async () => {
    const { wrapper, provider, rendered } = mountCheckbox({ isHeader: true }, makeTable(), false);
    const renderCount = rendered.mock.calls.length;
    const input = wrapper.get("input").element as HTMLInputElement;
    provider.selectedTo = ["first"];
    await nextTick();
    expect(input.indeterminate).toBe(true);
    provider.selectedTo = [];
    await nextTick();
    expect(input.indeterminate).toBe(false);
    expect(rendered).toHaveBeenCalledTimes(renderCount);
  });

  it.each(["first", "second"])("keeps row %s determinate during partial page selection", async (uuid) => {
    const provider = makeTable();
    provider.selectedTo = ["first"];
    const { wrapper, bindings } = mountCheckbox({ rowData: { uuid } }, provider);
    const input = wrapper.get("input").element as HTMLInputElement;
    expect(bindings.isIndeterminate.value).toBe(true);
    expect(input.checked).toBe(uuid === "first");
    expect(input.indeterminate).toBe(false);
    provider.selectedTo = ["second"];
    await nextTick();
    expect(input.checked).toBe(uuid === "second");
    expect(input.indeterminate).toBe(false);
  });

  it("syncs header changes without rendering header or selection state", async () => {
    const provider = makeTable();
    provider.selectedTo = ["first"];
    const props = reactive({ isHeader: true });
    const rendered = vi.fn();
    const Consumer = defineComponent({
      setup () {
        const bindings = useVuetableFieldCheckbox(props);
        return () => {
          rendered();
          return h("input", { ref: bindings.checkbox, type: "checkbox" });
        };
      }
    });
    const wrapper = mount(Consumer, { global: { provide: { vuetable: provider } } });
    cleanup.push(() => wrapper.unmount());
    const input = wrapper.get("input").element as HTMLInputElement;
    const renderCount = rendered.mock.calls.length;
    expect(input.indeterminate).toBe(true);
    props.isHeader = false;
    await nextTick();
    expect(input.indeterminate).toBe(false);
    props.isHeader = true;
    await nextTick();
    expect(input.indeterminate).toBe(true);
    expect(rendered).toHaveBeenCalledTimes(renderCount);
  });

  it("resynchronizes an input changed by the browser after an unrelated component update", async () => {
    const { wrapper, provider } = mountCheckbox({ isHeader: true });
    provider.selectedTo = ["first"];
    await nextTick();
    const input = wrapper.get("input").element as HTMLInputElement;
    input.indeterminate = false;
    await wrapper.setProps({ title: "Updated" });
    expect(input.indeterminate).toBe(true);
  });

  it("safely handles missing, replaced header/body and removed input refs", async () => {
    const { wrapper, bindings, provider, showInput } = mountCheckbox({ isHeader: true });
    provider.selectedTo = ["first"];
    await nextTick();
    const headerInput = bindings.checkbox.value!;
    await wrapper.setProps({ isHeader: false });
    const bodyInput = bindings.checkbox.value!;
    expect(bodyInput).not.toBe(headerInput);
    expect(bodyInput.indeterminate).toBe(false);
    headerInput.indeterminate = false;
    await wrapper.setProps({ isHeader: true });
    expect(bindings.checkbox.value).not.toBe(bodyInput);
    expect(bindings.checkbox.value?.indeterminate).toBe(true);
    showInput.value = false;
    await nextTick();
    expect(bindings.checkbox.value).toBeNull();
    provider.selectedTo = [];
    await nextTick();
    expect(bindings.selectedCount.value).toBe(0);
    showInput.value = true;
    await nextTick();
    expect(bindings.checkbox.value?.indeterminate).toBe(false);
    wrapper.unmount();
    provider.selectedTo = ["first"];
    await nextTick();
    expect(bindings.checkbox.value).toBeNull();
    expect(bodyInput.indeterminate).toBe(false);
    expect(headerInput.indeterminate).toBe(false);
  });

  it("follows explicit table replacements for selection, callbacks and injected fallback", async () => {
    const explicit = makeTable();
    explicit.selectedTo = ["first"];
    const { wrapper, bindings, provider } = mountCheckbox({ vuetable: explicit });
    expect(bindings.vuetable.value).toBe(explicit);
    expect(bindings.selectedCount.value).toBe(1);
    const replacement = makeTable();
    replacement.tableData = [{ id: "third" }];
    replacement.trackBy = "id";
    replacement.selectedTo = ["third"];
    await wrapper.setProps({ vuetable: replacement });
    expect(bindings.selectedCount.value).toBe(1);
    expect(bindings.isSelected({ id: "third" })).toBe(true);
    const row = { id: "third" };
    bindings.toggleCheckbox(row, checkboxEvent(true));
    bindings.toggleAllCheckbox(checkboxEvent(false));
    expect(replacement.onCheckboxToggled).toHaveBeenLastCalledWith(true, undefined, row);
    expect(replacement.onCheckboxToggled.mock.contexts[0]).toBe(replacement);
    expect(replacement.onCheckboxToggledAll.mock.contexts[0]).toBe(replacement);
    expect(explicit.onCheckboxToggled).not.toHaveBeenCalled();
    expect(provider.onCheckboxToggled).not.toHaveBeenCalled();
    await wrapper.setProps({ vuetable: null });
    expect(bindings.vuetable.value).toBe(provider);
    expect(bindings.selectedCount.value).toBe(0);
    bindings.toggleAllCheckbox(checkboxEvent(true));
    expect(provider.onCheckboxToggledAll.mock.contexts[0]).toBe(provider);
  });

  it("does not mutate readonly props, rows or table data", () => {
    const row = Object.freeze({ uuid: "first" });
    const table = Object.freeze({
      trackBy: "uuid",
      tableData: Object.freeze([row]),
      isSelectedRow: vi.fn(() => true),
      onCheckboxToggled: vi.fn(),
      onCheckboxToggledAll: vi.fn()
    });
    const props = Object.freeze({ vuetable: table, rowData: row, rowField: Object.freeze({ name: "select" }) });
    const { bindings } = mountCheckbox(props);
    bindings.toggleCheckbox(row, checkboxEvent(true));
    bindings.toggleAllCheckbox(checkboxEvent(false));
    expect(bindings.selectedCount.value).toBe(1);
    expect(bindings.isSelected(row)).toBe(true);
    expect(table.tableData).toEqual([row]);
    expect(table.onCheckboxToggled.mock.lastCall?.[2]).toBe(row);
  });

  it("throws a helpful TypeError instead of manufacturing a missing checkbox table", () => {
    const errors: unknown[] = [];
    const Consumer = defineComponent({
      setup () {
        try {
          useVuetableFieldCheckbox({});
        } catch (error) {
          errors.push(error);
        }
        return () => h("span");
      }
    });
    const wrapper = mount(Consumer);
    cleanup.push(() => wrapper.unmount());
    expect(errors).toHaveLength(1);
    expect(errors[0]).toBeInstanceOf(TypeError);
    expect((errors[0] as Error).message).toMatch(/useVuetableFieldCheckbox.*vuetable.*(prop|provid)/i);
  });
});
