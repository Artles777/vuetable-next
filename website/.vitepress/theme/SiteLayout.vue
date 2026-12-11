<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted } from "vue";
import { onContentUpdated, useData } from "vitepress";
import DefaultTheme from "vitepress/theme";
import BackToTop from "./BackToTop.vue";
import HeroPreview from "./HeroPreview.vue";
import SiteBackdrop from "./SiteBackdrop.vue";
import { createSiteScrollbars } from "./scrollbars";

const { Layout } = DefaultTheme;
const { frontmatter, lang } = useData();
let scrollbars: ReturnType<typeof createSiteScrollbars> | undefined;

async function updateScrollbars () {
  await nextTick();
  await scrollbars?.reconcile();
}

onMounted(() => {
  scrollbars = createSiteScrollbars(document, window.matchMedia("(forced-colors: active)"));
  void updateScrollbars();
});
onContentUpdated(updateScrollbars);
onBeforeUnmount(() => {
  scrollbars?.destroy();
  scrollbars = undefined;
});
</script>

<template>
  <Layout class="site-layout">
    <template #layout-bottom>
      <BackToTop>
      </BackToTop>
    </template>
    <template #layout-top>
      <SiteBackdrop :home="frontmatter.layout === 'home'">
      </SiteBackdrop>
    </template>
    <template #home-hero-info-before>
      <p class="site-hero-eyebrow">
        <span aria-hidden="true">
        </span>
        {{ lang.startsWith("ru") ? "ЗНАКОМЫЙ API. НОВЫЕ ВОЗМОЖНОСТИ." : "FAMILIAR API. NEW POSSIBILITIES." }}
      </p>
    </template>
    <template #home-hero-image>
      <HeroPreview>
      </HeroPreview>
    </template>
  </Layout>
</template>
