import { defineConfig, transformWithEsbuild } from "vite";
import type { Plugin } from "vite";
import vue from "@vitejs/plugin-vue";
import { isVue2 } from "vue-demi";
import { parse } from "@vue/compiler-sfc";
import compilerUtils from "@vue/component-compiler-utils";
import vue2Compiler from "vue-template-compiler/build.js";
import dts from "vite-plugin-dts";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { relative, resolve, sep } from "node:path";
import { sharedPureOutput, sharedPurePlugin } from "./scripts/shared-pure-modules.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const target = process.env.VUETABLE_TARGET === "vue2" ? "vue2" : "vue3";
const packageJson = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
const axiosLoader = resolve(root, "src/components/axiosLoader.ts");

interface Vue2TemplateNode {
  type: number;
  tag: string;
  key?: string;
  plain?: boolean;
  attrsMap: Record<string, string>;
  attrsList: { name: string; value: string }[];
  children: Vue2TemplateNode[];
  ifConditions?: { block: Vue2TemplateNode }[];
}

function vue2 (): Plugin {
  return {
    name: "vuetable-vue2-sfc",
    enforce: "pre",
    async transform (source, id) {
      if (!id.endsWith(".vue")) return;
      const { descriptor, errors } = parse(source, { filename: id });
      if (errors.length) throw new Error(errors.map(String).join("\n"));
      if (descriptor.scriptSetup) throw new Error(`${id}: Vue 2 build requires ordinary setup()`);
      const script = descriptor.script?.content || "export default {}";
      const scopeId = `data-v-${createHash("sha256").update(id.slice(root.length)).digest("hex").slice(0, 8)}`;
      const transformed = script.replace(/export\s+default\s+/, "const component = ");
      const compiledScript = await transformWithEsbuild(transformed, `${id}.ts`, {
        loader: "ts", target: "es2015"
      });
      const templateKeys = new WeakMap<Vue2TemplateNode, string>();
      function keyChildren (children: Vue2TemplateNode[], templateKey: string, prefix = "") {
        children.filter(child => child.type === 1).forEach((child, index) => {
          const path = `${prefix}${index}`;
          if (child.tag === "template") {
            keyChildren(child.children, templateKey, `${path}.`);
          } else {
            child.key = `(${templateKey}) + ${JSON.stringify(`:${path}`)}` +
              (child.key ? ` + ":" + (${child.key})` : "");
            child.plain = false;
          }
          child.ifConditions?.slice(1).forEach(condition => keyChildren([condition.block], templateKey, `${path}.`));
        });
      }
      const compiledTemplate = descriptor.template && compilerUtils.compileTemplate({
        source: descriptor.template.content,
        filename: id,
        compiler: vue2Compiler,
        compilerOptions: {
          modules: [{
            preTransformNode (node: Vue2TemplateNode) {
              if (node.tag !== "template" || !node.attrsMap["v-for"]) return;
              const attribute = node.attrsList.find(item => [":key", "v-bind:key", "key"].includes(item.name));
              if (!attribute) return;
              templateKeys.set(node, attribute.name === "key" ? JSON.stringify(attribute.value) : attribute.value);
              node.attrsList = node.attrsList.filter(item => item !== attribute);
              delete node.attrsMap[attribute.name];
            },
            postTransformNode (node: Vue2TemplateNode) {
              const templateKey = templateKeys.get(node);
              if (templateKey) keyChildren(node.children, templateKey);
            }
          }]
        },
        isProduction: true
      });
      if (compiledTemplate?.errors.length) {
        throw new Error(`${id}: ${compiledTemplate.errors.map(String).join("\n")}`);
      }
      return {
        code: [
          compiledScript.code,
          compiledTemplate?.code,
          compiledTemplate && "component.render = render; component.staticRenderFns = staticRenderFns;",
          descriptor.styles.some(style => style.scoped) && `component._scopeId = ${JSON.stringify(scopeId)};`,
          ...descriptor.styles.map((_style, index) =>
            `import ${JSON.stringify(`${id}?vue2-style=${index}&lang.css`)};`),
          "export default component;"
        ].filter(Boolean).join("\n"),
        map: null
      };
    },
    load (id) {
      const [filename, query] = id.split("?");
      const styleIndex = new URLSearchParams(query).get("vue2-style");
      if (styleIndex === null) return;
      const { descriptor } = parse(readFileSync(filename, "utf8"), { filename });
      const style = descriptor.styles[Number(styleIndex)];
      const scopeId = `data-v-${createHash("sha256").update(filename.slice(root.length)).digest("hex").slice(0, 8)}`;
      const compiled = compilerUtils.compileStyle({
        source: style.content, filename, id: scopeId, scoped: style.scoped
      });
      if (compiled.errors.length) throw new Error(compiled.errors.map(String).join("\n"));
      return compiled.code;
    }
  };
}

export default defineConfig({
  resolve: {
    alias: { "@": resolve(root, "src") }
  },
  plugins: [
    sharedPurePlugin(root) as Plugin,
    {
      name: "vuetable-private-axios-loader",
      apply: "build",
      enforce: "pre",
      resolveId (source, importer) {
        if (source === "./axiosLoader" && importer === resolve(root, "src/components/fetchAxios.ts")) {
          return { id: axiosLoader, external: "relative" };
        }
      }
    },
    {
      name: "vuetable-canonical-styles",
      apply: "build",
      enforce: "pre",
      load (id) {
        if (id.split("?")[0] === resolve(root, "src/styles/index.css")) return "";
      }
    },
    {
      name: "html-transform",
      apply: "serve",
      transformIndexHtml: {
        order: "pre",
        handler (html) {
          return html.replace(/\{\{ NAME \}\}/g, packageJson.name)
            .replace(/\{\{ VUE_VERSION \}\}/g, String(isVue2 ? 2 : 3));
        }
      },
      configureServer (server) {
        if (isVue2) server.config.logger.warn("The legacy dev:2 demo is not supported by the Vue 3 dev compiler. Use npm run dev for the demo and packed consumer fixtures for Vue 2 compatibility checks.");
      }
    },
    target === "vue2" ? vue2() : vue(),
    ...(target === "vue3" ? [dts({
      tsconfigPath: resolve(root, "tsconfig.build.json"),
      entryRoot: resolve(root, "src"),
      outDir: resolve(root, "dist/types"),
      include: [resolve(root, "src/index.ts"), resolve(root, "src/table.ts"), resolve(root, "src/vite-env.d.ts"), resolve(root, "src/themes/**/*.ts"),
        resolve(root, "src/components/**/*.ts"), resolve(root, "src/components/**/*.vue"), resolve(root, "src/helpers/**/*.ts")],
      afterDiagnostic (diagnostics) {
        if (diagnostics.length) throw new Error("Type declaration generation failed; resolve the diagnostics above.");
      },
      rollupTypes: false
    })] : [])
  ],
  build: {
    emptyOutDir: target === "vue3",
    target: "es2015",
    lib: {
      name: "VuetableNext",
      entry: {
        [target]: resolve(root, "src/index.ts"),
        [`${target}-table`]: resolve(root, "src/table.ts")
      },
      fileName: (format, entryName) => `${entryName}.${format === "es" ? "js" : "cjs"}`
    },
    copyPublicDir: false,
    sourcemap: "hidden",
    rollupOptions: {
      external: id => [...Object.keys(packageJson.dependencies), "vue", "@vue/composition-api"]
        .some(dependency => id === dependency || id.startsWith(`${dependency}/`)),
      output: ["es", "cjs"].map(format => ({
        format: format as "es" | "cjs",
        exports: "named",
        strict: true,
        inlineDynamicImports: false,
        dynamicImportInCjs: false,
        paths: id => id === axiosLoader ? `private/axios-loader.${format === "cjs" ? "cjs" : "js"}`
          : sharedPureOutput(relative(root, id).split(sep).join("/"), format) || id,
        chunkFileNames: `chunks/${target}/[name]-[hash].${format === "cjs" ? "cjs" : "js"}`
      }))
    }
  }
});
