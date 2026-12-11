import DefaultTheme from "vitepress/theme";
import type { Theme } from "vitepress";
import DemoPlayground from "./DemoPlayground.vue";
import ExamplePlayground from "./ExamplePlayground.vue";
import SiteLayout from "./SiteLayout.vue";
import "overlayscrollbars/styles/overlayscrollbars.css";
import "./style.css";

export default {
  extends: DefaultTheme,
  Layout: SiteLayout,
  enhanceApp ({ app }) {
    app.component("DemoPlayground", DemoPlayground);
    app.component("ExamplePlayground", ExamplePlayground);
  },
} satisfies Theme;
