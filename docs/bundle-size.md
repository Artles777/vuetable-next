# Bundle size and selective imports

[Documentation index](README.md) · [Package overview](../README.md)

## Contents

- [Choose an entry](#choose-an-entry)
- [When Axios loads](#when-axios-loads)
- [What package size means](#what-package-size-means)
- [Measured configurations](#measured-configurations)
- [Reproduce the measurements](#reproduce-the-measurements)
- [Compatibility boundaries](#compatibility-boundaries)

## Choose an entry

| Import | Purpose |
| --- | --- |
| `vuetable-next` | Existing automatic Vue-major selection, installer and full public API |
| `vuetable-next/vue2`, `vuetable-next/vue3` | Explicit framework build and the existing installer/API |
| `vuetable-next/vue2/table`, `vuetable-next/vue3/table` | Component-only entry for local registration, without the global installer |
| `vuetable-next/themes/tailwind` | Standalone class preset, not the table or a Tailwind runtime |

For a Vue 3 application that registers components locally:

```js
import Vuetable from "vuetable-next/vue3/table"
```

Use the Vue 2 counterpart for Vue 2.6 / 2.7. Existing explicit framework entries
already avoid the compatibility selector; the component-only entries additionally
avoid the global component-registration installer. Do not pass a component-only
entry to `app.use` or `Vue.use`.

Component-only entries also skip the compatibility installer's legacy global
Promise polyfill. Applications targeting environments without native Promise
must supply their own polyfill or keep the compatibility entry.

The compatibility root still supports automatic Vue selection. Some bundlers
include both runtime builds for that entry; we do not claim that tree-shaking
can determine the installed Vue major in every build system. Choosing a runtime
entry is deterministic and does not alter your table's public behavior.

If changing every existing root import is undesirable, a Vue 3 Vite application
can select the compatible full Vue 3 entry once in its build configuration:

```js
export default {
  resolve: {
    alias: [{ find: /^vuetable-next$/, replacement: "vuetable-next/vue3" }]
  }
}
```

The exact-match expression deliberately leaves `/vue3/table`, theme and CSS
subpaths alone. Use `/vue2` instead for a Vue 2 application. This is an explicit
application build choice, not automatic package detection. For the smallest
local-registration configuration, use the component-only import directly.

## When Axios loads

The default HTTP transport loads Axios on the first API request rather than
statically importing it when a table is mounted. Local data and an explicit
`http-fetch` bypass the default adapter. Existing Axios defaults, interceptors,
GET/POST options and response/error semantics remain in use; Axios is not silently
replaced with the browser's Fetch API.

Axios remains an installed dependency so existing remote tables continue to
work without adding a separate package. Lazy loading can reduce **initial
browser download/execution**, not total code needed by a remote table. Bundlers
that inline dynamic imports, CommonJS wrappers and single-file IIFE builds can
still include the transport in their main bundle.

An application-provided transport uses the existing response contract:

```js
const httpFetch = async (url, options) => {
  const response = await applicationClient.get(url, options)
  return response
}
```

Its result must contain the data expected by `data-path`, `pagination-path` and
any configured `transform`. Sharing a client is optional; do not strip these
contracts merely to reduce a benchmark number.

## What package size means

- **npm archive:** compressed published files, not transitive dependencies.
- **Unpacked size:** files on disk, including declarations and alternate formats.
- **Initial JS:** the entry plus statically imported chunks.
- **Deferred JS:** chunks reached through dynamic imports, such as default HTTP.
- **Total JS:** initial and deferred chunks. It must not be presented as the
  smaller initial-only number when comparing remote-table deployments.

Source maps are debugging data, not table execution code. Omitting them from a
published archive reduces installation size but does not reduce a browser bundle
that was already built without them. Vue is excluded from our library-only
measurements because the host application already supplies it. Separate theme
stylesheets and an application's CSS framework must be accounted for separately.

## Measured configurations

Snapshot from December 2, 2026, using the current source checkout, Vue 3.5.46
and Axios 1.22.0 resolved by the fresh consumer installation.
Values below are bytes of minified JavaScript compressed with
gzip, excluding Vue and CSS. Deferred bytes are counted in the total.

| Configuration | Initial gzip | Deferred gzip | Total gzip |
| --- | ---: | ---: | ---: |
| Compatibility root | 64,271 | 0 | 64,271 |
| Explicit Vue 3 | 20,774 | 22,650 | 43,424 |
| Vue 3 table-only entry | 16,896 | 22,650 | 39,546 |

The compatibility root includes automatic runtime selection. The initial-download benefit
requires an explicit ESM entry and a bundler that preserves code splitting.
For local data or a custom transport, the default Axios chunk is not requested;
remote tables using the default adapter need the complete total. Splitting also
has overhead; compare total transfer as well as startup cost.

The npm archive is approximately 109 kB, with source maps excluded and shared
build chunks. This is a separate installation-size
measurement, not an additional browser-download saving. Re-run the measurements
for your application rather than treating this snapshot as a budget.

## Reproduce the measurements

Build and pack the reviewed checkout, then install it in fresh consumers using
the normal compatibility checks. For each emitted consumer directory run:

```sh
node scripts/measure-bundle.mjs /absolute/path/to/consumer /absolute/path/to/temporary-results
```

The script uses production, minified browser ESM with code splitting, targets
ES2020, excludes the Vue framework, and includes actual runtime dependencies.
It records per-file gzip at level 9, static versus deferred imports, total size
and a metafile for every compared entry. It also checks that explicit runtime
entries do not eagerly include Axios or the other Vue build.

Run the command with a final `--baseline` argument against the previous release
to compare its existing imports without requiring the new component-only export
or deferred-transport checks. New entries have no historical counterpart: label them
as new configurations, not as a measured reduction of an older identically
configured application. Package file size alone says nothing about rendering
speed, feature equivalence or memory consumption.

## Compatibility boundaries

Existing table features are not removed to meet a size target. The current
installer and root imports remain supported. Per-runtime component entries
preserve the table's fields, slots, fixed headers/columns and request lifecycle;
application-level registration is explicit. Vue 3 `createVuetable()` remains an
optional event-contract optimization rather than a promise of smaller bundles.

The project does not claim complete feature parity with full grid suites or
that every combination is the smallest available. Compare the features and
delivery configuration your application actually uses.
