import assert from 'node:assert/strict';
import test from 'node:test';
import { availableFeature, demoSource, features, runtimes } from '../.vitepress/theme/demos.mjs';

test('all supported runtimes and feature routes use the site base', () => {
  for (const runtime of runtimes) {
    for (const feature of features.filter(item => !item.vue3Only || runtime.id === 'vue-3')) {
      assert.equal(demoSource('/vuetable-next/', runtime.id, feature.id), `/vuetable-next/examples/${runtime.id}/${feature.directory}`);
    }
  }
  assert.equal(demoSource('/', 'vue-3', 'overview'), '/examples/vue-3/');
});

test('switching away from Vue 3 factory falls back to overview', () => {
  assert.equal(availableFeature('vue-2.6', 'factory').id, 'overview');
  assert.equal(availableFeature('vue-2.7', 'factory').id, 'overview');
  assert.equal(availableFeature('vue-3', 'factory').id, 'factory');
  assert.equal(demoSource('/vuetable-next/', 'vue-2.7', 'factory'), '/vuetable-next/examples/vue-2.7/');
  assert.equal(demoSource('/vuetable-next/', 'unknown', 'unknown'), '/vuetable-next/examples/vue-3/');
});
