<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { onContentUpdated, useData, useRoute } from "vitepress";

const { lang } = useData();
const route = useRoute();
const visible = ref(false);
const label = computed(() => lang.value.startsWith("ru") ? "Наверх" : "Back to top");
let mounted = false;
let frame: number | undefined;
let resizeObserver: ResizeObserver | undefined;
let lockObserver: MutationObserver | undefined;
let locked = false;

function update () {
  frame = undefined;
  const viewport = window.innerHeight;
  const distance = document.documentElement.scrollHeight - viewport;
  visible.value = !locked && distance >= viewport && window.scrollY >= viewport && window.scrollY >= distance * 0.6;
}

function scheduleUpdate () {
  if (mounted && frame === undefined) frame = window.requestAnimationFrame(update);
}

function updateLock () {
  locked = [document.body, document.documentElement].some(element => {
    const style = window.getComputedStyle(element);
    const overflow = style.overflowY || style.overflow;
    return overflow === "hidden" || overflow === "clip";
  });
  scheduleUpdate();
}

async function updateContent () {
  await nextTick();
  scheduleUpdate();
}

function backToTop () {
  const button = document.activeElement;
  if (button?.classList.contains("site-back-to-top")) {
    document.querySelector<HTMLElement>(".VPSkipLink")?.focus({ preventScroll: true });
  }
  window.scrollTo({
    top: 0,
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
  });
}

onMounted(() => {
  mounted = true;
  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", updateLock);
  resizeObserver = new ResizeObserver(scheduleUpdate);
  resizeObserver.observe(document.body);
  resizeObserver.observe(document.documentElement);
  lockObserver = new MutationObserver(updateLock);
  for (const element of [document.body, document.documentElement]) {
    lockObserver.observe(element, { attributes: true, attributeFilter: ["style", "class"] });
  }
  updateLock();
});
watch(() => route.path, updateContent, { flush: "post" });
onContentUpdated(updateContent);
onBeforeUnmount(() => {
  mounted = false;
  window.removeEventListener("scroll", scheduleUpdate);
  window.removeEventListener("resize", updateLock);
  resizeObserver?.disconnect();
  lockObserver?.disconnect();
  if (frame !== undefined) window.cancelAnimationFrame(frame);
});
</script>

<template>
  <button v-if="visible"
          :aria-label="label"
          :title="label"
          class="site-back-to-top"
          type="button"
          @click="backToTop">
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="22" height="22" fill="none">
      <path d="m6 12 6-6 6 6M12 6v13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  </button>
</template>

<style scoped>
.site-back-to-top {
  position: fixed;
  right: calc(20px + env(safe-area-inset-right, 0px));
  bottom: calc(20px + env(safe-area-inset-bottom, 0px));
  z-index: 19;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
  background: var(--site-surface);
  color: var(--vp-c-brand-1);
  box-shadow: 0 4px 18px var(--site-card-shadow);
  backdrop-filter: blur(12px);
  cursor: pointer;
}

.site-back-to-top:hover {
  border-color: var(--vp-c-brand-1);
}

.site-back-to-top:focus-visible {
  outline: 3px solid var(--vp-c-brand-1);
  outline-offset: 3px;
}

@media (max-width: 639px) {
  .site-back-to-top {
    right: calc(16px + env(safe-area-inset-right, 0px));
    bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  }
}
</style>
