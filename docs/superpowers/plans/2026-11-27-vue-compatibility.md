# Vue compatibility and Axios migration

## Scope

Repair `vuetable-next` on its existing `main` branch, preserving the table,
field, mixin and instance APIs consumed by LemonAD. Do not publish, commit,
push, change shared core, or modify another task's application checkout.

## Design

Publish one archive containing separately compiled Vue 2 and Vue 3 render
functions from shared portable component sources. The package root selects
the consumer's installed Vue major automatically. Explicit version entries
remain available for bundlers. Keep Vue, Composition API, vue-demi and Axios
external instead of bundling private copies. Vue 2.6 requires Composition API;
Vue 2.7 and Vue 3 must work without it.

## Implementation

1. Record the existing 83 passing Vue 3 tests and failing declaration build.
2. Add failing legacy-contract and packed-consumer regression checks.
3. Replace version-specific compiler macros with portable component setup;
   retain reactive props, injected state, writable selection, events and
   public instance methods. Preserve existing mixin imports through exports.
4. Build both runtime artifacts and declarations, repair package resolution,
   and update Axios to the registry-confirmed current release.
5. Install the same packed archive into isolated Vue 2.6.14, Vue 2.7.16 and
   Vue 3 consumers. Exercise actual rendered rows, updates, custom fields,
   selection, events, teardown and both module formats.
6. Run source tests, build and consumer checks; obtain independent Tier 4
   review, address confirmed findings and re-review.
7. Integrate the verified archive into a separate LemonAD task branch from
   freshly fetched origin/master. Do not alter pre-existing core differences.
   Verify Axios request serialization, table integration and browser behavior.

## Release evidence

Source tests alone are insufficient. Report each consumer/runtime check,
build, lint and browser scenario separately. No claim of zero risk or of
published npm compatibility before the corresponding evidence exists.

## Library validation on 2026-11-27

- Source tests: 92 passing across nine suites.
- Dual Vue 2/Vue 3 build and package entry/CSS/external-Axios checks pass.
- One packed archive mounts on Vue 2.6.14, 2.7.16 and 3.5.46; checks cover
  legacy field mixins, live selection, detail parent DOM access, events,
  updates, teardown, ESM/CommonJS and strict public declarations.
- Vue 2.6 consumer also bundles with webpack 4 using the existing application
  toolchain without changing the application.
- Embedded browser checks pass on all three standalone consumers: replace
  rows, select/clear selection, open/close named-transition details and reload.
- Following the user's formatting follow-up, full source/demo/test/tooling lint
  passes with zero errors and warnings (`npm run lint`, `--max-warnings 0`).
  Earlier formatting findings in the pagination-info mixin, data and tests have
  also been fixed without disabling rules.
- Default development HTML resolves the Vue 3 demo again. The legacy `dev:2`
  demo remains unsupported; README and the development warning disclose this.
- Runtime consumer audit: Vue 3 has zero reported vulnerabilities. Vue 2.7 has
  one low Vue advisory; Vue 2.6 reports four low entries propagating that same
  framework advisory through Composition API/vue-demi. Advisory:
  GHSA-5j4c-8p2g-v4jx. No Axios advisory is reported for installed Axios 1.21.1.
- User clarification: complete library work before continuing LemonAD
  integration. Existing application work remains preserved and paused.
- No commit, push or npm publication has been performed.

## Repository presentation and demos

- README includes a native SVG banner, actual three-runtime browser captures,
  complete Vue 2.6 / Vue 2.7 / Vue 3 setup examples and upstream documentation.
- CONTRIBUTING and the pull-request template describe fork/collaborator branches,
  lint with zero warnings, source tests, packaging, type probes and browser checks.
- `npm run demo` builds one archive and verifies isolated runtime consumers before
  serving the interactive showcase. `npm run test:demo` checks the local server's
  manifest, routes, asset allowlist and port handling (seven tests).
- Demos and library work remain local; LemonAD integration is still paused.
