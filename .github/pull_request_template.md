## Summary

<!-- What problem does this solve, and why? Link an issue if applicable. -->

## Scope and compatibility

<!-- List intentional API/packaging changes, or state none. Describe impact on
Vue 2.6, Vue 2.7, Vue 3, and the affected vuetable-2-compatible contracts. -->

## Reproduction and result

<!-- Give the original scenario, expected result, and result after the change.
For visible changes, include screenshots when useful. -->

## Validation

<!-- Check a box only after running and inspecting that check. Supply exact
commands and results below; leave skipped checks unchecked and explain why.
For docs-only changes, identify runtime checks as not applicable, not passed. -->

- [ ] Full source/demo/test/tooling ESLint using `eslint.config.js` passes with `--max-warnings 0` (zero errors and warnings).
- [ ] Focused regression tests pass.
- [ ] `npm run test -- --run` passes after `npx vue-demi-switch 3`.
- [ ] `node scripts/verify-vue2-compiler.mjs` passes.
- [ ] `node scripts/verify-dev-html.mjs` passes.
- [ ] `npm run test:demo` passes for demo/tooling changes.
- [ ] `npm run build` and `npm run check:package` pass.
- [ ] `npm pack` succeeds (its `prepack` rebuilds and checks).
- [ ] `node scripts/verify-consumers.mjs /absolute/path/to/archive.tgz` passes for the same archive on Vue 2.6.14 + Composition API 1.7.2, Vue 2.7.16, and Vue 3.5.46.
- [ ] `node scripts/verify-public-types.mjs <vue2.6-dir> <vue2.7-dir> <vue3-dir>` passes for those consumer directories.
- [ ] Manual browser fixtures are checked on all affected Vue versions.
- [ ] `git diff --check` passes and the diff contains only intended changes.

| Check / exact command | Result and evidence, or reason not run |
| --- | --- |
| Node / npm versions | |
| Full ESLint (`--max-warnings 0`) | |
| Focused tests | |
| Full source tests | |
| Vue 2 compiler / development HTML | |
| Build / package check / packed archive filename | |
| Packed consumers / generated directory paths | |
| Public declarations | |
| Optional webpack 4 toolchain check | |
| Demo launcher / server checks | |

### Browser results

<!-- Serve the emitted fixtures; bundling alone is not a browser pass. Include
the changed scenario, sorting, selection/clear, replacement, reload, detail rows,
and console errors. State if you checked esbuild or optional webpack output. -->

| Vue version | Browser / version | Actions and observed results | Console errors / limitations |
| --- | --- | --- | --- |
| 2.6.14 + Composition API 1.7.2 | | | |
| 2.7.16 | | | |
| 3.5.46 | | | |

## Known limitations and follow-up

<!-- Distinguish regressions from unverified behavior.
Vue 2 has a known low-severity advisory. Do not globally disable
rules or claim complete API coverage, automated browser CI, or zero security
findings. dev:2 is not a supported demo workflow; it is not the Vue 2 runtime gate. -->

## Submission checklist

- [ ] The base repository is `Artles777/vuetable-next` and the base branch is `main`.
- [ ] The head is my feature branch, not `main` or the historical `next` branch.
- [ ] Documentation/examples reflect any changed usage.
- [ ] No unrelated dependencies, generated bundles, archives, lockfiles, or secrets are included.
