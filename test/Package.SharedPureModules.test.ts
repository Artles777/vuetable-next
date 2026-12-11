import { describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { execFile } from "node:child_process";
import process from "node:process";
import { promisify } from "node:util";

const script = resolve("scripts/shared-pure-modules.mjs");
const sources = ["src/components/headerAttrs.ts"];
type Layout = Record<string, { code: string; sources?: string[] }>;
const execute = promisify(execFile);

function helpers () {
  expect(existsSync(script), "The approved shared-helper build contract must exist").toBe(true);
  return import(pathToFileURL(script).href);
}

function layout (): Layout {
  const files: Layout = {};
  for (const extension of ["js", "cjs"]) {
    const load = (specifier: string) => extension === "js" ? `import ${JSON.stringify(specifier)};` : `require(${JSON.stringify(specifier)});`;
    for (const source of sources) {
      const name = source.split("/").at(-1)!.replace(/\.ts$/, "");
      files[`dist/private/shared/${name}.${extension}`] = { code: "export const helper = 1;", sources: [source] };
    }
    for (const runtime of ["vue2", "vue3"]) {
      files[`dist/chunks/${runtime}/header.${extension}`] = { code: load(`../../private/shared/headerAttrs.${extension}`) };
      for (const suffix of ["", "-table"]) {
        files[`dist/${runtime}${suffix}.${extension}`] = { code: load(`./chunks/${runtime}/header.${extension}`) };
      }
    }
  }
  return files;
}

async function withFiles (files: Layout, operation: (root: string) => unknown) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "vuetable-shared-")));
  try {
    for (const [path, { code, sources }] of Object.entries(files)) {
      const filename = join(root, path);
      mkdirSync(dirname(filename), { recursive: true });
      writeFileSync(filename, code);
      if (sources) {
        writeFileSync(`${filename}.map`, JSON.stringify({
          version: 3, sources: sources.map(source => relative(dirname(filename), join(root, source))), mappings: ""
        }));
      }
    }
    return await operation(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

async function verify (files: Layout) {
  await helpers();
  return withFiles(files, root => run("verifySharedPureModules", root));
}

async function run (method: string, root: string) {
  const { stdout } = await execute(process.execPath, ["--input-type=module", "-e", `
    const helpers = await import(${JSON.stringify(pathToFileURL(script).href)});
    const result = await helpers[${JSON.stringify(method)}](${JSON.stringify(root)});
    console.log(JSON.stringify(result ?? null));
  `]);
  return JSON.parse(stdout);
}

describe("bounded runtime-neutral helpers", () => {
  it("keeps exactly the approved source allowlist and individual format paths", async () => {
    const { sharedPureModules, sharedPureOutput } = await helpers();
    expect(sharedPureModules.map((module: { source: string }) => module.source)).toEqual(sources);
    expect(sharedPureOutput("src/dnd/insertionGesture.ts", "es")).toBeUndefined();
    expect(sharedPureModules[0].entries).toEqual(["", "-table"]);
    expect(sharedPureOutput("src/components/headerAttrs.ts", "cjs")).toBe("private/shared/headerAttrs.cjs");
    expect(sharedPureOutput("src/dnd/driverLifecycle.ts", "es")).toBeUndefined();
    expect(sharedPureOutput("src/dnd/insertionGesture.ts?raw", "es")).toBeUndefined();
  });

  it("externalizes only canonical resolved helpers while preserving SFC query importers", async () => {
    const { sharedPurePlugin } = await helpers();
    const root = resolve("/virtual/package");
    const importer = `${root}/src/components/VuetableRowHeader.vue?vue&type=script&lang.ts`;
    const calls: unknown[] = [];
    const context = {
      resolve (...args: unknown[]) {
        calls.push(args);
        return Promise.resolve({ id: `${root}/src/components/headerAttrs.ts` });
      }
    };
    const plugin = sharedPurePlugin(root);
    expect(await plugin.resolveId.call(context, "./headerAttrs", importer)).toEqual({
      id: `${root}/src/components/headerAttrs.ts`, external: "relative"
    });
    expect(calls).toEqual([["./headerAttrs", importer, { skipSelf: true }]]);
    for (const id of [`${root}/src/other/headerAttrs.ts`, `${root}/src/components/headerAttrs.ts?raw`, `${root}/src/dnd/driverLifecycle.ts`]) {
      expect(await plugin.resolveId.call({ resolve: () => Promise.resolve({ id }) }, "./headerAttrs", importer)).toBeUndefined();
    }
    expect(await plugin.resolveId.call({ resolve: () => Promise.resolve(null) }, "./missing", importer)).toBeUndefined();
    expect(await plugin.resolveId.call(context, "entry", undefined)).toBeUndefined();
  });

  it("builds independent ES2015 named ESM and synchronous CJS helpers with hidden maps", async () => {
    await helpers();
    const files = Object.fromEntries(sources.map(source => [source, { code: "export const helper = (value: number) => value + 1;" }]));
    await withFiles(files, async root => {
      await run("buildSharedPureModules", root);
      for (const extension of ["js", "cjs"]) {
        for (const source of sources) {
          const name = source.split("/").at(-1)!.replace(/\.ts$/, "");
          const filename = join(root, `dist/private/shared/${name}.${extension}`);
          const code = readFileSync(filename, "utf8");
          expect(code).not.toMatch(/sourceMappingURL=|import\s*\(|require\s*\(/);
          expect(code).toMatch(extension === "js" ? /export\s*\{/ : /module\.exports\s*=/);
          const map = JSON.parse(readFileSync(`${filename}.map`, "utf8"));
          expect(map.sources.map((entry: string) => resolve(dirname(filename), entry))).toEqual([join(root, source)]);
        }
      }
    });
  });

  it.each(["vue", "vue-demi", "axios", "sortablejs", "node:fs", "./runtime", "./types"])("rejects every unexpected source dependency: %s", async dependency => {
    await helpers();
    const files: Layout = Object.fromEntries(sources.map(source => [source, { code: "export const helper = 1;" }]));
    files[sources[0]].code = `export { helper } from ${JSON.stringify(dependency)};`;
    files["src/components/runtime.ts"] = { code: "export const helper = 2;" };
    files["src/components/types.ts"] = { code: "export const helper = 3;" };
    await expect(withFiles(files, root => run("buildSharedPureModules", root))).rejects.toThrow(/Shared helpers must not import/);
  });

  it("accepts one holder per source and format reachable from both runtime graphs", async () => {
    expect(await verify(layout())).toHaveLength(2);
  });

  it.each(["js", "cjs"])("rejects missing artifacts or maps (%s)", async extension => {
    const missing = layout();
    delete missing[`dist/private/shared/headerAttrs.${extension}`];
    await expect(verify(missing)).rejects.toThrow(/Missing shared helper output/);
    const missingMap = layout();
    delete missingMap[`dist/private/shared/headerAttrs.${extension}`].sources;
    await expect(verify(missingMap)).rejects.toThrow(/Missing shared helper source map/);
  });

  it.each(["js", "cjs"])("rejects residual or repeated source copies (%s)", async extension => {
    const residual = layout();
    residual[`dist/chunks/vue2/residual.${extension}`] = { code: "", sources: [sources[0]] };
    await expect(verify(residual)).rejects.toThrow(/must have exactly one shared holder/);
    const repeated = layout();
    repeated[`dist/private/shared/headerAttrs.${extension}`].sources!.push(sources[0]);
    await expect(verify(repeated)).rejects.toThrow(/must have exactly one shared holder/);
  });

  it("rejects runtime or other source content in a shared holder", async () => {
    const files = layout();
    files["dist/private/shared/headerAttrs.js"].sources!.push("src/dnd/driverLifecycle.ts");
    await expect(verify(files)).rejects.toThrow(/must contain only its approved source/);
  });

  it.each(["js", "cjs"])("rejects dependencies in built shared holders (%s)", async extension => {
    const files = layout();
    files[`dist/private/shared/headerAttrs.${extension}`].code = extension === "js"
      ? 'import "vue"; export const helper = 1;'
      : 'require("vue"); module.exports = {};';
    await expect(verify(files)).rejects.toThrow(/Shared helper output must not import/);
  });

  it.each(["js", "cjs"])("rejects disconnected, broken and wrong-format graph paths (%s)", async extension => {
    const disconnected = layout();
    disconnected[`dist/vue3-table.${extension}`].code = "";
    await expect(verify(disconnected)).rejects.toThrow(/vue3-table.*must reach shared helper/);
    const broken = layout();
    broken[`dist/chunks/vue3/header.${extension}`].code = extension === "js" ? 'export * from "./missing.js";' : 'require("./missing.cjs");';
    await expect(verify(broken)).rejects.toThrow(/Missing graph output/);
    const crossed = layout();
    crossed[`dist/chunks/vue3/header.${extension}`].code = extension === "js"
      ? 'import "../../private/shared/headerAttrs.cjs";'
      : 'require("../../private/shared/headerAttrs.js");';
    await expect(verify(crossed)).rejects.toThrow(/crosses shared helper format/);
  });

  it.each(["js", "cjs"])("traverses neutral bridges, re-exports and cycles (%s)", async extension => {
    const files = layout();
    const load = (specifier: string) => extension === "js" ? `export * from ${JSON.stringify(specifier)};` : `require(${JSON.stringify(specifier)});`;
    files[`dist/chunks/vue3/header.${extension}`].code = load(`../../private/bridge.${extension}`);
    files[`dist/private/bridge.${extension}`] = {
      code: load(`./cycle.${extension}`) + load(`./shared/headerAttrs.${extension}`)
    };
    files[`dist/private/cycle.${extension}`] = { code: load(`./bridge.${extension}`) };
    expect(await verify(files)).toHaveLength(2);
  });
});
