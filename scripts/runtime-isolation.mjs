import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

export const runtimeOwnedSources = ["src/components/VuetableHandleIcon.ts"];
const runtimes = ["vue2", "vue3"];
const formats = ["js", "cjs"];

function outputs (directory, found = []) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) outputs(path, found);
    else found.push(path);
  }
  return found;
}

function runtimeOf (path) {
  return runtimes.find(runtime => new RegExp(`^dist/(?:chunks/${runtime}/|${runtime}[.-])`).test(path));
}

export function verifyRuntimeIsolation (root) {
  const posix = filename => relative(root, filename).split(sep).join("/");
  const files = outputs(join(root, "dist")).filter(filename => /\.c?js$/.test(filename)).map(filename => {
    const map = existsSync(`${filename}.map`) ? JSON.parse(readFileSync(`${filename}.map`, "utf8")) : { sources: [] };
    return {
      filename,
      path: posix(filename),
      runtime: runtimeOf(posix(filename)),
      format: filename.endsWith(".cjs") ? "cjs" : "js",
      sources: map.sources.map(source => posix(resolve(dirname(filename), map.sourceRoot || "", source))),
      imports: [...readFileSync(filename, "utf8").matchAll(/(?:from\s*|import\s*(?:\(\s*)?|require\s*\()\s*["'](\.[^"']+)["']/g)].map(([, specifier]) => specifier)
    };
  });
  const controllers = [];
  for (const source of runtimeOwnedSources) {
    for (const format of formats) {
      const holders = files.filter(file => file.format === format)
        .flatMap(file => file.sources.filter(entry => entry === source).map(() => file));
      controllers.push(...holders.map(file => file.path));
      assert.deepEqual(holders.map(file => file.runtime).sort(), runtimes,
        `${source} must have one private copy per runtime (${format}): ${holders.map(file => file.path).join(", ") || "none"}`);
    }
  }
  const filesByName = new Map(files.map(file => [file.filename, file]));
  for (const file of files.filter(file => file.runtime)) {
    const pending = [file];
    const visited = new Set([file.filename]);
    while (pending.length) {
      const current = pending.pop();
      for (const specifier of current.imports) {
        const filename = resolve(dirname(current.filename), specifier);
        const target = runtimeOf(posix(filename));
        assert.ok(!target || target === file.runtime, `${file.path} crosses into the ${target} runtime through ${current.path}: ${specifier}`);
        if (filesByName.has(filename) && !visited.has(filename)) {
          visited.add(filename);
          pending.push(filesByName.get(filename));
        }
      }
    }
  }
  return controllers.sort();
}

export function verifyCoreArtifacts (root, packedFiles) {
  for (const path of packedFiles) {
    assert.doesNotMatch(path, /dnd|sortable/i, `Core archive must not contain addon artifacts: ${path}`);
    if (/\.(?:c?js|d\.ts)$/.test(path)) {
      assert.doesNotMatch(readFileSync(join(root, path), "utf8"),
        /sortablejs|vuetable-dnd|useRowDrag|useColumnDrag|VuetableDraggable|src\/dnd\//i,
        `Core packed graph must not reference the addon: ${path}`);
    }
  }
  for (const filename of outputs(join(root, "dist"))) {
    const path = relative(join(root, "dist"), filename).split(sep).join("/");
    assert.doesNotMatch(path, /dnd|sortable/i, `Core build must not leave stale addon artifacts: ${path}`);
    if (path.endsWith(".map")) {
      const map = JSON.parse(readFileSync(filename, "utf8"));
      for (const source of map.sources || []) {
        const input = resolve(dirname(filename), map.sourceRoot || "", source).replaceAll("\\", "/");
        assert.doesNotMatch(input, /(?:^|\/)dnd(?:\.|\/)|sortable|vuetable-dnd/i,
          `Core source maps must not include addon inputs: ${source}`);
      }
    }
  }
}
