const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { join, resolve } = require("node:path");

async function verifyHandleIconLifecycle (toolingRoot, consumerDirectory) {
  const tooling = createRequire(join(toolingRoot, "package.json"));
  const consumer = createRequire(join(consumerDirectory, "package.json"));
  const { JSDOM } = tooling("jsdom");
  const dom = new JSDOM("<!doctype html><html><body></body></html>");
  for (const name of ["window", "document", "navigator", "Node", "Element", "HTMLElement", "SVGElement"]) {
    Object.defineProperty(global, name, { configurable: true, value: dom.window[name] });
  }
  const { build } = tooling("esbuild");
  const result = await build({
    stdin: {
      contents: `export { mountHandleComponent } from ${JSON.stringify(join(toolingRoot, "src/components/VuetableHandleIcon.ts"))};\nexport { ref, watchEffect, onUnmounted, h, nextTick, Vue2, createApp, isVue2, version } from "vue-demi";`,
      resolveDir: consumerDirectory
    },
    bundle: true, write: false, platform: "node", format: "cjs", external: ["vue-demi"],
    define: { "process.env.NODE_ENV": '"development"' }
  });
  assert.deepEqual(result.warnings, [], "ST4-ICON-01: static runtime access must bundle without warnings");
  const loaded = { exports: {} };
  new Function("require", "module", "exports", result.outputFiles[0].text)(consumer, loaded, loaded.exports);
  const runtime = loaded.exports;
  for (const throwingHandler of [false, true]) {
    for (const stage of ["setup", "render"]) {
      const state = runtime.ref(0);
      let effects = 0;
      let unmounted = 0;
      const failure = new Error(`ST4-ICON-02 ${stage} failure`);
      const component = {
        setup () {
          runtime.watchEffect(() => { state.value; effects++; });
          runtime.onUnmounted(() => { unmounted++; });
          if (stage === "setup") throw failure;
          return () => { throw failure; };
        },
        render () { return runtime.h("svg"); }
      };
      const parentHost = document.createElement("div");
      document.body.appendChild(parentHost);
      const app = runtime.isVue2 ? new runtime.Vue2({ render: createElement => createElement("div") }) : runtime.createApp({ render: () => runtime.h("div") });
      const config = runtime.isVue2 ? runtime.Vue2.config : app.config;
      const previousHandler = config.errorHandler;
      if (throwingHandler) config.errorHandler = error => { throw error; };
      const table = runtime.isVue2 ? app.$mount(parentHost) : app.mount(parentHost);
      const host = document.createElement("span");
      const label = `Vue ${runtime.version}/${stage}/throwing-handler=${throwingHandler}`;
      try {
        assert.throws(() => runtime.mountHandleComponent(component, host, table), error => error === failure, label);
        await runtime.nextTick();
        assert.equal(unmounted, 1, `${label}: failed icon unmount hook runs once`);
        assert.equal(host.childNodes.length, 0, `${label}: failed host is empty`);
        if (runtime.isVue2) app.$destroy();
        else app.unmount();
        state.value++;
        await runtime.nextTick();
        assert.equal(effects, 1, `${label}: failed icon effect is stopped`);
        assert.equal(unmounted, 1, `${label}: parent removal does not double-unmount`);
      } finally {
        config.errorHandler = previousHandler;
        if (runtime.isVue2) { app.$destroy(); app.$el?.remove(); }
        else app.unmount();
        parentHost.remove();
      }
    }
  }
  dom.window.close();
  console.log(`PASS ST4-ICON-02: Vue ${runtime.version} setup/render failures release effects and hooks with default/throwing handlers`);
}

if (require.main === module) {
  const [toolingRoot, consumerDirectory = toolingRoot] = process.argv.slice(2).map(argument => resolve(argument));
  verifyHandleIconLifecycle(toolingRoot, consumerDirectory).catch(error => { console.error(error); process.exitCode = 1; });
}

module.exports = { verifyHandleIconLifecycle };
