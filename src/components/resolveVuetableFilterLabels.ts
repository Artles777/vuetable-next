import type { VuetableFilterLabels } from "./VuetablePublicTypes";

const defaults: VuetableFilterLabels = {
  unavailable: "Filtering unavailable for this data mode"
};

export function resolveVuetableFilterLabels (overrides?: Partial<VuetableFilterLabels>): VuetableFilterLabels {
  return { unavailable: overrides?.unavailable ?? defaults.unavailable };
}
