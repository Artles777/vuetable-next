<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useData } from "vitepress";
import { runtimes } from "./demos.mjs";

const { isDark, site, lang } = useData();
const russian = computed(() => lang.value.startsWith("ru"));
const text = computed(() => russian.value ? {
  region: "Таблица в трёх версиях Vue", tagline: "Сортируйте данные и выбирайте строки.", runtime: "Версия Vue для примера", full: "Открыть полный пример", connection: "пример подключения", actions: "Сортировка · Выбор строк", loading: "Загружаем таблицу…", failed: "Не удалось загрузить таблицу.",
} : {
  region: "Try Vuetable across Vue versions", tagline: "Sort data and select rows.", runtime: "Vue version for the example", full: "Open full example", connection: "connection example", actions: "Sort · Select rows", loading: "Loading table…", failed: "Could not load the table.",
});
const runtime = ref("vue-3");
const loadedByRuntime = ref<Record<string, boolean>>({});
const errorsByRuntime = ref<Record<string, string>>({});
const frames = new Map<string, HTMLIFrameElement>();
const initialTheme = isDark.value ? "dark" : "light";
const scenarios = computed<Record<string, string>>(() => russian.value
  ? { "vue-2.6": "Заказы", "vue-2.7": "Команды", "vue-3": "Кампании" }
  : { "vue-2.6": "Orders", "vue-2.7": "Teams", "vue-3": "Campaigns" });
const previews = computed(() => runtimes.map(item => ({
  ...item,
  scenario: scenarios.value[item.id],
  source: `${site.value.base}examples/${item.id}/?embed=hero&theme=${initialTheme}`,
})));
const runtimeIndex = computed(() => runtimes.findIndex(item => item.id === runtime.value));
const runtimeLabel = computed(() => runtimes[runtimeIndex.value].label);
const fullPage = computed(() => `${site.value.base}${russian.value ? "ru/" : ""}demos/basic?runtime=${runtime.value}`);
const loaded = computed(() => Boolean(loadedByRuntime.value[runtime.value]));
const error = computed(() => errorsByRuntime.value[runtime.value]);
const connectionCode = computed(() => {
  if (runtime.value === "vue-2.6") return 'import Vue from "vue";\nimport CompositionAPI from "@vue/composition-api";\nimport Vuetable from "vuetable-next";\nVue.use(CompositionAPI).use(Vuetable);';
  if (runtime.value === "vue-2.7") return 'import Vue from "vue";\nimport Vuetable from "vuetable-next";\nVue.use(Vuetable);';
  return 'import { createApp } from "vue";\nimport App from "./App.vue";\nimport Vuetable from "vuetable-next";\ncreateApp(App).use(Vuetable).mount("#app");';
});

watch(() => site.value.base, () => {
  loadedByRuntime.value = {};
  errorsByRuntime.value = {};
}, { flush: "sync" });
watch(isDark, () => { frames.forEach(syncFrameTheme); });

function setFrame (runtimeId: string, element: HTMLIFrameElement | null) {
  if (element) frames.set(runtimeId, element);
  else frames.delete(runtimeId);
}

function syncFrameTheme (frame: HTMLIFrameElement) {
  try {
    const root = frame.contentDocument?.documentElement;
    if (root?.hasAttribute("data-hero-theme")) root.dataset.heroTheme = isDark.value ? "dark" : "light";
  } catch {
    return;
  }
}

function onFrameLoad (runtimeId: string, event: Event) {
  const frame = frames.get(runtimeId);
  const source = previews.value.find(item => item.id === runtimeId)?.source;
  if (!frame || event.currentTarget !== frame || frame.getAttribute("src") !== source) return;
  syncFrameTheme(frame);
  loadedByRuntime.value[runtimeId] = false;
  errorsByRuntime.value[runtimeId] = "";
  try {
    const document = frame.contentDocument;
    const status = document?.querySelector("#status")?.textContent;
    if (status === "PASS: mounted package root without runtime errors" && document?.querySelector("table")) {
      loadedByRuntime.value[runtimeId] = true;
    } else {
      errorsByRuntime.value[runtimeId] = !document ? "unavailable" : status?.startsWith("FAIL:") ? "failed" : "not ready";
    }
  } catch {
    errorsByRuntime.value[runtimeId] = "unavailable";
  }
}
</script>

<template>
  <section :aria-label="text.region" class="hero-preview">
    <div class="preview-intro">
      <h2>
        Vuetable Next
      </h2>
      <p class="preview-tagline">
        {{ text.tagline }}
      </p>
      <div :aria-label="text.runtime" class="runtime-switch example-runtimes ds-tabs" role="group">
        <button :key="item.id" v-for="item in runtimes" :aria-pressed="runtime === item.id"
                class="runtime-button example-runtime ds-tab ds-compact" type="button" @click="runtime = item.id">
          {{ item.label }}
        </button>
      </div>
      <a :href="fullPage" class="full-page-link" target="_self">
        {{ text.full }} <span aria-hidden="true">
          ↗
        </span>
      </a>
      <pre :aria-label="runtimeLabel + ' ' + text.connection" class="connection-code"><code>{{ connectionCode }}</code></pre>
    </div>

    <div class="preview-table">
      <div class="preview-caption">
        <span class="table-label">
          {{ scenarios[runtime] }} · {{ text.actions }}
        </span>
        <span class="runtime-caption">
          {{ runtimeLabel }}
        </span>
      </div>
      <div :aria-busy="!loaded && !error" class="frame-viewport">
        <iframe v-show="runtime === item.id" :key="item.source" :ref="element => setFrame(item.id, element as HTMLIFrameElement | null)"
                v-for="item in previews"
                :src="item.source" :title="item.label + ' · ' + item.scenario + ' · ' + text.actions"
                :aria-hidden="runtime !== item.id" :inert="runtime !== item.id ? '' : null"
                :tabindex="runtime === item.id ? 0 : -1" class="preview-frame" loading="eager"
                @load="onFrameLoad(item.id, $event)"></iframe>
      </div>
      <span v-if="error || !loaded" class="preview-status" role="status" aria-live="polite">
        <span class="status-dot" aria-hidden="true">
        </span>
        {{ error ? text.failed : text.loading }}
      </span>
    </div>
  </section>
</template>

<style scoped>
.hero-preview {
  --preview-accent: var(--vp-c-brand-1);
  display: grid;
  grid-template-columns: minmax(0, .85fr) minmax(0, 1.4fr);
  align-items: center;
  gap: 28px;
  width: 100%;
  max-width: 1080px;
  min-width: 0;
  margin-inline: auto;
  padding: 22px 26px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 20px;
  background: linear-gradient(125deg, var(--vp-c-brand-soft), transparent 60%), var(--vp-c-bg);
  box-shadow: 0 20px 60px -42px var(--preview-accent);
  color: var(--vp-c-text-1);
  text-align: left;
}

.hero-preview *,
.hero-preview *::before,
.hero-preview *::after { box-sizing: border-box; }
.preview-intro,
.preview-table { min-width: 0; }
.preview-intro h2 { margin: 0; font-size: clamp(24px, 3vw, 34px); font-weight: 750; line-height: 1.2; letter-spacing: -.045em; }
.preview-tagline { margin: 6px 0 12px; color: var(--vp-c-text-2); font-size: 13px; line-height: 1.6; }
.connection-code { min-height: 56px; margin: 10px 0 0; color: var(--vp-c-text-2); font-family: var(--vp-font-family-mono); font-size: 10px; line-height: 1.4; white-space: pre-wrap; overflow-wrap: anywhere; }
.connection-code code { font: inherit; }

.runtime-switch { margin-bottom: 8px; }

.full-page-link:focus-visible { outline: 3px solid var(--preview-accent); outline-offset: 3px; }
.full-page-link { display: inline-block; border-radius: 3px; color: var(--preview-accent); font-size: 11px; font-weight: 600; line-height: 1.8; text-decoration: underline; text-underline-offset: 3px; }
.full-page-link span { display: inline-block; margin-left: 3px; transition: transform 180ms ease; }
.full-page-link:hover span,
.full-page-link:focus-visible span { transform: translate(2px, -2px); }

.preview-caption { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 7px; font-size: 10px; line-height: 1.5; }
.table-label { color: var(--vp-c-text-2); }
.runtime-caption { color: var(--preview-accent); font-weight: 650; }
.frame-viewport { height: 196px; overflow: hidden; border: 1px solid var(--vp-c-divider); border-radius: 11px; background: var(--vp-c-bg); }
.preview-frame { display: block; width: 100%; height: 196px; border: 0; color-scheme: light dark; }
.preview-status { display: flex; align-items: center; gap: 6px; min-height: 16px; margin-top: 6px; color: var(--vp-c-text-2); font-size: 10px; line-height: 1.6; overflow-wrap: anywhere; }
.status-dot { flex: 0 0 auto; width: 5px; height: 5px; border-radius: 50%; background: var(--vp-c-text-3); }

@media (max-width: 699px) {
  .hero-preview { grid-template-columns: minmax(0, 1fr); gap: 18px; padding: 20px; border-radius: 16px; }
  .preview-intro h2 { font-size: 26px; }
  .preview-tagline { margin: 7px 0 14px; }
}

@media (prefers-reduced-motion: reduce) {
  .hero-preview *,
  .hero-preview *::before,
  .hero-preview *::after { animation: none !important; transition: none !important; }
  .full-page-link:hover span,
  .full-page-link:focus-visible span { transform: none; }
}
</style>
