<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useData } from "vitepress";
import { catalog, exampleCode, exampleRuntimes, exampleSandbox, exampleSource, previewMessage } from "./example-catalog.mjs";

const props = defineProps<{ example: string; sortReset?: boolean }>();
const { site, lang, isDark } = useData();
const russian = computed(() => lang.value.startsWith("ru"));
const selected = computed(() => catalog.find(item => item.slug === props.example));
const availableRuntimes = computed(() => selected.value ? exampleRuntimes(props.example) : []);
const runtime = ref("vue-3");
const selectedRuntime = computed(() => availableRuntimes.value.find(item => item.id === runtime.value) || availableRuntimes.value[0]);
const github = computed(() => selectedRuntime.value ? exampleCode(selectedRuntime.value.id, props.example) : "");
const sandbox = computed(() => selectedRuntime.value ? exampleSandbox(site.value.base, selectedRuntime.value.id, props.example, {
  sortReset: props.sortReset, theme: isDark.value ? "dark" : "light", language: russian.value ? "ru" : "en"
}) : "");
const source = computed(() => selectedRuntime.value
  ? exampleSource(site.value.base, selectedRuntime.value.id, props.example, isDark.value ? "dark" : "light", russian.value ? "ru" : "en") + (props.example === "sorting" && props.sortReset ? "&sort-reset=1" : "")
  : "");
const title = computed(() => selected.value?.title[russian.value ? "ru" : "en"] || props.example);
const frameTitle = computed(() => `${title.value} — ${selectedRuntime.value?.label || "Vue"} — ${russian.value ? "интерактивный пример таблицы" : "interactive table example"}`);
const frame = ref<HTMLIFrameElement | null>(null);
const height = ref(220);
const reloadSequence = ref(0);
const state = ref<"loading" | "waiting" | "ready" | "error">("loading");
const busy = computed(() => Boolean(source.value) && (state.value === "loading" || state.value === "waiting"));
const loadingStatus = computed(() => russian.value ? "Загружаем таблицу…" : "Loading table…");
const status = computed(() => {
  if (!source.value) return russian.value ? "Этот пример недоступен." : "This example is not available.";
  if (state.value === "error") return russian.value ? "Не удалось загрузить таблицу. Попробуйте ещё раз." : "Could not load the table. Please try again.";
  if (state.value === "ready") return "";
  return loadingStatus.value;
});
const mounted = ref(false);
let timeout: ReturnType<typeof setTimeout> | undefined;

function clearDeadline () {
  if (timeout !== undefined) clearTimeout(timeout);
  timeout = undefined;
}

function resetPreview () {
  clearDeadline();
  state.value = "loading";
  if (mounted.value && source.value) timeout = setTimeout(() => { state.value = "error"; }, 20000);
}

function onFrameLoad (event: Event) {
  if (event.target !== frame.value || state.value !== "loading") return;
  state.value = "waiting";
}

function onFrameError (event: Event) {
  if (event.target !== frame.value) return;
  clearDeadline();
  state.value = "error";
}

function onMessage (event: MessageEvent) {
  const message = previewMessage(event, { origin: window.location.origin, source: frame.value?.contentWindow, example: props.example });
  if (!message) return;
  if (message.error) {
    clearDeadline();
    state.value = "error";
  } else if (message.ready && state.value !== "error") {
    height.value = Math.max(220, message.height);
    clearDeadline();
    state.value = "ready";
  }
}

watch([source, reloadSequence], resetPreview, { flush: "sync" });
onMounted(() => {
  const requestedRuntime = new URLSearchParams(window.location.search).get("runtime");
  if (requestedRuntime && availableRuntimes.value.some(item => item.id === requestedRuntime)) runtime.value = requestedRuntime;
  window.addEventListener("message", onMessage);
  mounted.value = true;
  resetPreview();
});
onUnmounted(() => {
  mounted.value = false;
  clearDeadline();
  window.removeEventListener("message", onMessage);
});
</script>

<template>
  <section :aria-label="frameTitle" class="example-playground">
    <div class="example-toolbar">
      <div class="example-label">
        <span class="example-orbit" aria-hidden="true">
          ✦
        </span>{{ title }}
      </div>
      <div v-if="source" :aria-label="russian ? 'Версия Vue' : 'Vue version'" class="example-runtimes" role="group">
        <button :key="item.id" v-for="item in availableRuntimes" :aria-pressed="selectedRuntime?.id === item.id" type="button"
                class="example-runtime" @click="runtime = item.id">
          {{ item.label }}
        </button>
      </div>
    </div>
    <div class="example-caption">
      <p v-if="selected?.vue3Only">
        {{ russian ? "Фабрика доступна только в Vue 3." : "The factory is available only in Vue 3." }}
      </p>
      <p v-else>
        {{ russian ? "Сравните этот пример в разных версиях Vue." : "Compare this example across Vue versions." }}
      </p>
    </div>
    <div :aria-busy="busy" class="example-viewport">
      <div v-if="busy" class="example-loading" aria-hidden="true">
        {{ loadingStatus }}
      </div>
      <iframe v-if="mounted && source" :key="`${source}:${reloadSequence}`" ref="frame" :src="source" :title="frameTitle"
              :style="{ height: `${height}px` }" class="example-frame" loading="eager" @load="onFrameLoad" @error="onFrameError" ></iframe>
    </div>
    <div :class="{ 'example-error': state === 'error' }" class="example-footer">
      <p v-if="status" role="status" aria-live="polite">
        <span class="example-status-dot" aria-hidden="true" >
        </span>{{ status }}
      </p>
      <p v-else class="example-status-placeholder" aria-hidden="true">
        {{ loadingStatus }}
      </p>
      <button v-if="source" type="button" class="example-reload" @click="reloadSequence += 1">
        {{ russian ? "Загрузить заново" : "Reload" }}
      </button>
    </div>
    <div v-if="github" class="example-sources">
      <a v-if="sandbox" :href="sandbox" class="example-sandbox" target="_blank" rel="noopener">
        StackBlitz
      </a>
      <a :href="github" class="example-primary-github" target="_blank" rel="noopener">
        GitHub
      </a>
    </div>
    <p class="example-note">
      {{ russian ? "Данные, код и некоторые элементы управления в расширенных примерах — на английском. Смена версии Vue или темы сбрасывает пример." : "Data, code and some advanced example controls are in English. Changing the Vue version or theme resets the example." }}
    </p>
  </section>
</template>

<style scoped>
.example-playground {
  --example-glass-surface: rgb(255 255 255 / .78);
  margin: 28px 0;
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: 18px;
  background: var(--example-glass-surface);
  box-shadow: 0 12px 40px var(--site-card-shadow, transparent);
}
.dark .example-playground {
  --example-glass-surface: rgb(17 23 43 / .78);
}
.example-toolbar, .example-footer, .example-sources { background: linear-gradient(120deg, var(--vp-c-brand-soft), transparent 80%); }
@supports ((backdrop-filter: blur(6px)) or (-webkit-backdrop-filter: blur(6px))) {
  .example-toolbar, .example-footer, .example-sources { -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); }
}
.example-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
  padding: 14px 20px;
}
.example-label { display: flex; align-items: center; gap: 9px; font-size: 15px; font-weight: 650; }
.example-orbit { display: inline-block; flex-shrink: 0; width: 1em; height: 1em; line-height: 1; text-align: center; color: var(--vp-c-brand-1); font-size: 21px; animation: example-quarter-turn 16s cubic-bezier(.45, 0, .2, 1) infinite; }
.example-reload:focus-visible, .example-sources a:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 3px; }
.example-caption { padding: 14px 20px; border-bottom: 1px solid var(--vp-c-divider); }
.example-caption p, .example-footer p, .example-note { margin: 0; color: var(--vp-c-text-2); font-size: 13px; line-height: 1.65; }
.example-viewport { position: relative; min-width: 0; min-height: 220px; background: var(--vp-c-bg); }
.example-loading { position: absolute; inset: 0; display: grid; place-items: center; padding: 20px; color: var(--vp-c-text-2); font-size: 13px; }
.example-frame { display: block; width: 100%; min-height: 220px; border: 0; }
.example-viewport[aria-busy="true"] .example-frame { visibility: hidden; }
.example-footer { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 12px 20px; border-top: 1px solid var(--vp-c-divider); }
.example-footer p { display: flex; align-items: center; gap: 8px; }
.example-status-placeholder { visibility: hidden; padding-left: 14px; }
.example-status-dot { flex-shrink: 0; width: 6px; height: 6px; border-radius: 50%; background: var(--vp-c-text-3); }
.example-error p { color: var(--vp-c-danger-1); }
.example-error .example-status-dot { background: var(--vp-c-danger-1); }
.example-reload { grid-column: 2; color: var(--vp-c-brand-1); font: inherit; font-size: 12px; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.example-note { padding: 0 20px 16px; font-size: 12px; }
.example-sources { display: flex; flex-wrap: wrap; gap: 8px 16px; padding: 0 20px 16px; font-size: 12px; color: var(--vp-c-text-2); }
.example-sources a { color: var(--vp-c-brand-1); text-decoration: underline; text-underline-offset: 3px; }
@keyframes example-quarter-turn {
  0%, 14% { transform: rotate(0deg); }
  25%, 39% { transform: rotate(90deg); }
  50%, 64% { transform: rotate(180deg); }
  75%, 89% { transform: rotate(270deg); }
  100% { transform: rotate(360deg); }
}
@media (prefers-reduced-motion: reduce) {
  .example-orbit { animation: none; transition: none; transform: none; }
}
@media (max-width: 480px) {
  .example-toolbar { padding: 14px 12px; }
  .example-caption, .example-footer { padding-right: 12px; padding-left: 12px; }
  .example-note, .example-sources { padding-right: 12px; padding-left: 12px; }
}
</style>
