import { mount } from "@vue/test-utils";
import { defineComponent, h, markRaw, nextTick, shallowReactive } from "vue";
import Vuetable from "../src/components/Vuetable.vue";

describe("T4-VUETABLE-004 event-prefix compatibility", () => {
  const wrappers: ReturnType<typeof mount>[] = [];
  const prefixes = [undefined, "custom:", "audit-table/", "vuetable-", "audit-table-", ""];
  let warnings: ReturnType<typeof vi.spyOn>;
  const handler = (event: string) => `on${event.charAt(0).toUpperCase()}${event.slice(1)}`;
  const expectOnce = (callback: any, ...args: any[]) => {
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith(...args);
  };
  const expectRelay = (callback: any, type: string, payload: any, table: any) => {
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback.mock.calls[0]).toHaveLength(3);
    expect(callback.mock.calls[0][0]).toBe(type);
    expect(callback.mock.calls[0][1]).toBe(payload);
    expect(callback.mock.calls[0][2]).toBe(table);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    warnings = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    wrappers.splice(0).forEach(wrapper => wrapper.unmount());
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("retains rows and legacy stringified event names for a nullable prefix", async () => {
    const callback = vi.fn();
    const wrapper = mount(Vuetable, {
      props: { fields: ["name"], data: [{ id: 1, name: "Alpha" }], apiMode: false, loadOnStart: false, eventPrefix: null as any },
      attrs: { onNullArbitraryEvent: callback }
    });
    wrappers.push(wrapper);
    await nextTick();
    expect(wrapper.find("tbody").text()).toContain("Alpha");
    wrapper.element.dispatchEvent(new CustomEvent("null-arbitrary-event"));
    expect(callback).not.toHaveBeenCalled();
    wrapper.vm.fireEvent("-arbitrary-event", "payload");
    expectOnce(callback, "payload");
    expect(warnings).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
  });

  it.each([
    ["click", "onClick", "click"],
    ["key", "onKeydownCapture", "keydown"],
    ["mouse", "onMouseover", "mouseover"],
    ["", "onFocusin", "focusin"],
    ["", "onFocusout", "focusout"],
    ["", "onTransitionend", "transitionend"],
    ["", "onFocusinOnceCapture", "focusin"],
    ["", "onTransitionendPassiveOnce", "transitionend"],
    ["custom", "on:custom-event", "custom-event"]
  ])("QR001 forwards generic DOM listener %s/%s unchanged", (eventPrefix, name, type) => {
    const callback = vi.fn();
    const wrapper = mount(Vuetable, {
      props: { fields: [], apiMode: false, loadOnStart: false, eventPrefix }, attrs: { [name]: callback }
    });
    wrappers.push(wrapper);
    expect(wrapper.vm.getRootAttrs()[name]).toBe(callback);
    const child = wrapper.element.querySelector("table")!;
    const event = new Event(type, { bubbles: !name.includes("Capture") });
    child.dispatchEvent(event);
    expectOnce(callback, event);
    child.dispatchEvent(new Event(type, { bubbles: !name.includes("Capture") }));
    expect(callback).toHaveBeenCalledTimes(name.includes("Once") ? 1 : 2);
    expect(warnings).not.toHaveBeenCalled();
  });

  it("QR001 keeps generic empty-prefix simple listeners available to DOM and component emissions", () => {
    const callback = vi.fn();
    const wrapper = mount(Vuetable, {
      props: { fields: [], apiMode: false, loadOnStart: false, eventPrefix: "" }, attrs: { onCustom: callback }
    });
    wrappers.push(wrapper);
    const event = new Event("custom");
    wrapper.element.dispatchEvent(event);
    expectOnce(callback, event);
    const payload = { id: 42 };
    wrapper.vm.fireEvent("custom", payload);
    expect(callback).toHaveBeenCalledTimes(2);
    expect(callback.mock.calls[1][0]).toBe(payload);
    expect(warnings).not.toHaveBeenCalled();
  });

  it("QR001 classifies root attrs without document for SSR", () => {
    const native = vi.fn();
    const escaped = vi.fn();
    const compound = vi.fn();
    const wrapper = mount(Vuetable, {
      props: { fields: [], apiMode: false, loadOnStart: false, eventPrefix: "" },
      attrs: { id: "ssr", onFocusinOnceCapture: native, "on:custom-event": escaped, onCustomEvent: compound }
    });
    wrappers.push(wrapper);
    vi.stubGlobal("document", undefined);
    try {
      expect(wrapper.vm.getRootAttrs()).toEqual({ id: "ssr", onFocusinOnceCapture: native, "on:custom-event": escaped });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("OPUS002 renders without Object.fromEntries or Object.entries", async () => {
    const wrapper = mount(Vuetable, { props: { fields: [], apiMode: false, loadOnStart: false } });
    wrappers.push(wrapper);
    const fromEntries = Object.fromEntries;
    const entries = Object.entries;
    try {
      Object.fromEntries = undefined as any;
      Object.entries = undefined as any;
      expect(() => wrapper.vm.getRootAttrs()).not.toThrow();
      wrapper.vm.$forceUpdate();
      await nextTick();
    } finally {
      Object.fromEntries = fromEntries;
      Object.entries = entries;
    }
    expect(console.error).not.toHaveBeenCalled();
  });

  it("OPUS001 Vue 3 retains rows on unrelated parent updates with stable listeners and plain attrs", async () => {
    const owner = shallowReactive({ tick: 0 });
    const fields = ["name"];
    const rows = [{ id: 1, name: "Alpha" }, { id: 2, name: "Beta" }];
    const rowClass = vi.fn(() => "");
    const loaded = vi.fn();
    const custom = vi.fn();
    const wrapper = mount(defineComponent({
      render: () => h("div", [h("span", String(owner.tick)), h(Vuetable, {
        fields, data: rows, apiMode: false, loadOnStart: false, rowClass,
        id: "stable-table", "data-owner": "stable", "onVuetable:loaded": loaded, "onVuetable:custom": custom
      })])
    }));
    wrappers.push(wrapper);
    await nextTick();
    await nextTick();
    rowClass.mockClear();
    for (let tick = 1; tick <= 5; tick++) {
      owner.tick = tick;
      await nextTick();
    }
    expect(rowClass).not.toHaveBeenCalled();
    expect(wrapper.findComponent(Vuetable).attributes("data-owner")).toBe("stable");
    expect(warnings).not.toHaveBeenCalled();
  });

  it.each(prefixes)("prefixes built-in and arbitrary events exactly once with %s", async eventPrefix => {
    const prefix = eventPrefix ?? "vuetable:";
    const names = ["initialized", "loading", "loaded", "pagination-data", "load-success", "load-error", "scrollbar-visible",
      "row-clicked", "row-dblclicked", "detail-row-clicked", "cell-clicked", "cell-dblclicked", "cell-rightclicked", "row-mouseover",
      "field-event", "header-event", "checkbox-toggled", "checkbox-toggled-all", "data-reset", "arbitrary-event"];
    const callbacks = Object.fromEntries(names.map(name => [name, vi.fn()]));
    const wrapper = mount(Vuetable, {
      props: { fields: [{ name: "name", sortField: "name" }], apiMode: false, loadOnStart: false,
        ...(eventPrefix === undefined ? {} : { eventPrefix }) },
      attrs: Object.fromEntries(names.map(name => [handler(`${prefix}${name}`), callbacks[name]]))
    });
    wrappers.push(wrapper);
    const table = wrapper.vm;
    await nextTick();
    expect(table.eventPrefix).toBe(prefix);
    expectOnce(callbacks.initialized, table.tableFields);
    const row = { id: 1, name: "Alpha" };
    table.setData([row]);
    expect(callbacks.loading).toHaveBeenCalledTimes(1);
    expect(callbacks.loaded).toHaveBeenCalledTimes(1);
    const pagination = { total: 1, per_page: 10, current_page: 1, last_page: 1, from: 1, to: 1 };
    const response = { data: { data: [row], links: { pagination } } };
    table.loadSuccess(response);
    expectOnce(callbacks["load-success"], response);
    expect(callbacks["pagination-data"]).not.toHaveBeenCalled();
    await nextTick();
    expectOnce(callbacks["pagination-data"], pagination);
    expect(callbacks.loaded).toHaveBeenCalledTimes(2);
    table.checkScrollbarVisibility();
    await nextTick();
    expectOnce(callbacks["scrollbar-visible"], false);
    const event = new MouseEvent("click");
    const field = table.tableFields[0];
    table.onRowClicked(row, 2, event);
    table.onRowDoubleClicked(row, 2, event);
    table.onDetailRowClick(row, 2, event);
    table.onMouseOver(row, 2, event);
    for (const name of ["row-clicked", "row-dblclicked", "detail-row-clicked", "row-mouseover"]) {
      expectOnce(callbacks[name], { data: row, index: 2, event });
    }
    table.onCellClicked(row, 2, field, event);
    table.onCellDoubleClicked(row, 2, field, event);
    table.onCellRightClicked(row, 2, field, event);
    for (const name of ["cell-clicked", "cell-dblclicked", "cell-rightclicked"]) {
      expectOnce(callbacks[name], { data: row, index: 2, field, event });
    }
    table.onFieldEvent("field-action", row);
    table.onHeaderEvent("header-action", row);
    expectRelay(callbacks["field-event"], "field-action", row, table.$.proxy);
    expectRelay(callbacks["header-event"], "header-action", row, table.$.proxy);
    table.onCheckboxToggled(true, "name", row);
    table.onCheckboxToggledAll(false);
    expectOnce(callbacks["checkbox-toggled"], true, "name", row);
    expectOnce(callbacks["checkbox-toggled-all"], false);
    table.fireEvent("arbitrary-event", row, 42);
    expectOnce(callbacks["arbitrary-event"], row, 42);
    table.resetData();
    expectOnce(callbacks["data-reset"]);
    table.loadFailed(response);
    expectOnce(callbacks["load-error"], response);
    expect(callbacks.loaded).toHaveBeenCalledTimes(3);
    expect(wrapper.emitted(`${prefix}arbitrary-event`)).toEqual([[row, 42]]);
    expect(warnings).not.toHaveBeenCalled();
    expectOnce(console.error, "load-error", response);
  });

  it.each(prefixes)("keeps table listeners off the DOM while preserving root attributes and native listeners with %s", async eventPrefix => {
    const prefix = eventPrefix ?? "vuetable:";
    const custom = vi.fn();
    const reset = vi.fn();
    const click = vi.fn();
    const keydown = vi.fn();
    const wrapper = mount(Vuetable, {
      props: { fields: [], apiMode: false, loadOnStart: false, css: { tableWrapper: "library-wrapper" },
        ...(eventPrefix === undefined ? {} : { eventPrefix }) },
      attrs: { id: "owned-table", class: "owner-class", style: { color: "red" }, "data-owner": "owner", "aria-label": "Records",
        onClick: click, onKeydownCapture: keydown,
        [handler(`${prefix}arbitrary-event`)]: custom, [handler(`${prefix}data-reset`)]: reset }
    });
    wrappers.push(wrapper);
    expect(wrapper.attributes()).toMatchObject({ id: "owned-table", "data-owner": "owner", "aria-label": "Records" });
    expect(wrapper.classes()).toEqual(expect.arrayContaining(["library-wrapper", "owner-class"]));
    expect((wrapper.element as HTMLElement).style.color).toBe("red");
    await wrapper.trigger("click");
    await wrapper.trigger("keydown");
    expect(click).toHaveBeenCalledTimes(1);
    expect(keydown).toHaveBeenCalledTimes(1);
    wrapper.element.dispatchEvent(new CustomEvent(`${prefix}arbitrary-event`));
    wrapper.element.dispatchEvent(new CustomEvent(`${prefix}data-reset`));
    expect(custom).not.toHaveBeenCalled();
    expect(reset).not.toHaveBeenCalled();
    wrapper.vm.fireEvent("arbitrary-event", "payload");
    wrapper.vm.resetData();
    expectOnce(custom, "payload");
    expectOnce(reset);
    expect(warnings).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
  });

  it.each(prefixes)("retains literal internal field/header relay names with %s", async eventPrefix => {
    const prefix = eventPrefix ?? "vuetable:";
    const payload = { code: "relay" };
    const field = markRaw(defineComponent({
      props: ["isHeader", "rowData", "rowIndex", "rowField", "title"],
      emits: ["vuetable:field-event"],
      setup: (props, { emit }) => () => h(props.isHeader ? "th" : "td", [h("button", {
        "data-relay": "field", onClick: () => emit("vuetable:field-event", "field-action", payload)
      }, "Field")])
    }));
    const header = markRaw(defineComponent({
      props: ["vuetable", "index"], emits: ["vuetable:header-event"],
      setup: (_, { emit }) => () => h("tr", [h("th", [h("button", {
        "data-relay": "header", onClick: () => emit("vuetable:header-event", "header-action", payload)
      }, "Header")])])
    }));
    const fieldCallback = vi.fn();
    const headerCallback = vi.fn();
    const wrapper = mount(Vuetable, {
      props: { fields: [{ name: field }], headerRows: [header] as any, data: [{ id: 1 }], apiMode: false, loadOnStart: false,
        ...(eventPrefix === undefined ? {} : { eventPrefix }) },
      attrs: { [handler(`${prefix}field-event`)]: fieldCallback, [handler(`${prefix}header-event`)]: headerCallback }
    });
    wrappers.push(wrapper);
    await wrapper.find('[data-relay="field"]').trigger("click");
    await wrapper.find('[data-relay="header"]').trigger("click");
    expectRelay(fieldCallback, "field-action", payload, wrapper.vm.$.proxy);
    expectRelay(headerCallback, "header-action", payload, wrapper.vm.$.proxy);
    expect(warnings).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
  });

  it("updates camelized and once listeners with the active prefix without losing root attributes", async () => {
    const owner = shallowReactive({ prefix: "first-table:", id: "first" });
    const reset = vi.fn();
    const custom = vi.fn();
    const click = vi.fn();
    const camelHandler = (name: string) => handler(name.replace(/-(\w)/g, (_, letter) => letter.toUpperCase()));
    const wrapper = mount(defineComponent({
      render: () => h(Vuetable, {
        fields: [], apiMode: false, loadOnStart: false, eventPrefix: owner.prefix, id: owner.id, "data-owner": owner.id,
        onClick: click, [camelHandler(`${owner.prefix}data-reset`)]: reset,
        [`${camelHandler(`${owner.prefix}arbitrary-event`)}Once`]: custom
      })
    }));
    wrappers.push(wrapper);
    const table = wrapper.findComponent(Vuetable);
    for (const prefix of ["first-table:", "vuetable-", "audit-table-", "next:", ""]) {
      owner.prefix = prefix;
      owner.id = prefix || "empty";
      await nextTick();
      expect(table.attributes()).toMatchObject({ id: owner.id, "data-owner": owner.id });
      table.element.dispatchEvent(new CustomEvent(`${prefix}data-reset`));
      table.element.dispatchEvent(new CustomEvent(`${prefix}arbitrary-event`));
      expect(reset).not.toHaveBeenCalled();
      expect(custom).not.toHaveBeenCalled();
      table.vm.resetData();
      table.vm.fireEvent("arbitrary-event", prefix);
      table.vm.fireEvent("arbitrary-event", "second");
      expectOnce(reset);
      expectOnce(custom, prefix);
      await table.trigger("click");
      expect(click).toHaveBeenCalledTimes(1);
      expect(click.mock.calls[0][0]).toBeInstanceOf(MouseEvent);
      reset.mockClear();
      custom.mockClear();
      click.mockClear();
    }
    expect(warnings).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
  });
});
