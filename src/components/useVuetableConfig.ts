import { computed, getCurrentInstance } from "vue-demi";

export interface VuetableInstallOptions {
  unstyled?: boolean;
}

export interface VuetablePluginTarget {
  component(name: string, component: any): unknown;
  provide?(key: symbol, value: Readonly<VuetableInstallOptions>): unknown;
  prototype?: { $vuetableConfig?: Readonly<VuetableInstallOptions> };
}

const configKey = Symbol.for("vuetable-next/config");

export function installVuetableConfig (target: VuetablePluginTarget, options: VuetableInstallOptions = {}) {
  const config = Object.freeze({ unstyled: options.unstyled ?? false });
  if (target.prototype) target.prototype.$vuetableConfig = config;
  else if (typeof target.provide === "function") target.provide(configKey, config);
}

export function resolveVuetableUnstyled (unstyled: boolean | undefined, instance?: any, provides?: Record<symbol, any>): boolean {
  if (unstyled !== undefined) return unstyled;
  const rootOption = instance?.$root?.$options?.vuetable?.unstyled;
  if (rootOption !== undefined) return rootOption;
  if (provides) return provides[configKey]?.unstyled ?? false;
  return instance && "$vuetableConfig" in instance ? instance.$vuetableConfig?.unstyled ?? false : false;
}

export function useVuetableConfig (props: { unstyled?: boolean }) {
  const instance = getCurrentInstance();
  return computed(() => resolveVuetableUnstyled(props.unstyled, instance?.proxy, instance?.appContext?.provides));
}
