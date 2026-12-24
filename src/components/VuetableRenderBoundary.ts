import * as Vue from "vue-demi";
import type { FunctionalComponent } from "vue-demi";

export interface SlotOutletProps {
  content?: (scope: Record<string, unknown>) => any;
  scope: Record<string, unknown>;
}

const renderBoundary: FunctionalComponent<{ onRendered?: () => void }> = (props, { slots }) => {
  const content = slots.default?.()[0];
  props.onRendered?.();
  return content;
};
renderBoundary.props = ["revision", "onRendered"];
renderBoundary.inheritAttrs = false;

const slotOutlet: FunctionalComponent<SlotOutletProps> = (props, { slots }) =>
  Vue.renderSlot({ default: props.content }, "default", props.scope, slots.default);
slotOutlet.props = ["content", "scope"];
slotOutlet.inheritAttrs = false;

export const RenderBoundary = Vue.isVue2 ? {
  functional: true,
  props: ["revision", "onRendered"],
  render: (_createElement: any, context: any) => {
    const content = context.scopedSlots.default?.()[0] ?? context.children[0];
    context.props.onRendered?.();
    return content;
  }
} : renderBoundary;

export const SlotOutlet = Vue.isVue2 ? {
  functional: true,
  props: ["content", "scope"],
  render: (_createElement: any, context: any) =>
    context.props.content?.(context.props.scope) ?? context.scopedSlots.default?.()
} : slotOutlet;

export const legacyTransition: object = Vue.isVue2 ? {
  transition: {
    functional: true,
    render: (createElement: any, context: any) => {
      const transition = createElement("Transition", context.data, context.children);
      transition.key = context.data.key;
      return transition;
    }
  }
} : {};
