import Vue from "vue";
import CompositionApi from "@vue/composition-api";
import App from "./App.vue";
import "vuetable-next/style.css";
import "./demo.css";

Vue.use(CompositionApi);
new Vue({ render: createElement => createElement(App) }).$mount("#app");
