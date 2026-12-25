import { describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { verifyPackageArchive } from "../scripts/package-archive.mjs";
import packageJson from "../package.json";

const excludedDeclarations = [
  "dist/types/components/axiosLoader.d.ts",
  "dist/types/components/fetchAxios.d.ts",
  "dist/types/components/resolveVuetableCss.d.ts",
  "dist/types/components/useVuetableColumns.d.ts",
  "dist/types/components/VuetableColGroup.vue.d.ts",
  "dist/types/components/VuetableCssSemanticUI.d.ts",
  "dist/types/components/VuetableDetailHost.vue.d.ts"
];

function fixture (sources: Record<string, string>, run: (root: string, files: string[]) => void) {
  const root = mkdtempSync(join(tmpdir(), "vuetable-archive-"));
  try {
    for (const [path, source] of Object.entries(sources)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), source);
    }
    run(root, Object.keys(sources));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const manifest = {
  files: ["dist/**/*.d.ts"],
  types: "./dist/public.d.ts",
  exports: { ".": { types: "./dist/public.d.ts" } }
};

describe("declaration archive contract", () => {
  it("excludes exactly the approved private declarations without narrowing runtime files", () => {
    expect(packageJson.files.filter(pattern => pattern.startsWith("!"))).toEqual(
      excludedDeclarations.map(path => `!${path}`)
    );
    expect(packageJson.files.filter(pattern => !pattern.startsWith("!"))).toEqual([
      "CHANGELOG.md", "dist/**/*.js", "dist/**/*.cjs", "dist/**/*.d.ts", "dist/**/*.css", "style.css", "vue2.js", "vue3.js", "vue2/table.js", "vue3/table.js"
    ]);
  });

  it("follows exports, imports, inline import types, import equals and triple references through cycles", () => {
    fixture({
      "dist/public.d.ts": `/// <reference path="./ambient.d.ts" />
/// <reference types="./local-types" />
import type { Helper } from "./helper.js";
import Legacy = require("./legacy.cjs");
export { Widget } from "./Widget.vue";
export type Value = import("./value").Value;
export type Result = Helper | Legacy;`,
      "dist/ambient.d.ts": "declare const ambient: string;",
      "dist/local-types.d.ts": "declare const localType: string;",
      "dist/helper.d.ts": 'export type { Value as Helper } from "./value";',
      "dist/legacy.d.cts": "declare const legacy: string; export = legacy;",
      "dist/Widget.vue.d.ts": 'export type Widget = import("./public.js").Result;',
      "dist/value.d.ts": "export type Value = string;",
      "dist/unreachable.d.ts": 'export type Missing = import("./missing").Value;'
    }, (root, files) => {
      expect([...verifyPackageArchive(root, manifest, files)].sort()).toEqual([
        "dist/Widget.vue.d.ts", "dist/ambient.d.ts", "dist/helper.d.ts",
        "dist/legacy.d.cts", "dist/local-types.d.ts", "dist/public.d.ts", "dist/value.d.ts"
      ]);
    });
  });

  it("keeps native helpers reached through relative TypeScript specifiers", () => {
    fixture({
      "dist/public.d.ts": 'export { toValue } from "./helpers/toValue.ts";',
      "dist/helpers/toValue.d.ts": "export declare function toValue(value: string): string;"
    }, (root, files) => {
      expect([...verifyPackageArchive(root, manifest, files)]).toContain("dist/helpers/toValue.d.ts");
      expect(() => verifyPackageArchive(root, manifest, files.filter(path => !path.includes("toValue"))))
        .toThrow(/Unresolved packed declaration.*toValue\.ts/);
    });
  });

  it("fails when a deliberately excluded declaration becomes reachable", () => {
    fixture({
      "dist/public.d.ts": 'export { privateValue } from "./private.js";',
      "dist/private.d.ts": "export declare const privateValue: string;"
    }, (root, files) => {
      const excluded = { ...manifest, files: [...manifest.files, "!dist/private.d.ts"] };
      expect(() => verifyPackageArchive(root, excluded, files.filter(path => !path.includes("private"))))
        .toThrow(/Unresolved packed declaration.*private\.js/);
      expect(() => verifyPackageArchive(root, excluded, files)).toThrow(/Excluded declaration.*private\.d\.ts/);
    });
  });

  it.each([
    'export type { Missing } from "./missing.js";',
    'import type { Missing } from "./missing.ts"; export { Missing };',
    'export type Missing = import("./missing.vue").Missing;',
    '/// <reference path="./missing.d.ts" />\nexport {};',
    '/// <reference path="missing.d.ts" />\nexport {};',
    '/// <reference types="./missing" />\nexport {};'
  ])("rejects an unresolved relative edge: %s", source => {
    fixture({ "dist/public.d.ts": source }, (root, files) => {
      expect(() => verifyPackageArchive(root, manifest, files)).toThrow(/Unresolved packed declaration/);
    });
  });

  it("rejects runtime artifacts omitted from the archive even when still present on disk", () => {
    fixture({
      "dist/public.d.ts": "export {};",
      "dist/private/chunk.js": "export {};",
      "dist/private/chunk.cjs": "module.exports = {};",
      "dist/themes/theme.css": ":root {}"
    }, (root, files) => {
      for (const missing of files.filter(path => path !== "dist/public.d.ts")) {
        expect(() => verifyPackageArchive(root, manifest, files.filter(path => path !== missing)))
          .toThrow(/Missing packed runtime artifact/);
      }
    });
  });

  it("ignores external types and text resembling imports inside comments or strings", () => {
    fixture({
      "dist/public.d.ts": `/// <reference types="node" />
import type { Ref } from "vue-demi";
export type Result = Ref<string>;
// export * from "./missing";
export type Text = 'import("./missing").Value';`
    }, (root, files) => {
      expect([...verifyPackageArchive(root, manifest, files)]).toEqual(["dist/public.d.ts"]);
    });
  });

  it("checks every public target, browser replacement and physical shim against packed membership", () => {
    const sources = {
      "dist/public.d.ts": "export {};",
      "dist/native.d.ts": "export {};",
      "dist/index.js": "export {};",
      "dist/index.cjs": "module.exports = {};",
      "dist/browser.cjs": "module.exports = {};",
      "style.css": ":root {}",
      "vue2.js": "export {};",
      "vue3.js": "export {};",
      "vue2/table.js": "export {};",
      "vue3/table.js": "export {};",
      "package.json": "{}"
    };
    fixture(sources, (root, files) => {
      const publicManifest = {
        ...manifest,
        files: [...manifest.files, "style.css", "vue2.js", "vue3.js", "vue2/table.js", "vue3/table.js"],
        main: "./dist/index.cjs", module: "./dist/index.js",
        browser: { "./dist/index.cjs": "./dist/browser.cjs" },
        typesVersions: { "*": { native: ["dist/native.d.ts"] } },
        exports: { ".": { types: "./dist/public.d.ts", import: "./dist/index.js", require: "./dist/index.cjs" },
          "./style.css": "./style.css", "./package.json": "./package.json" }
      };
      expect([...verifyPackageArchive(root, publicManifest, files)]).toContain("dist/native.d.ts");
      for (const missing of files) {
        expect(() => verifyPackageArchive(root, publicManifest, files.filter(path => path !== missing)))
          .toThrow(/Missing packed target/);
      }
    });
  });
});
