import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h, inject, nextTick, onMounted, onUnmounted, provide, ref, watchEffect } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import Vuetable from "../src/components/Vuetable.vue";
import { mountHandleComponent } from "../src/components/VuetableHandleIcon";

enableAutoUnmount(afterEach);

describe("native handle icons without the DnD addon", () => {
  it.each(["setup", "render"])("ST4-ICON-02 cleans up an initial %s failure even with a throwing application error handler", async stage => {
    const state = ref(0);
    const effect = vi.fn();
    const unmounted = vi.fn();
    const failure = new Error(`icon ${stage} failed`);
    const owner = mount(defineComponent({ render: () => h("div") }), {
      global: { config: { errorHandler: error => { throw error; } } }
    });
    const host = document.createElement("span");
    const component = defineComponent({
      setup () {
        watchEffect(() => effect(state.value));
        onUnmounted(unmounted);
        if (stage === "setup") throw failure;
      },
      render () {
        if (stage === "render") throw failure;
        return h("svg");
      }
    });
    const warnings = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      expect(() => mountHandleComponent(component, host, owner.vm)).toThrow(failure);
      await nextTick();
      expect(effect).toHaveBeenCalledTimes(1);
      expect(unmounted).toHaveBeenCalledTimes(1);
      expect(host.childNodes).toHaveLength(0);
      owner.unmount();
      state.value++;
      await nextTick();
      expect(effect).toHaveBeenCalledTimes(1);
      expect(unmounted).toHaveBeenCalledTimes(1);
    } finally {
      warnings.mockRestore();
    }
  });


  it("renders and replaces component icons without installing a drag controller", async () => {
    const mounted = vi.fn();
    const unmounted = vi.fn();
    const state = ref("first");
    const component = defineComponent({
      setup () {
        const inherited = inject<any>("icon-state");
        onMounted(mounted);
        onUnmounted(unmounted);
        return () => h("svg", { "data-icon": inherited.value });
      }
    });
    const styles = ref<Record<string, any>>({ handleIcon: component });
    const wrapper = mount(defineComponent({
      setup () {
        provide("icon-state", state);
        return () => h(Vuetable, { apiMode: false, unstyled: true, fields: ["__handle", "name"], data: [{ id: 1, name: "Ada" }], css: styles.value });
      }
    }));
    expect(wrapper.find("svg[data-icon=first]").exists()).toBe(true);
    expect(mounted).toHaveBeenCalledTimes(1);
    state.value = "updated";
    await nextTick();
    expect(wrapper.find("svg[data-icon=updated]").exists()).toBe(true);
    styles.value = { handleIcon: "custom-handle" };
    await flushPromises();
    expect(wrapper.find("svg").exists()).toBe(false);
    expect(wrapper.find(".custom-handle").exists()).toBe(true);
    expect(unmounted).toHaveBeenCalledTimes(1);
    wrapper.unmount();
    expect(unmounted).toHaveBeenCalledTimes(1);
  });

  it("preserves legacy icon callback arguments and receiver", () => {
    const receivers: unknown[] = [];
    const renderIcon = vi.fn(function (this: unknown, classes: string[], options: string) {
      receivers.push(this);
      return `<svg data-legacy="true" data-classes="${classes.join(" ")}" data-options="${options}"></svg>`;
    });
    const wrapper = mount(Vuetable, { props: { apiMode: false, fields: ["__handle", "name"], data: [{ id: 1, name: "Ada" }], css: { handleIcon: "custom-handle", renderIcon } } });
    expect(renderIcon).toHaveBeenCalledWith(["handle-icon", "custom-handle"], "");
    expect(receivers.every(receiver => receiver === wrapper.vm.tableCss)).toBe(true);
    expect(wrapper.find("svg[data-legacy=true]").exists()).toBe(true);
  });
});
