import { describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { runtimeOwnedSources, verifyCoreArtifacts, verifyRuntimeIsolation } from "../scripts/runtime-isolation.mjs";

type Layout = Record<string, { code: string; sources?: string[]; sourceRoot?: string }>;

function layout (): Layout {
  const files: Layout = {};
  for (const extension of ["js", "cjs"]) {
    for (const runtime of ["vue2", "vue3"]) {
      files["dist/chunks/" + runtime + "/VuetableHandleIcon-hash." + extension] = {
        code: "const sources = new WeakMap();", sources: ["src/components/VuetableHandleIcon.ts"]
      };
    }
  }
  return files;
}

function verify (files: Layout, core = false) {
  const root = mkdtempSync(join(tmpdir(), "vuetable-runtime-"));
  try {
    for (const [path, { code, sources, sourceRoot }] of Object.entries(files)) {
      const filename = join(root, path);
      mkdirSync(dirname(filename), { recursive: true });
      writeFileSync(filename, code);
      if (sources) {
        const depth = path.split("/").length - 1;
        writeFileSync(filename + ".map", JSON.stringify({ version: 3, sourceRoot, sources: sources.map(source => (sourceRoot ? "" : "../".repeat(depth)) + source), mappings: "" }));
      }
    }
    return core ? verifyCoreArtifacts(root, Object.keys(files)) : verifyRuntimeIsolation(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe("core native handle runtime ownership", () => {
  it("rejects stale addon artifacts and hidden graph or declaration references", () => {
    expect(() => verify(layout(), true)).not.toThrow();
    for (const [path, code] of [
      ["dist/private/dnd-row.js", "export {};"],
      ["dist/private/neutral.js", 'import("sortablejs");'],
      ["dist/private/neutral.cjs", 'require("vuetable-dnd");'],
      ["dist/types/neutral.d.ts", "export declare const useRowDrag: unknown;"]
    ]) {
      const files = layout();
      files[path] = { code };
      expect(() => verify(files, true)).toThrow(/Core/);
    }
  });

  it("rejects addon source-map inputs even when output names are neutral", () => {
    for (const source of ["src/dnd.ts", "src/dnd/useRowDrag.ts", "node_modules/sortablejs/Sortable.js", "node_modules/vuetable-dnd/dist/index.js"]) {
      const files = layout();
      files["dist/private/neutral.js"] = { code: "export {};", sources: [source] };
      expect(() => verify(files, true)).toThrow(/Core source maps/);
    }
    const rooted = layout();
    rooted["dist/private/neutral.js"] = { code: "export {};", sourceRoot: "../../node_modules/vuetable-dnd", sources: ["index.ts"] };
    expect(() => verify(rooted, true)).toThrow(/Core source maps/);
  });

  it("keeps exactly one native handle implementation per runtime and format", () => {
    expect(runtimeOwnedSources).toEqual(["src/components/VuetableHandleIcon.ts"]);
    expect(verify(layout())).toHaveLength(4);
  });

  it.each(["js", "cjs"])("rejects missing, neutral or duplicated native handle owners (%s)", extension => {
    const missing = layout();
    delete missing["dist/chunks/vue3/VuetableHandleIcon-hash." + extension];
    expect(() => verify(missing)).toThrow(/must have one private copy per runtime/);
    for (const path of ["dist/private/shared/handle.", "dist/chunks/vue2/duplicate."]) {
      const duplicate = layout();
      duplicate[path + extension] = { code: "", sources: [runtimeOwnedSources[0]] };
      expect(() => verify(duplicate)).toThrow(/must have one private copy per runtime/);
    }
    const repeated = layout();
    repeated["dist/chunks/vue2/VuetableHandleIcon-hash." + extension].sources!.push(runtimeOwnedSources[0]);
    expect(() => verify(repeated)).toThrow(/must have one private copy per runtime/);
  });

  it.each(["js", "cjs"])("rejects cross-runtime imports through neutral bridges (%s)", extension => {
    const files = layout();
    const load = (path: string) => extension === "js" ? "import " + JSON.stringify(path) + ";" : "require(" + JSON.stringify(path) + ");";
    files["dist/chunks/vue3/VuetableHandleIcon-hash." + extension].code = load("../../bridge." + extension);
    files["dist/bridge." + extension] = { code: load("./chunks/vue2/VuetableHandleIcon-hash." + extension) };
    expect(() => verify(files)).toThrow(/crosses into the vue2 runtime/);
  });

  it.each(["js", "cjs"])("accepts same-runtime neutral cycles (%s)", extension => {
    const files = layout();
    const load = (path: string) => extension === "js" ? "import " + JSON.stringify(path) + ";" : "require(" + JSON.stringify(path) + ");";
    files["dist/chunks/vue3/VuetableHandleIcon-hash." + extension].code = load("../../bridge." + extension);
    files["dist/bridge." + extension] = { code: load("./cycle." + extension) };
    files["dist/cycle." + extension] = { code: load("./chunks/vue3/VuetableHandleIcon-hash." + extension) };
    expect(verify(files)).toHaveLength(4);
  });
});
