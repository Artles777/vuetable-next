# Standalone Vuetable example

This project includes one selected example, one Vue runtime, editable consumer
source, and the library files from an explicitly supplied
`npm pack` archive. The library version need not be published to npm.

- Run `npm ci` to install the locked dependencies.
- Run `npm start` to build, watch source changes, and serve the example on port 3000.
- Edit `App.vue`, then refresh the preview after rebuilding. Its imports and
  plain CSS are included in this independent project, ready to copy into an app.
- Run `npm run build` for a one-off build without starting the server.

The saved `index.html` opens the selected example with its theme, language, and
sorting options. Only this feature's hosts and source are included; unrelated
tables are not mounted or hidden elsewhere. The `vuetable-next/` directory is the included package, not a
link to the original repository. The snapshot does not need the documentation
site or its local development server. Changing the HTML language does not
translate the original English demonstration copy.

Vue 3 examples use `script setup` (the factory may use TypeScript); Vue 2.6 and 2.7 examples use the
Options API. `main.js` installs the composition plugin only on Vue 2.6.
The build switches and installs `vue-demi` before bundling, even when npm install
scripts were disabled. A documentation-only SFC adapter uses pinned Vue compilers
and esbuild-wasm; no compiler is added to the library package.
The resolver shares one Vue, vue-demi and (on 2.6) Composition API instance with
the package's CommonJS runtime selector. Vue 2.7 imports use its built-in API.

Use plain `<style>` blocks or import `.css`. Scoped styles, CSS modules,
preprocessors, external blocks and custom blocks are explicitly rejected rather
than silently compiled incorrectly. Theme, language and sorting-reset query
options are preserved by the launcher; sorting reads `sort-reset=1` in App.vue.
