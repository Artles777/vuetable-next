import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { test } from "node:test";
import { build } from "vite";

test("CommonJS lazy transport preserves the application's patched Axios singleton", async () => {
  const directory = await mkdtemp(fileURLToPath(new URL("../node_modules/.transport-check-", import.meta.url)));
  try {
    await build({
      configFile: false,
      logLevel: "error",
      build: {
        outDir: directory,
        target: "es2015",
        lib: {
          entry: fileURLToPath(new URL("../src/components/fetchAxios.ts", import.meta.url)),
          formats: ["cjs"],
          fileName: () => "transport.cjs"
        },
        rollupOptions: { external: ["axios"], output: { dynamicImportInCjs: false } }
      }
    });
    const require = createRequire(join(directory, "consumer.cjs"));
    const axiosFilename = require.resolve("axios");
    assert.equal(require.cache[axiosFilename], undefined);
    const { fetchAxios } = require("./transport.cjs");
    assert.equal(require.cache[axiosFilename], undefined, "Importing the adapter must not load Axios");
    const axios = require("axios");
    const originalGet = axios.get;
    const originalPost = axios.post;
    const calls = [];
    const response = { data: [1] };
    axios.get = (...args) => { calls.push(["get", ...args]); return Promise.resolve(response); };
    axios.post = (...args) => { calls.push(["post", ...args]); return Promise.resolve(response); };
    try {
      const serializer = { serialize: () => "custom=true" };
      const options = { params: { page: 2 }, headers: { "X-Test": "kept" }, paramsSerializer: serializer };
      assert.equal(await fetchAxios("/get", options, "get"), response);
      assert.equal(await fetchAxios("/post", options, "post"), response);
      assert.deepEqual(calls, [
        ["get", "/get", options],
        ["post", "/post", options.params, { headers: options.headers, paramsSerializer: serializer }]
      ]);
      assert.notEqual(calls[0][2].headers, options.headers);
      assert.notEqual(calls[1][2], options.params);
      assert.equal(calls[1][3].paramsSerializer.serialize, serializer.serialize);
    } finally {
      axios.get = originalGet;
      axios.post = originalPost;
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
