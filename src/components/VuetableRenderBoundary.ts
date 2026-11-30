import * as Vue from "vue-demi";
import type { FunctionalComponent } from "vue-demi";

export interface SlotOutletProps {
  content?: (scope: Record<string, unknown>) => any;
  scope: Record<string, unknown>;
}

const renderBoundary: FunctionalComponent = (_props, { slots }) => slots.default?.()[0];
renderBoundary.props = ["revision"];
renderBoundary.inheritAttrs = false;

const slotOutlet: FunctionalComponent<SlotOutletProps> = (props, { slots }) =>
  Vue.renderSlot({ default: props.content }, "default", props.scope, slots.default);
slotOutlet.props = ["content", "scope"];
slotOutlet.inheritAttrs = false;

export const RenderBoundary = Vue.isVue2 ? {
  functional: true,
  render: (_createElement: any, context: any) => context.scopedSlots.default?.()[0] ?? context.children[0]
} : renderBoundary;

export const SlotOutlet = Vue.isVue2 ? {
  functional: true,
  props: ["content", "scope"],
  render: (_createElement: any, context: any) =>
    context.props.content?.(context.props.scope) ?? context.scopedSlots.default?.()
} : slotOutlet;
