# Packed-library showcases

Run `npm run demo` from the repository root for the Vue 2.6, Vue 2.7 and Vue 3
showcases. This is the recommended demo command for all three runtimes.

The runner reserves `127.0.0.1:8000` before starting expensive work, runs
`npm pack` once (including its rebuild/check prepack hook), and passes that same
archive through `scripts/verify-consumers.mjs`. Three fresh temporary consumers
install their own Vue runtime and verify mounting and public TypeScript types
before their browser bundles are served:

- `/vue-2.6/`
- `/vue-2.7/`
- `/vue-3/` (also the root redirect)
- `/vue-3/factory/` (interactive Vue 3 factory playground)

Select another port with `npm run demo -- --port 8001` or `PORT=8001 npm run demo`.
An occupied or invalid port fails without starting a build, selecting another
port automatically, or stopping another server. Startup requires the repository's
existing installed build tools and npm registry access for the fresh consumers.

The five buttons call the real table fixture's replace/select/clear/reload/detail
APIs. The state panel reports actual rows, selection, custom-event counts and
runtime errors. The surrounding layout and green theme are showcase-owned CSS,
not the library's default appearance.

## Factory playground

Follow **Factory playground** from the Vue 3 page. The factory is created once at
module scope with the fixed `orders:` prefix and the additional `row-action`
event. The same fresh installed package supplies all components and composables.

- Sort Customer or Amount, change rows per page, and use Previous/Next. The
  application sorts and slices 12 local records through the real `dataManager`
  callback and the table’s pagination API.
- Select one row or the entire visible page with the checkbox composable, then
  clear selection. Open Details to inspect row information and parent/ref
  compatibility; Send action emits the declared custom event with the row.
- Run five parent updates. Two separate two-row tables receive fresh inline
  listeners with stable data/fields/other props. Displayed deltas are measured
  `rowClass` calls: zero for both the standard table and factory. Click a comparison row to
  inspect the actual listener revision; repeating the run advances it again.
- Inspect the bounded event list, public body ref status and runtime errors.
  The layout is responsive; wide order columns scroll inside their card.

`demo/factory.html` and `test/consumers/factory-showcase.cjs` are build inputs,
not standalone local-file pages. The existing minimal `factory.html` test fixture
inside generated consumers remains separate and is not the interactive demo.

Press Ctrl+C to stop. The runner cleans up only its own generated temporary root,
including its archive, consumers and manifest. It does not publish or commit.
The server is loopback-only and serves only each manifest consumer's `index.html`,
`browser.js` and `browser.css`, plus the Vue 3 factory route’s explicitly mapped
`factory-showcase.html`, `factory-showcase.js` and `factory-showcase.css`; never
its installed dependencies or other files.

Run `npm run test:demo` for focused Node built-in tests of manifest validation,
port arguments, route allowlisting and the HTML fixture contract. These tests do
not pack the library or start a long-running server. The packed consumer verifier
also runs the interactive factory DOM smoke test against the freshly generated
Vue 3 browser bundle. Run that smoke test separately with
`VUETABLE_FACTORY_CONSUMER=/path/to/fresh/vue-3-consumer npm run test:demo`.

For manual use, `VUETABLE_DEMO_MANIFEST=/existing/temp/root/consumers.json node
scripts/verify-consumers.mjs /path/to/archive.tgz` writes a manifest only when the
environment variable is supplied. Its parent directory must already exist;
generated consumers are placed inside it. Without that variable the verifier
retains its usual standalone temporary-consumer behavior. Serving just one such
directory with a generic static server works for that runtime, but the absolute
cross-runtime navigation links require the multi-runtime demo runner.

The older `npm run dev` source demo remains a separate Vue 3/Vite workflow.
`dev:2` is an unchanged legacy command, not the supported packed Vue 2 demo path.

## Opening the demo and troubleshooting links

For a fresh checkout, use Node.js 22 and run these commands from the repository
root:

```sh
npm install --legacy-peer-deps --package-lock=false
npm run demo
```

Wait for **three verified applications** in the terminal before opening its HTTP
URL. During preparation the reserved port returns HTTP 503 with a preparation
message; refresh after startup completes. Keep the terminal process running.
Stopping it makes its local URLs unavailable.

The Vue 3 default page is intentional: `/` redirects to `/vue-3/`. The version
links then load `/vue-2.6/`, `/vue-2.7/` or `/vue-3/` on the **same origin and
port**. Each page runs a separate installed Vue version, not a label switch on
one Vue 3 application. An explicitly selected port also applies to every link.

- **Connection refused / site cannot be reached:** check that `npm run demo` is
  still running and open the exact HTTP URL it printed. This message alone does
  not establish a Vue runtime error.
- **Port already in use:** preserve the existing server and explicitly choose a
  free port, for example `npm run demo -- --port 8001`.
- **Local file or wrong server:** do not double-click either HTML source file,
  use `file://` URLs, or serve only one generated runtime directory when testing
  the version switcher. Use the multi-runtime runner instead.
- **Installation/build failure:** inspect the first terminal error. No successful
  demo startup is claimed until all three consumers pass. A fresh install needs
  npm registry access and the development peer-resolution flag shown above.

The printed loopback URLs work only on the computer running the command. There
is no hosted public demo in this workflow. Repository changes must also be
pushed before a new clone from GitHub can contain them.
