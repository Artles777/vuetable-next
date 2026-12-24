import { configDefaults, defineConfig } from "vitest/config";
import AutoImport from "unplugin-auto-import/vite";
import vue from "@vitejs/plugin-vue";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) }
  },
  test: {
    exclude: [...configDefaults.exclude, "website/**", "test/feature-surface.test.mjs"],
    globals: true,
    clearMocks: false,
    environment: "jsdom",
  },
  plugins: [
    vue(),
    AutoImport({
      imports: ["vitest"],
      dts: true
    })
  ]
});
