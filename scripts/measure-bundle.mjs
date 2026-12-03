import assert from "node:assert/strict";
import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import process from "node:process";

const consumer = process.argv[2] && resolve(process.argv[2]);
const destination = process.argv[3] && resolve(process.argv[3]);
const baseline = process.argv[4] === "--baseline";
assert.ok(consumer && destination, "Pass a fresh packed consumer directory and a temporary output directory");
const vue = JSON.parse(await readFile(join(consumer, "node_modules/vue/package.json"), "utf8"));
const runtime = vue.version.startsWith("2.") ? "vue2" : "vue3";
const results = [];
for (const [name, entry] of [["compatible-root", "vuetable-next"], ["runtime", `vuetable-next/${runtime}`], ...baseline ? [] : [["table-only", `vuetable-next/${runtime}/table`]]]) {
  const directory = join(destination, name);
  const result = await build({
    stdin: { contents: `export { default } from ${JSON.stringify(entry)};`, resolveDir: consumer, sourcefile: "entry.js" },
    outdir: directory, bundle: true, minify: true, splitting: true, write: false,
    platform: "browser", format: "esm", target: "es2020", metafile: true,
    external: ["vue", "@vue/composition-api"],
    define: { "process.env.NODE_ENV": '"production"' }
  });
  const outputs = new Map(Object.entries(result.metafile.outputs).map(([path, metadata]) => [resolve(path), metadata]));
  const entryOutput = [...outputs].find(([, metadata]) => metadata.entryPoint?.endsWith("entry.js"));
  assert.ok(entryOutput, "Missing entry output");
  const initial = new Set();
  const visit = path => {
    if (initial.has(path)) return;
    initial.add(path);
    for (const imported of outputs.get(path)?.imports || []) {
      if (!imported.external && imported.kind !== "dynamic-import") visit(resolve(imported.path));
    }
  };
  visit(entryOutput[0]);
  let initialBytes = 0;
  let initialGzip = 0;
  let totalBytes = 0;
  let totalGzip = 0;
  for (const file of result.outputFiles.filter(file => file.path.endsWith(".js"))) {
    const bytes = file.contents.length;
    const gzip = gzipSync(file.contents, { level: 9 }).length;
    totalBytes += bytes;
    totalGzip += gzip;
    if (initial.has(file.path)) { initialBytes += bytes; initialGzip += gzip; }
    await mkdir(dirname(file.path), { recursive: true });
    await writeFile(file.path, file.contents);
  }
  const contributors = [...initial].flatMap(path => Object.entries(outputs.get(path)?.inputs || {}).filter(([, value]) => value.bytesInOutput > 0).map(([path]) => path));
  if (!baseline && name !== "compatible-root") {
    assert.ok(!contributors.some(path => path.includes("node_modules/axios/")), `${entry} eagerly includes Axios`);
    const otherRuntime = runtime === "vue3" ? "vue2" : "vue3";
    assert.ok(!contributors.some(path => new RegExp(`/dist/${otherRuntime}(?:[/.])`).test(path)), `${entry} includes the other Vue runtime`);
  }
  results.push({ name, entry, initialBytes, initialGzip, deferredBytes: totalBytes - initialBytes, deferredGzip: totalGzip - initialGzip, totalBytes, totalGzip });
  await writeFile(join(directory, "metafile.json"), JSON.stringify(result.metafile, null, 2));
}
const report = { vue: vue.version, method: "esbuild browser ESM, es2020, minified, gzip9 per file; Vue external; async chunks included in total", results };
await mkdir(destination, { recursive: true });
await writeFile(join(destination, "sizes.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
