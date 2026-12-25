<script setup lang="ts">
import { computed, nextTick, reactive } from "vue";
import { useData } from "vitepress";

const { lang } = useData();
const schemes = ["light", "dark"] as const;
const swatches = ["bg", "surface-soft", "surface-active", "surface-line", "accent", "accent-soft", "muted", "warning"];
const text = computed(() => lang.value.startsWith("ru") ? {
  light: "Светлая тема", dark: "Тёмная тема", neutral: "Обычная", pressed: "Включена", disabled: "Недоступна",
  actions: "Действия и переключатели", tabs: "Вкладки", links: "Ссылки", fields: "Поля", colors: "Цвета",
  options: ["Обзор", "Код", "События"], panel: "Содержимое вкладки", current: "Галерея", other: "Классы",
  name: "Название", rows: "Строк", invalid: "Ошибка", locked: "Недоступно",
} : {
  light: "Light", dark: "Dark", neutral: "Neutral", pressed: "Pressed", disabled: "Disabled",
  actions: "Actions and toggles", tabs: "Tabs", links: "Links", fields: "Fields", colors: "Colors",
  options: ["Overview", "Code", "Events"], panel: "Tab content", current: "Gallery", other: "Classes",
  name: "Name", rows: "Rows", invalid: "Invalid", locked: "Disabled",
});
const pressed = reactive({ light: true, dark: true });
const selected = reactive({ light: 0, dark: 0 });

async function moveTab (scheme: typeof schemes[number], event: KeyboardEvent) {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const tabs = (event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role="tab"]');
  selected[scheme] = (selected[scheme] + step + tabs.length) % tabs.length;
  await nextTick();
  tabs[selected[scheme]].focus();
}
</script>

<template>
  <div class="design-gallery">
    <section :key="scheme" v-for="scheme in schemes" :aria-label="text[scheme]" :class="scheme" class="design-scheme ds-panel">
      <div class="ds-band ds-toolbar">
        <strong class="ds-heading">
          {{ text[scheme] }}
        </strong>
        <span class="ds-note">
          .ds-panel · .ds-band · .ds-toolbar
        </span>
      </div>
      <div class="design-samples">
        <span class="ds-note">
          {{ text.actions }} · .ds-button
        </span>
        <div class="ds-actions">
          <button type="button" class="ds-button">
            {{ text.neutral }}
          </button>
          <button :aria-pressed="pressed[scheme]" type="button" class="ds-button" @click="pressed[scheme] = !pressed[scheme]">
            {{ text.pressed }}
          </button>
          <button disabled type="button" class="ds-button">
            {{ text.disabled }}
          </button>
        </div>
        <span class="ds-note">
          {{ text.tabs }} · .ds-tab
        </span>
        <div :aria-label="text.tabs" class="ds-tabs" role="tablist" @keydown="moveTab(scheme, $event)">
          <button :key="option" :id="`design-${scheme}-tab-${index}`" v-for="(option, index) in text.options"
                  :aria-selected="selected[scheme] === index" :aria-controls="`design-${scheme}-panel`"
                  :tabindex="selected[scheme] === index ? 0 : -1" type="button" class="ds-tab" role="tab" @click="selected[scheme] = index">
            {{ option }}
          </button>
        </div>
        <div :id="`design-${scheme}-panel`" :aria-labelledby="`design-${scheme}-tab-${selected[scheme]}`" class="ds-note" role="tabpanel">
          {{ text.panel }}: {{ text.options[selected[scheme]] }}
        </div>
        <span class="ds-note">
          {{ text.links }} · a.ds-tab
        </span>
        <nav :aria-label="`${text.links}: ${text[scheme]}`" class="ds-tabs">
          <a href="#gallery" class="ds-tab" aria-current="page">
            {{ text.current }}
          </a>
          <a href="#classes" class="ds-tab">
            {{ text.other }}
          </a>
        </nav>
        <span class="ds-note">
          {{ text.fields }} · .ds-label + .ds-field
        </span>
        <div class="design-fields">
          <label class="ds-label">
            {{ text.name }}<input class="ds-field" value="Campaign"/></label>
          <label class="ds-label">
            {{ text.rows }}<select class="ds-field">
              <option>
                10
              </option><option>
                25
              </option>
            </select>
          </label>
          <label class="ds-label">
            {{ text.invalid }}<input class="ds-field" value="-1" aria-invalid="true"/></label>
          <label class="ds-label">
            {{ text.locked }}<input disabled class="ds-field" value="Local"/>
          </label>
        </div>
        <span class="ds-note">
          {{ text.colors }} · --ds-*
        </span>
        <div class="design-swatches">
          <span :key="name" v-for="name in swatches" class="ds-note">
            <i :style="{ background: `var(--ds-${name})` }" aria-hidden="true">
            </i>{{ name }}
          </span>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.design-gallery { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 16px; margin: 24px 0; }
.design-scheme { min-width: 0; overflow: hidden; background: var(--ds-bg); box-shadow: inset 0 1px 0 var(--ds-edge); color: var(--ds-text); }
.design-scheme > .ds-band { -webkit-backdrop-filter: none; backdrop-filter: none; }
.design-samples { display: grid; justify-items: start; gap: 10px; padding: 16px var(--ds-inset) 20px; }
.design-fields, .design-swatches { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 12px; width: 100%; }
.design-fields .ds-field { width: 100%; }
.design-swatches span { display: flex; align-items: center; gap: 8px; }
.design-swatches i { flex-shrink: 0; width: 18px; height: 18px; border: 1px solid var(--ds-line); border-radius: 5px; }
</style>
