import { isVue2 } from "vue-demi";
import Vuetable from "./Vuetable.vue";

export interface CreateVuetableOptions {
  eventPrefix?: string;
  events?: string[];
}

const builtinEvents = [
  "initialized", "loading", "loaded", "pagination-data", "load-success",
  "scrollbar-visible", "load-error", "row-clicked", "row-dblclicked",
  "detail-row-clicked", "cell-clicked", "cell-dblclicked", "cell-rightclicked",
  "row-mouseover", "field-event", "header-event", "checkbox-toggled",
  "checkbox-toggled-all", "data-reset", "checkbox-toggled-custom", "filter-change", "filter-error"
];

export function createVuetable (options: CreateVuetableOptions = {}): typeof Vuetable {
  if (isVue2) throw new Error("createVuetable requires Vue 3. Use the generic Vuetable component on Vue 2.");
  const eventPrefix = options.eventPrefix ?? "vuetable:";
  const component = {
    ...Vuetable,
    props: {
      ...Vuetable.props,
      eventPrefix: {
        ...Vuetable.props.eventPrefix,
        default: eventPrefix,
        validator: (value: string) => value === eventPrefix
      }
    },
    emits: [...new Set([...builtinEvents, ...options.events ?? []].reduce<string[]>((events, name) => {
      const canonical = `${eventPrefix}${name}`;
      const camelized = canonical.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());
      events.push(canonical, camelized.charAt(0).toLowerCase() + camelized.slice(1));
      return events;
    }, ["update:columnFilters", "update:column-filters"]))]
  };
  delete (component as typeof component & { install?: unknown }).install;
  return component as unknown as typeof Vuetable;
}
