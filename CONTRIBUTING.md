# Contributing to vuetable-next

Thank you for helping improve vuetable-next. This guide covers working from a fork
or a collaborator checkout, developing locally, and checking the **packed library**
against its supported Vue versions.

The primary branch and pull request target are **`main`**. Older references to a
`next` branch in historical documentation are not the current contribution workflow.

## Choose your Git workflow

The following commands are instructions for your own checkout. Replace example
usernames and branch names before running them. Never work directly on `main` or
push unrelated changes from another task.

### Contributors using a fork

1. Fork `Artles777/vuetable-next` on GitHub.
2. Clone **your fork** as `origin`, and add the original repository as `upstream`:

   ```sh
   git clone https://github.com/YOUR_USERNAME/vuetable-next.git
   cd vuetable-next
   git remote add upstream https://github.com/Artles777/vuetable-next.git
   git remote -v
   ```

3. With a clean working tree, fetch `main` from the original repository and create a feature branch:

   ```sh
   git status --short
   git fetch upstream main
   git switch -c fix/describe-the-change upstream/main
   ```

Here, `origin` is your fork and `upstream` is `Artles777/vuetable-next`. If you
already have a checkout, inspect its remotes first; do not overwrite an existing
remote blindly. Preserve any uncommitted work before switching branches.

### Collaborators with canonical repository access

For a collaborator checkout, `origin` is the original repository:

```sh
git clone https://github.com/Artles777/vuetable-next.git
cd vuetable-next
git remote -v
git status --short
git fetch origin main
git switch -c fix/describe-the-change origin/main
```

An `upstream` remote is not required in this workflow. Work on a separate feature
branch and open a pull request to `main`, rather than pushing directly to `main`.

## Set up the development environment

For the separate documentation website, tested live demos and manual Pages
deployment, follow the [website contribution guide](docs/github-pages.md).

Use **Node.js 22.12 or newer within the 22.x line** for the root Vite 8 / Vitest 5
development toolchain; the validated local version is **22.19.0** (npm 10.9.3).
This is a development prerequisite, not a Node.js requirement for library consumers.
The separate website keeps its own VitePress / Vite toolchain.
From the repository root:

```sh
node --version
npm --version
npm install --legacy-peer-deps --package-lock=false
```

The development tree intentionally contains Vue 3 together with the Vue 2.6
template compiler. Their development peer requirements conflict, so a plain
`npm install` can fail peer resolution. The legacy-peer flag is a development
setup requirement, not evidence that consumer compatibility checks pass.

There is no tracked lockfile, and package-manager lockfiles are ignored. **Do not
use `npm ci` for this checkout**: it requires a lockfile that is not supplied.
Do not add a lockfile or change dependencies as an incidental part of a fix.

### Run the demos

To run the showcase on all three Vue versions using one freshly packed archive:

```sh
npm run demo
```

Follow the local URL printed by the command and select Vue 2.6, Vue 2.7 or Vue 3.
The first run installs isolated temporary consumers and needs network access.
The table, detail rows and selection are real component interactions, not a mockup.

For fast Vue 3 source development:

```sh
npm run dev
```

Open the local URL printed by Vite. This command selects Vue 3 through `vue-demi`
and serves the Vue 3 demo. The existing `npm run dev:2` command is **not a
supported development-demo workflow**. This limitation does not mean that the
packed Vue 2 runtime is unsupported; use the consumer checks below to verify it.

After any Vue 2 experiments, restore `vue-demi` to Vue 3 before source tests:

```sh
npx vue-demi-switch 3
```

## Keep changes focused

- Reproduce a bug before fixing it and add or update a focused regression test.
- Preserve the vuetable-2-compatible table API: props, fields, slots,
  events, component methods, pagination, detail rows, and legacy mixins. Explain
  any intentional API change rather than silently changing consumers' behavior.
- Check for an existing component, utility, or test pattern before adding one.
- Follow the surrounding TypeScript/Vue style and `eslint.config.js`.
- Keep dependency, packaging, and unrelated formatting changes out of a focused
  fix unless they are part of the agreed scope.
- Update the README or other relevant documentation when usage changes. Never
  include credentials or private consumer/application data in a report or fixture.

Compatibility with the original vuetable-2 API is a goal, not a promise of 100%
coverage of every upstream example. State exactly which behavior you verified.

## Validation checklist

Run commands from the repository root. Record the command, exit result, and any
warnings or limitations in the pull request. For documentation-only changes,
check links, examples, and command accuracy; explain which runtime checks are not
applicable instead of marking them as passed.

### 1. Source tests and lint

Restore Vue 3 mode, then run a focused test or the full source suite:

```sh
npx vue-demi-switch 3
npm run test -- --run test/Vuetable.Compatibility.test.ts
npm run test -- --run
```

`--run` makes Vitest finish instead of entering watch mode. Choose the spec that
covers your change; the compatibility spec is an example, not a replacement for
other affected tests.

Lint the actual changed JavaScript, TypeScript, and Vue files, for example:

```sh
npx eslint src/components/Vuetable.vue test/Vuetable.Compatibility.test.ts --max-warnings 0
```

The repository uses **flat configuration in `eslint.config.js`**, not the legacy
`.eslintignore` as a source of configuration. `npm run lint` runs the full check;
`npm run lint:fix` applies available mechanical fixes and still rejects warnings.
Run the full repository source, demo, test and tooling check before submitting:

```sh
npm run lint
```

Both errors and warnings must be resolved; `--max-warnings 0` makes warnings
fail the check. Use `--fix` for mechanical formatting when helpful, then inspect
the diff and rerun the check. Do not disable rules, add blanket suppressions or
rename files merely to exclude them from lint. Keep fixes focused and retain
useful diagnostics without noisy development logging.

### 2. Compiler and development-entry checks

```sh
node scripts/verify-vue2-compiler.mjs
node scripts/verify-dev-html.mjs
npm run test:demo
```

The compiler check exercises Vue 2 render compilation, TypeScript stripping,
scoped styles, keyed loops, rejected inputs, and compilation of the component
SFCs. The development-entry check verifies Vite's transformed Vue 3 demo HTML and
entry, and checks that the development HTML hook is absent from library builds.
Neither command substitutes for a real browser check.

`test:demo` additionally verifies the demo server's port parsing, manifest,
asset allowlist and showcase controls using Node's built-in test runner.

### 3. Build and inspect the package

```sh
npm run build
npm run check:package
npm pack
```

The build emits the Vue 2 and Vue 3 bundles, declarations, selectors, and CSS.
`check:package` checks entry points, selector wiring, CSS, presets and the deferred Axios adapter.
`npm pack` runs `prepack`, which **builds and checks the package again**, and
creates the installable `.tgz`. Use the filename it prints, rather than assuming
the package version. Do not commit generated bundles, root CSS, or the archive.

### 4. Install that archive in all three consumers

Pass an **absolute path to the same archive** from the previous step:

```sh
node scripts/verify-consumers.mjs /absolute/path/to/vuetable-next-VERSION.tgz
```

This script creates fresh temporary consumer directories and installs:

| Consumer | Vue | Additional Composition API package |
| --- | --- | --- |
| Vue 2.6 | 2.6.14 | `@vue/composition-api` 1.7.2 |
| Vue 2.7 | 2.7.16 | Not needed |
| Vue 3 | 3.5.46 | Not needed |

It uses `npm install --legacy-peer-deps` in each consumer, not `npm ci`. It
requires npm registry/network access. It checks packed ESM/CommonJS runtime
behavior, TypeScript consumer usage, and esbuild browser bundling, and writes
manual browser fixtures. A successful bundle is not proof that a browser ran it.
Keep the three `PASS <consumer>: <directory>` paths from its output.

For packaging or dependency changes, also measure the packed browser graph:

```sh
node scripts/measure-bundle.mjs /absolute/path/to/vue-3-consumer /absolute/path/to/temporary-results
```

Compare initial and total JavaScript, not just the entry file. Check the deferred
transport chunks, runtime-specific entries and component-only entries separately.
Do not include Vue in library-only comparisons or mistake source-map/archive
reductions for browser-code reductions. See [bundle measurement](docs/bundle-size.md).

For theme changes, open the **Unstyled + Tailwind** page on each runtime. Verify
raw appearance with the compatibility stylesheet loaded, explicit mode toggles,
sorting/selection, dark surfaces and fixed headers. The demo utility stylesheet
is generated with Tailwind 3.4.19 from `src/themes/tailwind.ts`; regenerate it
when preset utilities change and verify Tailwind 4 source discovery too. A
pre-generated stylesheet does not prove a consumer's Tailwind configuration works.

```sh
npx --yes --package tailwindcss@3.4.19 tailwindcss -c demo/tailwind.config.js -i demo/tailwind-input.css -o demo/tailwind-utilities.css --minify
```

Run the additional strict public-declaration checks against those **freshly
installed consumer directories**, not against the repository root:

```sh
node scripts/verify-public-types.mjs /absolute/path/to/vue-2.6-consumer /absolute/path/to/vue-2.7-consumer /absolute/path/to/vue-3-consumer
```

This checks portable public instance types, all four composables, legacy mixin
usage, plugin/component registration, and explicit framework entries, with
`strict` enabled and `skipLibCheck` disabled. A separate `.mts` fixture checks
root and `/vue2` helper declarations with NodeNext module resolution. The root
and Vue 2 entries use generated helper declarations with structural ref types,
so they do not import
Vue 3 component types or the Vue 2.6 Composition API plugin's declarations.
The Vue 2.6 type probe uses a structural ref input; Vue 2.7/3 use native `ref`
types. Real refs and plugin setup are exercised separately by the packed runtime
tests. These checks cover concrete fixtures, not every possible TypeScript or
bundler configuration.

#### Optional: existing webpack 4 consumer toolchain

If you already have an authorized, installed webpack 4 consumer checkout with
`webpack`, `vue-style-loader`, and `css-loader`, you can supply it read-only:

```sh
VUETABLE_WEBPACK_ROOT=/absolute/path/to/existing-webpack4-consumer node scripts/verify-consumers.mjs /absolute/path/to/vuetable-next-VERSION.tgz
```

The script resolves that checkout's toolchain and emits an additional Vue 2.6
webpack bundle into the temporary consumer directory. Do not install into or
modify the external checkout for this check. No particular private application
or LemonAD checkout is required. Without this environment variable, report
webpack 4 verification as not run; the ordinary consumer checks still apply.

### 5. Check the emitted fixtures in real browsers

`npm run demo` performs packing and the consumer matrix before serving all three
showcases together. Use it for the convenient browser workflow, or serve the
individual directories from an already completed matrix as follows.

Serve each temporary consumer directory printed by `verify-consumers.mjs` using
an already installed static server. For example, if Python 3 is available:

```sh
python3 -m http.server --bind 127.0.0.1 --directory /absolute/path/to/consumer-directory 8000
```

Open `http://localhost:8000/`. Stop the server before reusing that port for the
next consumer, or choose an available port. No Python packages need installing.

For **each** Vue version, inspect the rendered table and browser console, then
exercise sorting, row checkboxes, **Select first row**, **Clear selection**,
**Replace rows**, **Reload**, and **Toggle detail**. Inspect the displayed JSON
for rows, selection, event count, and errors. Confirm that detail rows render and
toggle without runtime errors, data replacement updates the table, and selection
can be cleared. Check the native header checkbox as well: selecting all and
clearing all must update both the actual row checkboxes and the displayed selected
IDs. Also reproduce the specific scenario changed by your patch.
When checking the optional webpack bundle, serve a fixture that loads
`webpack-browser.js`; the generated `index.html` loads the esbuild bundle by
default, not the webpack output.

Record browser name/version, Vue version, actions, results, and relevant console
output. Test browser-specific issues in the affected browser when available;
report any checks you could not run. These are **manual fixtures**, not an
automated browser test suite or a browser CI check.

Temporary consumers are retained for inspection. Remove only the exact
directories generated for your run when you no longer need them.

## Submit a pull request

Review your diff, stage only the intended files, and make small, descriptive
commits on your feature branch:

```sh
git diff --check
git diff
git add path/to/intended-file
git commit -m "Fix the specific behavior"
git push -u origin fix/describe-the-change
```

For forks, this pushes to **your fork**; open a pull request with base repository
`Artles777/vuetable-next`, base branch `main`, and your fork's feature branch as
the head. Collaborators push their own feature branch to `origin` and
open a pull request from that branch to `main`. Do not target the historical
`next` branch, push directly to `main`, or publish a package as part of submitting
a contribution.

Use the pull request template to explain the problem, scope, reproduction,
checks, and compatibility impact. Include screenshots for visible changes when
useful. Separate passed checks, failures, skipped checks, and known limitations.
The Vue 2 dependency tree has a known low-severity advisory; do not claim a
zero-vulnerability security baseline or run broad dependency updates to conceal
it. If you investigate security warnings, report the versions and actual
findings separately from runtime compatibility results.
