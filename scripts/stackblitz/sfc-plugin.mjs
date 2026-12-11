import { readFile } from "node:fs/promises";
import { dirname } from "node:path";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { compileScript, compileTemplate, parse, rewriteDefault } from "@vue/compiler-sfc";

const require = createRequire(import.meta.url);

export function sfcPlugin (vueVersion) {
  const legacy = vueVersion.startsWith("2.");
  const legacyCompiler = legacy ? require("vue-template-compiler") : undefined;
  const legacyUtils = legacy ? require("@vue/component-compiler-utils") : undefined;
  function descriptorFor (source, filename) {
    const parsed = parse(source, { filename });
    if (parsed.errors.length) throw new Error(parsed.errors.map(error => error.message || error).join("\n"));
    const descriptor = parsed.descriptor;
    if (descriptor.script?.src || descriptor.template?.src || descriptor.styles.some(style => style.src)) throw new Error("External SFC blocks are not supported; use local imports instead");
    const scriptLanguages = [descriptor.script?.lang, descriptor.scriptSetup?.lang].filter(Boolean);
    if (scriptLanguages.some(language => language !== "js" && (legacy || language !== "ts")) || descriptor.template?.lang || descriptor.styles.some(style => style.lang)) throw new Error("Use JavaScript (or TypeScript on Vue 3), HTML and plain CSS only");
    if (descriptor.styles.some(style => style.scoped || style.module)) throw new Error("Scoped styles and CSS modules are not supported; use plain CSS with a demo-specific class");
    if (descriptor.customBlocks.length) throw new Error("Custom SFC blocks are not supported");
    if (legacy && descriptor.scriptSetup) throw new Error("Vue 2 examples use a normal Options API script");
    return descriptor;
  }
  return {
    name: "documentation-sfc",
    setup (build) {
      build.onResolve({ filter: /\?sfc-style$/ }, args => ({ path: args.path.slice(0, -10), namespace: "sfc-style" }));
      build.onLoad({ filter: /.*/, namespace: "sfc-style" }, async args => {
        const descriptor = descriptorFor(await readFile(args.path, "utf8"), args.path);
        return { contents: descriptor.styles.map(style => style.content).join("\n"), loader: "css", resolveDir: dirname(args.path), watchFiles: [args.path] };
      });
      build.onLoad({ filter: /\.vue$/ }, async args => {
        const descriptor = descriptorFor(await readFile(args.path, "utf8"), args.path);
        const id = createHash("sha256").update(args.path).digest("hex").slice(0, 8);
        let contents;
        if (legacy) {
          contents = rewriteDefault(descriptor.script?.content || "export default {}", "__sfc__");
          if (descriptor.template) {
            const template = legacyUtils.compileTemplate({ source: descriptor.template.content, filename: args.path, compiler: legacyCompiler, transformAssetUrls: false });
            if (template.errors.length) throw new Error(template.errors.join("\n"));
            contents += `\n${template.code}\n__sfc__.render = render;\n__sfc__.staticRenderFns = staticRenderFns;`;
          }
        } else {
          const script = descriptor.script || descriptor.scriptSetup
            ? compileScript(descriptor, { id, inlineTemplate: true, genDefaultAs: "__sfc__" })
            : undefined;
          contents = script?.content || "const __sfc__ = {};";
          if (!descriptor.scriptSetup && descriptor.template) {
            const template = compileTemplate({ source: descriptor.template.content, filename: args.path, id, compilerOptions: { bindingMetadata: script?.bindings } });
            if (template.errors.length) throw new Error(template.errors.map(error => error.message || error).join("\n"));
            contents += `\n${template.code}\n__sfc__.render = render;`;
          }
        }
        if (descriptor.styles.length) contents += `\nimport ${JSON.stringify(args.path + "?sfc-style")};`;
        return { contents: contents + "\nexport default __sfc__;", loader: descriptor.scriptSetup?.lang === "ts" || descriptor.script?.lang === "ts" ? "ts" : "js", resolveDir: dirname(args.path), watchFiles: [args.path] };
      });
    }
  };
}
