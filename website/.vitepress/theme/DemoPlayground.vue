<script setup lang="ts">
import { computed, ref } from "vue";
import { useData } from "vitepress";
import { availableFeature, demoSource, features, runtimes } from "./demos.mjs";

const { site, lang } = useData();
const russian = computed(() => lang.value.startsWith("ru"));
const featureLabels: Record<string, string> = { overview: "Обзор", themes: "Темы", dnd: "Перетаскивание", factory: "Фабрика" };
const featureLabel = (item: typeof features[number]) => russian.value ? featureLabels[item.id] : item.label;
const runtime = ref("vue-3");
const feature = ref("overview");
const selectedFeature = computed(() => availableFeature(runtime.value, feature.value));
const source = computed(() => demoSource(site.value.base, runtime.value, feature.value));
const runtimeLabel = computed(() => runtimes.find(item => item.id === runtime.value)?.label || "Vue 3");
const frameTitle = computed(() => `${runtimeLabel.value} — ${featureLabel(selectedFeature.value)}${russian.value ? ": примеры" : " playground"}`);

function selectRuntime (nextRuntime: string) {
  runtime.value = nextRuntime;
  feature.value = availableFeature(nextRuntime, feature.value).id;
}
</script>

<template>
  <section :aria-label="russian ? 'Интерактивные примеры таблицы' : 'Interactive table demos'" class="demo-playground">
    <div class="demo-controls ds-panel">
      <div :aria-label="russian ? 'Версия Vue' : 'Vue runtime'" class="demo-options ds-tabs" role="group">
        <button :key="item.id" v-for="item in runtimes" :aria-pressed="runtime === item.id"
                type="button" class="ds-tab" @click="selectRuntime(item.id)">
          {{ item.label }}
        </button>
      </div>
      <div :aria-label="russian ? 'Возможности демо' : 'Demo feature'" class="demo-options ds-tabs" role="group">
        <button :key="item.id" v-for="item in features" :aria-pressed="selectedFeature.id === item.id"
                :disabled="item.vue3Only && runtime !== 'vue-3'"
                :aria-label="item.vue3Only ? (russian ? 'Фабрика (только Vue 3)' : 'Factory (Vue 3 only)') : featureLabel(item)"
                type="button"
                class="ds-tab"
                @click="feature = item.id">
          {{ featureLabel(item) }}<span v-if="item.vue3Only" class="demo-runtime-hint">
            {{ russian ? "Только Vue 3" : "Vue 3 only" }}
          </span>
        </button>
      </div>
    </div>
    <div class="demo-caption">
      <p aria-live="polite">
        {{ frameTitle }}. {{ russian ? "Каждое демо работает на отдельной изолированной странице." : "Each demo runs in its own isolated page." }}
      </p>
      <a :href="source" target="_self">
        {{ russian ? "Открыть отдельную страницу" : "Open full page" }} →
      </a>
    </div>
    <iframe :key="source" :src="source" :title="frameTitle" class="demo-frame" loading="lazy" >
    </iframe>
    <p class="demo-help">
      {{ russian ? "Прокрутите превью, чтобы увидеть весь пример. На небольшом экране удобнее открыть отдельную страницу. Фабрика доступна только в Vue 3." : "Scroll inside the preview to see the whole example. On smaller screens, open the full page for more room. Factory examples require Vue 3." }}
    </p>
  </section>
</template>
