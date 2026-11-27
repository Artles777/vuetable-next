import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createServer, resolveConfig } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const configFile = fileURLToPath(new URL("../vite.config.ts", import.meta.url));
const server = await createServer({
  root,
  configFile,
  server: { middlewareMode: true },
  optimizeDeps: { noDiscovery: true, include: [] }
});
try {
  const html = await server.transformIndexHtml("/", readFileSync(new URL("../index.html", import.meta.url), "utf8"));
  assert.match(html, /src="\/demo\/vue3\/index\.ts"/);
  assert.match(html, /<title>vuetable-next \(Vue 3\)<\/title>/);
  assert.doesNotMatch(html, /\{\{ (NAME|VUE_VERSION) \}\}/);
  const entry = await server.transformRequest("/demo/vue3/index.ts");
  assert.match(entry.code, /createApp/);
  const build = await resolveConfig({ root, configFile }, "build");
  assert.equal(build.plugins.some(plugin => plugin.name === "html-transform"), false);
  console.log("Default Vite dev HTML resolves /demo/vue3/index.ts and package title; library builds exclude the HTML hook.");
} finally {
  await server.close();
}
