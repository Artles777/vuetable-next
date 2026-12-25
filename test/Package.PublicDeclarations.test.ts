// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { resolveConfig } from "vite";
import { relocatePublicDeclaration } from "../scripts/relocate-public-declaration.mjs";

const sourceFilename = resolve("types/public.d.ts");
const source = readFileSync(sourceFilename, "utf8");
const publicTypes = "VuetablePublicTypes";
const composables = [
  "useVuetableField", "useVuetableFieldCheckbox", "useVuetableFilter",
  "useVuetablePagination", "useVuetablePaginationInfo"
];
const componentNames = [publicTypes, publicTypes, ...composables, ...composables];

function moduleSpecifiers (declaration: string) {
  return ts.preProcessFile(declaration).importedFiles.map(reference => reference.fileName)
    .filter(specifier => specifier.startsWith(".") || specifier.startsWith("@/"));
}

function readProject (filename: string) {
  const config = ts.readConfigFile(filename, ts.sys.readFile);
  expect(config.error).toBeUndefined();
  const project = ts.parseJsonConfigFileContent(config.config, ts.sys, resolve(filename, ".."));
  expect(project.errors).toEqual([]);
  return project;
}

describe("public declaration source references", () => {
  it("includes source declarations in the nearest editor project and checks their semantics", () => {
    const configFilename = ts.findConfigFile(resolve("types"), ts.sys.fileExists);
    expect(configFilename).toBe(resolve("types/tsconfig.json"));
    const project = readProject(configFilename!);
    expect(project.fileNames).toEqual([sourceFilename]);
    expect(project.options.skipLibCheck).toBe(false);
    const program = ts.createProgram(project.fileNames, project.options);
    expect(program.getSourceFile(sourceFilename)).toBeDefined();
    const diagnostics = ts.getPreEmitDiagnostics(program);
    expect(ts.formatDiagnosticsWithColorAndContext(diagnostics, {
      getCurrentDirectory: ts.sys.getCurrentDirectory,
      getCanonicalFileName: filename => filename,
      getNewLine: () => ts.sys.newLine
    })).toBe("");
  });

  it.each(["tsconfig.json", "tsconfig.app.json", "tsconfig.build.json", "tsconfig.node.json", "types/tsconfig.json"])(
    "resolves every source alias using the real %s options", filename => {
      const project = readProject(resolve(filename));
      const specifiers = moduleSpecifiers(source);
      expect(specifiers).toEqual(componentNames.map(name => `@/components/${name}.js`));
      for (const [index, specifier] of specifiers.entries()) {
        const { resolvedModule } = ts.resolveModuleName(specifier, sourceFilename, project.options, ts.sys);
        expect(resolvedModule?.resolvedFileName, specifier).toBe(resolve(`src/components/${componentNames[index]}.ts`));
      }
    });

  it("resolves the source alias with the actual Vite configuration", async () => {
    const config = await resolveConfig({ configFile: resolve("vite.config.ts") }, "serve");
    expect(await config.createResolver()("@/components/Vuetable.vue", sourceFilename))
      .toBe(resolve("src/components/Vuetable.vue"));
  });
});

describe("public declaration relocation", () => {
  it("preserves the published declaration text except for source import paths", () => {
    const published = relocatePublicDeclaration(source);
    const publishedSpecifiers = componentNames.map(name =>
      `./${name === publicTypes ? "types" : "portable"}/components/${name}.js`);
    expect(moduleSpecifiers(published)).toEqual(publishedSpecifiers);
    let expected = source;
    for (const [index, name] of componentNames.entries()) {
      expected = expected.replaceAll(`@/components/${name}.js`, publishedSpecifiers[index]);
    }
    expect(published).toBe(expected);
    expect(published).not.toContain("../src/");
    expect(published).not.toContain("@/");
    expect(published).not.toContain('from "vue-demi"');
    expect(relocatePublicDeclaration(published)).toBe(published);
  });

  it("relocates only mapped import and export specifiers, preserving quotes and other text", () => {
    const declaration = `// from "@/components/useVuetableField.js"
import type { VuetableInstance } from '@/components/VuetablePublicTypes.js';
export { useVuetableField } from "@/components/useVuetableField.js";
// from "@/components/useVuetableFilter.js"
export { useVuetableFilter } from "@/components/useVuetableFilter.js";
export declare const filterPath: "@/components/useVuetableFilter.js";
export type { Other } from "@/components/Other.js";
export declare const path: "@/components/useVuetableField.js";
declare module "vue/types/options" {}
`;
    expect(relocatePublicDeclaration(declaration)).toBe(`// from "@/components/useVuetableField.js"
import type { VuetableInstance } from './types/components/VuetablePublicTypes.js';
export { useVuetableField } from "./portable/components/useVuetableField.js";
// from "@/components/useVuetableFilter.js"
export { useVuetableFilter } from "./portable/components/useVuetableFilter.js";
export declare const filterPath: "@/components/useVuetableFilter.js";
export type { Other } from "@/components/Other.js";
export declare const path: "@/components/useVuetableField.js";
declare module "vue/types/options" {}
`);
  });
});
