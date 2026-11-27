# Public composables alongside legacy mixins

## Scope

Expose four composables alongside the four unchanged legacy mixins. Preserve
Vue 2.6 + Composition API, Vue 2.7 and Vue 3 compatibility, including existing
positional pagination calls and all existing package entry formats. No dependency
changes, commits, pushes, npm publication or LemonAD integration.

## Implementation

1. Establish failing assertions for public composable exports.
2. Add reactive field/context and checkbox helpers with plain structural types,
   retaining prop precedence, callback receivers and header indeterminate state.
3. Complete pagination/info helpers with default options, explicit emitter
   wiring and shallow CSS merging while retaining existing positional calls.
4. Expose runtime names from source and built ESM/CJS entry points. Re-export
   generated helper-only declarations from the portable public type entry,
   substituting structural ref types to avoid upstream framework type leakage.
5. Verify helper behavior and legacy compatibility in focused unit tests, then
   exercise all exports and custom components from one packed archive on each
   supported runtime with strict public-type checks.
6. Document mixin/composable mappings, paired examples and framework bootstrap
   differences. Do not imply helpers declare props or magically emit events.
7. Run full lint, source tests, demo tests, dual build, package/type checks and
   browser verification; complete independent Tier 4 review and fix/re-review.

## Compatibility choices

Legacy mixins remain unchanged to preserve Options API method overrides and
lifecycle semantics. Field helpers receive consumer-declared reactive props;
explicit table props take precedence over the existing provided table context.
Pagination helpers accept either options or their existing positional inputs.
CSS refresh remains explicit through `mergeCss`; page changes use a supplied
emitter. New helper declarations must not import Vue 3 SFC component types.
