import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { test } from "node:test";
import { build, loadConfigFromFile } from "vite";

test("library CSS extraction excludes canonical sheets and preserves other component styles", async () => {
  const loaded = await loadConfigFromFile({ command: "build", mode: "production" },
    fileURLToPath(new URL("../vite.config.ts", import.meta.url)));
  const centralStyles = loaded.config.plugins.flat().find(plugin => plugin.name === "vuetable-canonical-styles");
  assert.ok(centralStyles, "Canonical CSS must be assembled once, outside runtime extraction");
  assert.equal(centralStyles.apply, "build", "Development must still import the canonical stylesheet");
  const directory = await mkdtemp(fileURLToPath(new URL("../node_modules/.style-check-", import.meta.url)));
  try {
    const centralEntry = fileURLToPath(new URL("../src/styles/index.css", import.meta.url));
    await writeFile(join(directory, "entry.js"), `import ${JSON.stringify(centralEntry)}; import "./component.css"; export default {};`);
    await writeFile(join(directory, "component.css"), ".vuetable-test[data-v-owned] { display: block; }");
    const result = await build({
      configFile: false,
      logLevel: "error",
      plugins: [centralStyles],
      build: {
        write: false,
        outDir: directory,
        lib: { entry: join(directory, "entry.js"), formats: ["es"], fileName: () => "entry.js" }
      }
    });
    const outputs = (Array.isArray(result) ? result : [result]).flatMap(bundle => bundle.output);
    const css = outputs.filter(output => output.type === "asset" && output.fileName.endsWith(".css"))
      .map(output => output.source).join("\n");
    assert.match(css, /\.vuetable-test\[data-v-owned\]/);
    assert.doesNotMatch(css, /vuetable-semantic|vuetable-fixed-columns/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
