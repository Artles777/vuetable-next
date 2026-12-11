export const runtimes = [
  { id: 'vue-2.6', label: 'Vue 2.6' },
  { id: 'vue-2.7', label: 'Vue 2.7' },
  { id: 'vue-3', label: 'Vue 3' },
];

export const features = [
  { id: 'overview', label: 'Overview', directory: '' },
  { id: 'themes', label: 'Themes', directory: 'themes/' },
  { id: 'dnd', label: 'Drag-and-drop', directory: 'dnd/' },
  { id: 'factory', label: 'Factory', directory: 'factory/', vue3Only: true },
];

export function availableFeature(runtime, feature) {
  return features.find(item => item.id === feature && (!item.vue3Only || runtime === 'vue-3')) || features[0];
}

export function demoSource(base, runtime, feature) {
  const selectedRuntime = runtimes.find(item => item.id === runtime)?.id || 'vue-3';
  return `${base}examples/${selectedRuntime}/${availableFeature(selectedRuntime, feature).directory}`;
}
